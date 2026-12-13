# ToFBench · 超声波气体流量计时差分析

把双向传播时间 CSV 转成带符号的流速曲线，检查零点偏差和孤立尖峰。浏览器离线运行，也可以用 Node.js 批量处理。无需安装第三方依赖。

[下载单文件网页](https://github.com/ymj2964214983-eng/tofbench/releases/latest/download/ToFBench.html) · [English](docs/README.en.md) · [计算原理与验证](docs/method.md) · [MIT](LICENSE)

![ToFBench 合成数据分析界面，显示零流、加速、反向流动及四处异常](docs/preview.png)

## 用一分钟检查一段数据

1. 下载上面的 HTML，保存后用 Chrome 或 Edge 打开。也可以下载源码并直接打开 `index.html`。
2. 观察合成示例。前 8 秒静止，之后从正向流动逐渐过渡到反向。切到 **校正时差**，移动鼠标或用方向键查看橙色异常点。
3. 把开头零流点数从 80 改成 0，应用参数，比较静止段的残余偏差。点击 **重载示例** 恢复原参数。
4. 点击 **分析 CSV** 导出逐行结果。数据只在本机处理，网页不引用外部资源。

示例包含 600 个合成样本。程序识别出预设的 4 个尖峰，使用 80 个静止点估计偏差，剩余 516 点参与流速统计。**这是算法回归样例，尚无实物标定结果。**

## 换成自己的采集记录

需要同一声程上的两路**绝对传播时间**。只有瞬时流量、单路时间或时差的记录无法直接使用。先把采集软件导出的日志整理为 UTF-8 数值 CSV。

```csv
time_s,up_us,down_us
0.0,291.551,291.539
0.1,291.552,291.540
0.2,291.550,291.538
0.3,291.551,291.539
0.4,291.552,291.540
```

| 列名 | 含义 | 要求 |
| --- | --- | --- |
| time_s | 相对时间，秒 | 非负且严格递增 |
| up_us | 逆流传播时间，微秒 | 正数 |
| down_us | 顺流传播时间，微秒 | 正数 |

仅接受这三列，列顺序可调。支持 5 至 100000 条记录，无引号、空行或缺失值。浏览器限制文件大小为 12 MiB。导入后设置有效声程、声束与管轴夹角，再点击 **应用参数**。没有已知静止段时保留零流点数 0。导出保留原始数值、校正时差、流速、零流标记和异常标记。

## 命令行与开发

安装 Node.js 18 或更高版本，在仓库根目录运行。

```sh
node cli.js examples/demo.csv 100 45 80 5
node cli.js examples/demo.csv 100 45 80 5 --csv > result.csv
node scripts/benchmark.js
node --test
node scripts/build.js
```

参数依次为输入文件、声程 mm、夹角 °、开头零流点数（默认 0）、异常阈值下限 ns（默认 2）。默认输出 JSON，加 `--csv` 输出明细。构建后可单独分发 `dist/ToFBench.html`。

| 文件 | 作用 |
| --- | --- |
| [src/core.js](src/core.js) | CSV 校验、异常标记、校正、流速和统计 |
| [src/demo.js](src/demo.js) | 固定种子的正向仿真与真值 |
| [src/ui.js](src/ui.js) | Canvas 曲线与文件交互 |
| [test/core.test.js](test/core.test.js) | 物理量、异常输入与 CLI 回归测试 |

## 适用范围与贡献

本工具用于台架数据复盘。当前没有串口采集、厂家协议解码、流场修正、温压补偿或计量标定功能。单声道估算值不能直接作为贸易结算依据。

欢迎提交 [Issue](https://github.com/ymj2964214983-eng/tofbench/issues) 或 Pull Request。请附可公开的最小合成样例、参数、期望值及实际值。修改计算逻辑时请同时补充测试并运行 `node --test`。

代码与示例按 [MIT License](LICENSE) 发布。
