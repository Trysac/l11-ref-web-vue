#!/usr/bin/env node
// Writes sbom.cdx.json (CycloneDX 1.6) of the runtime dependencies from the npm lockfile, for the
// hub's technology matrix and vulnerability cross-checks (doc 06 §6 bis).
// --ignore-npm-errors: npm 11 hoists @vue/devtools-api 6 and picomatch 2 where pinia and fdir ask for
// newer majors (dev-only code paths; `npm ls` reports them as invalid), and the SBOM must still list them.
import { spawnSync } from 'node:child_process';

const res = spawnSync(
  'npx --no-install cyclonedx-npm --omit dev --output-format JSON --output-file sbom.cdx.json --spec-version 1.6 --output-reproducible --ignore-npm-errors',
  { stdio: 'inherit', shell: true },
);
if (res.status !== 0) process.exit(res.status ?? 1);
console.log('sbom.cdx.json written');
