# Data, interpretation and license

The Berkeley example contains 24 aggregate counts for the six largest departments in the fall 1973 graduate admissions data. The two sides follow the historical female and male categories. Only numerical facts and department letters were transcribed. Totals combine admitted and rejected counts. No individual records are present.

- [UCBAdmissions dataset documentation](https://stat.ethz.ch/R-manual/R-devel/library/datasets/html/UCBAdmissions.html) and [numeric cells](https://vincentarelbundock.github.io/Rdatasets/csv/datasets/UCBAdmissions.csv).
- Historical context from Bickel, Hammel and O'Connell (1975), [Sex Bias in Graduate Admissions](https://doi.org/10.1126/science.187.4175.398).
- [SAS STDRATE direct standardization](https://support.sas.com/documentation/cdl/en/statug/68162/HTML/default/statug_stdrate_details14.htm) describes weighting stratum-specific rates. Here both sides use the combined population within each proposed group. Exploratory grouping choices have no implied historical authority.

Workshop and district counts are synthetic. No code, screenshots or prose from the data or methods references are bundled. Original code and documentation use the MIT license. Optional browser tests use Playwright and playwright-core (Apache-2.0), axe-core (MPL-2.0), optional fsevents (MIT) and separately installed Chromium. No third-party runtime packages or remote assets.

## 简体中文

伯克利示例使用 1973 年秋季六个最大院系的研究生录取汇总数字。沿用历史数据中的女性和男性分类，仅记录院系代号和汇总数，不含个人记录。标准化按合并后各组占总人数的比例加权。合并方案仅用于敏感性分析。工作坊与地区数据均为模拟。原始代码与文档使用 MIT 许可。
