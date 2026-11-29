#!/bin/sh
# Container start: bring the database schema up to date through migrations (never db push on the
# live schema; see prisma/migrate-safe.ts), ensure the first admin and Lao addresses exist, then serve.
set -e

node dist/prisma/migrate-safe.js
node dist/prisma/seed.js
exec node dist/src/main.js
