-- CORS decisions used by nginx.conf (set_by_lua_block). The headers themselves
-- are added with add_header in nginx.conf.

local config = require("gateway.config")

local _M = {}

-- The request's Origin if it is the allowed one, "" otherwise.
function _M.allowed_origin()
    local origin = ngx.var.http_origin
    if origin ~= nil and origin == config.cors_allowed_origin then
        return origin
    end
    return ""
end

-- "allowed" or "rejected" for OPTIONS requests, "" for other methods.
function _M.preflight()
    if ngx.var.request_method ~= "OPTIONS" then
        return ""
    end
    if _M.allowed_origin() ~= "" then
        return "allowed"
    end
    return "rejected"
end

return _M
