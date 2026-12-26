// Hybrid search over the fact base: word-vector similarity plus rare-word overlap.
// Runs entirely in the visitor's browser. No model call, no server.
import { facts } from '../data/facts.js'
import space from '../data/space.json' with { type: 'json' }

const STOP = new Set('a an the is are was were be been do does did you your yours he his him she it its i me my we our of to in on at for with and or what which who whom how when why can could would will have has had about tell show any this that there from ever been much many know get got please give make made build built use used work worked works working'.split(' '))
const tok = (s) => s.toLowerCase().replace(/[’']s\b/g, '').match(/[a-z0-9]+/g) || []
const stem = (w) => w.replace(/(ing|ies|es|s|ed)$/, '').replace(/e$/, '')
const D = 48
let table = null
let loading = null

const factWords = facts.map((f) => new Set([...tok(f.t), ...tok(f.k)].map(stem)))
const df = {}
factWords.forEach((s) => s.forEach((w) => (df[w] = (df[w] || 0) + 1)))

export function load(base = import.meta.env?.BASE_URL || '/') {
  loading ||= Promise.all([
    fetch(base + 'data/words.json').then((r) => r.json()),
    fetch(base + 'data/words.bin').then((r) => r.arrayBuffer()),
  ])
    .then(([j, b]) => use(j, new Int8Array(b)))
    .catch(() => (loading = null)) // word overlap still works without the vectors
  return loading
}
export function use(j, q) {
  table = { ix: new Map(j.w.split(' ').map((w, i) => [w, i])), f: j.f, q }
}

function embed(words) {
  if (!table) return null
  const v = new Float32Array(D)
  let hit = 0
  for (const w of words) {
    const i = table.ix.get(w)
    if (i === undefined) continue
    hit++
    for (let d = 0; d < D; d++) v[d] += (table.f[i] * table.q[i * D + d]) / 127
  }
  if (!hit) return null
  const n = Math.hypot(...v) || 1
  return v.map((x) => x / n)
}

export function search(question, k = 3) {
  const all = tok(question)
  const words = all.filter((w) => !STOP.has(w))
  const lex = [...new Set((words.length ? words : all).map(stem))]
  const qv = embed(words.length ? words : all)
  const idf = (w) => Math.log(1 + facts.length / (df[w] || 0.6))
  const total = lex.reduce((s, w) => s + idf(w), 0) || 1
  const scored = facts.map((f, i) => {
    let cos = 0
    if (qv) for (let d = 0; d < D; d++) cos += qv[d] * space.v[i][d]
    const over = lex.reduce((s, w) => s + (factWords[i].has(w) ? idf(w) : 0), 0) / total
    return { i, fact: f, score: 0.55 * Math.max(0, cos) + 0.45 * over, over }
  })
  scored.sort((a, b) => b.score - a.score)
  const top = scored.slice(0, k)
  // Refuse rather than guess: nothing close, or no shared word and only a loose match.
  const sure = top[0].score > 0.46 || (top[0].over >= 0.34 && top[0].score > 0.3)
  return { sure, hits: sure ? top.filter((h) => h.score > top[0].score * 0.62) : [] }
}
