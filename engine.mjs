function check(ok, key) {
  if (!ok) throw Error(key)
}
const integer = (v, min, max) => Number.isSafeInteger(v) && v >= min && v <= max
function validate(x) {
  check(
    x && Object.keys(x).sort().join(',') === 'apart,min,ordered,rows' && typeof x.ordered === 'boolean',
    'schema',
  )
  const { rows, min, ordered, apart } = x
  check(Array.isArray(rows) && integer(rows.length, 2, ordered ? 48 : 13), 'size')
  const names = new Set()
  for (const r of rows) {
    check(Array.isArray(r) && r.length === 5, 'row')
    const [s, a, n, b, m] = r
    check(
      typeof s === 'string' &&
        s.trim() === s &&
        s.length >= 1 &&
        s.length <= 40 &&
        !/[\p{C}]/u.test(s) &&
        !names.has(s.normalize()),
      'label',
    )
    names.add(s.normalize())
    check(
      integer(n, 1, 1000000) && integer(m, 1, 1000000) && integer(a, 0, n) && integer(b, 0, m),
      'counts',
    )
  }
  check(integer(min, 1, 100000000), 'minimum')
  check(Array.isArray(apart) && apart.length <= (rows.length * (rows.length - 1)) / 2, 'apart')
  const pairs = new Set()
  for (const pair of apart) {
    check(
      Array.isArray(pair) &&
        pair.length === 2 &&
        pair.every((v) => integer(v, 0, rows.length - 1)) &&
        pair[0] !== pair[1],
      'apart',
    )
    const k = pair
      .slice()
      .sort((a, b) => a - b)
      .join(',')
    check(!pairs.has(k), 'apart')
    pairs.add(k)
  }
}
function fraction(n, d) {
  let a = n < 0n ? -n : n,
    b = d
  while (b) {
    ;[a, b] = [b, a % b]
  }
  return n / a + '/' + d / a
}
export function decimal(v) {
  const [a, b] = v.split('/').map(BigInt)
  if (a === 0n) return 0
  const x = String(a < 0n ? -a : a),
    y = String(b)
  const approx = (s) => Number(s.slice(0, 16)) / 10 ** (Math.min(16, s.length) - 1)
  return (((a < 0n ? -1 : 1) * approx(x)) / approx(y)) * 10 ** (x.length - y.length)
}
function term(rows, g) {
  let a = 0,
    n = 0,
    b = 0,
    m = 0
  for (const i of g) {
    a += rows[i][1]
    n += rows[i][2]
    b += rows[i][3]
    m += rows[i][4]
  }
  return {
    g,
    a,
    n,
    b,
    m,
    p: (BigInt(a) * BigInt(m) - BigInt(b) * BigInt(n)) * BigInt(n + m),
    q: BigInt(n) * BigInt(m),
  }
}
// Unreduced rationals during search. Reduce only on output.
function update(out, key, tail, t, low) {
  const prev = out[key]
  const p = tail.p * t.q + t.p * tail.q,
    q = tail.q * t.q
  if (!prev || (low ? p * prev.q < prev.p * q : p * prev.q > prev.p * q)) out[key] = { p, q, t, tail }
}
function indices(mask) {
  const g = []
  for (let m = mask; m; m &= m - 1) g.push(31 - Math.clz32(m & -m))
  return g
}
export function solve(input) {
  validate(input)
  const { rows, min, apart, ordered } = input,
    N = rows.length
  const all = rows.map((_, i) => i),
    whole = term(rows, all),
    weight = BigInt(whole.n + whole.m)
  const forbid = rows.map(() => new Set())
  for (const [i, j] of apart) {
    forbid[i].add(j)
    forbid[j].add(i)
  }
  const permitted = (g) => {
    const t = term(rows, g)
    if (t.n < min || t.m < min || g.some((i) => forbid[i].size && g.some((j) => forbid[i].has(j))))
      return null
    return t
  }
  const memo = new Map(),
    blocks = new Map()
  const zero = { p: 0n, q: 1n }
  memo.set(0, [{ count: 1n, low: zero, high: zero }])
  function search(state) {
    if (memo.has(state)) return memo.get(state)
    const result = []
    function visit(t, rest) {
      if (!t) return
      const suffix = search(rest)
      for (let k = 0; k < suffix.length; k++) {
        const tail = suffix[k]
        if (!tail) continue
        const out = (result[k + 1] ??= { count: 0n })
        out.count += tail.count
        update(out, 'low', tail.low, t, true)
        update(out, 'high', tail.high, t, false)
      }
    }
    if (ordered) {
      // State is the length of the remaining suffix.
      for (let j = N - state; j < N; j++) visit(permitted(all.slice(N - state, j + 1)), N - j - 1)
    } else {
      // Every partition has one block containing the first remaining row.
      const anchor = state & -state,
        others = state ^ anchor
      for (let s = others; ; s = (s - 1) & others) {
        const block = s | anchor
        if (!blocks.has(block)) blocks.set(block, permitted(indices(block)))
        visit(blocks.get(block), state ^ block)
        if (!s) break
      }
    }
    memo.set(state, result)
    return result
  }
  function witness(node) {
    const groups = [],
      terms = []
    const value = fraction(node.p, node.q * weight)
    while (node.t) {
      const { g, a, n, b, m, p, q } = node.t
      groups.push(g)
      terms.push({ a, n, b, m, contribution: fraction(p, q * weight) })
      node = node.tail
    }
    return { value, groups, terms }
  }
  function concrete(groups) {
    let node = zero
    for (const g of groups.slice().reverse()) {
      const t = term(rows, g)
      node = { p: node.p * t.q + t.p * node.q, q: node.q * t.q, tail: node, t }
    }
    return witness(node)
  }
  const separate = concrete(all.map((i) => [i])).value
  const oneMerge = []
  for (const i of all)
    for (let j = i + 1; j < N && (!ordered || j === i + 1); j++) {
      const groups = all.filter((u) => u !== j).map((u) => (u === i ? [i, j] : [u]))
      if (groups.every((g) => permitted(g))) oneMerge.push({ pair: [i, j], ...concrete(groups) })
    }
  const levels = []
  search(ordered ? N : (1 << N) - 1).forEach((o, k) => {
    levels.push({ k, count: String(o.count), low: witness(o.low), high: witness(o.high) })
  })
  return {
    format: 'stratafold/1',
    input: structuredClone(input),
    totals: [whole.a, whole.n, whole.b, whole.m],
    crude: fraction(whole.p, whole.q * weight),
    separate,
    levels,
    oneMerge,
  }
}
export function verify(report) {
  check(report?.format === 'stratafold/1', 'report')
  function equal(a, b) {
    if (!a || typeof a !== 'object') return a === b
    return (
      b &&
      typeof b === 'object' &&
      Array.isArray(a) === Array.isArray(b) &&
      Object.keys(a).length === Object.keys(b).length &&
      Object.keys(a).every((k) => Object.hasOwn(b, k) && equal(a[k], b[k]))
    )
  }
  check(equal(solve(report.input), report), 'report')
  return true
}
// Reject non-integer numeric tokens. Skip strings including escaped quotes.
export function parse(text) {
  const scrubbed = text.replace(/"(?:[^"\\]|\\.)*"/gu, '""')
  if (/[0-9][eE.]|\.[0-9]/.test(scrubbed)) throw Error('counts')
  return JSON.parse(text)
}
export function pp(s, digits = 2) {
  const [p, q] = s.split('/').map(BigInt)
  if (p === 0n) return '0'
  const sign = p < 0n ? '-' : '+'
  const unit = 10n ** BigInt(digits),
    scaled = (p < 0n ? -p : p) * 100n * unit
  if (scaled < q) return sign + '<' + (10 ** -digits).toFixed(digits)
  const rounded = (2n * scaled + q) / (2n * q)
  return sign + rounded / unit + '.' + String(rounded % unit).padStart(digits, '0')
}
