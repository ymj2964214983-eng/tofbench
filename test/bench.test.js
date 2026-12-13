'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {analyze, csv} = require('../src/core');
const trace = fs.readFileSync('examples/return-to-zero.csv', 'utf8');
const config = {path_mm: 100, angle_deg: 45, zero_count: 12, floor_ns: 5};
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' vs ' + b);
function blockMedians(result) {
  // Read the exported D column in the same groups as the spreadsheet exercise.
  const rows = csv(result).trim().split('\n').slice(1);
  return [0, 12, 24].map(start => {
    const d = rows.slice(start, start + 12).map(r => Number(r.split(',')[3])).sort((a, b) => a - b);
    return (d[5] + d[6]) / 2;
  });
}

test('return check uses a separate final still segment', () => {
  const r = analyze(trace, config);
  blockMedians(r).forEach((v, i) => close(v, [0, 1200, 4][i]));
  close(r.summary.bias_ns, 12);
  assert.equal(r.summary.flagged, 0);
  assert.equal(r.summary.baseline_used, 12);
  assert.equal(r.summary.used, 24);
  const s = r.samples[24];
  assert.equal(s.time_s, 24);
  assert.equal(s.baseline, false);
  close(s.delta_ns, 4);
  const expected = 0.1 / Math.SQRT2 * (1 / 0.000291548 - 1 / 0.000291552);
  close(s.velocity_m_s, expected);
});

test('disabling calibration keeps all three raw offsets', () => {
  const r = analyze(trace, {...config, zero_count: 0});
  assert.equal(r.summary.used, 36);
  blockMedians(r).forEach((v, i) => close(v, [12, 1212, 16][i]));
});

test('reversing the time channels reverses the offset and residual', () => {
  const swapped = trace.trim().split('\n').map((line, i) => {
    if (!i) return line;
    const [t, up, down] = line.trim().split(',');
    return [t, down, up].join(',');
  }).join('\n');
  const r = analyze(swapped, config);
  close(r.summary.bias_ns, -12);
  close(blockMedians(r)[2], -4);
});

test('the anomaly floor does not erase a persistent residual', () => {
  const r = analyze(trace, {...config, floor_ns: 10});
  assert.equal(r.summary.flagged, 0);
  close(blockMedians(r)[2], 4);
});

test('the five-row example in the Chinese README is directly usable', () => {
  const readme = fs.readFileSync('README.md', 'utf8');
  const text = readme.split('```csv')[1].split('```')[0];
  const r = analyze(text, {...config, zero_count: 3});
  assert.equal(r.summary.used, 2);
  close(r.summary.bias_ns, 12);
  close(r.summary.mean_m_s, 0);
  close(r.summary.std_m_s, 0);
});
