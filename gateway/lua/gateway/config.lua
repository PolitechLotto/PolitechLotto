-- Gateway configuration, read once from the environment in init_by_lua.
-- Variables must also be listed with the `env` directive in nginx.conf.

local _M = {
    jwt_secret = nil,
    jwt_issuer = "politechlotto-auth",
    cors_allowed_origin = "http://localhost:3000",
}

local function non_empty(value)
    if value == nil or value == "" then
        return nil
    end
    return value
end

function _M.init()
    _M.jwt_secret = non_empty(os.getenv("JWT_SECRET"))
    if not _M.jwt_secret then
        ngx.log(ngx.ERR, "JWT_SECRET is not set: every token will be rejected")
    end

    _M.cors_allowed_origin = non_empty(os.getenv("CORS_ALLOWED_ORIGIN")) or _M.cors_allowed_origin
end

return _M
