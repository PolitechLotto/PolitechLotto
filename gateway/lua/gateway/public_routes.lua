-- Routes that work without a token. Every other /api/<service>/ route requires a
-- valid JWT. Public routes still get the identity headers when a valid token is sent.
--
-- `path` is a PCRE matched against the normalised request URI, before the
-- service segment is removed.

local UUID = "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"

return {
    { method = "POST", path = [[^/api/auth/v1/register/?$]] },
    { method = "POST", path = [[^/api/auth/v1/token/?$]] },
    { method = "POST", path = [[^/api/auth/v1/token:refresh/?$]] },
    { method = "GET", path = [[^/api/wallet/v1/leaderboard/?$]] },
    { method = "GET", path = [[^/api/wallet/v1/wallets/]] .. UUID .. [[/?$]] },
}
