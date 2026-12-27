// Starts or stops the local services with Docker (OrbStack, Docker Desktop) or Podman, on any OS.
// Usage: node scripts/compose.cjs <infra|langfuse> <up|down>
// Set CONTAINER_CLI=docker or podman, in the shell or in .env, to choose. Without it, the first
// one with a working `compose` command is used, Docker first.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { parseEnv } = require('node:util');

const root = path.resolve(__dirname, '..');
const stacks = {
  infra: ['-f', 'infra/compose.yaml'],
  langfuse: ['--env-file', 'infra/langfuse/.env', '-f', 'infra/langfuse/compose.yaml'],
};
const actions = { up: ['up', '-d'], down: ['down'] };
const supported = ['docker', 'podman'];

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

function chosenCli() {
  const file = path.join(root, '.env');
  const fromFile = fs.existsSync(file) ? parseEnv(fs.readFileSync(file, 'utf8')) : {};
  return process.env.CONTAINER_CLI || fromFile.CONTAINER_CLI;
}

const hasCompose = (cli) =>
  spawnSync(cli, ['compose', 'version'], { stdio: 'ignore' }).status === 0;

const [stack, action] = process.argv.slice(2);
if (!Object.hasOwn(stacks, stack ?? '') || !Object.hasOwn(actions, action ?? '')) {
  fail('Usage: node scripts/compose.cjs <infra|langfuse> <up|down>');
}
if (stack === 'langfuse' && !fs.existsSync(path.join(root, 'infra/langfuse/.env'))) {
  fail('infra/langfuse/.env is missing. Run `pnpm langfuse:env` first.');
}

const chosen = chosenCli();
if (chosen && !supported.includes(chosen)) {
  fail(`CONTAINER_CLI must be docker or podman, not "${chosen}".`);
}
const cli = chosen || supported.find(hasCompose);
if (!cli) fail('Neither `docker compose` nor `podman compose` works. See docs/setup.md.');

const result = spawnSync(cli, ['compose', ...stacks[stack], ...actions[action]], {
  cwd: root,
  stdio: 'inherit',
});
if (result.error) fail(`Could not run ${cli}: ${result.error.message}`);
process.exit(result.status ?? 1);
