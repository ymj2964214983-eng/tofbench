const test = require("node:test"),
  assert = require("node:assert/strict"),
  K = require("./lib"),
  app = require("./tool");
const opts = Object.fromEntries(
  [...app.form.matchAll(/name="(\w+)"(?: value="([^"]*)")?/g)].map(
    ([, k, v]) => [k, v ?? (k === "pair" ? "2" : "")],
  ),
);
const run = (files = app.demo(), settings = {}) =>
  app.run(files, { ...opts, ...settings });
const file = (text) => [{ name: "x.csv", text }];
const near = (a, b, e = 1e-6) =>
  assert.ok(Number.isFinite(a) && Math.abs(a - b) < e, a + " != " + b);
test("example produces a finite report and CSV", () => {
  const r = run();
  assert.ok(r.html.includes("<section>"));
  assert.doesNotMatch(r.html, /NaN|undefined|Infinity/);
  for (let a of Object.values(r.sheets)) assert.ok(K.csv(a).length);
});
test("strict numbers, rectangular input and escaped filenames", () => {
  for (let s of ["", "NaN", "0x10", "1V", "1e999"])
    assert.throws(() => K.num(s));
  assert.throws(() => K.read("a,b\n1", "a,b"));
  assert.match(K.csv([["=1+1", "a,b"]]), /^'=1\+1,"a,b"/);
  assert.equal(K.esc("<1>"), "&lt;1&gt;");
});

test("never difference across modes or time gaps", () => {
  const a = run().sheets.累计;
  assert.equal(a.filter((x) => x.at(-1) === "模式切换").length, 3);
  assert.ok(
    a.filter((x) => x.at(-1) === "模式切换").every((x) => x[5] === null),
  );
  assert.equal(a.filter((x) => x.at(-1) === "增量偏差").length, 1);
});
test("signed trapezoid units and zero-flow counter jump", () => {
  let a = run(
    file(
      "time_s,mode,flow_l_min,total_l\n0,a,-60,3\n1,a,0,2.5\n2,a,0,6\n7,a,0,8",
    ),
  ).sheets.累计;
  near(a[2][6], -0.5);
  assert.match(a[3][8], /零流/);
  assert.equal(a[4][5], null);
});
test("temperature repeats retained", () => {
  let s = run().sheets;
  assert.equal(s.时差.length, 95);
  assert.equal(s.时差.filter((x) => x.at(-1).includes("重复")).length, 4);
  assert.equal(s.温度[2][2], 34);
});
