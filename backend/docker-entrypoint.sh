#!/bin/sh
# Container start: bring the database schema up to date, make sure the first
# admin, shipping rates and Thai address lists exist (safe to repeat), then serve.
set -e

npx prisma migrate deploy
node dist/prisma/seed.js
exec node dist/src/main.js
