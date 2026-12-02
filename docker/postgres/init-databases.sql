-- Creates one database per service, owned by a user of the same name
-- (user = password = service name, matching the services' default DATABASE_URL).
-- Runs only on the first start of the postgres container (empty data volume).

CREATE USER auth WITH PASSWORD 'auth';
CREATE DATABASE auth OWNER auth;

CREATE USER lotto WITH PASSWORD 'lotto';
CREATE DATABASE lotto OWNER lotto;

CREATE USER betting WITH PASSWORD 'betting';
CREATE DATABASE betting OWNER betting;

CREATE USER wallet WITH PASSWORD 'wallet';
CREATE DATABASE wallet OWNER wallet;

CREATE USER admin WITH PASSWORD 'admin';
CREATE DATABASE admin OWNER admin;
