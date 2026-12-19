import crypto from 'node:crypto';
import fs from 'node:fs';

const envUrl = new URL('../.env', import.meta.url);
const exampleUrl = new URL('../.env.example', import.meta.url);

if (fs.existsSync(envUrl)) {
  console.log('.env already exists - nothing changed.');
  process.exit(0);
}

const template = fs.readFileSync(exampleUrl, 'utf8');

const populated = template
  .replace(/__GENERATE_HEX32__/g, () => crypto.randomBytes(32).toString('hex'))
  .replace(/__GENERATE__/g, () => crypto.randomBytes(48).toString('base64url'));

fs.writeFileSync(envUrl, populated, { mode: 0o600 });
console.log('Created .env with fresh random secrets.');