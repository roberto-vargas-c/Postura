// Run with: node --test test/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReport, toPixels, checkPose, sagittalMetrics, LM } from '../metrics.js';
import { exampleViews } from '../example.js';

const W = 900, H = 1200;
const px = (v) => toPixels(v, W, H);
const mirror = (lms) => lms.map((l) => ({ ...l, x: 1 - l.x }));

test('example views pass the photo checks', () => {
  const v = exampleViews();
  for (const k of ['front', 'side', 'back']) assert.deepEqual(checkPose(v[k], k).issues, [], k);
});

test('example report has six regions and a score in range', () => {
  const v = exampleViews();
  const r = buildReport({ front: px(v.front), side: px(v.side), back: px(v.back) }, 175);
  assert.equal(r.regions.length, 6);
  assert.ok(r.overall >= 0 && r.overall <= 100);
});

test('side metrics do not depend on which way the person faces', () => {
  const s = exampleViews().side;
  const a = sagittalMetrics(px(s), 175).metrics, b = sagittalMetrics(px(mirror(s)), 175).metrics;
  for (const m of a) {
    const n = b.find((x) => x.key === m.key);
    assert.ok(Math.abs(m.value - n.value) < 0.15, `${m.key}: ${m.value} vs ${n.value}`);
  }
});

test('a turned head does not flip the side-view facing', () => {
  const s = exampleViews().side.map((l) => ({ ...l }));
  const base = sagittalMetrics(px(s), 175).metrics.find((m) => m.key === 'forwardHead').value;
  s[LM.nose] = { ...s[LM.nose], x: s[LM.lEar].x - 0.01 }; // nose just behind the ear: head turned away
  const turned = sagittalMetrics(px(s), 175).metrics.find((m) => m.key === 'forwardHead').value;
  assert.ok(Math.sign(turned) === Math.sign(base), `${base} vs ${turned}`);
});

test('photo checks catch framing and stance problems', () => {
  const f = exampleViews().front.map((l) => ({ ...l }));
  assert.match(checkPose(null, 'front').issues[0], /No person/);
  const wide = f.map((l) => ({ ...l }));
  wide[LM.lAnkle].x += 0.12; wide[LM.rAnkle].x -= 0.12;
  assert.ok(checkPose(wide, 'front').issues.some((i) => /wide apart/.test(i)));
  const arms = f.map((l) => ({ ...l }));
  arms[LM.lWrist].y = 0.1;
  assert.ok(checkPose(arms, 'front').issues.some((i) => /arms hang/.test(i)));
});
