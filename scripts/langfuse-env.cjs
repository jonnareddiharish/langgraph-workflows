// Creates infra/langfuse/.env with random secrets for the local Langfuse, and adds the
// matching LANGFUSE_* keys to the root .env. Both files are git-ignored.
// Run once per machine, before the first `pnpm langfuse:up`: pnpm langfuse:env
// It never overwrites: if infra/langfuse/.env exists, it does nothing.
const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');

const root = path.resolve(__dirname, '..');
const lfEnv = path.join(root, 'infra', 'langfuse', '.env');
const rootEnv = path.join(root, '.env');
const hex = (bytes) => randomBytes(bytes).toString('hex');
const say = (line) => process.stdout.write(`${line}\n`);

if (fs.existsSync(lfEnv)) {
  say('infra/langfuse/.env exists already; nothing changed.');
  process.exit(0);
}

const publicKey = `pk-lf-${hex(16)}`;
const secretKey = `sk-lf-${hex(16)}`;
const values = {
  POSTGRES_PASSWORD: hex(24),
  CLICKHOUSE_PASSWORD: hex(24),
  MINIO_ROOT_PASSWORD: hex(24),
  REDIS_AUTH: hex(24),
  SALT: hex(32),
  ENCRYPTION_KEY: hex(32),
  NEXTAUTH_SECRET: hex(32),
  LANGFUSE_INIT_PROJECT_PUBLIC_KEY: publicKey,
  LANGFUSE_INIT_PROJECT_SECRET_KEY: secretKey,
  LANGFUSE_INIT_USER_EMAIL: 'admin@lgw.local',
  LANGFUSE_INIT_USER_PASSWORD: hex(12),
};
fs.writeFileSync(
  lfEnv,
  `${Object.entries(values)
    .map(([key, value]) => `${key}=${value}`)
    .join('\n')}\n`
);
say(
  'Wrote infra/langfuse/.env. The UI login is admin@lgw.local with LANGFUSE_INIT_USER_PASSWORD from that file.'
);

let text = fs.existsSync(rootEnv) ? fs.readFileSync(rootEnv, 'utf8') : '';
if (/^LANGFUSE_(PUBLIC|SECRET)_KEY=./m.test(text)) {
  say(
    '.env already has Langfuse keys; set them to the LANGFUSE_INIT_PROJECT_* values in infra/langfuse/.env.'
  );
} else {
  text = text.replace(/^LANGFUSE_(PUBLIC_KEY|SECRET_KEY|BASE_URL)=.*\n?/gm, '');
  if (text && !text.endsWith('\n')) text += '\n';
  text += `LANGFUSE_PUBLIC_KEY=${publicKey}\nLANGFUSE_SECRET_KEY=${secretKey}\nLANGFUSE_BASE_URL=http://localhost:3000\n`;
  fs.writeFileSync(rootEnv, text);
  say('Added LANGFUSE_PUBLIC_KEY, LANGFUSE_SECRET_KEY and LANGFUSE_BASE_URL to .env.');
}
