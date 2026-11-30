# Accessibility statement

**Aforo Web · Vue (L11)** aims to conform to **WCAG 2.2 level AA**. Last reviewed 2026-11-30 for
release 1.0.0.

## How it was checked

| Check                                                               | Tool                                                               | Result                                                                                     |
| ------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| Automated rules on key pages in light and dark                      | `@axe-core/playwright` 4.14 inside the shared E2E scenario E2E-028 | No serious or critical violations                                                          |
| 72 screen states (9 pages × light/dark × 375, 768, 1366, 1440 px)   | `scripts/capture-screens.mjs` with axe                             | 0 violations, 0 horizontal overflow ([report](../evidence/2026-11-30/screens/report.json)) |
| Keyboard only: skip link first, login form, focus to `main`         | E2E-027 and a unit test for the skip link                          | Passes on desktop and mobile emulation                                                     |
| Lighthouse accessibility, mobile, median of 3 (`/login`, `/agenda`) | Lighthouse 13.6                                                    | 100                                                                                        |
| Every contract id rendered                                          | `scripts/check-testids.mjs`                                        | All 101 ids, 10 routes                                                                     |
| Roles and accessible names of the contract                          | `@aforo/e2e` locators (`getByRole` with the spec's names)          | 56/56                                                                                      |
| Template rules                                                      | `eslint-plugin-vuejs-accessibility` in `./make ci`                 | 0 warnings                                                                                 |

## What the interface does

- Skip link to the main region, the first Tab stop on load; `main` receives focus after client-side
  navigation only.
- Every control has a visible label; errors are linked with `aria-describedby` and announced.
- Problems from the API render in a `role="alert"` region; toasts use `role="status"`.
- Availability updates use `aria-live="polite"`; loading regions set `aria-busy`.
- Confirmation dialogs are modal `<dialog role="alertdialog">` elements with keyboard focus.
- Targets are at least 24 × 24 CSS px (WCAG 2.5.8). Compact controls such as the staff table's sort
  buttons use the 24 px minimum; main buttons and inputs are 44 px high.
- Light and dark themes from the shared spec tokens; `prefers-reduced-motion` disables transitions.
- Spanish and English, with `lang` updated on the document.

## Known limitations

- Screen-reader testing was automated plus reading of the accessibility tree; it has not been tested
  by assistive-technology users.

## Feedback

Open an issue on the repository describing the page, the assistive technology and the problem.
