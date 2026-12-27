# Auditing aggregation choices

A data editor must combine small categories before reporting two rates. A single standardization answers the question for that grouping. Stratafold asks which conclusions persist across the allowed alternatives. The Berkeley example is a documented teaching case. The editorial workflow is a use hypothesis, with no user study.

[Direct standardization in SAS](https://support.sas.com/documentation/cdl/en/statug/68162/HTML/default/statug_stdrate_details14.htm) describes weighting subgroup rates by a reference population. [R's Mantel–Haenszel procedure](https://stat.ethz.ch/R-manual/R-devel/library/stats/html/mantelhaen.test.html) offers a different analysis, including common odds ratio estimation. Here the estimand is a rate difference and the reference population is the observed pooled mix. Varying the categories changes what is being compared. No assumption of a common odds ratio is needed.

## Objective and solver

For a proposed block B, sum its rows to obtain successes and totals (a,n) on the left and (b,m) on the right. Write T for the combined total across the input. Its contribution is

    c(B) = ((n + m) / T) × (a/n − b/m).

Sum c across disjoint blocks covering every row once. Pooling changes both rates before weighting. When all rows merge, this gives the crude difference. Both the crude and unmerged references are computed even if the constraints rule them out. A zero total on either side of an input row is rejected so every reference exists.

For a nonempty row set S, choose every allowed subset B containing its lowest index. For k final blocks, sum the counts for (S minus B, k−1). Minimize or maximize c(B) plus the corresponding suffix optimum. The empty set has one partition at k=0 and value zero. A missing state is infeasible.

Every partition has exactly one block containing the anchor. Removing that block leaves an independent subproblem because size and exclusion rules apply within blocks. This proves both completeness and absence of duplicate counting by induction. Retaining a predecessor for each extreme reconstructs an attaining partition. Ties keep the first candidate visited. No claim of uniqueness is made. A separate pass evaluates every feasible single-pair merge.

The free solver memoizes bit masks and caches block totals. Ignoring integer bit cost, the main recurrence takes O(n 3ⁿ) time and O(n 2ⁿ) state. For ordered rows, try only leading intervals of the remaining suffix. The recurrence is cubic, with quadratic states and additional direct scans to validate blocks. Scores and counts use BigInt. Comparisons cross-multiply before reduction. JSON uses reduced fractions in rate units and decimal strings for counts. Sign and displayed rounding use exact integers. Tiny nonzero values show their sign and a bound on magnitude. Chart positions are approximate.

The browser runs the same module as the CLI in a worker. Changing input terminates an outstanding job and disables the previous download. Row indices in groups and pairs start at zero. The terms array parallels groups. A replay checks every report field against a deterministic recomputation. It cannot detect substitution of a complete, internally consistent dataset and report.

## Checks and measured results

Single Linux x86-64 cloud machine, AMD EPYC 9V74, Node 24.22.3, Python 3.12.14, Chromium 156. One serial solver per test, no accelerator. Timings are observations from one run.

- **Historical table.** All 24 source cells matched the [Berkeley data](NOTICE.md). Female admissions were 557/1835 and male admissions 1198/2691. The crude gap was −14.16 pp. At six departments it was +4.26 pp. Counts for one through six groups were 1, 31, 90, 65, 15, 1. Eight of the 15 possible single merges reverse the unmerged sign. Department letters do not establish which combinations would make sense.
- **Independent exhaustive oracle.** [Python results](reference.json), seed 830219. Python inserts the last row into every existing block or a new one. It filters complete partitions and scores them with Fraction. On 775 inputs (768 generated, seven fixed) it considered 585,856 partitions, including candidates later rejected for violating order. It found 101,608 admissible partitions and 197 infeasible inputs. Counts and endpoints matched at all 1,728 feasible levels. Checks covered 3,456 extreme witnesses and 1,879 single merges, including row coverage, contributions and ties. Fourteen deliberate corruptions failed for the intended reasons.
- **Adversarial and scale checks.** [Node results](performance.json) include 26 invalid inputs, nine modified reports, reversed order with remapped exclusions, side swaps, all ties and sub-display differences. Thirteen unrestricted rows represent 27,644,437 partitions and took 627 ms. Forty-eight ordered rows represent 2⁴⁷ partitions and took 46 ms. Peak process RSS including replay was 137 MiB. These stress cases check known partition counts and internal consistency. Exhaustive external verification is limited to eight rows.
- **Browser checks.** The local subpath suite exercises 1280 × 940 and emulated touch 390 × 844, language changes, keyboard activation, pair selection, constraints, long labels, empty and malformed inputs, downloads, reload, request scope, errors and axe WCAG 2.0/2.1 A/AA tags. It found a low-contrast button on hover during development. The corrected version passed. Automated checks cannot guarantee universal accessibility or physical-device behavior.

### Greedy comparison

[Results and first failures](results.json) and [timing](timing.json), seed 234801. One historical input and 240 synthetic inputs, five to nine rows. For each input both methods get the same constraints and one serial batch with no early termination. For each direction greedy begins with individual rows and merges the legal pair with best immediate value, keeping the first tie. It allows undersized intermediate groups and reports only feasible levels. Exact search solves both directions together. Agreement tolerance for the floating baseline is 10⁻¹⁰ in rate units.

| Family | Endpoint targets | Matched | Off target | Missing | Opposite sign among off-target |
|---|---:|---:|---:|---:|---:|
| Free | 854 | 763 | 91 | 0 | 3 |
| Ordered | 860 | 746 | 114 | 0 | 5 |
| Free with restrictions | 462 | 163 | 71 | 228 | 1 |
| Ordered with restrictions | 414 | 188 | 38 | 188 | 1 |

Restrictions in the last two rows require at least 25 observations on each side per block and forbid grouping rows 0 and 2. A missing target means the greedy path failed to supply an admissible grouping at that level. For the stored nine-row ordered sign counterexample, greedy's five-group maximum is −0.39 pp. The exact maximum is +2.35 pp. Greedy took 22 ms versus 165 ms for the full solver, which also returns counts, fractions and pair diagnostics. No speed advantage is claimed. This comparison covers one heuristic and a designed corpus, without population-level performance claims.

## Reproduction

The Node suite runs offline. The Python reference uses only the standard library. For the complete suite, also provide Chromium and install the locked development dependencies.

```sh
sh tests/run.sh
FULL=1 sh tests/run.sh
npm ci --ignore-scripts --no-audit --no-fund
FULL=1 BROWSER_TESTS=1 sh tests/run.sh
```

Set CHROMIUM if the browser is outside /usr/bin/chromium. Outputs go to preview by default. The scripts compare deterministic results byte for byte, while timing and memory are recorded separately. Use a fresh destination for `sh tests/static.sh NEW_DIRECTORY`. See [acceptance gates](ACCEPTANCE.md) and [license](LICENSE).
