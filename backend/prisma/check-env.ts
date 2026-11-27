// Before deploying: checks the production .env and lists what is wrong or missing (never prints values).
// Usage (backend/): npm run check:env            → reads ../.env (the docker-compose one)
//                   npm run check:env -- path/to/.env
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { envProblems } from '../src/domain/readiness';

const file = path.resolve(process.argv[2] || path.join(__dirname, '..', '..', '.env'));
if (!fs.existsSync(file)) {
  console.error(`No file at ${file}. Copy .env.example to .env and fill it in first.`);
  process.exit(1);
}
const problems = envProblems(dotenv.parse(fs.readFileSync(file)));
const errors = problems.filter((p) => p.level === 'error');
console.log(`Checked ${file}`);
if (!problems.length) console.log('✔ Everything is set.');
for (const p of problems) console.log(`${p.level === 'error' ? '✖ ERROR  ' : '⚠ warning'}  ${p.key}: ${p.message}`);
if (errors.length) {
  console.log(`\n${errors.length} error(s): fix them before deploying.`);
  process.exit(1);
}
