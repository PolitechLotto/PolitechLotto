-- Minimal HS256 JWT verification (the only algorithm auth issues).
-- Uses lua-resty-openssl, which is bundled with OpenResty.

local cjson = require("cjson.safe")
local hmac = require("resty.openssl.hmac")
local b64 = require("ngx.base64")

local _M = {}

local function decode_json_segment(segment)
    local raw = b64.decode_base64url(segment)
    if not raw then
        return nil
    end
    local value = cjson.decode(raw)
    if type(value) ~= "table" then
        return nil
    end
    return value
end

local function constant_time_equals(a, b)
    if #a ~= #b then
        return false
    end
    local diff = 0
    for i = 1, #a do
        diff = bit.bor(diff, bit.bxor(a:byte(i), b:byte(i)))
    end
    return diff == 0
end

local function sign(secret, data)
    local h, err = hmac.new(secret, "sha256")
    if not h then
        return nil, err
    end
    return h:final(data)
end

-- Returns the claims table of a valid token, or nil and a reason.
-- Checks: structure, alg == HS256, signature, exp (required), nbf, iss.
function _M.verify(token, secret, issuer)
    if not secret then
        return nil, "gateway has no JWT secret"
    end

    local header_b64, payload_b64, signature_b64 = token:match("^([%w_-]+)%.([%w_-]+)%.([%w_-]+)$")
    if not header_b64 then
        return nil, "malformed token"
    end

    local header = decode_json_segment(header_b64)
    if not header then
        return nil, "malformed token header"
    end
    -- Never trust the token to choose the algorithm (rejects "none", RS256, ...).
    if header.alg ~= "HS256" then
        return nil, "unsupported token algorithm"
    end

    local signature = b64.decode_base64url(signature_b64)
    local expected, err = sign(secret, header_b64 .. "." .. payload_b64)
    if not expected then
        ngx.log(ngx.ERR, "failed to compute HMAC: ", err)
        return nil, "token verification failed"
    end
    if not signature or not constant_time_equals(signature, expected) then
        return nil, "invalid token signature"
    end

    local claims = decode_json_segment(payload_b64)
    if not claims then
        return nil, "malformed token payload"
    end

    local now = ngx.time()
    if type(claims.exp) ~= "number" then
        return nil, "token has no expiry"
    end
    if claims.exp <= now then
        return nil, "token expired"
    end
    if claims.nbf ~= nil and (type(claims.nbf) ~= "number" or claims.nbf > now) then
        return nil, "token not yet valid"
    end
    if issuer and claims.iss ~= issuer then
        return nil, "invalid token issuer"
    end

    return claims
end

return _M
