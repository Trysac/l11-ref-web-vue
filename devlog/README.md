# devlog — how Aforo Web · Angular (L10) was built

The portfolio is not only the application: it is also the data of how it was built. This folder
follows the `devlog.v1` schema of the portfolio protocol (§4). Every line is measured; anything
estimated carries `"estimated": true` and the method.

| File             | Content                                                                                  | Written by                              |
| ---------------- | ---------------------------------------------------------------------------------------- | --------------------------------------- |
| `sessions.jsonl` | One line per work session (time, phase, tokens from `ccusage`, tests, coverage, commits) | the agent, at session close             |
| `errors.jsonl`   | One line per error, failure or rework that cost time                                     | the agent, when fixed                   |
| `phases.jsonl`   | One line per closed phase F1–F6                                                          | the agent, at phase close               |
| `ci.jsonl`       | One line per local validation (`make ci`, `make e2e`, `make eval`, `make load`)          | `scripts/run-target.mjs`, automatically |
| `journal.md`     | Short daily diary: done, failed, learned, decisions (links ADRs)                         | the agent                               |

Dates are ISO 8601 with the `-05:00` offset.

## Report

```sh
npm run devlog:report   # or ./make report
```

`scripts/devlog-report.mjs` aggregates the JSONL files into `docs/development-report.md` with SVG
charts under `docs/img/devlog/` (no external services).

## Token source

Tokens and cost come from `npx ccusage@latest session --json` (local Claude Code logs), cost is the
API-equivalent figure (`"cost_basis": "api-equivalent"`). When it cannot be measured the line says
`"token_source": "unavailable"` and carries no invented numbers.
