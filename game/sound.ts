/** Small synthesised cues. Needs a tap or key press before a browser will play them. */
class Cues {
  mute = false; ac: AudioContext | null = null; private last = 0
  wake = () => { try { this.ac ??= new AudioContext(); void this.ac.resume() } catch {} }
  private tone(f: number, at: number, len: number, vol: number, type: OscillatorType = 'sine') { const a = this.ac!, o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(a.destination); o.start(t); o.stop(t + len) }
  play = (s: 'warn' | 'crash' | 'good' | 'call') => {
    if (this.mute || !this.ac) return; const now = this.ac.currentTime
    if (s === 'call') { if (now - this.last < 0.5) return; this.last = now; this.tone(1250, 0, 0.04, 0.012, 'square') }
    if (s === 'good') { this.tone(660, 0, 0.1, 0.04); this.tone(990, 0.09, 0.16, 0.04) }
    if (s === 'warn') { this.tone(880, 0, 0.12, 0.05, 'square'); this.tone(700, 0.14, 0.18, 0.05, 'square') }
    if (s === 'crash') { const a = this.ac, n = a.sampleRate * 1.3, b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (n / 6)); const q = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); f.type = 'lowpass'; f.frequency.value = 520; g.gain.value = 0.55; q.buffer = b; q.connect(f).connect(g).connect(a.destination); q.start() }
  }
}
export const sound = new Cues()
