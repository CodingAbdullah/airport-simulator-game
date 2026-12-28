/** Easy-going background music, composed here and synthesised live, so there are no audio files to load. */
export type Note = { voice: 'pad' | 'bass' | 'keys' | 'brush'; midi: number; beats: number; vol: number }

const BPM = 92
/** Root and chord tones for each bar, as MIDI notes. */
const BARS: [number, number[]][] = [
  [36, [60, 64, 67, 71]], [45, [60, 64, 67, 69]], [38, [60, 62, 65, 69]], [43, [59, 62, 65, 69]],
  [40, [59, 62, 64, 67]], [45, [60, 64, 67, 69]], [41, [60, 64, 65, 69]], [43, [59, 62, 65, 67]],
]
/** Two answering phrases on the keys: chord tone for each half beat, or -1 for a rest. */
const PHRASES = [[2, -1, 3, 2, -1, 1, -1, -1], [0, -1, 1, 2, -1, 3, -1, 2], [3, -1, -1, 2, 1, -1, 0, -1], [1, 2, -1, 3, -1, -1, 2, -1]]
/** Half beats before the tune repeats. */
export const LOOP = BARS.length * 8 * 4

/** Everything that starts on one half beat. */
export function notesAt(step: number): Note[] {
  const at = step % LOOP, half = at % 8, bar = Math.floor(at / 8), round = Math.floor(bar / BARS.length), [root, chord] = BARS[bar % BARS.length], out: Note[] = []
  if (half === 0) for (const midi of chord) out.push({ voice: 'pad', midi: midi - 12, beats: 4, vol: 0.05 })
  if (half === 0 || half === 5) out.push({ voice: 'bass', midi: half ? root + 7 : root, beats: half ? 1 : 2, vol: 0.2 })
  // the third time round the keys drop out for four bars, so the loop has room to breathe
  const tone = round === 2 && bar % BARS.length < 4 ? -1 : PHRASES[(bar + round) % PHRASES.length][half]
  if (tone >= 0) out.push({ voice: 'keys', midi: chord[tone] + (round % 2 ? 12 : 0), beats: 1.5, vol: half % 4 ? 0.06 : 0.085 })
  if (half % 4 === 2) out.push({ voice: 'brush', midi: 0, beats: 0.2, vol: 0.03 })
  return out
}
export const pitch = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

class Music {
  on = true; volume = 0.5
  private ac: AudioContext | null = null; private bus: GainNode | null = null; private hush: AudioBuffer | null = null; private step = 0; private next = 0
  /** Called every frame. Notes are queued a little ahead, so a slow frame does not break the rhythm. */
  tick(ac: AudioContext | null) {
    if (!ac || ac.state !== 'running') return
    if (this.ac !== ac) {
      this.ac = ac; this.bus = ac.createGain(); this.bus.gain.value = 0; this.bus.connect(ac.destination)
      this.hush = ac.createBuffer(1, ac.sampleRate / 4, ac.sampleRate); const d = this.hush.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    }
    const now = ac.currentTime; this.bus!.gain.setTargetAtTime(this.on ? this.volume : 0, now, 0.2)
    if (!this.on) return
    if (this.next < now) this.next = now + 0.05
    while (this.next < now + 0.6) { for (const n of notesAt(this.step)) this.sound(n, this.next); this.step = (this.step + 1) % LOOP; this.next += 30 / BPM }
  }
  private sound(n: Note, t: number) {
    const ac = this.ac!, len = (n.beats * 60) / BPM, g = ac.createGain(), f = ac.createBiquadFilter(); f.connect(g).connect(this.bus!)
    const soft = n.voice === 'pad' ? 0.5 : 0.008
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(n.vol, t + soft); g.gain.setTargetAtTime(0.0001, t + (n.voice === 'pad' ? len * 0.8 : soft), n.voice === 'pad' ? 0.4 : len / 3)
    const end = t + len + 1.2
    if (n.voice === 'brush') { const b = ac.createBufferSource(); b.buffer = this.hush; f.type = 'highpass'; f.frequency.value = 6000; b.connect(f); b.start(t); b.onended = () => g.disconnect(); return }
    f.type = 'lowpass'; f.frequency.value = n.voice === 'keys' ? 2400 : n.voice === 'pad' ? 900 : 500
    const o = ac.createOscillator(); o.type = n.voice === 'bass' ? 'sine' : 'triangle'; o.frequency.value = pitch(n.midi); o.connect(f); o.start(t); o.stop(end); o.onended = () => g.disconnect()
  }
}
export const music = new Music()
