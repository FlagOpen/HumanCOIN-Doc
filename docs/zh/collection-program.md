# 采集程序

HumanCOIN 使用 **HumanCOIN-Collect** 采集——与数据集一同维护的开源采集程序。它运行在一台采集工作站上，把全部传感器接入同一个 session，产出原始 session 数据，之后再处理成发布表。

## 它是什么

程序负责采集端。它不下载或读取数据集，只产出发布流水线消费的原始 session：

```text
设备数据流  →  原始 session（npz / mp4 / wav + QC）  →  打包  →  每流 Parquet + 主索引 + MP4/WAV
```

- 负责设备接入、session 编排、录制时钟、故障处理、QC 与打包。
- 每条 take 一个目录：原生传感器流、`meta.yaml`、`qc_report.json`、`qc.html`。
- 单主机运行，设备之间不做菊花链。

## 架构

launcher 是唯一决定 session 起停的进程。每个传感器运行在自己的子进程里，慢设备或死设备不会拖住其他路。

1. **每传感器 recorder。** 每个设备一个 recorder 进程，独占自己的 SDK、数据流和本地时间戳。可选 SDK 懒加载；每个模态都有 `dummy` 实现，没有硬件也能跑通管线。
2. **两段式启动。** launcher 打开全部设备、开始预热，等每一路都产出数据后才广播 `commit`：预热数据丢弃，会话时钟从零点起算。
3. **故障保护（fail-fast）。** recorder 发现链路静默、数据停发或位姿无效就抛错；launcher 停止本条录制，其余 recorder 正常收尾并落盘。无法证明每一路健康的数据到不了 `commit`。
4. **QC 与打包。** 录制结束后，QC 产出 `qc_report.json` 和自包含的 `qc.html`；打包按 marker 窗口裁剪、把视频对齐到 30 fps 主时间轴，写出多频率 LeRobot 布局。

<p align="center">
  <img src="/assets/collection-program-flow-zh.svg" alt="采集程序流程：打开设备、预热、确认每一路、commit、录制、保存与 QC" width="100%">
  <br>
  <sub>两段式启动与故障保护：commit 是 session 零点，某一路死亡时停止本条，而不是产出缺模态的 episode。</sub>
</p>

## 工位硬件

程序面向 [硬件配置](collection.md#硬件配置) 表中的设备与原生频率；该表是参考，这里不重复。一个工位 = 一台 Windows/Linux 主机 + 表中的设备 + 稳定的 USB 口或网络地址 + third_party SDK。

## 软件与快速开始

要求：Python 3.10+、含 libx265 的 ffmpeg、`third_party` 二进制包（MANUS SDK、`manus_glove`、Windows 的 ffmpeg/ffprobe）；打包机还需要 `mf_lerobot`。

```bash
conda create -n collect python=3.10 && conda activate collect
pip install -r requirements.txt && pip install -e .
# 从仓库 Releases 下载 third_party.zip,解压到仓库根目录
pip install -e third_party/manus_glove
cp -n configs/templates/*.yaml configs/          # 然后按工位改配置
python scripts/preflight.py
python scripts/run_session_env.py --session-dir data/session-day
python scripts/pack_daily.py --date 2026-10-15   # 仅打包机需要
```

这是跑通一条 session 的最短路径。完整安装、工位配置、采集员流程、打包与排障见 [HumanCOIN-Collect 仓库](https://github.com/FlagOpen/HumanCOIN-Collect)。

## 原始 session 与发布数据

原始 session 在本地，保留全部原生流；发布数据集见 [磁盘上的格式](format.md) 与 [读取与对齐](reading.md)。

| | 原始 session（本地） | 发布数据集 |
|---|---|---|
| 元信息 | `meta.yaml` | `meta/info.json`、`meta/tasks.jsonl`、`meta/collect_info.jsonl` |
| 传感器数据 | 每槽位 `*.npz`、`*.mp4`、`*.wav`，原生频率 | 每流 Parquet、MP4 视频、WAV 音频 |
| QC | `qc_report.json`、`qc.html` | `meta/qc_reports.jsonl` |
| 时间基 | 各传感器 PC/设备钟 | 30 fps 主索引 + 逐流时间戳 |

打包是两边交汇的地方：session 按 `RUN_START..RUN_END` 裁剪，视频截到主时间轴，QC 报告随包写进 `meta/qc_reports.jsonl`。原始 session 本身不随发布数据集提供。

## 可复现性说明

采集模型可复现，具体数值不一定。设备型号、固件、驱动与标定决定位姿、手指和注视的精度，原始流不随数据集发布，无法逐位对比。

| 可从仓库复现 | 现场相关 |
|---|---|
| 设备清单、原生频率、session 结构 | 相机 idx、USB 口、串口、设备 IP |
| 两段式启动与 fail-fast 行为 | tracker 序列号与角色绑定 |
| QC 字段与打包布局 | 固件/驱动版本、厂商 SDK 构建 |
| 安装、配置模板、采集员流程 | MANUS `.mcal`、眼动标定、tracker 变换 |
| 处理与发布格式 | 房间布局、光照、物体摆放、图纸池 |

因此复现一个工位，复现的是**配置与流程**，然后在现场重新标定；不是复现录到的数值。

## 下一步去哪

| 我想…… | 读 |
|---|---|
| 安装并跑通一条 session | [HumanCOIN-Collect README](https://github.com/FlagOpen/HumanCOIN-Collect) |
| 操作工位（图纸、任务列表、n/r/f/q） | 仓库 `docs/operator-guide.md` |
| 配置硬件（相机、EMG、tracker、MANUS） | 仓库 `docs/` 指南与 [硬件配置](collection.md#硬件配置) |
| 配置 recorder、屏幕与工位 | 仓库 `configs/` |
| 查看版本变化 | 仓库 `CHANGELOG.md` |
| 处理已发布数据 | [磁盘上的格式](format.md)、[读取与对齐](reading.md)、[使用数据](usage.md) |
