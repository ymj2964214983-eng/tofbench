const fs = require("node:fs"),
  path = require("node:path");
function pack() {
  const read = (p) => fs.readFileSync(path.join(__dirname, p), "utf8");
  return read("index.html")
    .replace(
      '<link rel="stylesheet" href="style.css">',
      () => "<style>" + read("style.css") + "</style>",
    )
    .replace(
      /<script src="([./\w]+\.js)"><\/script>/g,
      (_, p) => "<script>\n" + read(p) + "</script>",
    )
    .replace("</body>", () => "<!--\n" + read("../LICENSE") + "-->\n</body>");
}
module.exports = pack;
if (require.main === module) {
  fs.mkdirSync("dist", { recursive: true });
  fs.writeFileSync("dist/ToFBench.html", pack());
}
