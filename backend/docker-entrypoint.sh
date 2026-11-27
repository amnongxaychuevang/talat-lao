#!/bin/sh
# Container start: bring the database schema up to date via db push,
# ensure initial admin & Lao addresses exist, then serve.
set -e

npx prisma db push --skip-generate
node dist/prisma/seed.js
exec node dist/src/main.js
