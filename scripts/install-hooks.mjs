#!/usr/bin/env node
// Installs the git pre-push hook that runs `make ci` (protocol §3.4) and the pre-commit hook that
// blocks personal backups and secrets. Idempotent.
import { chmodSync, copyFileSync, existsSync, mkdirSync } from 'node:fs';

if (!existsSync('.git')) {
  console.error('Not a git checkout: run from the repository root.');
  process.exit(1);
}
mkdirSync('.git/hooks', { recursive: true });
for (const hook of ['pre-push', 'pre-commit']) {
  copyFileSync(`scripts/git-hooks/${hook}`, `.git/hooks/${hook}`);
  chmodSync(`.git/hooks/${hook}`, 0o755);
  console.log(`installed .git/hooks/${hook}`);
}
