# ToFBench

Inspect bidirectional ultrasonic transit-time logs offline. The browser app and Node CLI share a dependency-free JavaScript core. [中文](../README.md) · [MIT](../LICENSE)

[Download the standalone HTML](https://github.com/ymj2964214983-eng/tofbench/releases/latest/download/ToFBench.html) and open it locally, or open `index.html` from the source tree. The built-in synthetic trace covers still gas, forward flow, reversal and four spikes. No data leaves the browser.

![Offline dashboard with a simulated flow reversal](preview.png)

## Input

Use exactly three numeric CSV columns named `time_s,up_us,down_us` with 5–100000 rows. Time is nonnegative and strictly increasing in seconds. Upstream and downstream times are positive absolute transit times in microseconds. Keep channel names fixed when flow reverses. See the [sample file](../examples/demo.csv).

The Chinese UI fields are path length in mm, beam angle relative to the pipe axis in degrees, number of leading zero-flow samples, and minimum outlier threshold in ns, in that order. Set the third field to zero unless the leading samples are known to be stationary. Apply with the green button in the settings panel.

## CLI

Run from the repository root using Node.js 18+.

```sh
node cli.js examples/demo.csv 100 45 80 5
node cli.js examples/demo.csv 100 45 80 5 --csv > result.csv
node scripts/benchmark.js
node --test
node scripts/build.js
```

The first command prints JSON. Row export retains both transit times, corrected difference in ns, signed velocity in m/s and both flags. The last command builds a standalone page at `dist/ToFBench.html`.

## Method and limitations

A centered 11-sample Hampel identifier flags deviations above the greater of the noise floor and 3 × 1.4826 × MAD. The median unflagged zero-flow difference is split symmetrically between channels. Using SI units, velocity is L × (1/t_down − 1/t_up) / (2 cos θ). Summary statistics exclude flagged and baseline rows.

The [reference case](method.md) recovers a 12.005 ns bias from a simulated 12 ns offset and flags all four injected spikes. This is a software regression test. The model assumes a single straight path, uniform flow and fixed differential delay. No physical meter calibration, volume conversion, protocol decoding or hardware validation is included.
