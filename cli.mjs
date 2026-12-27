import { statSync, readFileSync } from 'node:fs'
import { examples } from './examples.mjs'
import { solve, verify, parse, pp } from './engine.mjs'
const help =
  'node cli.mjs [--demo | --json] [berkeley|workshop|sparse|file.json] or node cli.mjs --verify report.json'
function read(path, limit) {
  const s = statSync(path)
  if (!s.isFile() || s.size > limit) throw Error('file type or size')
  return parse(new TextDecoder('utf8', { fatal: true }).decode(readFileSync(path)))
}
function run([action = '--demo', path, ...rest]) {
  if (rest.length) throw Error(help)
  if (action === '--help') return console.log(help)
  if (action === '--verify' && path) {
    verify(read(path, 8000000))
    return console.log('Verified counts, bounds and witnesses.')
  }
  if (!['--demo', '--json'].includes(action)) throw Error(help)
  path ??= 'berkeley'
  const d = solve(Object.hasOwn(examples, path) ? examples[path] : read(path, 100000))
  if (action === '--json') return console.log(JSON.stringify(d, null, 2))
  const list = (w) => w.groups.map((g) => g.map((i) => d.input.rows[i][0]).join('+')).join(' | ')
  console.log('Left minus right (percentage points)')
  console.log('Unconstrained references: crude ' + pp(d.crude) + ', separate ' + pp(d.separate))
  if (!d.levels.length) console.log('No admissible partition.')
  else console.log('Groups / partitions / low / high / low grouping / high grouping')
  for (const l of d.levels)
    console.log([l.k, l.count, pp(l.low.value), pp(l.high.value), list(l.low), list(l.high)].join('\t'))
}
try {
  run(process.argv.slice(2))
} catch (e) {
  console.error(e instanceof SyntaxError ? 'Invalid JSON' : e.code || e.message)
  process.exitCode = 1
}
