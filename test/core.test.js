'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {execFileSync, spawnSync} = require('node:child_process');
const {analyze, parse, csv} = require('../src/core');
const generate = require('../src/demo');
const config = {path_mm: 100, angle_deg: 45, zero_count: 80, floor_ns: 5};
const example = fs.readFileSync('examples/demo.csv', 'utf8');
const plain = {path_mm: 100, angle_deg: 0};
function constant(up, down, n = 10) {
  return 'time_s,up_us,down_us\n' + Array.from({length: n}, (_, i) => [i, up, down].join(',')).join('\n');
}
function close(actual, expected, tol = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= tol, actual + ' ≠ ' + expected);
}

test('example is generated from the published seed', () => {
  assert.equal(generate().text, example.replace(/\r\n/g, '\n'));
});
test('independent reciprocal-time check for 0.1 m and 400/250 µs', () => {
  close(analyze(constant(400, 250), plain).summary.mean_m_s, 75);
});
test('swapping transducers reverses sign', () => {
  close(analyze(constant(250, 400), plain).summary.mean_m_s, -75);
});
test('60 degree projection doubles inferred axial velocity', () => {
  close(analyze(constant(400, 250), {...plain, angle_deg: 60}).summary.mean_m_s, 150);
});
test('symmetric offset on still gas is removed', () => {
  const {summary} = analyze(constant(300.01, 299.99), {...plain, zero_count: 4});
  close(summary.bias_ns, 20);
  close(summary.mean_m_s, 0);
  assert.equal(summary.used, 6);
});
test('recover the simulated offset and all injected spikes', () => {
  const r = analyze(example, config);
  close(r.summary.bias_ns, 12, .01);
  assert.deepEqual(r.samples.flatMap((s, i) => s.flagged ? [i] : []), [194, 271, 470, 483]);
  assert.equal(r.summary.used, 516);
  const truth = generate().truth;
  const sum = r.samples.reduce((acc, s, i) =>
    s.baseline || s.flagged ? acc : acc + (s.velocity_m_s - truth[i]) ** 2, 0);
  assert.ok(Math.sqrt(sum / r.summary.used) < .0006);
});
test('isolated baseline spike stays in export but leaves statistics', () => {
  const text = constant(300, 300).replace('2,300,300', '2,304,300');
  const r = analyze(text, {...plain, zero_count: 4});
  assert.equal(r.summary.baseline_used, 3);
  assert.equal(r.summary.flagged, 1);
  assert.equal(r.summary.used, 6);
  assert.match(csv(r), /2,304,300,4000,.*true,true\n/);
  assert.equal(csv(r).trim().split('\n').length, 11);
  assert.throws(() => analyze(text, {...plain, zero_count: 3}), /Insufficient/);
});
test('flagged final measurement cannot silently produce an empty mean', () => {
  const text = constant(300, 300).replace('9,300,300', '9,301,300');
  assert.throws(() => analyze(text, {...plain, zero_count: 9}), /No usable/);
});
test('reject nonpositive corrected times', () => {
  const text = constant(3, 1).replace('9,3,1', '9,0.5,1');
  assert.throws(() => analyze(text, {...plain, zero_count: 4}), /Invalid corrected/);
});
test('BOM, reordered columns, decimals and CRLF', () => {
  const text = '\uFEFFdown_us, up_us,time_s\r\n' + [0, 1, 2, 3, 4].map(i => '2.5e2,400,' + i).join('\r\n');
  close(analyze(text, plain).summary.mean_m_s, 75);
});
test('reject bad headers, short files and malformed numeric fields', () => {
  assert.throws(() => parse('t,u,d\n'), /Expected/);
  assert.throws(() => parse(constant(1, 1, 4)), /Rows/);
  for (const v of ['', 'NaN', '1e399', '100us', '0xA', '-1', '0', '1,2', '=1']) {
    assert.throws(() => parse(constant(v, 1)), /Invalid row/);
  }
});
test('duplicate or reversed timestamps are rejected', () => {
  for (const t of [1, 0]) assert.throws(() => parse(constant(1, 1).replace('2,1,1', t + ',1,1')), /order/);
});
test('parameters cannot create singular geometry or invalid calibration windows', () => {
  for (const bad of [{angle_deg: 90}, {angle_deg: -1}, {path_mm: 0}, {path_mm: Infinity},
    {floor_ns: 0}, {zero_count: 2}, {zero_count: 10}, {zero_count: 3.5}]) {
    assert.throws(() => analyze(constant(1, 1), {...plain, ...bad}));
  }
});
test('CLI summary and row export agree with the library', () => {
  const args = ['cli.js', 'examples/demo.csv', '100', '45', '80', '5'];
  const r = analyze(example, config);
  assert.deepEqual(JSON.parse(execFileSync(process.execPath, args)).summary, r.summary);
  assert.equal(execFileSync(process.execPath, [...args, '--csv'], {encoding: 'utf8'}), csv(r));
});
test('CLI errors use stderr and set a nonzero exit code', () => {
  const r = spawnSync(process.execPath, ['cli.js', 'examples/demo.csv', '1', '90']);
  assert.equal(r.status, 1);
  assert.equal(r.stdout.length, 0);
  assert.match(r.stderr.toString(), /Require/);
});
