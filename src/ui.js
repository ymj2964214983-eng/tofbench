'use strict';
const byId = id => document.getElementById(id);
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
let source, result, index = -1, key = 'velocity_m_s';
let fileRequest = 0;
const left = 65, right = 15;
const format = v => Math.abs(v) >= 1e4 || (v !== 0 && Math.abs(v) < 0.001)
  ? v.toExponential(2) : v.toFixed(3);

function draw() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = w * ratio;
  canvas.height = h * ratio;
  ctx.scale(ratio, ratio);
  if (!result) return;
  const {samples, config} = result;
  const first = samples[0].time_s, span = samples.at(-1).time_s - first;
  const width = w - left - right, height = h - 62;
  const x = s => left + (s.time_s - first) / span * width;
  let low = 0, high = 0;
  for (const sample of samples) {
    low = Math.min(low, sample[key]);
    high = Math.max(high, sample[key]);
  }
  const padding = (high - low || 1) * .1;
  high += padding;
  low -= padding;
  const y = s => 24 + (high - s[key]) / (high - low) * height;
  function line(x1, y1, x2, y2, color) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.fillStyle = '#244752';
  if (config.zero_count) ctx.fillRect(left, 24, x(samples[config.zero_count]) - left, height);
  ctx.font = '12px Consolas, monospace';
  ctx.fillStyle = '#b2cbd1';
  ctx.fillText(key === 'velocity_m_s' ? 'm/s' : 'ns', 3, 12);
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
    const py = 24 + i * height / 4;
    line(left, py, w - right, py, '#34525c');
    ctx.fillText(format(high - (high - low) * i / 4), left - 9, py + 4, left - 11);
  }
  line(left, y({[key]: 0}), w - right, y({[key]: 0}), '#63858c');
  const ticks = w < 500 ? 3 : 6;
  ctx.textAlign = 'center';
  for (let i = 0; i <= ticks; i++) {
    const t = first + (i / ticks) * span;
    ctx.textAlign = i === ticks ? 'right' : 'center';
    ctx.fillText(Number(t.toPrecision(4)) + 's', left + i * width / ticks, h - 12, width / ticks - 6);
  }
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#69ebc4';
  ctx.beginPath();
  for (const s of samples) ctx.lineTo(x(s), y(s));
  ctx.stroke();
  samples.forEach((s, i) => {
    if (!s.flagged && i !== index) return;
    if (i === index) line(x(s), 24, x(s), 24 + height, '#e2fffb80');
    ctx.fillStyle = s.flagged ? '#ffac67' : 'white';
    ctx.beginPath();
    ctx.arc(x(s), y(s), 4, 0, Math.PI * 2);
    ctx.fill();
  });
  const s = samples[index];
  byId('cursor').textContent = s
    ? [s.time_s + ' s', format(s.velocity_m_s) + ' m/s', format(s.delta_ns) + ' ns',
      s.flagged ? '疑似异常' : s.baseline ? '零流' : '测量'].join('   /   ')
    : '移动鼠标或使用方向键查看采样点';
}

function reset(message = '') {
  result = null;
  index = -1;
  byId('error').hidden = !message;
  byId('error').textContent = message;
  byId('save').disabled = true;
  for (const id of ['mean', 'std', 'bias', 'count', 'used', 'info', 'cursor']) byId(id).textContent = '—';
  draw();
}

function calculate() {
  reset();
  try {
    result = ToFBench.analyze(source, {
      path_mm: byId('length').valueAsNumber, angle_deg: byId('angle').valueAsNumber,
      zero_count: byId('zero').valueAsNumber, floor_ns: byId('floor').valueAsNumber
    });
    const s = result.summary;
    byId('mean').textContent = format(s.mean_m_s);
    byId('std').textContent = format(s.std_m_s);
    byId('bias').textContent = result.config.zero_count ? format(s.bias_ns) : '未校正';
    byId('count').textContent = s.flagged;
    byId('used').textContent = '有效测量 ' + s.used + ' / ' + s.total + ' 点';
    byId('info').textContent = '零流参考 ' + s.baseline_used + ' 点 · 统计排除零流区及异常点';
    byId('save').disabled = false;
    draw();
  } catch (err) { reset(err.message); }
}

function demo() {
  fileRequest++;
  source = generateDemo().text;
  byId('kind').textContent = '合成数据';
  byId('source').textContent = 'demo.csv';
  byId('settings').reset();
  byId('inputCsv').disabled = false;
  calculate();
}

function download(name, text) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], {type: 'text/csv;charset=utf-8'}));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
byId('inputCsv').onclick = () => download('tofbench-input.csv', source);
byId('save').onclick = () => download('tofbench-analysis.csv', ToFBench.csv(result));
byId('demo').onclick = demo;
byId('open').onclick = () => byId('file').click();
byId('file').onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  const request = ++fileRequest;
  event.target.value = '';
  byId('kind').textContent = '本地文件';
  byId('source').textContent = file.name;
  byId('zero').value = 0;
  byId('inputCsv').disabled = true;
  source = '';
  reset();
  try {
    if (file.size > 12 * 1024 ** 2) throw Error('文件超过 12 MiB');
    const data = await file.text();
    if (request !== fileRequest) return;
    source = data;
    ToFBench.parse(source);
    byId('inputCsv').disabled = false;
    reset('请核对声程、夹角及零流点数，然后点击「应用参数」。');
  } catch (err) { if (request === fileRequest) reset(err.message); }
};
byId('settings').onsubmit = event => { event.preventDefault(); calculate(); };
byId('settings').oninput = () => reset('参数有变动，请点击「应用参数」。');
for (const id of ['velocity', 'delta']) {
  byId(id).onclick = () => {
    key = id === 'velocity' ? 'velocity_m_s' : 'delta_ns';
    byId('plotTitle').textContent = id === 'velocity' ? '流速曲线' : '校正时差曲线';
    for (const tab of ['velocity', 'delta']) byId(tab).setAttribute('aria-pressed', String(tab === id));
    draw();
  };
}
canvas.onpointermove = event => {
  if (!result) return;
  const a = result.samples;
  const fraction = (event.offsetX - left) / (canvas.clientWidth - left - right);
  const t = a[0].time_s + fraction * (a.at(-1).time_s - a[0].time_s);
  let lo = 0, hi = a.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (a[mid].time_s < t) lo = mid + 1;
    else hi = mid;
  }
  const next = lo && t - a[lo - 1].time_s < a[lo].time_s - t ? lo - 1 : lo;
  if (next !== index) { index = next; draw(); }
};
canvas.onkeydown = event => {
  if (!result || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  index = Math.max(0, Math.min(result.samples.length - 1, index + (event.key === 'ArrowRight' ? 1 : -1)));
  draw();
};
new ResizeObserver(draw).observe(canvas);
demo();
