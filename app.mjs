import { parse, decimal, pp } from './engine.mjs'
import { examples } from './examples.mjs'
const $ = (id) => document.getElementById(id)
let chosen = null
let zh = false,
  report,
  worker,
  error,
  side = 'low',
  k = 5
const t = (a, b) => (zh ? b : a)
const cases = {
  berkeley: [
    'Berkeley · 1973',
    '伯克利 · 1973',
    'Six departments, 4,526 applicants. Compare female minus male admission rates. Try merging just two departments by choosing five groups.',
    '六个院系，4,526 名申请者。比较女性录取率减男性录取率。选择五组可观察合并两个院系的影响。',
  ],
  workshop: [
    'Workshop · synthetic',
    '工作坊 · 模拟',
    'Attendance at two fictional workshops by time. Only neighboring slots can merge. 10:00 and 12:00 must stay apart.',
    '两个模拟工作坊各时段的出席率。仅合并相邻时段，10 点和 12 点须分开。',
  ],
  sparse: [
    'Districts · synthetic',
    '地区 · 模拟',
    'Compare two fictional programs. Small districts must merge while East and West, and South and North, stay apart.',
    '比较两个模拟项目。人数不足的地区需要合并。东西、南北须分别分开。',
  ],
  custom: [
    'Custom data',
    '自定义数据',
    'Success rate on the left minus success rate on the right. Check that the row order and pooling rules make sense.',
    '左侧成功率减右侧成功率。请核实行顺序和合并规则。',
  ],
}
const issues = {
  json: ['Invalid JSON. Check the brackets and commas.', 'JSON 格式错误。请检查括号和逗号。'],
  schema: [
    'Use exactly rows, min, ordered (boolean) and apart.',
    '请只保留 rows、min、ordered（布尔值）和 apart。',
  ],
  size: ['Use 2–13 rows or up to 48 in ordered mode.', '请填写 2 至 13 行，连续模式最多 48 行。'],
  row: ['Each row needs a label and four integers.', '每行需包含名称和四个整数。'],
  label: [
    'Use unique labels of 1–40 characters without controls or outer whitespace.',
    '类别名须唯一，长度 1 至 40，不能含控制字符或首尾空白。',
  ],
  counts: [
    'Use integer notation. Successes range from zero to the corresponding total, totals from 1 to 1,000,000.',
    '只用整数字面量。成功数在零与对应总数之间，总数为 1 至 100 万。',
  ],
  minimum: [
    'Minimum per side must be an integer from 1 to 100,000,000.',
    '每侧最小总数须为 1 至 1 亿之间的整数。',
  ],
  apart: [
    'Use unique pairs of distinct zero-based row indices in apart.',
    'apart 须为不重复的行号对，行号从 0 开始，不能与自身配对。',
  ],
  limit: ['Use at most 100,000 bytes of JSON.', 'JSON 限 100,000 字节。'],
  worker: [
    'Calculation failed. Serve over HTTP and use a current browser.',
    '计算中断。请用现代浏览器通过 HTTP 访问。',
  ],
}
const berkeley = () =>
  report
    ? JSON.stringify(report.input.rows) === JSON.stringify(examples.berkeley.rows)
    : $('example').value === 'berkeley'
const names = () =>
  berkeley() ? [t('Female', '女性'), t('Male', '男性')] : [t('Left', '左侧'), t('Right', '右侧')]
const fmt = (n) => n.toLocaleString('en-US')
const negative = (v) => v.startsWith('-'),
  positive = (v) => !negative(v) && v !== '0/1'
function caption() {
  if (berkeley() && $('example').value === 'custom') {
    $('desc').textContent = t(
      'Berkeley counts under edited rules. Female minus male admission rates.',
      '按修改后的规则比较伯克利数据，女性录取率减男性录取率。',
    )
    return
  }
  const [, , a, b] = cases[$('example').value]
  $('desc').textContent = t(a, b)
}
function language() {
  document.documentElement.lang = t('en', 'zh-CN')
  $('lang').textContent = t('简体中文', 'English')
  for (const e of document.querySelectorAll('[data-zh]')) {
    e.dataset.en ??= e.textContent
    e.textContent = t(e.dataset.en, e.dataset.zh)
  }
  for (const o of $('example').options) o.textContent = t(...cases[o.value])
  caption()
  render()
}
function pairGrid() {
  const pairs = report.oneMerge
  $('paircard').hidden = !pairs.length
  $('pairs').replaceChildren()
  if (!pairs.length) return
  const flips = pairs.filter(
    (w) =>
      (negative(w.value) && positive(report.separate)) ||
      (positive(w.value) && negative(report.separate)),
  ).length
  $('pairtext').textContent = t(
    'Choose a pair to see the new group counts above. Of ' +
      pairs.length +
      ' feasible pairs, ' +
      flips +
      ' reverse the sign relative to keeping all rows separate.',
    '选择一对类别，查看上方重新汇总的人数。共 ' +
      pairs.length +
      ' 种可行合并，其中 ' +
      flips +
      ' 种与原类别标准化差值符号相反。',
  )
  for (const w of pairs) {
    const button = document.createElement('button')
    const title = document.createElement('span')
    title.textContent = w.pair.map((i) => report.input.rows[i][0]).join(' + ')
    const value = document.createElement('b')
    value.textContent = pp(w.value)
    button.append(title, value)
    button.className = negative(w.value) ? 'negative' : positive(w.value) ? 'positive' : ''
    button.onclick = () => {
      chosen = w
      k = report.input.rows.length - 1
      showWitness()
      $('picked').scrollIntoView({ block: 'center' })
    }
    $('pairs').append(button)
  }
}
function showWitness() {
  const l = report.levels.find((x) => x.k === k),
    w = chosen || l[side]
  $('picked').textContent = chosen
    ? t('Selected gap ', '所选差值 ') + pp(w.value) + t(' pp', ' 个百分点')
    : ''
  for (const [i, b] of [...$('pairs').children].entries())
    b.setAttribute('aria-pressed', String(report.oneMerge[i] === chosen))
  $('level').value = String(l.k)
  for (const e of $('ranges').children) e.setAttribute('aria-pressed', String(Number(e.value) === k))
  for (const s of ['low', 'high']) {
    $(s).textContent = (s === 'low' ? t('Low ', '最低 ') : t('High ', '最高 ')) + pp(l[s].value)
    $(s).setAttribute('aria-pressed', String(!chosen && s === side))
  }
  const box = $('witness')
  const make = (tag, txt = '') => {
    const el = document.createElement(tag)
    el.textContent = txt
    return el
  }
  const table = make('table')
  const head = table.createTHead().insertRow()
  for (const h of [t('Group', '合并组'), ...names(), t('Term (pp)', '贡献')]) {
    const cell = make('th', h)
    cell.scope = 'col'
    head.append(cell)
  }
  const body = table.createTBody()
  w.groups.forEach((g, i) => {
    const row = body.insertRow()
    if (g.length > 1) row.className = 'merge'
    const { a, n, b, m, contribution } = w.terms[i]
    for (const s of [
      g.map((j) => report.input.rows[j][0]).join(' + '),
      a + '/' + n,
      b + '/' + m,
      pp(contribution, 3),
    ])
      row.insertCell().textContent = s
  })
  const foot = make(
    'p',
    t(
      'Each row adds its pooled weight × rate gap. Rounded contributions may not sum exactly.',
      '各行贡献为合并后人数权重乘以比率差。四舍五入后合计可能略有不同。',
    ),
  )
  foot.className = 'muted'
  const exact = make('details')
  exact.append(
    make('summary', t('Exact difference as a fraction', '精确差值（分数）')),
    make('code', w.value),
  )
  box.replaceChildren(
    make(
      'p',
      fmt(BigInt(l.count)) +
        t(l.count === '1' ? ' possible grouping' : ' possible groupings', ' 种可行分组方案'),
    ),
    table,
    foot,
    exact,
  )
}
function render() {
  const ready = !!report
  $('status').dataset.ready = String(ready)
  $('error').hidden = !error
  if (error) $('error').textContent = t(...(issues[error] || issues.worker))
  $('results').hidden = $('json').disabled = !ready
  $('solve').disabled = !!worker
  if (!report) {
    $('status').textContent = error
      ? t('Check your input', '请检查输入')
      : worker
        ? t('Calculating…', '计算中…')
        : t('Apply edits to refresh', '请重新计算')
    return
  }
  const {
    levels,
    crude,
    separate,
    totals: [a, n, b, m],
  } = report
  const [left, right] = names()
  $('status').textContent =
    left + ' ' + fmt(a) + ' / ' + fmt(n) + '   ·   ' + right + ' ' + fmt(b) + ' / ' + fmt(m)
  $('crude').textContent = pp(crude)
  $('separate').textContent = pp(separate)
  $('ways').textContent = fmt(levels.reduce((s, l) => s + BigInt(l.count), 0n))
  $('empty').hidden = !!levels.length
  $('analysis').hidden = !levels.length
  if (!levels.length) return
  const limit = Math.max(
    1e-12,
    ...levels.flatMap((l) => [Math.abs(decimal(l.low.value)), Math.abs(decimal(l.high.value))]),
  )
  $('ranges').replaceChildren()
  $('level').replaceChildren()
  for (const l of levels) {
    $('level').add(new Option(l.k, l.k))
    const button = document.createElement('button')
    button.value = l.k
    button.className = 'bar'
    const low = pp(l.low.value),
      high = pp(l.high.value)
    button.setAttribute(
      'aria-label',
      l.k + t(' groups, low ', ' 组，最低 ') + low + t(', high ', '，最高 ') + high,
    )
    const x = (v) => 50 + (45 * decimal(v)) / limit
    const start = x(l.low.value),
      end = x(l.high.value)
    button.innerHTML =
      '<span>' +
      l.k +
      '</span><span>' +
      low +
      '</span><span class="track"><i style="left:' +
      start +
      '%;width:' +
      (end - start) +
      '%"></i></span><span>' +
      high +
      '</span>'
    button.onclick = () => {
      chosen = null
      k = l.k
      showWitness()
    }
    $('ranges').append(button)
  }
  const flip = levels.filter((l) => negative(l.low.value) && positive(l.high.value)).map((l) => l.k)
  $('insight').textContent = flip.length
    ? t('Both signs are possible with ', '正负差值均可出现的组数为 ') +
      flip.join(', ') +
      t(' groups.', '。')
    : t(
        'At each group count the endpoints never have opposite signs.',
        '每种组数下，最低与最高值均未跨越零。',
      )
  pairGrid()
  showWitness()
}
function stop() {
  if (worker) worker.terminate()
  chosen = worker = report = error = null
}
function read() {
  if (new Blob([$('input').value]).size > 100000) throw Error('limit')
  return parse($('input').value)
}
function sync(data) {
  $('min').value = Number.isInteger(data?.min) ? data.min : ''
  $('ordered').checked = data?.ordered === true
}
function solve(scroll = false) {
  stop()
  const done = ({ report: d, error: e }) => {
    stop()
    report = d
    error = e
    side = 'low'
    if (d) k = d.levels.find((l) => l.k === d.input.rows.length - 1)?.k ?? d.levels.at(-1)?.k
    caption()
    render()
    if (scroll) $(error ? 'error' : 'status').scrollIntoView({ block: 'start' })
  }
  try {
    const data = read()
    sync(data)
    worker = new Worker('./worker.mjs', { type: 'module' })
    const current = worker
    worker.onmessage = (e) => {
      if (worker === current) done(e.data)
    }
    worker.onerror = () => {
      if (worker === current) done({ error: 'worker' })
    }
    worker.postMessage(data)
    render()
  } catch (e) {
    done({ error: e instanceof SyntaxError ? 'json' : e.message })
  }
}
const pretty = (x) =>
  Object.keys(x).length === 4 &&
  ['min', 'ordered', 'apart', 'rows'].every((k) => Object.hasOwn(x, k)) &&
  Array.isArray(x.rows)
    ? '{"rows":[\n' +
      x.rows.map((r) => JSON.stringify(r)).join(',\n') +
      '],\n' +
      JSON.stringify({ min: x.min, ordered: x.ordered, apart: x.apart }).slice(1)
    : JSON.stringify(x)
function preset(id) {
  $('example').value = id
  $('input').value = pretty(examples[id])
  caption()
  solve()
}
$('example').onchange = (e) => preset(e.target.value)
$('lang').onclick = () => {
  zh = !zh
  language()
}
$('level').onchange = (e) => {
  chosen = null
  k = Number(e.target.value)
  showWitness()
}
for (const s of ['low', 'high'])
  $(s).onclick = () => {
    chosen = null
    side = s
    showWitness()
  }
$('reset').onclick = () => preset('berkeley')
$('solve').onclick = () => solve(true)
function edit() {
  stop()
  $('example').value = 'custom'
  caption()
}
$('input').oninput = () => {
  edit()
  try {
    sync(read())
  } catch {
    sync(null)
  }
  render()
}
for (const id of ['min', 'ordered'])
  $(id).oninput = () => {
    edit()
    try {
      const data = read()
      if (!data || Array.isArray(data) || typeof data !== 'object') throw Error('schema')
      data[id] =
        id === 'min'
          ? /^\d+$/.test($('min').value)
            ? Number($('min').value)
            : null
          : $('ordered').checked
      $('input').value = pretty(data)
    } catch (e) {
      error = e instanceof SyntaxError ? 'json' : e.message
    }
    render()
  }
$('json').onclick = () => {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(report, null, 2) + '\n'], { type: 'application/json' }),
  )
  link.download = 'stratafold.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 15000)
}
language()
preset('berkeley')
