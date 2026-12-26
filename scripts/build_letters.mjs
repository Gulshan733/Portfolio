// Outlines for the 3D letters: Mona Sans, weight 900, width 125 (SIL OFL). Output: three.js typeface JSON.
import fs from 'fs'
import opentype from 'opentype.js'
const b = fs.readFileSync(process.argv[2])
const font = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))
const glyphs = {}
for (const ch of new Set('GULSHANLULLA')) {
  const g = font.charToGlyph(ch)
  let o = ''
  for (const c of g.path.commands) {
    const r = Math.round
    if (c.type === 'M') o += `m ${r(c.x)} ${r(c.y)} `
    if (c.type === 'L') o += `l ${r(c.x)} ${r(c.y)} `
    if (c.type === 'Q') o += `q ${r(c.x)} ${r(c.y)} ${r(c.x1)} ${r(c.y1)} `
    if (c.type === 'C') o += `b ${r(c.x)} ${r(c.y)} ${r(c.x1)} ${r(c.y1)} ${r(c.x2)} ${r(c.y2)} `
  }
  glyphs[ch] = { ha: g.advanceWidth, o }
}
const cap = font.tables.os2.sCapHeight
fs.writeFileSync('src/data/letters.json', JSON.stringify({ glyphs, familyName: 'Mona Sans', resolution: font.unitsPerEm, cap, boundingBox: { yMin: 0, yMax: cap }, underlineThickness: 0 }))
console.log(Object.entries(glyphs).map(([k, v]) => k + v.ha).join(' '), 'cap', cap, 'upm', font.unitsPerEm)
