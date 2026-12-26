// How a picture becomes a groove, the way Voyager's record does it: brightness, column by column, as a wobble.
// A colour picture is three black-and-white ones played one after another.
import * as THREE from 'three'

export const TRACKS = 4
export const TURNS = 6.4 // turns of the record per track
export const LEAD = 0.3 // silent turns before a picture starts
export const PASS = 1.3 // turns to play one of its three separations
export const TOTAL = TRACKS * TURNS
const PER = 2048 // samples in one turn
const COLS = 320

export class Groove {
  constructor() {
    this.rows = Math.ceil(TOTAL) + 1
    this.data = new Uint8Array(PER * this.rows).fill(128)
    this.tex = new THREE.DataTexture(this.data, PER, this.rows, THREE.RedFormat, THREE.UnsignedByteType)
    this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter
    this.tex.wrapS = THREE.RepeatWrapping
    this.tex.needsUpdate = true
    this.c = document.createElement('canvas')
    this.c.width = COLS
    this.c.height = 8
  }
  /** Cut a picture into track i */
  cut(i, image) {
    const x = this.c.getContext('2d', { willReadFrequently: true })
    x.imageSmoothingQuality = 'high'
    x.drawImage(image, 0, 0, COLS, 8)
    const px = x.getImageData(0, 0, COLS, 8).data
    const n = Math.round(PASS * PER)
    for (let pass = 0; pass < 3; pass++) {
      const from = Math.round((i * TURNS + LEAD + pass * PASS) * PER)
      for (let s = 0; s < n; s++) {
        const col = (s / n) * COLS
        const u = Math.min(COLS - 1, Math.floor(col))
        const v = Math.floor((col - u) * 8)
        const lum = px[((v * COLS + u) << 2) + pass]
        // the picture rides on a steady tone, so dark and light both leave a trace
        this.data[from + s] = 128 + Math.sin(s * 0.19) * 34 * (lum / 255) + (lum - 128) * 0.6
      }
    }
    this.tex.needsUpdate = true
  }
}
/** Needle position in turns -> which track, and how much of its picture has been played (0..3) */
export const where = (p) => {
  const i = Math.min(Math.max(Math.floor(p / TURNS), 0), TRACKS - 1)
  return [i, Math.min(Math.max((p - i * TURNS - LEAD) / PASS, 0), 3)]
}
