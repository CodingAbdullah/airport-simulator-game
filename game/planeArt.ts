import { LIVERY, TYPES } from '../lib/fleet'

/** Paints one aircraft, seen from directly above with its nose to the right, at `s` pixels per metre. */
export function paintPlane(airline: string, type: string, s: number): HTMLCanvasElement {
  const t = TYPES[type], l = LIVERY[airline], pad = 3
  const c = document.createElement('canvas')
  c.width = Math.ceil((t.len + pad * 2) * s); c.height = Math.ceil((t.span + pad * 2) * s)
  const g = c.getContext('2d')!
  g.scale(s, s); g.translate(pad, pad + t.span / 2)
  const L = t.len, H = t.span / 2, r = t.body / 2, path = (p: number[][]) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath() }
  const wingX = L * (t.engines[0] === -1 ? 0.5 : 0.6), rootC = L * (t.prop ? 0.1 : 0.2), tipC = rootC * (t.prop ? 0.6 : 0.24), back = H * t.sweep
  const wing = l.wing ?? '#c3c9cd'
  const wings = () => {
    for (const k of [-1, 1]) {
      const grad = g.createLinearGradient(wingX, 0, wingX - rootC - back, 0)
      grad.addColorStop(0, '#eef1f2'); grad.addColorStop(0.16, wing); grad.addColorStop(1, '#9aa2a8')
      g.fillStyle = l.wing ?? grad
      path([[wingX, 0], [wingX - back, k * H], [wingX - back - tipC, k * H], [wingX - rootC * 1.02 - back * (t.prop ? 0 : 0.34), k * H * 0.36], [wingX - rootC * 1.12, 0]]); g.fill()
      g.strokeStyle = '#6d767c'; g.lineWidth = 0.14; g.stroke()
      // flap and aileron hinge lines
      g.lineWidth = 0.18; g.strokeStyle = '#7e878d'; g.beginPath(); g.moveTo(wingX - rootC * 0.82, k * r); g.lineTo(wingX - rootC * 0.78 - back * 0.36, k * H * 0.37); g.lineTo(wingX - back - tipC * 0.62, k * H * 0.96); g.stroke()
      g.fillStyle = l.tail; path([[wingX - back + 0.05, k * H * 0.985], [wingX - back - tipC - 0.4, k * H], [wingX - back - tipC, k * H * 0.965]]); g.fill()
    }
  }
  const engines = () => {
    for (const e of t.engines) for (const k of e === 0 ? [1] : [-1, 1]) {
      const y = e === -1 ? k * (r + t.eng * 0.62) : k * e * H, len = t.eng * (t.prop ? 2.7 : 1.75)
      const front = e === -1 ? L * 0.27 : e === 0 ? L : wingX - Math.abs(y) * t.sweep + len * (t.prop ? 0.75 : 0.72)
      g.fillStyle = l.engine; g.strokeStyle = '#59626a'; g.lineWidth = 0.14
      if (e !== 0) { g.beginPath(); g.roundRect(front - len, y - t.eng / 2, len, t.eng, t.eng * 0.34); g.fill(); g.stroke(); g.fillStyle = '#39424a'; g.fillRect(front - 0.35, y - t.eng * 0.42, 0.35, t.eng * 0.84); g.fillStyle = '#7d858b'; g.fillRect(front - len, y - t.eng * 0.28, len * 0.14, t.eng * 0.56) }
      if (t.prop) { const R = t.len > 20 ? 2.05 : 1.3; g.fillStyle = '#2b343a40'; g.beginPath(); g.ellipse(front + 0.2, y, 0.34, R, 0, 0, 7); g.fill(); g.strokeStyle = '#2b343a'; g.lineWidth = 0.24; g.beginPath(); g.moveTo(front + 0.2, y - R); g.lineTo(front + 0.2, y + R); g.stroke() }
    }
  }
  const fuselage = () => {
    const nose = L - r * 2.6
    g.beginPath(); g.moveTo(nose, -r); g.bezierCurveTo(L - r * 0.9, -r, L, -r * 0.5, L, 0); g.bezierCurveTo(L, r * 0.5, L - r * 0.9, r, nose, r)
    g.lineTo(L * 0.27, r); g.quadraticCurveTo(L * 0.1, r * 0.8, 0.3, r * 0.16); g.lineTo(0.3, -r * 0.16); g.quadraticCurveTo(L * 0.1, -r * 0.8, L * 0.27, -r); g.closePath()
    g.save(); g.fillStyle = l.body; g.fill(); g.strokeStyle = '#4d565d'; g.lineWidth = 0.16; g.stroke(); g.clip()
    if (l.rear) { g.fillStyle = l.rear; path([[0, -r], [L * 0.3, -r], [L * 0.2, r], [0, r]]); g.fill() }
    const sh = g.createLinearGradient(0, -r, 0, r); sh.addColorStop(0, '#1f2a3355'); sh.addColorStop(0.3, '#ffffff00'); sh.addColorStop(0.5, '#ffffff66'); sh.addColorStop(0.72, '#ffffff00'); sh.addColorStop(1, '#1f2a3366')
    g.fillStyle = sh; g.fillRect(0, -r, L, r * 2); g.restore()
    // cockpit glass
    g.fillStyle = '#1b252c'; g.beginPath(); g.moveTo(L - r * 1.02, -r * 0.62); g.quadraticCurveTo(L - r * 0.5, 0, L - r * 1.02, r * 0.62); g.lineTo(L - r * 1.42, r * 0.7); g.quadraticCurveTo(L - r * 0.98, 0, L - r * 1.42, -r * 0.7); g.fill()
    if (t.hump) { g.strokeStyle = '#8d969c'; g.lineWidth = 0.2; g.beginPath(); g.ellipse(L * 0.84, 0, L * 0.12, r * 0.56, 0, 0, 7); g.stroke() }
    g.fillStyle = l.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = r * 1.15; g.font = `800 ${fs}px Arial, sans-serif`
    const max = L * 0.26, w = g.measureText(l.label).width; if (w > max) { fs *= max / w; g.font = `800 ${fs}px Arial, sans-serif` }
    g.fillText(l.label, L * 0.755, 0.05)
  }
  const tail = () => {
    const h = H * (t.prop ? 0.4 : 0.36), cx = L * (type === 'CRJ9' || type === 'Q400' || type === 'C17' ? 0.03 : 0.105), rc = L * 0.085
    for (const k of [-1, 1]) { g.fillStyle = l.wing ?? '#cdd3d6'; g.strokeStyle = '#6d767c'; g.lineWidth = 0.14; path([[cx + rc, 0], [cx + rc - h * t.sweep * 1.1, k * h], [cx - h * t.sweep * 1.1 + rc * 0.52, k * h], [cx - rc * 0.1, 0]]); g.fill(); g.stroke() }
    g.fillStyle = l.tail; g.strokeStyle = '#2a323888'; g.lineWidth = 0.12; path([[L * 0.2, 0], [L * 0.1, r * 0.16], [L * 0.005, r * 0.14], [L * 0.005, -r * 0.14], [L * 0.1, -r * 0.16]]); g.fill(); g.stroke()
  }
  if (t.high) { engines(); fuselage(); wings(); if (type === 'C130J' || type === 'Q400') { engines() } } else { wings(); engines(); fuselage() }
  tail()
  return c
}
