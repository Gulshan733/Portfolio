// Off until asked for. A short loop, written in code, pressed into the same record:
// it speeds up, slows down and runs backwards with the platter, because it is read from the platter's position.
const RATE = 32000
const BPM = 74
const BEAT = 60 / BPM
const BARS = 8
const hz = (n) => 440 * 2 ** ((n - 69) / 12)
// Fmaj9, Em7, Dm9, G13, then the same with a different way home
const CHORDS = [[53, 64, 67, 72, 69], [52, 62, 67, 71, 74], [50, 60, 65, 69, 76], [43, 59, 64, 69, 65], [53, 64, 67, 72, 69], [52, 62, 67, 71, 74], [57, 60, 64, 67, 71], [43, 60, 65, 69, 64]]
const TUNE = [[0.5, 76, 1], [2, 79, 0.75], [3, 77, 1], [6.5, 74, 1.4], [8.5, 72, 0.75], [9.5, 74, 1], [11, 77, 1.5], [14, 76, 1.5], [18, 79, 0.75], [19, 81, 1], [21.5, 79, 1.5], [24.5, 76, 0.75], [25.5, 74, 1], [27, 72, 1.6], [30, 74, 1]]

function press() {
  const n = Math.round(BARS * 4 * BEAT * RATE)
  const out = new Float32Array(n)
  const add = (at, len, f) => {
    const s = Math.round(at * BEAT * RATE)
    const m = Math.round(len * RATE)
    for (let i = 0; i < m; i++) out[(s + i) % n] += f(i / RATE)
  }
  // a soft electric piano: a sine bent by a second one that dies away quickly
  const keys = (beat, note, beats, v) => {
    const w = 2 * Math.PI * hz(note)
    const len = beats * BEAT + 0.7
    add(beat, len, (t) => {
      const env = Math.min(t * 90, 1) * Math.exp(-t * 1.15) * Math.min((len - t) * 5, 1)
      return v * env * (Math.sin(w * t + 0.9 * Math.exp(-t * 5) * Math.sin(w * t)) + 0.22 * Math.exp(-t * 7) * Math.sin(w * 4 * t)) * (1 + 0.1 * Math.sin(t * 27))
    })
  }
  CHORDS.forEach((c, b) => {
    c.slice(1).forEach((k, i) => { keys(b * 4 + i * 0.045, k, 2.3, 0.085); keys(b * 4 + 2.5 + i * 0.03, k, 1.2, 0.055) })
    const bass = (beat, len, v) => add(beat, len * BEAT, (t) => v * Math.min(t * 60, 1) * Math.min((len * BEAT - t) * 14, 1) * Math.exp(-t * 0.9) * (Math.sin(2 * Math.PI * hz(c[0] - 12) * t) + 0.25 * Math.sin(4 * Math.PI * hz(c[0] - 12) * t)))
    bass(b * 4, 1.6, 0.2)
    bass(b * 4 + 2.5, 1.2, 0.15)
    for (const k of [0, 2.5]) add(b * 4 + k, 0.26, (t) => 0.3 * Math.exp(-t * 17) * Math.sin(2 * Math.PI * (46 * t + 5.5 * (1 - Math.exp(-t * 34)))))
    let seed = 7 + b
    const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
    for (const k of [1, 3]) { let l = 0; add(b * 4 + k, 0.2, (t) => { const x = noise(); l += (x - l) * 0.5; return 0.075 * Math.exp(-t * 24) * (x - l) }) }
    for (let k = 0; k < 8; k++) { let l = 0; add(b * 4 + k * 0.5 + (k % 2 ? 0.07 : 0), 0.05, (t) => { const x = noise(); l += (x - l) * 0.8; return (k % 2 ? 0.02 : 0.034) * Math.exp(-t * 80) * (x - l) }) }
  })
  TUNE.forEach(([b, k, l]) => keys(b, k, l, 0.075))
  // roll the top off, like a record that has been loved
  let a = 0
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) out[i] = a += (out[i] - a) * 0.52
  let peak = 0
  for (const v of out) peak = Math.max(peak, Math.abs(v))
  for (let i = 0; i < n; i++) out[i] = Math.tanh((out[i] / peak) * 1.15) * 0.8
  return out
}

const READER = `registerProcessor('needle', class extends AudioWorkletProcessor {
  constructor(){ super(); this.b=null; this.p=0; this.r=0; this.to=0; this.g=0; this.up=1;
    this.port.onmessage=(e)=>{ const d=e.data; if(d.b) this.b=d.b; else { this.to=d.r; this.up=d.up } } }
  process(_, [o]){ const c=o[0]; if(!this.b) return true; const n=this.b.length, k=${RATE}/sampleRate;
    for(let i=0;i<c.length;i++){ this.r+=(this.to-this.r)*.0012; const want=(1-this.up)*Math.min(Math.abs(this.r)*3,1); this.g+=(want-this.g)*.0009;
      this.p=(this.p+this.r*k+n)%n; const j=this.p|0, f=this.p-j; const dust=Math.random()<.00005*Math.abs(this.r)?(Math.random()-.5)*.22:0;
      c[i]=(this.b[j]*(1-f)+this.b[(j+1)%n]*f+dust+(Math.random()-.5)*.0025)*this.g; }
    for(let h=1;h<o.length;h++) o[h].set(c); return true } })`

export class Sound {
  on = false
  async toggle() {
    this.on = !this.on
    if (this.on && !this.ctx) {
      this.ctx = new AudioContext()
      await this.ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([READER], { type: 'text/javascript' })))
      this.node = new AudioWorkletNode(this.ctx, 'needle', { outputChannelCount: [2] })
      this.gain = this.ctx.createGain()
      this.gain.gain.value = 0
      this.node.connect(this.gain).connect(this.ctx.destination)
      this.node.port.postMessage({ b: press() })
    }
    if (this.on) await this.ctx.resume()
    this.gain.gain.setTargetAtTime(this.on ? 0.5 : 0, this.ctx.currentTime, 0.08)
    if (!this.on) setTimeout(() => !this.on && this.ctx.suspend(), 500)
    return this.on
  }
  follow(p) {
    if (this.on && this.node) this.node.port.postMessage({ r: p.vel / (78 / 60), up: p.up })
  }
}
export { press }
