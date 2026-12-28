import test from 'node:test'
import assert from 'node:assert/strict'
import { LOOP, notesAt, pitch } from '../game/music.ts'

test('the music repeats cleanly, has bass in every bar and stays in a comfortable range', () => {
  for (let s = 0; s < LOOP; s++) {
    const l = notesAt(s); assert.deepEqual(l, notesAt(s + LOOP))
    if (s % 8 === 0) assert.ok(l.some((n) => n.voice === 'bass') && l.filter((n) => n.voice === 'pad').length === 4)
    for (const n of l) if (n.voice !== 'brush') assert.ok(pitch(n.midi) > 60 && pitch(n.midi) < 1100, `${n.voice} ${n.midi}`)
    assert.ok(l.reduce((a, n) => a + n.vol, 0) < 0.6)
  }
})
