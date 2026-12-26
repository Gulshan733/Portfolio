// The turntable, as physics: a heavy platter, a motor that pulls it up to speed, and a hand that can grab it.
import { TURNS, TOTAL, TRACKS, where } from './groove.js'

const SPEED = 78 / 60 // turns a second
export class Player {
  p = 0 // needle, in turns
  spin = 0 // everything the platter has turned since the page opened
  vel = 0
  on = false
  up = 1 // needle lifted?
  cue = null
  held = false
  get track() { return where(this.cue ? this.cue.to + 0.01 : this.p)[0] }
  /** Lift the needle, carry it to a track, put it down */
  go(track) {
    this.cue = { t: 0, from: this.p, to: ((track + TRACKS) % TRACKS) * TURNS }
    this.on = true
  }
  /** A push from a finger: turns of the platter */
  push(turns) {
    this.spin += turns
    if (!this.cue) this.p = Math.min(Math.max(this.p + turns, 0), TOTAL)
  }
  step(dt) {
    const want = this.on ? SPEED : 0
    if (!this.held) {
      // friction is stronger than the motor when someone has spun it fast
      const k = Math.abs(this.vel) > Math.abs(want) + 0.4 ? 1.9 : 3
      this.vel += (want - this.vel) * (1 - Math.exp(-dt * k))
      if (Math.abs(this.vel) < 1e-4) this.vel = 0
      this.push(this.vel * dt)
      if (this.p >= TOTAL - 0.001 && this.on && !this.cue) this.go(0)
    }
    if (this.cue) {
      const c = this.cue
      c.t += dt
      const f = Math.min(Math.max((c.t - 0.2) / 0.6, 0), 1)
      this.p = c.from + (c.to - c.from) * f * f * (3 - 2 * f)
      if (c.t > 1.05) this.cue = null
    }
    const lifted = this.cue ? (this.cue.t < 0.82 ? 1 : 0) : this.on || this.held || Math.abs(this.vel) > 0.02 ? 0 : 1
    this.up += (lifted - this.up) * (1 - Math.exp(-dt * 11))
  }
}
