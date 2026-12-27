// Merge the legal pair giving the best immediate gap. Only report feasible cuts.
export function greedy(input, dir) {
  const { rows, apart, min, ordered } = input
  const sum = (g, k) => g.reduce((s, i) => s + rows[i][k], 0)
  const weight = rows.reduce((s, r) => s + r[2] + r[4], 0)
  const score = (groups) =>
    groups.reduce((s, g) => {
      const a = sum(g, 2),
        b = sum(g, 4)
      return s + ((a + b) / weight) * (sum(g, 1) / a - sum(g, 3) / b)
    }, 0)
  const result = {}
  let groups = rows.map((_, i) => [i])
  while (groups) {
    if (groups.every((g) => sum(g, 2) >= min && sum(g, 4) >= min))
      result[groups.length] = { groups, value: score(groups) }
    let next,
      best = -Infinity
    for (let i = 0; i < groups.length; i++)
      for (let j = i + 1; j < groups.length && (!ordered || j === i + 1); j++) {
        const merged = [...groups[i], ...groups[j]]
        if (apart.some(([a, b]) => merged.includes(a) && merged.includes(b))) continue
        const child = groups.map((g, k) => (i === k ? merged : g)).filter((_, k) => k !== j)
        const value = score(child) * dir
        if (value > best) {
          best = value
          next = child
        }
      }
    groups = next
  }
  return result
}
