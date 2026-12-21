# Bounded workflow comparison

2026-12-21 · Windows, Node v24.15.0. Phase 10 recorded **498,532 tokens** across a different development task. That figure is historical context only. No percentage or subscription savings can be deduced from this comparison.

Run `node scripts/agent/benchmark.mjs` from the repository root. It executes one cold Node child per variant per task, broad first, compact second, on the same host and inputs. Both variants perform the same assertions. Only the information returned differs. Output stays inside the driver except for a five-line table. This measures local command payload and elapsed wall time including process startup. It does not time a developer or generate model completions.

| Task | Broad UTF-8 bytes | Compact UTF-8 bytes | Broad ms | Compact ms | Verified answer |
| --- | ---: | ---: | ---: | ---: | --- |
| Find reporting permission | 6,243 | 52 | 94.1 | 87.3 | Super Admin guard |
| Compare both translation shapes | 142,235 | 21 | 136.8 | 134.6 | 1,884 matching entries |
| Locate a synthetic failure | 446 | 56 | 90.4 | 88.3 | One failure at example.test.ts line 14, column 7 |
| Validate the four recovery records | 41,705 | 63 | 204.6 | 158.6 | Same current ID and task |
| Find the reporting harness command | 4,891 | 41 | 144.0 | 129.5 | node scripts/phase83-verify.mjs reporting |

The broad variants return a module, both computed signatures, a constructed 17-case transcript, four current documents or a full phase guide. These are explicit comparison baselines, not a reconstruction of Phase 10 tool usage. Recovery files will change on every save. The fixture comparison initially rejected differing whitespace in a test count. The corrected driver normalizes whitespace and verifies the returned fields against the same source.

The successful batch took one caller command with ten child invocations, one per task per variant, and no repeated task commands within that batch. Both variants used the same deterministic driver with no model calls. Input, cached input, output tokens and actual model context occupancy by task were unavailable. Bytes measure command output only. Timing includes cache order and background load. One observation per variant cannot establish a speedup. The existing i18n Vitest command remains useful for empty strings and translation quality beyond simple parity.

For future comparisons use the same model, reasoning setting, client, checkout and task. Record provider-reported usage separately only when available, including child agents, retries and cache effects. Compare correct answers first. Do not spend additional allowance just to fill missing fields.
