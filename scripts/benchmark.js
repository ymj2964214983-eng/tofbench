'use strict';
const {analyze} = require('../src/core');
const {text, truth} = require('../src/demo')();
const result = analyze(text, {path_mm: 100, angle_deg: 45, zero_count: 80, floor_ns: 5});
let squared = 0;
const flagged = [];
result.samples.forEach((sample, i) => {
  if (sample.flagged) flagged.push(i);
  else if (!sample.baseline) squared += (sample.velocity_m_s - truth[i]) ** 2;
});
console.log(JSON.stringify({
  dataset: 'synthetic, seed 42', ...result.summary,
  flagged_indices: flagged, rmse_m_s: Math.sqrt(squared / result.summary.used)
}, null, 2));
