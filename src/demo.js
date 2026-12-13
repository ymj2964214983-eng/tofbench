// Deterministic forward model. The estimator receives only the three CSV columns.
(function (root) {
  'use strict';
  function generate() {
    let seed = 42;
    function noise() {
      seed = (1664525 * seed + 1013904223) >>> 0;
      return seed / 4294967296 - 0.5;
    }
    const lines = ['time_s,up_us,down_us'];
    const truth = [];
    for (let i = 0; i < 600; i++) {
      const t = i / 10;
      const v = t < 8 ? 0 : t < 16 ? (t - 8) * 0.25 : t < 32 ? 2 :
        t < 44 ? 2 - (t - 32) * 0.25 : t < 52 ? -1 : (t - 60) / 8;
      const c = 343 + t / 60;
      const projected = v * Math.SQRT1_2;
      const spike = i === 194 || i === 483 ? 450 : i === 271 || i === 470 ? -380 : 0;
      const up = 100000 / (c - projected) + (6 + noise() * 1.6 + spike) / 1000;
      const down = 100000 / (c + projected) + (-6 + noise() * 1.6) / 1000;
      lines.push([t.toFixed(1), up.toFixed(7), down.toFixed(7)].join(','));
      truth.push(v);
    }
    return {text: lines.join('\n') + '\n', truth};
  }
  if (typeof module !== 'undefined') module.exports = generate;
  else root.generateDemo = generate;
})(globalThis);
