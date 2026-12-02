FROM openresty/openresty:1.31.9.1-alpine

# JWT (HS256) verification uses lua-resty-openssl, which is bundled with OpenResty,
# so no third-party Lua packages are installed.

COPY nginx.conf /usr/local/openresty/nginx/conf/nginx.conf
COPY conf /usr/local/openresty/nginx/conf/gateway
COPY lua /usr/local/openresty/nginx/lua

# Extra server-level snippets (*.conf) can be mounted here, e.g. by docker-compose.test.yml.
RUN mkdir -p /usr/local/openresty/nginx/conf/gateway.d

EXPOSE 80
