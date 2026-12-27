import { solve, decimal } from '../engine.mjs'
import { greedy } from './greedy.mjs'
import { examples } from '../examples.mjs'
import { writeFileSync } from 'node:fs'
const seed = 234801
let state = seed
const draw = (n) => (
  (state = (Math.imul(state, 1664525) + 1013904223) >>> 0),
  Math.floor((state * n) / 2 ** 32)
)
const scenarios = [examples.berkeley]
for (let i = 0; i < 240; i++) {
  const rows = Array.from({ length: 5 + draw(5) }, (_, j) => {
    const n = 2 + draw(100),
      m = 2 + draw(100)
    return ['R' + j, draw(n + 1), n, draw(m + 1), m]
  })
  scenarios.push({
    rows,
    ordered: !!(i % 2),
    min: i % 4 >= 2 ? 25 : 1,
    apart: i % 4 >= 2 ? [[0, 2]] : [],
  })
}
let elapsed = { exactMs: 0, greedyMs: 0 }
const results = { seed, n: scenarios.length, groups: {}, failures: {} }
for (const x of scenarios) {
  let t = performance.now()
  const d = solve(x)
  elapsed.exactMs += performance.now() - t
  t = performance.now()
  const guess = { low: greedy(x, -1), high: greedy(x, 1) }
  elapsed.greedyMs += performance.now() - t
  const family = (x.ordered ? 'ordered' : 'free') + (x.min > 1 ? 'Restricted' : '')
  const record = (results.groups[family] ??= {
    cases: 0,
    targets: 0,
    matched: 0,
    missed: 0,
    absent: 0,
    missedSign: 0,
    maxLossPP: 0,
  })
  record.cases++
  for (const l of d.levels)
    for (const key of ['low', 'high']) {
      const r = guess[key][l.k],
        w = l[key],
        target = decimal(w.value)
      record.targets++
      if (!r) {
        record.absent++
        results.failures.absent ??= { input: x, k: l.k, key, w }
        continue
      }
      const loss = (key === 'low' ? 1 : -1) * (r.value - target)
      if (loss < -1e-10) throw Error('greedy beat bound')
      if (loss <= 1e-10) {
        record.matched++
        continue
      }
      record.missed++
      record.maxLossPP = Math.max(record.maxLossPP, +(loss * 100).toFixed(8))
      const reversal = target * r.value < 0 && Math.abs(r.value) > 1e-10 && Math.abs(target) > 1e-10
      if (reversal) record.missedSign++
      results.failures[reversal ? 'sign' : 'miss'] ??= { input: x, k: l.k, key, w, greedy: r }
    }
}
console.log(JSON.stringify(results, null, 2))
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(elapsed, null, 2) + '\n')
