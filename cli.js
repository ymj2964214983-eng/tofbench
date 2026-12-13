#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const {analyze, csv} = require('./src/core.js');

function run(args) {
  const usage = 'node cli.js INPUT.csv PATH_MM ANGLE_DEG [ZERO_COUNT] [FLOOR_NS] [--csv]';
  if (args.includes('--help')) return usage + '\n';
  const rows = args.at(-1) === '--csv';
  if (rows) args.pop();
  if (args.length < 3 || args.length > 5 || args.some(s => !s.trim())) throw Error(usage);
  const [path_mm, angle_deg, zero_count, floor_ns] = args.slice(1).map(Number);
  const result = analyze(fs.readFileSync(args[0], 'utf8'), {path_mm, angle_deg, zero_count, floor_ns});
  return rows ? csv(result) : JSON.stringify({config: result.config, summary: result.summary}, null, 2) + '\n';
}
try {
  process.stdout.write(run(process.argv.slice(2)));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
