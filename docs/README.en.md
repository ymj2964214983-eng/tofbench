# ToFBench

Plot signed velocity and time differences from a pair of ultrasonic transit times. The offline page and Node.js CLI use the same JavaScript core. No third-party runtime dependencies.

[Download ToFBench.html](https://github.com/ymj2964214983-eng/tofbench/releases/latest/download/ToFBench.html) · [中文](../README.md) · [Demo CSV](../examples/demo.csv) · [Return-to-zero CSV](../examples/return-to-zero.csv) · [MIT](../LICENSE)

## Why I wanted this

I work with ultrasonic transducers at different frequencies. A typical bench question starts with the signal generator set to 2.0 Vpp. Once the amplifier and transducer are in the circuit, what voltage is actually present across the transducer? I check the peak-to-peak voltage and frequency on the oscilloscope, compare runs with and without an impedance matching network, and keep air and water measurements separate.

When I started looking into a gas flow meter board of my own, I already had a gas transducer setup and a third-party meter board sending data to a PC via a TTL adapter. I wanted a way to compare a future board with the one on the bench. How far apart are the two transit times in still gas? Does the offset come back to the same value after flow stops? If a spike shows up, can I find the original pair of readings?

The work starts by checking what the board exports. Being able to log data over TTL does not guarantee that both transit times are available. This project covers analysis after timing extraction. The examples are synthetic. No hardware calibration or vendor compatibility is claimed.

![Offline dashboard showing zero flow, forward flow, reversal and four marked spikes](preview.png)

## Will my data work?

I have looked into 50 Ω matching at 1.5 MHz and consulted gas sensor specifications for [200 and 400 kHz](https://www.ceramtec-industrial.com/fileadmin/user_upload/Corporate/11_Downloads/04_Piezo_Ceramics/ec_ultrasonic_sensors.pdf#page=4) and [500 kHz](https://www.unictron.com/ultrasonic-transducers/wp-content/uploads/sites/8/2021/01/A500A_specsheet_V10-en.pdf). These are examples from design research. Frequency is not an input to the velocity calculation.

| Your file contains | Next step |
| --- | --- |
| Timestamp and two absolute transit times for the same straight path | Check time units, channel direction, fixed delays and geometry, then import |
| Scope traces or ADC samples | Extract the acoustic transit time in each direction first. Renaming voltage columns cannot do this |
| Vpp, frequency, impedance or matching measurements | Keep these in a separate bench record |
| A single time difference, velocity or volume | The two absolute times required by this implementation are missing |
| Raw serial frames | Decode the vendor format and establish the timing units upstream |

## A first run

Open the downloaded HTML locally or open `index.html` in a source checkout. The UI is in Chinese. All computation runs locally. The built-in 600-row example uses 100 mm, 45°, 80 initial stationary readings and a 5 ns threshold floor.

1. Select **校正时差** (corrected difference). Hover over the first eight seconds. Change **开头零流点数** from 80 to 0 and click **应用参数** (apply). The same interval now shows an offset near 12 ns.
2. Click **重载示例** (reset demo). Look at 19.4 s and export **分析 CSV** (analysis). The original upstream and downstream values are 292.9312244 and 290.0695166 µs. The corrected difference is about 2849.703 ns. This row stays in the file with `flagged=true`.
3. The four flagged times are 19.4, 27.1, 47.0 and 48.3 s. With 80 baseline rows and four spikes outside the baseline, 516 rows contribute to the reported velocity statistics. The global mean spans both flow directions.

## Check the zero after flow stops

The built-in trace ends in reverse flow. To compare two separate still periods, download the [36-row exercise](../examples/return-to-zero.csv) as raw CSV. Click **导入 CSV** (import), enter **100, 45, 12, 5** in the four fields from top to bottom and click **应用参数**. On narrow screens the controls are below the chart.

| Time | Simulated condition | Median raw difference | Median corrected difference |
| --- | --- | ---: | ---: |
| 0–11 s | Initial still period | 12 ns | 0 ns |
| 12–23 s | Forward flow | 1212 ns | 1200 ns |
| 24–35 s | Second still period | 16 ns | +4 ns |

The last 12 rows are held out of the offset estimate. At 24 s the calculation is (291.558 − 291.542) × 1000 − 12 = 4 ns. With the header on row 1 and the original sort order, use `=MEDIAN(D26:D37)` in the analysis export. The global mean of about 0.501 m/s includes both the middle and final periods. It cannot tell you whether the zero returned.

The 4 ns residual was deliberately introduced. It gives an apparent velocity of about 0.00333 m/s at 24 s even though the simulated gas is stationary. The acceptable residual depends on your error budget. [Worked example in Chinese](bench.md) · [Executable checks](../test/bench.test.js)

## File and parameter reference

Use exactly three numeric columns named `time_s,up_us,down_us` in any order. Supply 5 to 100000 data rows, UTF-8, comma separators, decimal points and no quotes or missing values. The browser limits input files to 12 MiB. Time in seconds must be nonnegative and strictly increasing. Both times of flight must be positive and expressed in microseconds. Keep channel labels fixed when flow reverses.

| UI field | Meaning |
| --- | --- |
| 有效声程 | Effective straight acoustic path in mm, greater than zero |
| 声束与管轴夹角 | Angle from the pipe axis in degrees, from 0 up to but excluding 90 |
| 开头零流点数 | Leading stationary rows. Import resets it to 0. Calibration needs at least three unflagged reference samples and at least one usable measurement |
| 异常阈值下限 | Positive lower bound on the local detection threshold in ns. The web demo uses 5. The CLI default is 2 |

Recheck geometry and the threshold after importing a new file. Use **原始 CSV** for the three-column input. The analysis export adds `delta_ns`, `velocity_m_s`, `baseline` and `flagged`. Only rows where both flags are false enter the summary. A baseline row can also be flagged.

## Command line

Run from the repository root with Node.js 18 or later. Positional arguments are the input path, path length, angle, optional zero count (default 0) and optional floor (default 2 ns).

```sh
node cli.js examples/demo.csv 100 45 80 5
node cli.js examples/demo.csv 100 45 80 5 --csv > result.csv
node cli.js examples/return-to-zero.csv 100 45 12 5 --csv > return.csv
node scripts/benchmark.js
node --test
node scripts/build.js
```

The first command prints a JSON summary. The final command builds `dist/ToFBench.html`.

## How the numbers are calculated

A centered 11-sample Hampel window truncates at the ends. The program flags a raw difference if its distance from the local median exceeds the larger of the floor and 3 × 1.4826 × MAD. A real transient can also trigger this rule. Inspect the marked rows before interpreting the result.

The median unflagged baseline difference estimates the timing bias. Subtract half the bias from the upstream time and add half to the downstream time. Using the corrected times in seconds and L in metres, v = L × (1/t_down − 1/t_up) / (2 cos θ). This assumes a single straight path, uniform velocity and a constant differential delay. Common timing delays, flow profiles and pressure or temperature corrections are outside the model.

The [benchmark](method.md) estimates a 12.00515 ns offset for a simulated 12 ns input and reports about 0.000556 m/s RMSE on the 516 usable samples. The generator and estimator share the ideal model. This exercises the software and does not establish meter accuracy.

**日志体检** opens the offline log viewer. Import the [counter](../logs/examples/counter.csv) or [temperature](../logs/examples/temperature.dat) text layouts. Review flagged rows in context. Counter differences are suppressed at mode changes and invalid time intervals. Temperature summaries retain flagged samples.
