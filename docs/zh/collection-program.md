# 采集程序

HumanCOIN 使用 **HumanCOIN-Collect** 采集——与数据集一同维护的开源采集程序。它运行在一台采集工作站上，把全部传感器接入同一个 session，产出原始 session 数据，之后再处理成发布表。

本页只描述稳定的、面向数据集的采集模型。安装命令、工位配置、采集员流程和排障都在 [HumanCOIN-Collect 仓库](https://github.com/FlagOpen/HumanCOIN-Collect) 里，随版本变化；这些细节以仓库为准。

## 它做什么

- **设备接入。** 一台主机接入 ego 头环、USB/RealSense 相机、Pupil Neon 眼动、Curry/BrainCo/Intan/Blackrock 脑电、WAVELETECH 肌电、MANUS 手套、VIVE Tracker 与 UDP marker。可选 SDK 全部懒加载，每个模态都有 `dummy` 版本，可在没有硬件时跑通整条管线。
- **一个 session，一条时钟。** 每个传感器一个子进程；launcher 只有在每一路都产出首条数据之后才正式开始 session。
- **故障保护。** 录制中任一路死亡——USB 掉线、设备断电、半开 TCP、手套停发、tracker 位姿无效——recorder 原地抛错，launcher 立即收摊，其余模态照常落盘。
- **QC 与打包。** 自动质量检查产出 `qc_report.json` 和自包含的 `qc.html`；打包把 session 转成 [磁盘上的格式](format.md) 所述的多频率 LeRobot 布局。

## 一次 session 如何开始

```text
打开全部设备  →  预热 pre-roll  →  确认每一路都在出数  →  commit  →  录制  →  保存 + QC
                                        │
                                        └─ 任一路缺失 → 中止,预热数据丢弃
```

预热阶段保证“设备打开了但根本没在推流”不会进入正式 session。`commit` 是 session 的零点：预热数据被丢弃，会话时钟从此刻起算。录制中 recorder 一旦发现链路静默、数据停发或位姿无效就抛错；launcher 停止本条录制，其余模态正常收尾。

这也是发布 episode 不会以“某一路根本没起来”开头的原因：无法证明每一路健康的数据到不了 `commit`；录制中途丢流的数据会判为 failed，不会冒充成功。

## 原始 session 与发布数据

原始 session 保留各设备的原生流和 QC 证据：

| 路径 | 内容 |
|------|------|
| `meta.yaml` | 程序版本、任务/图纸、开始时间、各路 recorder 名 |
| `<slot>/` | 每传感器 `*.npz` 与 `*.mp4`/`*.wav`，以及 recorder 日志 |
| `qc_report.json`、`qc.html` | 本条 session 的 QC 结论与自包含报告 |

打包时按 marker 窗口（`RUN_START..RUN_END`）裁剪，视频截到 30 fps 主时间轴，写出发布布局：每流一个 Parquet、主索引、MP4 视频、WAV 音频，以及 `meta/qc_reports.jsonl`。发布侧细节见 [磁盘上的格式](format.md) 与 [读取与对齐](reading.md)。

## 复现一个采集工位

一个采集工位大致需要：

1. Windows 或 Linux 主机，Python 3.10+，ffmpeg（含 libx265）。
2. third_party 二进制包（MANUS SDK；Windows 的 ffmpeg/ffprobe；`manus_glove` 包）。
3. [硬件配置](collection.md#硬件配置) 表中的设备，每台绑定稳定的 USB 口或网络地址。
4. 从仓库模板生成的工位配置，把相机 idx、串口、设备 IP、tracker 序列号钉到本工位。
5. 一次 preflight：逐个打开 recorder，确认每一路都在出数。

具体命令、YAML 键和采集员步骤由仓库维护：

| 我想…… | 读 |
|--------|----|
| 安装并跑通一条 session | [HumanCOIN-Collect README](https://github.com/FlagOpen/HumanCOIN-Collect) |
| 配置设备/指认相机、EMG 口、tracker | 仓库 `docs/` 硬件指南 |
| 操作工位（图纸、任务列表、n/r/f/q） | 仓库 `docs/` 采集员手册 |
| 配置 recorder 与屏幕 | 仓库 `configs/` 与 `docs/` |
| 打包数据、读 QC | 仓库 `docs/` 打包/QC 说明 |
| 处理已发布数据 | [磁盘上的格式](format.md)、[读取与对齐](reading.md)、[使用数据](usage.md) |

> 仓库是命令、配置键和版本相关行为的唯一事实源；本页只描述稳定的采集模型。

## 许可

采集程序以 Apache-2.0 发布；数据以 CC BY-NC 4.0 发布。详见 [许可](reference.md#许可)。
