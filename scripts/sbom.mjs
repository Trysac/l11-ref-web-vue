#!/usr/bin/env node
// Writes sbom.cdx.json (CycloneDX 1.6) of the runtime dependencies from the npm lockfile, for the
// hub's technology matrix and vulnerability cross-checks (doc 06 §6 bis).
import { spawnSync } from 'node:child_process';

const res = spawnSync(
  'npx --no-install cyclonedx-npm --omit dev --output-format JSON --output-file sbom.cdx.json --spec-version 1.6 --output-reproducible',
  { stdio: 'inherit', shell: true },
);
if (res.status !== 0) process.exit(res.status ?? 1);
console.log('sbom.cdx.json written');
