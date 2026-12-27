# Stratafold

[Try Stratafold · 在线体验](https://loaff123.github.io/stratafold/)

Merge departments A and F in the 1973 Berkeley admissions table and the standardized female minus male admission gap falls to **−7.17 percentage points**. Merge C and F instead and it reaches **+6.05**. The underlying counts stay fixed.

Stratafold lets data editors and statistics students check how a choice of categories affects a rate comparison. For every feasible number of groups, it counts the partitions, finds both extreme differences and shows the group totals behind them. Set a minimum sample size per side, keep selected categories apart, or require adjacent groups for ordered data.

## Offline in one command

Run `node cli.mjs` from the source directory with Node 22.12 or later. No installation is needed. The default uses [aggregate Berkeley data](NOTICE.md) for 4,526 applicants. The five-group line gives the low and high values and a grouping for each.

```text
Left minus right (percentage points)
Unconstrained references: crude -14.16, separate +4.26
Groups / partitions / low / high / low grouping / high grouping
…
5    15    -7.17    +6.05    A+F | B | C | D | E    A | B | C+F | D | E
…
```

```sh
echo '{"rows":[["North",1,6,5,6],["West",3,7,2,9],["East",8,10,2,6]],"min":1,"ordered":false,"apart":[[0,2]]}' > input.json
node cli.mjs --demo input.json
node cli.mjs --json input.json > audit.json
node cli.mjs --verify audit.json
sh tests/run.sh
```

The example has two ways to form two groups and one way to retain three. North and East must stay apart. Replace the path with a file or a preset name (`berkeley`, `workshop`, `sparse`). The report includes your data. Verification recomputes the result from those data and cannot authenticate their origin.

## In a browser

Choose **5** groups and switch between Low and High. Select a pair under **Try one merge** to inspect any of the 15 choices. The table shows successes / total and each group's weighted contribution. Then raise the minimum to 50, enable adjacent rows and calculate again. The order of department letters is arbitrary, so treat adjacency here as a demonstration. The synthetic workshop case uses time order.

For a local static copy, run these commands once in a fresh checkout and visit [the inspector](http://127.0.0.1:8765/stratafold/).

```sh
mkdir -p preview
sh tests/static.sh preview/stratafold
python3 -m http.server 8765 --bind 127.0.0.1 --directory preview
```

## Input and interpretation

- Use a JSON object with exactly the four keys above. Each row contains a unique label, left successes, left total, right successes and right total. Totals must be 1–1,000,000. Use integer tokens without decimal points or exponents. Keep labels to 1–40 UTF-16 units, without outer whitespace or control characters. Use unique keys. Standard JSON parsing retains the last duplicate key.
- Use 2–13 rows, or up to 48 when `ordered` is true. Each group must meet `min` (1–100,000,000) on **both** sides. Each pair in `apart` contains distinct zero-based row indices. No repeated pairs. File limits are 100,000 bytes for input and 8 MB for CLI verification.
- Both rates use the same weights, each group's share of all observations across both sides. The crude and separate references ignore pooling constraints. Low and high are attained by particular partitions. Intermediate values need not be possible.
- Decide meaningful combinations before drawing conclusions. Small groups can be unstable. A minimum count cannot guarantee privacy. These are descriptive differences, with no sampling uncertainty, causal adjustment or test of discrimination.

The [technical report](REPORT.md) covers the recurrence, benchmarks, failures and full reproduction. The independent exhaustive check matched 775 cases. Greedy merging was faster but missed 314 extrema among the targets it returned. See [acceptance gates](ACCEPTANCE.md), [data and dependencies](NOTICE.md) and [MIT license](LICENSE).

## 简体中文

将伯克利 1973 年录取表中的 A 和 F 院系合并，按两侧合计人数加权后，女性录取率减男性录取率为 **−7.17 个百分点**。改为合并 C 和 F，差值变为 **+6.05 个百分点**。所有原始人数保持不变。

Stratafold 供数据编辑和统计学习者检查分类方式的影响。对每种可行组数，它给出方案总数、精确上下界、达到界限的分组和逐组贡献。可限制每侧最小人数、禁止特定类别合并，也可只合并相邻行。

在源码目录用 Node 22.12 或更新版本运行 `node cli.mjs`，即可离线复现 4,526 名申请者的案例。上方自定义输入有两种分成两组的方案。运行 `sh tests/run.sh` 验证离线功能。浏览器中选择简体中文和五组，切换最低、最高，或直接点选一对院系。工作坊和地区示例为模拟数据。

输入的每行依次为名称、左侧成功数、左侧总数、右侧成功数、右侧总数。总数范围为 1 至 100 万，只用整数字面量。min 对合并后每组的两侧分别生效。apart 使用从 0 开始的行号。自由合并支持 2 至 13 行，ordered 为 true 时最多 48 行，且分组须连续。报告含原始输入，分享前请检查。

两侧采用相同权重，即合并后每组占总人数的比例。直接汇总和保留原类别两项不受合并限制。离散极值之间的差值未必可达。请根据实际含义确定哪些类别可以合并。结果仅描述分类敏感性，不能推断因果或歧视，也不代表置信区间。独立穷举通过 775 例，完整复现及反例见[技术报告](REPORT.md)。
