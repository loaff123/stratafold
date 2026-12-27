import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { solve, verify, parse, decimal, pp } from '../engine.mjs'
import { examples } from '../examples.mjs'

const { berkeley } = examples
const d = solve(berkeley)
assert.deepEqual(d.totals, [557, 1835, 1198, 2691])
assert.deepEqual(
  berkeley.rows.map((r) => r[2] + r[4]),
  [933, 585, 918, 792, 584, 714],
)
assert.deepEqual(
  d.levels.map((l) => l.count),
  ['1', '31', '90', '65', '15', '1'],
)
assert.equal(pp(d.crude), '-14.16')
assert.equal(pp(d.separate), '+4.26')
assert.equal(d.oneMerge.filter((w) => w.value.startsWith('-')).length, 8)
assert.deepEqual(
  d.levels[4].low.groups.find((g) => g.length > 1),
  [0, 5],
)
assert.deepEqual(
  d.levels[4].high.groups.find((g) => g.length > 1),
  [2, 5],
)
assert.equal(pp(d.levels[4].low.value), '-7.17')
assert.equal(pp(d.levels[4].high.value), '+6.05')
const mutate = (fn, x = berkeley) => {
  const y = structuredClone(x)
  fn(y)
  return y
}
const neg = (s) => (s === '0/1' ? s : s.startsWith('-') ? s.slice(1) : '-' + s)
for (const sample of Object.values(examples)) {
  const x = solve(sample)
  assert(verify(parse(JSON.stringify(x))))
  const swapped = solve({ ...sample, rows: sample.rows.map(([s, a, n, b, m]) => [s, b, m, a, n]) })
  const reverse = (i) => sample.rows.length - 1 - i
  const rev = solve({
    ...sample,
    rows: sample.rows.slice().reverse(),
    apart: sample.apart.map((g) => g.map(reverse)),
  })
  const summary = (y) => y.levels.map((l) => [l.k, l.count, l.low.value, l.high.value])
  assert.deepEqual(summary(rev), summary(x))
  assert.deepEqual(
    summary(swapped),
    x.levels.map((l) => [l.k, l.count, neg(l.high.value), neg(l.low.value)]),
  )
}
const bad = [
  (x) => (x.min = 0),
  (x) => (x.min = 100000001),
  (x) => (x.ordered = 0),
  (x) => (x.rows.length = 1),
  (x) => (x.rows[1][0] = 'A'),
  (x) => (x.rows[0][0] = 'a\n'),
  (x) => (x.rows[0][0] = ' '),
  (x) => (x.rows[1][1] = -1),
  (x) => (x.rows[0][1] = 109),
  (x) => (x.rows[0][2] = 0),
  (x) => (x.rows[0][2] = 1000001),
  (x) => (x.rows[0][3] = 0.5),
  (x) => (x.rows[0][3] = NaN),
  (x) => (x.rows[0][4] = Infinity),
  (x) => x.rows[0].pop(),
  (x) =>
    (x.apart = [
      [0, 1],
      [1, 0],
    ]),
  (x) => (x.apart = [[1, 1]]),
  (x) => (x.apart = [[0, 6]]),
  (x) => (x.apart = [[0, 1, 3]]),
  (x) => (x.rows = Array(14).fill(x.rows[0])),
  (x) => (x.extra = true),
  (x) => delete x.min,
]
for (const fn of bad) assert.throws(() => solve(mutate(fn)))
const corrupt = [
  (x) => (x.format = 'stratafold/2'),
  (x) => x.oneMerge.pop(),
  (x) => x.oneMerge[0].terms[0].b++,
  (x) => (x.levels[2].count = '89'),
  (x) => x.levels[1].high.groups[0].push(0),
  (x) => (x.levels[3].low.value = '0/1'),
  (x) => x.totals[0]++,
  (x) => (x.crude = x.separate),
  (x) => (x.unknown = true),
]
for (const fn of corrupt) assert.throws(() => verify(mutate(fn, d)), /report/)
for (const v of ['1.0000000000000000001', '-1e-500', '1e2', '0.0'])
  assert.throws(() => parse(v), /counts/)
const quotes = mutate((x) => (x.rows[1][0] = 'x.0"],[2e2'))
assert.deepEqual(parse(JSON.stringify(quotes)), quotes)
assert.equal(solve({ ...berkeley, min: 99999 }).levels.length, 0)
const tiny = solve({
  ...berkeley,
  rows: [
    ['x', 1, 999999, 1, 1000000],
    ['y', 0, 1000000, 0, 1000000],
  ],
})
assert.equal(pp(tiny.separate), '+<0.01')
assert.equal(pp(neg(tiny.separate)), '-<0.01')
assert(decimal(tiny.separate) > 0)
const tied = solve({ ...berkeley, rows: berkeley.rows.map(([s]) => [s, 0, 1, 0, 1]) })
assert(tied.levels.every((l) => l.low.value === '0/1' && l.high.value === '0/1'))
const record = {
  node: process.version,
  platform: process.platform,
  malformed: bad.length + 4,
  altered: corrupt.length,
  stress: [],
}
for (const n of [13, 48]) {
  const rows = Array.from({ length: n }, (_, i) => [
    'Row ' + i,
    10003 * i,
    999983 - 10 * i,
    2345 * i,
    985421 - 14 * i,
  ])
  const t = performance.now()
  const model = solve({ rows, min: 1, apart: [], ordered: n === 48 })
  const elapsedMs = performance.now() - t
  const count = model.levels.reduce((s, l) => s + BigInt(l.count), 0n)
  assert.equal(count, n === 13 ? 27644437n : 2n ** 47n)
  assert.equal(model.levels.length, n)
  assert(model.levels.every((l) => decimal(l.low.value) <= decimal(l.high.value)))
  const serialized = JSON.stringify(model, null, 2)
  assert(Buffer.byteLength(serialized) < 8000000)
  assert(verify(parse(serialized)))
  record.stress.push({ n, partitions: String(count), elapsedMs, bytes: Buffer.byteLength(serialized) })
  assert(elapsedMs < 10000)
}
record.peakRSSMiB = process.resourceUsage().maxRSS / 1024
assert(record.peakRSSMiB < 384)
console.log(JSON.stringify(record))
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(record, null, 2) + '\n')
