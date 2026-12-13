// Shared by the offline page and Node. All public units are in the field names.
(function (root) {
  'use strict';
  const limit = 100000;
  const columns = ['time_s', 'up_us', 'down_us'];
  const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

  function parse(text) {
    const lines = text.trim().split(/\r\n?|\n/);
    const header = lines.shift().split(',').map(s => s.trim());
    const order = columns.map(name => header.indexOf(name));
    if (header.length !== 3 || order.includes(-1)) {
      throw Error('需要三列表头 / Expected time_s,up_us,down_us');
    }
    if (lines.length < 5 || lines.length > limit) throw Error('数据行数 / Rows: 5–100000');
    let last = -Infinity;
    return lines.map((line, i) => {
      const fields = line.split(',').map(s => s.trim());
      const [time_s, up_us, down_us] = order.map(j => decimal.test(fields[j]) ? Number(fields[j]) : NaN);
      if (fields.length !== 3 || ![time_s, up_us, down_us].every(Number.isFinite)
          || time_s < 0 || time_s <= last || up_us <= 0 || down_us <= 0) {
        throw Error('第 ' + (i + 2) + ' 行数据或时间顺序无效 / Invalid row or time order');
      }
      last = time_s;
      return {time_s, up_us, down_us};
    });
  }

  function median(values) {
    const sorted = values.slice().sort((a, b) => a - b);
    const i = sorted.length >> 1;
    return sorted.length % 2 ? sorted[i] : (sorted[i - 1] + sorted[i]) / 2;
  }

  function analyze(text, config) {
    const {path_mm, angle_deg, zero_count = 0, floor_ns = 2} = config;
    if (![path_mm, angle_deg, zero_count, floor_ns].every(Number.isFinite)
        || path_mm <= 0 || angle_deg < 0 || angle_deg >= 90 || floor_ns <= 0) {
      throw Error('检查声程、夹角和阈值 / Require L > 0, 0 ≤ θ < 90°, floor > 0');
    }
    const input = parse(text);
    if (!Number.isInteger(zero_count) || (zero_count !== 0 && zero_count < 3)
        || zero_count >= input.length) throw Error('零流点数应为 0 或 3 至 N−1 / Invalid zero_count');
    const raw = input.map(r => (r.up_us - r.down_us) * 1000);
    // A centered Hampel identifier. Flag samples without overwriting measurements.
    const flags = raw.map((x, i) => {
      const w = raw.slice(Math.max(0, i - 5), i + 6);
      const mid = median(w);
      const mad = median(w.map(y => Math.abs(y - mid)));
      return Math.abs(x - mid) > Math.max(floor_ns, 3 * 1.4826 * mad);
    });
    const ref = raw.slice(0, zero_count).filter((_, i) => !flags[i]);
    if (zero_count && ref.length < 3) throw Error('可用零流点不足 3 个 / Insufficient baseline');
    const bias_ns = zero_count ? median(ref) : 0;
    const scale = path_mm * 500 / Math.cos(angle_deg * Math.PI / 180);
    const samples = input.map((r, i) => {
      const up = r.up_us - bias_ns / 2000;
      const down = r.down_us + bias_ns / 2000;
      const delta_ns = raw[i] - bias_ns;
      const velocity_m_s = scale * (delta_ns / 1000) / (up * down);
      if (up <= 0 || down <= 0 || ![delta_ns, velocity_m_s, up * down].every(Number.isFinite)) {
        throw Error('第 ' + (i + 2) + ' 行校正超出范围 / Invalid corrected time or velocity');
      }
      return {...r, delta_ns, velocity_m_s, baseline: i < zero_count, flagged: flags[i]};
    });
    const good = samples.filter(s => !s.baseline && !s.flagged);
    if (!good.length) throw Error('无有效测量点 / No usable measurements');
    const velocities = good.map(s => s.velocity_m_s);
    const mean = velocities.reduce((sum, v, i) => sum + (v - sum) / (i + 1), 0);
    const std = Math.sqrt(velocities.reduce((sum, v) => sum + (v - mean) ** 2, 0) / good.length);
    if (![mean, std].every(Number.isFinite)) throw Error('统计超出范围 / Summary overflow');
    return {
      config: {path_mm, angle_deg, zero_count, floor_ns},
      summary: {total: samples.length, flagged: flags.filter(Boolean).length,
        baseline_used: ref.length, used: good.length, bias_ns, mean_m_s: mean, std_m_s: std},
      samples
    };
  }

  function csv(result) {
    const keys = [...columns, 'delta_ns', 'velocity_m_s', 'baseline', 'flagged'];
    return [keys.join(','), ...result.samples.map(row => keys.map(k => row[k]).join(','))].join('\n') + '\n';
  }

  const api = {parse, analyze, csv};
  if (typeof module !== 'undefined') module.exports = api;
  else root.ToFBench = api;
})(globalThis);
