// Every room has its own colours. fog = sky + horizon, body = the big object, metal = rails and trim.
import { Color } from 'three'
import { steps, SHAPES, BOARDS } from './path.js'

const th = (o) => ({ ...o, fog: new Color(o.fog), floor: new Color(o.floor), body: new Color(o.body), metal: new Color(o.metal), key: new Color(o.key || '#fff4e6') })
// The menu is always a dark lacquer strip in the room's own colour, with light words
const strip = (t) => {
  const dark = new Color(t.ink).getHSL({}).l < 0.5
  t.bar = dark ? t.ink : '#' + t.fog.clone().multiplyScalar(0.3).getHexString()
  t.onBar = dark ? '#' + t.fog.clone().lerp(new Color('#fff'), 0.45).getHexString() : t.ink
}
export const T_ = {
  open: th({ fog: '#d23c08', floor: '#dd4a12', body: '#fff0da', metal: '#ffe9dc', ink: '#2b0903', near: 36, far: 76, light: 1.05, env: 0.6 }),
  ios: th({ fog: '#a9d3f5', floor: '#b9dcf7', body: '#dfe6ee', metal: '#ffffff', ink: '#071c2e', near: 26, far: 58, light: 0.95, env: 0.9, key: '#ffffff' }),
  android: th({ fog: '#8fce2a', floor: '#9bd838', body: '#1c2413', metal: '#f4ffe0', ink: '#122000', near: 26, far: 58, light: 1, env: 0.85 }),
  web: th({ fog: '#f2447f', floor: '#f8558c', body: '#f6dfe7', metal: '#ffe3ec', ink: '#300012', near: 26, far: 58, light: 1, env: 0.8 }),
  erp: th({ fog: '#1f2226', floor: '#2b2f34', body: '#3d434a', metal: '#dfe6ee', ink: '#fff', near: 26, far: 58, light: 1.15, env: 0.7 }),
  agent: th({ fog: '#e9e9ee', floor: '#f1f1f5', body: '#111114', metal: '#ffffff', ink: '#0c0c10', near: 26, far: 60, light: 0.9, env: 0.95, key: '#ffffff' }),
  money: th({ fog: '#05402c', floor: '#0a5a3f', body: '#0f7a55', metal: '#ffc65c', ink: '#f2fff7', near: 24, far: 54, light: 1.25, env: 0.8, key: '#ffedc8' }),
  mind: th({ fog: '#1523c9', floor: '#1e2ee0', body: '#eef0ff', metal: '#dfe3ff', ink: '#fff', near: 26, far: 60, light: 1.05, env: 0.9, key: '#ffffff' }),
  switchlink: th({ fog: '#17100a', floor: '#2b1e13', body: '#3a291a', metal: '#e3bd84', ink: '#fff6e8', near: 24, far: 54, light: 1.35, env: 0.6, key: '#ffdca8' }),
  biotradx: th({ fog: '#0c6a39', floor: '#128049', body: '#dff2e7', metal: '#eafff2', ink: '#fff', near: 24, far: 54, light: 1, env: 0.8 }),
  medhly: th({ fog: '#b9c6f4', floor: '#c8d3f8', body: '#1d3fc4', metal: '#ffffff', ink: '#0b1542', near: 24, far: 54, light: 0.95, env: 0.9, key: '#ffffff' }),
  knorbay: th({ fog: '#a3040f', floor: '#bd0815', body: '#6d0109', metal: '#ffd6d2', ink: '#fff', near: 24, far: 54, light: 1.1, env: 0.75 }),
  end: th({ fog: '#f7a600', floor: '#f09a00', body: '#1a0f05', metal: '#fff6dd', ink: '#1a0f05', near: 30, far: 66, light: 0.72, env: 0.95 }),
}
Object.values(T_).forEach(strip)
T_.open.onBar = '#ffdcb0'
const FORMS = [T_.ios, T_.android, T_.web, T_.erp, T_.agent]
const SITES = [T_.switchlink, T_.biotradx, T_.medhly, T_.knorbay]
const first = [T_.open, T_.ios, T_.switchlink, T_.mind, T_.money, T_.end]
const last = [T_.open, T_.agent, T_.knorbay, T_.mind, T_.money, T_.end]
const pair = (list, v) => {
  const i = Math.min(Math.floor(v), list.length - 1)
  return [list[i], list[Math.min(i + 1, list.length - 1)], v - i]
}
/** Returns [from, to, blend] */
export function themeAt(T) {
  const room = Math.min(Math.floor(T), 5)
  const p = T - room
  if (p > 0.8 && room < 5) return [last[room], first[room + 1], Math.min(Math.max((p - 0.83) / 0.13, 0), 1)]
  if (room === 1) return pair(FORMS, steps(p / 0.8, SHAPES))
  if (room === 2) return pair(SITES, steps(p / 0.8, BOARDS))
  return [last[room], last[room], 0]
}
