-- Rewrite phase handler for every /api/<service>/ location (see conf/proxy.conf).
--
-- 1. Removes identity headers sent by the client.
-- 2. Verifies the bearer token; for a valid one sets X-User-Id, X-User-Role and
--    X-User-Roles on the upstream request and $user_id (used by limit_req).
-- 3. Rejects protected routes without a valid token with 401. On public routes
--    an invalid token is ignored and the caller is treated as a guest.
-- 4. Removes the service segment: /api/lotto/v1/games -> /api/v1/games.

local cjson = require("cjson.safe")
local config = require("gateway.config")
local jwt = require("gateway.jwt")
local public_routes = require("gateway.public_routes")

local IDENTITY_HEADERS = { "X-User-Id", "X-User-Role", "X-User-Roles" }

local _M = {}

local function is_public(method, uri)
    for _, route in ipairs(public_routes) do
        if route.method == method and ngx.re.find(uri, route.path, "jo") then
            return true
        end
    end
    return false
end

local function bearer_token()
    local header = ngx.var.http_authorization
    if not header then
        return nil
    end
    local m = ngx.re.match(header, [[^\s*Bearer\s+(\S+)\s*$]], "joi")
    return m and m[1] or ""
end

local function unauthorized(detail)
    ngx.status = ngx.HTTP_UNAUTHORIZED
    ngx.header["Content-Type"] = "application/json"
    ngx.header["WWW-Authenticate"] = "Bearer"
    ngx.say(cjson.encode({ detail = detail }))
    return ngx.exit(ngx.HTTP_UNAUTHORIZED)
end

local function authenticate()
    local token = bearer_token()
    if token == nil then
        return nil, "Not authenticated"
    end
    if token == "" then
        return nil, "Invalid authorization header"
    end

    local claims, err = jwt.verify(token, config.jwt_secret, config.jwt_issuer)
    if not claims then
        return nil, err
    end
    if type(claims.sub) ~= "string" or claims.sub == "" then
        return nil, "token has no subject"
    end
    if type(claims.role) ~= "string" or claims.role == "" then
        return nil, "token has no role"
    end
    return claims
end

function _M.run()
    for _, name in ipairs(IDENTITY_HEADERS) do
        ngx.req.clear_header(name)
    end

    local uri = ngx.var.uri
    local claims, err = authenticate()

    if claims then
        ngx.req.set_header("X-User-Id", claims.sub)
        ngx.req.set_header("X-User-Role", claims.role)
        ngx.req.set_header("X-User-Roles", claims.role)
        ngx.var.user_id = claims.sub
    elseif not is_public(ngx.var.request_method, uri) then
        if err ~= "Not authenticated" then
            ngx.log(ngx.INFO, "rejected token: ", err)
            err = err == "token expired" and "Token expired" or "Invalid token"
        end
        return unauthorized(err)
    end

    local rest = uri:match("^/api/[^/]+(/.*)$") or "/"
    ngx.req.set_uri("/api" .. rest, false)
end

return _M
