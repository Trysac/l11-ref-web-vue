// Seeded UI defects B11–B20 for the R7 QA benchmark (R7-comun §2 and §4, R1-comun §6 bis, ADR-0012).
// They exist only in a QA build: `VITE_QA_BUGS=<list>` (e.g. `B11,B15`) or `VITE_QA_BUGS=url`, which
// reads the list from `?qaBugs=` (kept for the tab in sessionStorage). Normal and demo builds leave
// VITE_QA_BUGS unset, so the set is always empty there (scripts/deploy.sh refuses a QA build).
export type QaBug = 'B11' | 'B12' | 'B13' | 'B14' | 'B15' | 'B16' | 'B17' | 'B18' | 'B19' | 'B20';

const KEY = 'aforo.qaBugs';

export function parseQaBugs(
  build: string | undefined,
  query: string | null,
  saved: string | null,
): Set<QaBug> {
  if (!build) return new Set();
  const list = query ?? saved ?? (build === 'url' ? '' : build);
  return new Set(
    list
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter((s): s is QaBug => /^B(1[1-9]|20)$/.test(s)),
  );
}

function load(): Set<QaBug> {
  const build = import.meta.env.VITE_QA_BUGS as string | undefined;
  if (!build) return new Set();
  try {
    const query = new URLSearchParams(location.search).get('qaBugs');
    if (query !== null) sessionStorage.setItem(KEY, query);
    const active = parseQaBugs(build, query, sessionStorage.getItem(KEY));
    // Runners can check which defects are on (the API side lists them at GET /__test__/bugs).
    document.documentElement.dataset.qaBugs = [...active].join(',');
    return active;
  } catch {
    return parseQaBugs(build, null, null);
  }
}

const ACTIVE = load();

/** True when this seeded defect is switched on (QA builds only). */
export const qaBug = (id: QaBug): boolean => ACTIVE.has(id);
