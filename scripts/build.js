'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const html = read('index.html')
  .replace('src="logs/index.html"',()=> 'srcdoc="'+require('../logs/pack')().replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')+'"')
  .replace('<link rel="stylesheet" href="src/style.css">', () => '<style>\n' + read('src/style.css') + '</style>')
  .replace(/<script src="(src\/\w+\.js)"><\/script>/g, (_, file) => '<script>\n' + read(file) + '</script>')
  .replace('</body>', () => '<!--\n' + read('LICENSE') + '-->\n</body>');
fs.mkdirSync(path.join(root, 'dist'), {recursive: true});
fs.writeFileSync(path.join(root, 'dist/ToFBench.html'), html);
