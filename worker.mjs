import { solve } from './engine.mjs'
self.onmessage = ({ data }) => {
  try {
    self.postMessage({ report: solve(data) })
  } catch (e) {
    self.postMessage({ error: e.message })
  }
}
