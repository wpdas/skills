import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { chatMood, createMotion, fallsAsleep, gazeTowards, moods, stillFrame } from '../../skills/living-mascot/templates/mascot.js';
import { shader } from '../../skills/living-mascot/templates/shader.js';

const after = (seconds, mood, gaze = { x: 0, y: 0 }, motion = createMotion(() => 0.5)) => {
  let frame;
  for (let at = 0; at < seconds; at += 1 / 60) frame = motion.step(1 / 60, mood, gaze);
  return { motion, frame: { ...frame } };
};

test('the head follows the eyes', () => {
  const early = after(0.15, 'attentive', { x: 1, y: 0.5 }).frame;
  assert.ok(early.lookX > early.yaw / 0.46, 'the eyes are ahead of the head');
  const { frame } = after(1.9, 'attentive', { x: 1, y: 0.5 });
  assert.ok(Math.abs(frame.lookX - 1) < 0.05 && frame.yaw > 0.35 && frame.pitch < 0);
});

test('each mood arrives at its face', () => {
  for (const mood of ['attentive', 'happy', 'thinking', 'asleep']) {
    const { frame } = after(1.9, mood);
    assert.ok(Math.abs(frame.arc - moods[mood].arc) < 0.05 && Math.abs(frame.open - moods[mood].open) < 0.1, mood);
  }
});

test('it blinks, jumps and comes back, and a long wait does not break it', () => {
  const motion = createMotion(() => 0.5);
  const open = Array.from({ length: 180 }, () => motion.step(1 / 60, 'attentive').open);
  assert.ok(Math.min(...open) < 0.4 && open.at(-1) > 0.95);
  motion.jump();
  const lift = Array.from({ length: 72 }, () => motion.step(1 / 60, 'attentive').lift);
  assert.ok(Math.max(...lift) > 6 && Math.abs(lift.at(-1)) < 2);
  for (const value of Object.values(motion.step(90, 'attentive', { x: 1, y: 1 }))) assert.ok(Math.abs(value) < 20);
});

test('up is up, and far away it looks as far as it can', () => {
  const from = { x: 100, y: 100 };
  assert.deepEqual(gazeTowards(from, { x: 900, y: 100 }), { x: 1, y: 0 });
  assert.ok(gazeTowards(from, { x: 100, y: 0 }).y > 0);
  assert.deepEqual(gazeTowards(from, from), { x: 0, y: 0 });
});

test('it falls asleep once the cursor left, or after a while with nothing done, sooner on a phone', () => {
  const awake = { now: 100_000, lastActivity: 99_000, leftAt: null, touch: false };
  assert.equal(fallsAsleep(awake), false);
  assert.equal(fallsAsleep({ ...awake, leftAt: 94_000 }), true);
  assert.equal(fallsAsleep({ ...awake, lastActivity: 75_000 }), false);
  assert.equal(fallsAsleep({ ...awake, lastActivity: 75_000, touch: true }), true);
});

test('it thinks, talks for a while once the answer came, and does not talk when it failed', async () => {
  const seen = [];
  const tell = chatMood(mood => seen.push(mood), 20);
  tell({ isOpen: true, status: 'idle' });
  tell({ isOpen: true, status: 'waiting' });
  tell({ isOpen: true, status: 'answered' });
  await new Promise(resolve => setTimeout(resolve, 60));
  tell({ isOpen: true, status: 'waiting' });
  tell({ isOpen: true, status: 'idle' });
  tell({ isOpen: false, status: 'idle' });
  assert.deepEqual(seen, ['happy', 'thinking', 'talking', 'happy', 'thinking', 'happy', 'attentive']);
});

test('the shader takes the uniforms the renderer gives', () => {
  const declared = [...shader.matchAll(/^uniform \w+ ([^;]+);/gm)].flatMap(([, names]) => names.split(',').map(name => name.trim())).sort();
  const source = fs.readFileSync(new URL('../../skills/living-mascot/templates/mascot.js', import.meta.url), 'utf8');
  assert.deepEqual(declared, [...new Set(source.match(/\bu[A-Z]\w*/g))].sort());
  assert.equal(stillFrame().time, 3);
});
