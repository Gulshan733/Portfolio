// The five interfaces the slab shows. Drawn on canvas; all names and figures in them are made up.
import * as THREE from 'three'

const F = (w, px, stretch) => `${w} ${px}px "Mona Sans Variable", sans-serif`
const rr = (c, x, y, w, h, r, fill) => {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fillStyle = fill
  c.fill()
}
const text = (c, s, x, y, font, fill, align = 'left', stretch = 'normal') => {
  c.font = font
  c.fontStretch = stretch
  c.fillStyle = fill
  c.textAlign = align
  c.textBaseline = 'alphabetic'
  c.fillText(s, x, y)
}
const make = (w, h, draw) => {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  draw(el.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(el)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 16
  return t
}

const ios = () =>
  make(860, 1800, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w * 0.4, h)
    g.addColorStop(0, '#ff9a3d')
    g.addColorStop(0.45, '#ff5d5d')
    g.addColorStop(1, '#5b2be0')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    // low sun and dunes
    c.fillStyle = '#ffd9a0'
    c.beginPath()
    c.arc(w * 0.68, 720, 170, 0, 7)
    c.fill()
    const dune = (y, a, col, ph) => {
      c.fillStyle = col
      c.beginPath()
      c.moveTo(0, h)
      for (let x = 0; x <= w; x += 10) c.lineTo(x, y + Math.sin(x / 190 + ph) * a + Math.sin(x / 83 + ph * 2) * a * 0.25)
      c.lineTo(w, h)
      c.fill()
    }
    dune(850, 60, '#e2455f', 0.4)
    dune(990, 70, '#b02f7c', 2.2)
    dune(1140, 60, '#6d2596', 4.1)
    dune(1290, 50, '#35167a', 5.6)
    rr(c, w / 2 - 125, 40, 250, 70, 35, '#0a0410')
    text(c, '6:12', 90, 100, F(700, 42), '#fff')
    rr(c, w - 150, 66, 66, 32, 10, 'rgba(255,255,255,.9)')
    text(c, 'Jaisalmer', 80, 270, F(600, 54), '#fff')
    text(c, '31°', 62, 520, F(300, 260), '#fff')
    text(c, 'Clear until sunrise', 80, 600, F(500, 44), 'rgba(255,255,255,.92)')
    rr(c, 60, 1330, w - 120, 300, 56, 'rgba(255,255,255,.15)')
    ;['7', '8', '9', '10', '11'].forEach((t, i) => {
      const x = 145 + i * 143
      text(c, t, x, 1410, F(600, 38), 'rgba(255,255,255,.8)', 'center')
      c.fillStyle = '#ffd27a'
      c.beginPath()
      c.arc(x, 1475, 26, 0, 7)
      c.fill()
      text(c, [32, 34, 36, 38, 39][i] + '°', x, 1580, F(700, 46), '#fff', 'center')
    })
    rr(c, w / 2 - 150, h - 60, 300, 12, 6, 'rgba(255,255,255,.9)')
  })

const android = () =>
  make(880, 1800, (c, w, h) => {
    c.fillStyle = '#e8f0dc'
    c.fillRect(0, 0, w, h)
    c.save()
    c.translate(w / 2, 640)
    c.rotate(-0.42)
    c.strokeStyle = '#fff'
    for (let i = -8; i < 9; i++) {
      c.lineWidth = i % 3 ? 16 : 34
      c.beginPath()
      c.moveTo(i * 130, -1400)
      c.lineTo(i * 130, 1400)
      c.moveTo(-1400, i * 150)
      c.lineTo(1400, i * 150)
      c.stroke()
    }
    rr(c, -500, -590, 360, 280, 20, '#bfe08a')
    rr(c, 150, 170, 480, 260, 20, '#bfe08a')
    c.restore()
    c.strokeStyle = '#9fd3ee'
    c.lineWidth = 90
    c.beginPath()
    c.moveTo(-50, 990)
    c.bezierCurveTo(260, 820, 560, 1080, 940, 800)
    c.stroke()
    c.lineJoin = c.lineCap = 'round'
    c.strokeStyle = '#15380c'
    c.lineWidth = 26
    c.beginPath()
    c.moveTo(190, 1010)
    c.lineTo(330, 700)
    c.lineTo(530, 790)
    c.lineTo(690, 400)
    c.stroke()
    c.fillStyle = '#15380c'
    c.beginPath()
    c.arc(690, 400, 44, 0, 7)
    c.fill()
    c.fillStyle = '#e8f0dc'
    c.beginPath()
    c.arc(690, 400, 17, 0, 7)
    c.fill()
    rr(c, 300, 640, 170, 110, 55, '#ff6a2b')
    text(c, '4 min', 385, 710, F(800, 42), '#fff', 'center')
    c.fillStyle = '#111'
    c.beginPath()
    c.arc(w / 2, 62, 22, 0, 7)
    c.fill()
    text(c, '9:41', 70, 80, F(600, 38), '#15240e')
    rr(c, 0, 1150, w, 700, 70, '#fbfff4')
    rr(c, w / 2 - 50, 1180, 100, 10, 5, '#cbd6bd')
    text(c, 'Arriving 7:26', 70, 1300, F(800, 72), '#15240e', 'left', 'expanded')
    text(c, 'Two mangoes, one idli, extra chutney', 70, 1366, F(500, 38), '#56674a')
    rr(c, 70, 1430, w - 140, 20, 10, '#dce8cb')
    rr(c, 70, 1430, 520, 20, 10, '#4c9a1d')
    rr(c, 70, 1530, 500, 140, 70, '#15380c')
    text(c, 'Call rider', 320, 1615, F(700, 48), '#eaffd2', 'center')
    rr(c, 600, 1530, 210, 140, 70, '#cdeb9b')
    text(c, 'Chat', 705, 1615, F(700, 48), '#15380c', 'center')
  })

const web = () =>
  make(1840, 1140, (c, w, h) => {
    c.fillStyle = '#fbe9d2'
    c.fillRect(0, 0, w, h)
    // a pink arch, a pool, hard shadow light
    c.fillStyle = '#ff7fa6'
    c.fillRect(760, 0, w - 760, h)
    c.fillStyle = '#e85a87'
    c.beginPath()
    c.moveTo(760, h)
    c.lineTo(1840, 420)
    c.lineTo(1840, h)
    c.fill()
    c.fillStyle = '#ffd1a3'
    c.beginPath()
    c.arc(1330, 520, 270, Math.PI, 0)
    c.lineTo(1600, 860)
    c.lineTo(1060, 860)
    c.fill()
    c.fillStyle = '#ff5a36'
    c.beginPath()
    c.arc(1400, 560, 105, 0, 7)
    c.fill()
    c.fillStyle = '#17a7b8'
    c.beginPath()
    c.moveTo(900, 900)
    c.lineTo(1840, 860)
    c.lineTo(1840, h)
    c.lineTo(760, h)
    c.lineTo(760, 1010)
    c.fill()
    c.strokeStyle = 'rgba(255,255,255,.55)'
    c.lineWidth = 7
    for (let i = 0; i < 7; i++) {
      c.beginPath()
      for (let x = 780; x < 1840; x += 12) c.lineTo(x, 935 + i * 34 + Math.sin(x / 60 + i * 1.7) * 9)
      c.stroke()
    }
    text(c, 'Casa Nila', 80, 100, F(800, 42), '#3c0a1a', 'left', 'expanded')
    ;['Rooms', 'Table', 'Pool'].forEach((s, i) => text(c, s, 1330 + i * 150, 98, F(600, 34), '#3c0a1a'))
    text(c, 'Swim', 72, 480, F(900, 230), '#3c0a1a', 'left', 'expanded')
    text(c, 'before', 72, 690, F(900, 230), '#3c0a1a', 'left', 'expanded')
    text(c, 'lunch.', 72, 900, F(900, 230), '#3c0a1a', 'left', 'expanded')
    rr(c, 80, 980, 330, 92, 46, '#3c0a1a')
    text(c, 'Book a room', 245, 1040, F(700, 36), '#fbe9d2', 'center')
  })

const erp = () =>
  make(1960, 1130, (c, w, h) => {
    c.fillStyle = '#f4f5f7'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#16181c'
    c.fillRect(0, 0, 300, h)
    text(c, 'Forge', 48, 90, F(900, 46), '#fff', 'left', 'expanded')
    ;['Orders', 'Stock', 'Purchase', 'People', 'Ledger', 'Reports'].forEach((s, i) => {
      if (i === 1) rr(c, 24, 168 + i * 78 - 44, 252, 64, 14, '#ff6a2b')
      text(c, s, 48, 168 + i * 78, F(600, 32), i === 1 ? '#fff' : '#9aa1ab')
    })
    text(c, 'Stock', 350, 100, F(800, 56), '#16181c', 'left', 'expanded')
    rr(c, 1640, 50, 270, 70, 35, '#16181c')
    text(c, 'New order', 1775, 97, F(700, 30), '#fff', 'center')
    // output chart
    rr(c, 350, 150, 980, 400, 24, '#fff')
    text(c, 'Units made per day', 390, 210, F(700, 30), '#16181c')
    for (let i = 0; i < 24; i++) {
      const v = 90 + Math.abs(Math.sin(i * 0.71) * 110) + (i % 5) * 14
      rr(c, 392 + i * 38, 510 - v, 24, v, 6, i === 17 ? '#ff6a2b' : '#c9d0da')
    }
    rr(c, 1360, 150, 550, 400, 24, '#16181c')
    text(c, 'Line 2', 1400, 215, F(700, 34), '#fff')
    text(c, 'Running', 1400, 262, F(500, 28), '#8fe08a')
    c.lineWidth = 34
    c.lineCap = 'round'
    c.strokeStyle = '#34383f'
    c.beginPath()
    c.arc(1635, 450, 150, Math.PI, 0)
    c.stroke()
    c.strokeStyle = '#ff6a2b'
    c.beginPath()
    c.arc(1635, 450, 150, Math.PI, Math.PI * 1.78)
    c.stroke()
    text(c, '82%', 1635, 460, F(800, 76), '#fff', 'center', 'expanded')
    // table
    rr(c, 350, 580, 1560, 510, 24, '#fff')
    const cols = [390, 760, 1120, 1370, 1640]
    ;['Part', 'Supplier', 'On hand', 'Reorder at', 'Status'].forEach((s, i) => text(c, s, cols[i], 640, F(600, 26), '#737b87'))
    ;[
      ['Bearing 608', 'Shakti Steel', '4,210', '1,500', 'Fine'],
      ['Rail, 2 m', 'Nandi Metals', '312', '400', 'Order now'],
      ['Chrome ball', 'Orbit & Co', '1,024', '600', 'Fine'],
      ['Pipe, green', 'Kaveri Tubes', '50', '50', 'On the way'],
      ['Gate motor', 'Volt Works', '88', '40', 'Fine'],
    ].forEach((r, j) => {
      const y = 712 + j * 80
      c.fillStyle = '#eceef1'
      c.fillRect(390, y - 52, 1480, 2)
      r.forEach((s, i) => {
        if (i === 4) {
          const [bg, fg] = { Fine: ['#dff3dd', '#1f6b2a'], 'Order now': ['#ffe0d2', '#a33000'], 'On the way': ['#dfe6fb', '#24409a'] }[s]
          rr(c, cols[4] - 6, y - 38, 200, 52, 26, bg)
          text(c, s, cols[4] + 94, y - 2, F(700, 26), fg, 'center')
        } else text(c, s, cols[i], y, F(i ? 500 : 700, 30), '#16181c')
      })
    })
  })

const agent = () =>
  make(1000, 1000, (c, w, h) => {
    c.fillStyle = '#08080c'
    c.fillRect(0, 0, w, h)
  })

export const makeScreens = () => [ios(), android(), web(), erp(), agent()]
