"use strict";
const App = (() => {
  const {
    ok,
    num,
    esc,
    csv,
    read,
    stats,
    fmt,
    table,
    plot,
    extent,
    panel,
    colors,
  } = typeof module === "undefined" ? K : require("./lib");

  const flow = "time_s,mode,flow_l_min,total_l",
    tdc = "time_s,temp_c,tdc_delta_t_ns,tdc_delta_t_ave_ns";
  function demo() {
    const a = [flow.split(",")],
      b = [tdc.split(",")];
    for (let i = 0; i < 90; i++) {
      let m = i >= 32 && i !== 33;
      a.push([
        i,
        m ? "test" : "normal",
        6,
        +(i * 0.1 + (m ? 600 : 0) + (i >= 65 ? 2 : 0)).toFixed(3),
      ]);
      b.push([
        i,
        [-10, 20, 50][Math.floor(i / 30)],
        i === 19 ? 13 : Math.round(10 * Math.cos(i * 0.4)) / 10,
        0.1,
      ]);
      if (i === 48) b.push(...b.slice(-4));
    }
    return [
      { name: "counter.csv", text: csv(a) },
      { name: "temperature.dat", text: csv(b) },
    ];
  }
  function run(files, o) {
    const gap = num(o.gap, 0.000001, 1e9),
      limit = num(o.diff, 0, 1e12),
      ns = num(o.ns, 0, 1e12);
    let html = "",
      frames = [],
      warnings = 0;
    const logs = [
        [
          "file",
          ...flow.split(","),
          "delta_l",
          "integrated_l",
          "difference_l",
          "status",
        ],
      ],
      data = [["file", ...tdc.split(","), "raw_minus_avg_ns", "status"]],
      groups = [
        [
          "file",
          "temp_c",
          "samples",
          "mean_ns",
          "population_sd_ns",
          "min_ns",
          "max_ns",
        ],
      ];
    for (let f of files) {
      let header = f.text
        .trim()
        .split(/\r?\n/)[0]
        .toLowerCase()
        .replaceAll('"', "")
        .replace(/[\t;]/g, ",")
        .replaceAll(" ", "");
      const meter = header === flow;
      ok(meter || header === tdc, "不识别表头，请按示例整理单位和列顺序");
      const a = read(f.text, header, meter ? [1] : [], 50000),
        chart = [],
        alt = [],
        rows = [],
        byTemp = new Map(),
        seen = new Map();
      for (let i = 0; i < a.length; i++) {
        const [t, m, v, c] = a[i],
          prev = a[i - 1],
          dt = i ? t - prev[0] : 0,
          flags = [];
        let d = null,
          calc = null,
          err = null;
        if (i && dt <= 0) flags.push(dt === 0 ? "同时间戳" : "时间回退");
        if (dt > gap) flags.push("时间断层");
        if (meter) {
          if (i && m !== prev[1]) flags.push("模式切换");
          if (i && !flags.length) {
            d = c - prev[3];
            calc = ((v + prev[2]) * dt) / 120;
            err = d - calc;
            if (d < 0) flags.push("累计回退，检查复位或回绕");
            if (Math.abs(err) > limit)
              flags.push(!v && !prev[2] ? "零流跳变" : "增量偏差");
          }
          logs.push([f.name, t, m, v, c, d, calc, err, flags.join(" / ")]);
          chart.push(d == null ? null : [i + 1, d]);
          alt.push(calc == null ? null : [i + 1, calc]);
          rows.push([i + 1, t, m, v, c, d, calc, flags.join(" / ")]);
        } else {
          if (seen.has(t))
            flags.push(seen.get(t) === a[i].join() ? "重复记录" : "时间戳冲突");
          else seen.set(t, a[i].join());
          if (Math.abs(v - c) > ns) flags.push("时差偏离");
          if (!byTemp.has(m)) byTemp.set(m, []);
          byTemp.get(m).push(v);
          data.push([f.name, t, m, v, c, v - c, flags.join(" / ")]);
          chart.push([i + 1, v]);
          alt.push([i + 1, c]);
          rows.push([i + 1, t, m, v, c, v - c, flags.join(" / ")]);
        }
        if (flags.length) warnings++;
      }
      let offset = frames.length;
      const h = meter
        ? ["帧", "s", "模式", "L/min", "累计 L", "Δ L", "积分 L", "提示"]
        : ["帧", "s", "°C", "原值 ns", "均值 ns", "差 ns", "提示"];
      for (const r of rows) frames.push({ file: f.name, row: r, h, offset });
      const suspicious = rows
        .map((r, i) => [offset + i + 1, ...r])
        .filter((r) => r.at(-1));
      let summary = [];
      for (let [t, vs] of byTemp) {
        let m = vs.reduce((x, y) => x + y) / vs.length;
        let row = [
          t,
          vs.length,
          m,
          Math.sqrt(vs.reduce((x, y) => x + (y - m) ** 2, 0) / vs.length),
          ...extent(vs),
        ];
        groups.push([f.name, ...row]);
        summary.push(row);
      }
      html += panel(
        f.name + " · " + (meter ? "累计核对" : "温度复核"),
        (chart.some(Boolean)
          ? plot(
              [
                [meter ? "累计差" : "原始时差", chart],
                [meter ? "梯形积分" : "仪表平均值", alt],
              ],
              "文件内帧号",
              meter ? "L" : "ns",
              196,
            )
          : "<p>无可比相邻帧</p>") +
          (summary.length
            ? table(
                [
                  "温度 °C",
                  "全部点",
                  "均值 ns",
                  "总体 σ ns",
                  "最小 ns",
                  "最大 ns",
                ],
                summary,
              )
            : "") +
          "<h3>需复核 · " +
          suspicious.length +
          " 帧</h3>" +
          table(["定位", ...h], suspicious, true).replaceAll(
            "data-pick",
            "data-jump",
          ),
      );
    }
    let replay = panel(
      "逐帧回放",
      `<div class="actions"><button id="back">上一帧</button><button id="play">播放</button><button id="next">下一帧</button><select style="width:110px" id="speed"><option>1</option><option>0.5</option><option>10</option></select>帧 / 秒</div><input type="range" min="1" max="${frames.length}" value="1" id="cursor" aria-label="帧号"><div id="near"></div>`,
    );
    function mount() {
      const $ = (s) => document.querySelector(s);
      let timer,
        index = 0;
      function show(i) {
        index = Math.min(Math.max(i, 0), frames.length - 1);
        const a = frames[index];
        $("#cursor").value = index + 1;
        $("#near").innerHTML =
          "<p>" +
          esc(a.file) +
          " · 第 " +
          a.row[0] +
          " 帧</p>" +
          table(
            ["", ...a.h],
            frames
              .slice(Math.max(index - 2, 0), index + 3)
              .filter((v) => v.offset === a.offset)
              .map((v) => [a === v ? "→" : "", ...v.row]),
          );
      }
      function stop() {
        clearInterval(timer);
        timer = null;
        $("#play").textContent = "播放";
      }
      $("#cursor").oninput = (e) => show(+e.target.value - 1);
      $("#next").onclick = () => show(index + 1);
      $("#back").onclick = () => show(index - 1);
      $("#speed").onchange = stop;
      $("#play").onclick = () => {
        if (timer) return stop();
        if (index === frames.length - 1) show(0);
        $("#play").textContent = "暂停";
        timer = setInterval(
          () => {
            show(index + 1);
            if (index === frames.length - 1) stop();
          },
          1000 / Number($("#speed").value),
        );
      };
      for (let b of document.querySelectorAll("[data-jump]"))
        b.onclick = () => {
          stop();
          show(+b.textContent - 1);
          $("#cursor").scrollIntoView({ block: "center" });
        };
      show(0);
      return stop;
    }
    return {
      html:
        stats([
          ["记录", frames.length, "帧"],
          ["待复核", warnings, "帧"],
          ["分温统计", groups.length - 1, "组"],
        ]) +
        replay +
        html,
      mount,
      sheets: {
        ...(logs.length > 1 ? { 累计: logs } : {}),
        ...(data.length > 1 ? { 时差: data, 温度: groups } : {}),
        条件: [Object.keys(o), Object.values(o)],
      },
    };
  }
  return {
    name: "ToFBench",
    demo,
    run,
    max: 6,
    form: `<label>最大间隔 s<input name="gap" value="3"></label><label>增量偏差限值 L<input name="diff" value="0.02"></label><label>时差偏离限值 ns<input name="ns" value="5"></label>`,
    help: "按下方样例导入文本 CSV 或 DAT。每份独立，时间单位 s。累计量须为同口径净累计 L，流量为带符号 L/min。相邻帧按梯形积分对照。模式变化、倒序或断层不跨段相减。回退仅提示，不自动补偿。\\n\\n温度按原值分组，含重复及可疑点。回放按帧号等速，点击异常行首定位。".replaceAll(
      "\\n",
      "\n",
    ),
  };
})();
if (typeof module !== "undefined") module.exports = App;
