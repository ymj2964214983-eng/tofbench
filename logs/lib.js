"use strict";
const K = (() => {
  function ok(x, msg) {
    if (!x) throw Error(msg);
  }
  function num(v, min = -1e15, max = 1e15) {
    ok(
      /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(String(v).trim()) &&
        Number.isFinite(+v) &&
        +v >= min &&
        +v <= max,
      "请检查数值和范围 " +
        min +
        " ~ " +
        max +
        "，收到 " +
        String(v).slice(0, 50),
    );
    return +v;
  }
  function read(s, header, labels = [], limit = 100000) {
    let lines = s.trim().split(/\r\n?|\n/),
      h = header.split(","),
      sep = lines[0].includes("\t") ? "\t" : lines[0].includes(";") ? ";" : ",";
    const split = (l) =>
      l.split(sep).map((t) =>
        t
          .trim()
          .replace(/^"([^"]*)"$/, "$1")
          .trim(),
      );
    ok(
      split(lines[0]).length === h.length &&
        split(lines[0]).join(",").toLowerCase() === header,
      "表头和列顺序应为 " + header,
    );
    ok(
      lines.length > 1 && lines.length <= limit + 1,
      "需要 1 至 " + limit + " 条记录",
    );
    return lines.slice(1).map((l, i) => {
      try {
        let a = split(l);
        ok(a.length === h.length, "列数错误");
        return a.map((v, j) => {
          if (!labels.includes(j)) return num(v);
          ok(/^[\p{L}\p{N}_][\p{L}\p{N}_. /-]{0,70}$/u.test(v), "标签格式错误");
          return v;
        });
      } catch (e) {
        throw Error("第 " + (i + 2) + " 行 · " + e.message);
      }
    });
  }
  function esc(x) {
    return String(x)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }
  function fmt(x, d = 3) {
    if (x == null) return "—";
    if (typeof x !== "number") return esc(x);
    if (!Number.isFinite(x)) return "—";
    return Math.abs(x) >= 1e6 || (x && Math.abs(x) < 10 ** -d)
      ? x.toExponential(3)
      : String(+x.toFixed(d));
  }
  function csv(rows) {
    return (
      rows
        .map((r) =>
          r
            .map((x) => {
              if (x == null) return "";
              if (typeof x === "number") {
                ok(Number.isFinite(x), "无法导出非有限值");
                return String(x);
              }
              let s = String(x);
              if (/^\s*[=+\-@]/.test(s)) s = "'" + s;
              return /[",\r\n]/.test(s)
                ? '"' + s.replaceAll('"', '""') + '"'
                : s;
            })
            .join(","),
        )
        .join("\n") + "\n"
    );
  }
  function stats(items) {
    return (
      '<div class="stats">' +
      items
        .map(
          ([k, v, u = ""]) =>
            `<div><small>${esc(k)}</small><b>${fmt(v)} <i>${esc(u)}</i></b></div>`,
        )
        .join("") +
      "</div>"
    );
  }
  function table(h, rows, link = false) {
    return (
      `<div class="scroll"><table><thead><tr>${h.map((x) => "<th>" + esc(x) + "</th>").join("")}</tr></thead><tbody>${rows
        .slice(0, 1000)
        .map(
          (r, i) =>
            "<tr>" +
            r
              .map(
                (x, j) =>
                  "<td>" +
                  (link && j === 0
                    ? '<button data-pick="' + i + '">' + fmt(x) + "</button>"
                    : fmt(x)) +
                  "</td>",
              )
              .join("") +
            "</tr>",
        )
        .join("")}</tbody></table></div>` +
      (rows.length > 1000
        ? "<p>表内预览前 1000 行，导出包含全部结果。</p>"
        : "")
    );
  }
  const colors = [
    "#066b65",
    "#cf5625",
    "#6855bd",
    "#a43064",
    "#347eb1",
    "#795120",
    "#3d843c",
    "#2c3648",
  ];
  function extent(a) {
    let l = Infinity,
      h = -Infinity;
    for (const v of a) {
      ok(Number.isFinite(v), "图表数值超界");
      l = Math.min(l, v);
      h = Math.max(h, v);
    }
    ok(h >= l, "没有绘图数据");
    return [l, h];
  }
  function plot(series, xTitle, yTitle, height = 254) {
    let x = [],
      y = [];
    for (const [, a] of series)
      for (const p of a)
        if (p) {
          x.push(p[0]);
          y.push(p[1]);
        }
    let [l, r] = extent(x),
      [b, t] = extent(y);
    if (l === r) {
      l -= 1;
      r += 1;
    }
    if (b === t) {
      b -= 1;
      t += 1;
    }
    const X = (v) => 84 + (674 * (v - l)) / (r - l),
      Y = (v) => height - 35 - ((height - 56) * (v - b)) / (t - b);
    let grid = "",
      paths = "";
    for (let i = 0; i <= 4; i++) {
      let u = l + ((r - l) * i) / 4,
        v = b + ((t - b) * i) / 4;
      grid += `<path d="M${X(u)} 21V${height - 35} M84 ${Y(v)}H758"/><text x="${X(u)}" y="${height - 12}" text-anchor="middle">${fmt(u, 4)}</text><text x="76" y="${Y(v) + 4}" text-anchor="end">${fmt(v, 4)}</text>`;
    }
    series.forEach(([, a], j) => {
      let d = "",
        start = true;
      for (let i = 0; i < a.length; i++) {
        let p = a[i];
        if (!p) {
          start = true;
          continue;
        }
        const xy = X(p[0]).toFixed(2) + " " + Y(p[1]).toFixed(2);
        d += (start ? "M" : "L") + xy;
        if (start && !a[i + 1]) d += "h0.01";
        start = false;
      }
      paths += `<path d="${d}" stroke="${colors[j % 8]}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" fill="none"/>`;
    });
    return `<div class="key">${series.map(([s], j) => '<b style="color:' + colors[j % 8] + '">● ' + esc(s) + "</b>").join("")}<span>${esc(yTitle)}　/　${esc(xTitle)}</span></div><svg viewBox="0 0 800 ${height}" role="img" aria-label="${esc(yTitle + " vs " + xTitle)}"><g stroke="#dbe5e6" fill="none">${grid}</g>${paths}</svg>`;
  }
  function panel(title, body) {
    return "<section><h2>" + esc(title) + "</h2>" + body + "</section>";
  }
  return {
    num,
    ok,
    read,
    esc,
    fmt,
    csv,
    table,
    stats,
    plot,
    extent,
    panel,
    colors,
  };
})();
if (typeof module !== "undefined") module.exports = K;
