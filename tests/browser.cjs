const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')
const { execFileSync } = require('node:child_process')
const { chromium } = require('playwright')

const here = path.resolve(__dirname, '..')
const root = process.env.STATIC_ROOT || here
const capture = process.env.CAPTURE
const prefix = '/stratafold/'
const files = new Set([
  'index.html',
  'style.css',
  'app.mjs',
  'engine.mjs',
  'worker.mjs',
  'examples.mjs',
  '.nojekyll',
  'LICENSE',
  'NOTICE.md',
])
const mime = {
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
}
const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://127.0.0.1').pathname
  const file = pathname.slice(prefix.length) || 'index.html'
  if (req.method !== 'GET' || !pathname.startsWith(prefix) || !files.has(file))
    return res.writeHead(404).end()
  fs.readFile(path.join(root, file), (err, buf) => {
    if (err) return res.writeHead(404).end()
    res.setHeader('Content-Type', (mime[path.extname(file)] || 'text/plain') + '; charset=utf-8')
    res.end(buf)
  })
})

async function exercise(browser, url, width, model, cli) {
  const mobile = width < 500
  const page = await browser.newPage({
    viewport: { width, height: mobile ? 844 : 940 },
    isMobile: mobile,
    hasTouch: mobile,
  })
  page.setDefaultTimeout(20000)
  const get = (id) => page.locator('#' + id)
  const click = (el) => (mobile ? el.tap() : el.click())
  const save = (name, bytes) => {
    if (capture) fs.writeFileSync(path.join(capture, width + '-' + name), bytes)
  }
  const errors = [],
    issues = [],
    requests = [],
    workers = []
  page.on('worker', (w) => workers.push(w.url()))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('requestfailed', (r) => errors.push([r.url(), r.failure()?.errorText]))
  page.on('response', (r) => {
    if (!r.ok() && r.status() !== 304) errors.push([r.status(), r.url()])
  })
  page.on('request', (r) => requests.push([r.method(), r.url()]))
  async function checkView(label) {
    assert.deepEqual(
      await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth <= innerWidth]),
      [width, true],
      label + ' viewport or overflow',
    )
    const violations = await page.evaluate(async () => {
      const report = await window.axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
      })
      return report.violations.map((v) => [v.id, v.nodes.map((n) => [n.target, n.failureSummary])])
    })
    if (violations.length) issues.push({ label, violations })
    if (capture) save(label + '.png', await page.screenshot({ fullPage: true, animations: 'disabled' }))
  }
  const ready = () =>
    page.waitForFunction(() => document.querySelector('#status')?.dataset.ready === 'true')
  const input = async () => JSON.parse(await get('input').inputValue())
  const stale = async () => assert(await get('json').isDisabled(), 'stale report download available')
  async function verify(label, expectedInput) {
    await ready()
    const data = await input()
    if (expectedInput) assert.deepEqual(data, expectedInput)
    const expected = model.solve(data)
    if (label === 'demo') assert.deepEqual(expected, cli, 'default case vs CLI')
    const pending = page.waitForEvent('download')
    await click(get('json'))
    const file = await pending
    assert.match(file.suggestedFilename(), /\.json$/i)
    const bytes = fs.readFileSync(await file.path())
    assert.deepEqual(JSON.parse(bytes.toString()), expected, label + ' download vs Node')
    save(label + '.json', bytes)
    return expected
  }
  async function reject(text, name) {
    await get('input').fill(text)
    await stale()
    await click(get('solve'))
    await get('error').waitFor({ state: 'visible' })
    assert.equal(await get('error').getAttribute('role'), 'alert')
    assert((await get('error').innerText()).trim())
    await stale()
    await checkView(name)
  }
  try {
    await page.goto(url)
    await ready()
    assert.equal(await get('example').inputValue(), 'berkeley')
    assert.match(await page.locator('html').getAttribute('lang'), /^en/)
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })
    await checkView('demo')
    const demo = await verify('demo')
    assert.equal(
      demo.levels.reduce((n, level) => n + Number(level.count), 0),
      203,
    )
    assert.equal(await get('level').inputValue(), '5')
    const allPairs = get('pairs').locator('button')
    assert.equal(await allPairs.count(), 15)
    await click(allPairs.nth(4))
    assert.match(await get('picked').innerText(), /-7.17/)
    assert.match(await get('witness').innerText(), /A \+ F/)
    await click(allPairs.nth(11))
    assert.match(await get('picked').innerText(), /6.05/)
    await checkView('pair')
    await get('level').selectOption('2')
    const witnesses = new Set()
    for (const id of ['low', 'high']) {
      if (mobile) await click(get(id))
      else await get(id).press('Enter')
      assert.equal(await get(id).getAttribute('aria-pressed'), 'true')
      const witness = (await get('witness').innerText()).trim()
      assert(witness)
      witnesses.add(witness)
    }
    assert.equal(witnesses.size, 2)
    await click(get('lang'))
    assert.equal(await page.locator('html').getAttribute('lang'), 'zh-CN')
    assert.match(await page.locator('body').innerText(), /[一-鿿]{4}/)
    await checkView('zh')

    await get('min').fill('50')
    await get('min').blur()
    await stale()
    await click(get('ordered'))
    await stale()
    await click(get('solve'))
    const limited = await verify('ordered', { ...demo.input, min: 50, ordered: true })
    assert(!limited.levels.some(({ k }) => k === 6))
    await checkView('ordered')
    for (const name of ['workshop', 'sparse']) {
      await get('example').selectOption(name)
      const report = await verify(name)
      assert.notDeepEqual(report.input.rows, demo.input.rows)
      await checkView(name)
    }

    const custom = {
      rows: [
        ['North', 1, 6, 5, 6],
        ['West', 3, 7, 2, 9],
        ['East', 8, 10, 2, 6],
      ],
      min: 1,
      ordered: false,
      apart: [[0, 2]],
    }
    await get('input').fill(JSON.stringify(custom))
    await stale()
    await click(get('solve'))
    const report = await verify('custom', custom)
    assert.deepEqual(
      report.levels.map((l) => [l.k, l.count]),
      [
        [2, '2'],
        [3, '1'],
      ],
    )
    await checkView('custom')
    await get('min').fill('1000')
    await click(get('solve'))
    await ready()
    assert(await get('empty').isVisible())
    await checkView('empty')
    const scale = {
      ...custom,
      apart: [],
      ordered: true,
      rows: Array.from({ length: 48 }, (_, i) => [
        'Label-' + i + 'x'.repeat(30),
        678900,
        999997,
        500123,
        976431,
      ]),
    }
    await get('input').fill(JSON.stringify(scale))
    await click(get('solve'))
    await ready()
    assert.equal(await get('level').inputValue(), '47')
    await checkView('long')
    await reject('{"rows":[', 'malformed')
    await click(get('reset'))
    await ready()
    assert(await get('error').isHidden())
    assert.deepEqual(await input(), demo.input)
    custom.rows[0][1] = 7
    await reject(JSON.stringify(custom), 'invalid')
    await page.reload()
    await ready()
    assert.equal(await get('example').inputValue(), 'berkeley')
    assert.deepEqual(await input(), demo.input)
    assert(await get('error').isHidden())
    assert(
      workers.some((u) => u.startsWith(url + 'worker.mjs')),
      'missing worker',
    )
    assert(
      requests.every(([method, u]) => {
        if (method !== 'GET' || !u.startsWith(url)) return false
        const resource = new URL(u).pathname.slice(prefix.length)
        return resource === '' || files.has(resource)
      }),
    )
    assert.deepEqual(errors, [])
    assert.deepEqual(issues, [])
  } finally {
    console.log(JSON.stringify({ width, requests: requests.length, errors, issues }))
    await page.close()
  }
}

async function main() {
  const model = await import('../engine.mjs')
  const cli = JSON.parse(
    execFileSync(process.execPath, ['cli.mjs', '--json'], { cwd: here, encoding: 'utf8' }),
  )
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' })
  try {
    let url = process.argv[2]
    if (!url) {
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
      url = 'http://127.0.0.1:' + server.address().port + prefix
    }
    assert.equal(new URL(url).pathname, prefix)
    if (capture) fs.mkdirSync(capture, { recursive: true })
    for (const width of [1280, 390]) await exercise(browser, url, width, model, cli)
  } finally {
    await browser.close()
    if (server.listening) server.close()
  }
}

main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
