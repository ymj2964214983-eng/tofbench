"use strict";
(() => {
  const $ = (s) => document.querySelector(s),
    { esc, csv } = K;
  let files,
    report,
    pick = 0,
    rev = 0,
    cleanup = () => {};
  function save(name, data) {
    const url = URL.createObjectURL(
        new Blob(["\ufeff", data], { type: "text/csv;charset=utf-8" }),
      ),
      a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  function reset() {
    cleanup();
    cleanup = () => {};
    report = null;
    $("#results").replaceChildren();
    $("#exports").replaceChildren();
    $("#warning").textContent = "";
  }
  function render() {
    reset();
    if (!files) return;
    try {
      const opts = Object.fromEntries(
        Array.from($("#settings").elements)
          .filter((el) => el.name)
          .map((el) => [el.name, el.value]),
      );
      report = App.run(files, opts, pick);
      $("#results").innerHTML = report.html;
      Object.entries(report.sheets).forEach(([name, rows]) => {
        let b = document.createElement("button");
        b.textContent = "↓ " + name;
        b.onclick = () => {
          try {
            save(App.name + "-" + name + ".csv", csv(rows));
          } catch (e) {
            $("#warning").textContent = e.message;
          }
        };
        $("#exports").append(b);
      });
      if (report.mount) cleanup = report.mount() || cleanup;
    } catch (e) {
      reset();
      $("#warning").textContent = e.message;
    }
  }
  function display(data, sample) {
    files = data;
    pick = 0;
    $("#source").textContent =
      (sample ? "合成示例" : "本地文件") +
      "  /  " +
      data.length +
      " 份 · " +
      data
        .map((f) => f.name)
        .join("、")
        .slice(0, 140);
    $("#templates").replaceChildren();
    App.demo().forEach((f, i) => {
      if (i > 3) return;
      let b = document.createElement("button");
      b.type = "button";
      b.textContent = "↓ " + f.name;
      b.onclick = () => save(f.name, f.text);
      $("#templates").append(b);
    });
    render();
  }
  async function load(items) {
    const serial = ++rev;
    reset();
    files = null;
    $("#source").textContent = "读取中…";
    try {
      K.ok(
        items.length >= 1 && items.length <= App.max,
        "一次请选择 1 至 " + App.max + " 个文件",
      );
      K.ok(
        items.reduce((n, f) => n + f.size, 0) <= 16000000,
        "文件合计请控制在 16 MB 内",
      );
      K.ok(
        new Set(items.map((f) => f.name)).size === items.length,
        "文件名重复，请先区分样本",
      );
      const data = await Promise.all(
        items.map(async (f) => ({
          name: f.name,
          text: new TextDecoder("utf-8", { fatal: true }).decode(
            await f.arrayBuffer(),
          ),
        })),
      );
      if (serial === rev) {
        $("#settings").reset();
        display(data, false);
      }
    } catch (e) {
      if (serial === rev) {
        $("#warning").textContent = e.message;
        $("#source").textContent = "导入失败";
      }
    }
  }
  $("#settings").innerHTML = App.form;
  $("#help").innerHTML = App.help;
  $("#input").multiple = App.max > 1;
  $("#input").onchange = (e) => {
    let items = [...e.target.files];
    e.target.value = "";
    if (items.length) load(items);
  };
  $("#restore").onclick = () => {
    rev++;
    $("#settings").reset();
    display(App.demo(), true);
  };
  $("#choose").onclick = () => $("#input").click();
  $("#settings").onsubmit = (e) => {
    e.preventDefault();
    render();
  };
  $("#settings").oninput = () => {
    reset();
    pick = 0;
    $("#warning").textContent = "设置已更改，请点「重新分析」。";
  };
  $("#apply").onclick = () => render();
  $("#results").onclick = (e) => {
    let btn = e.target.closest("[data-pick]");
    if (btn) {
      pick = +btn.dataset.pick;
      render();
    }
  };
  document.ondragover = (e) => e.preventDefault();
  document.ondrop = (e) => {
    e.preventDefault();
    if (e.dataTransfer.files.length) load([...e.dataTransfer.files]);
  };
  $("#restore").click();
})();
