# 采集程序

HumanCOIN 使用 **HumanCOIN-Collect** 采集——与数据集一同维护的开源采集程序。它运行在一台采集工作站上，把全部传感器接入同一个 session，产出原始 session 数据，之后再处理成发布表。

本章是采集端手册。[数据](data.md) 讲发布出去的数据是什么，[下载与使用](download.md) 讲怎么消费它；本章讲它是怎么产生的：采集程序、工位配置和录制流程。

## 它是什么

程序负责采集端。它不下载或读取数据集，只产出发布流水线消费的原始 session：

```text
设备数据流  →  原始 session（npz / mp4 / wav + QC）  →  打包  →  每流 Parquet + 主索引 + MP4/WAV
```

| | |
|---|---|
| 角色 | HumanCOIN 的采集端 |
| 输入 | ego 头环、RGB/深度相机、眼动仪、EEG、EMG、MANUS 手套、VIVE Tracker、UDP marker |
| 每条 take | 一个原始 session 目录：原生流 + `meta.yaml` + QC 报告 |
| 发布 | 每流 Parquet + 主索引 + MP4/WAV，由 session 打包而来 |
| 主机 | 一台 Windows 或 Linux 工作站；设备之间不做菊花链 |

程序到原始 session 和打包数据集为止。它不是下载器/读取器，也不是深度、位姿、EEG/EMG 处理或标注工具；这些见 [下载与访问](download.md)、[磁盘上的格式](format.md) 与 [使用数据](usage.md)。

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

## 安装

### 前置条件

- Python 3.10+（recorder 和打包器使用同一版本）。
- `PATH` 上有含 libx265 的 `ffmpeg`；Windows 上改用 `third_party/` 里自带的 `ffmpeg.exe` / `ffprobe.exe`。
- 仓库 Releases 的 `third_party.zip`：MANUS SDK、`manus_glove`、Windows ffmpeg 二进制。
- 只有打包机需要 `mf_lerobot`。

### 1. Python 环境

```bash
git clone https://github.com/FlagOpen/HumanCOIN-Collect.git
cd HumanCOIN-Collect

conda create -n collect python=3.10
conda activate collect
python -m pip install -r requirements.txt
python -m pip install -e .
```

用 `python -m pip`，不要用裸 `pip`：裸 `pip` 可能指向系统 Python，报 `externally-managed-environment`。

### 2. third_party

从仓库 **Releases** 下载 `third_party.zip`，解压到仓库根目录，确保结构为：

```text
HumanCOIN-Collect/
├── src/
├── scripts/
├── configs/
└── third_party/
    ├── ffmpeg.exe
    ├── ffprobe.exe
    ├── MANUS_Core_3.1.1_SDK/
    └── manus_glove/
```

### 3. MANUS 手套包

```bash
python -m pip install -e third_party/manus_glove
```

MANUS SDK 需要先完成标定；见 [MANUS Metaglove](https://github.com/FlagOpen/HumanCOIN-Collect/blob/main/docs/manus.md)。

### 4. 打包机（可选）

运行 `pack_daily.py` 的机器还需要姊妹项目 `mf_lerobot`：

```bash
git clone https://github.com/Koorye/Multi-Frequency-LeRobot.git ../Multi-Frequency-LeRobot
python -m pip install -e ../Multi-Frequency-LeRobot
python -m pip install lerobot==0.3.3
```

## 快速开始

在已经配置好的工位上，跑通一条 session 的最短路径：

```bash
# 1. 工位配置（一次性;已存在的文件不会被覆盖）
cp -n configs/templates/*.yaml configs/

# 2. 按工位修改 configs/recorders.yaml
#    相机 idx、EMG 串口、头环 IP、tracker 序列号、启用哪些 slot

# 3. 预检全部启用的 recorder
python scripts/preflight.py

# 4. 录一条图纸模式 session
python scripts/run_session_env.py --session-dir data/session-day

# 5. 打包当天数据（仅打包机）
python scripts/pack_daily.py --date 2026-10-15
```

完整工位配置见 [工位配置](collection-setup.md)；采集员流程、QC 与打包见 [录制流程](collection-workflow.md)。

## 工位硬件

程序面向 [硬件配置](collection.md#硬件配置) 表中的设备与原生频率；该表是参考，这里不重复。一个工位 = 一台 Windows/Linux 主机 + 表中的设备 + 稳定的 USB 口或网络地址 + third_party SDK。

## 原始 session 与发布数据

原始 session 在本地，保留全部原生流；发布数据集见 [磁盘上的格式](format.md) 与 [读取与对齐](reading.md)。

| | 原始 session（本地） | 发布数据集 |
|---|---|---|
| 元信息 | `meta.yaml` | `meta/info.json`、`meta/tasks.jsonl`、`meta/collect_info.jsonl` |
| 传感器数据 | 每槽位 `*.npz`、`*.mp4`、`*.wav`，原生频率 | 每流 Parquet、MP4 视频、WAV 音频 |
| QC | `qc_report.json`、`qc.html` | `meta/qc_reports.jsonl` |
| 时间基 | 各传感器 PC/设备钟 | 30 fps 主索引 + 逐流时间戳 |

原始 session 目录大致如下：

```text
data/session-day/2026-10-15-10-00-00/
├── meta.yaml
├── ego_headband/        # 多路 mp4 + microphone.wav + 时间戳 npz
├── cam_left_wrist/      # frames.mp4 + 时间戳 npz
├── cam_right_wrist/
├── cam_third/
├── eeg/                 # eeg.npz（波形 + 阻抗门禁结果）
├── emg_left/  emg_right/
├── eye/                 # eye.npz + eye.mp4
├── hand_pose/           # 40 通道 ergonomics + 50 节点骨架
├── position/            # tracker 位姿 + roles
├── marker/
├── qc_report.json
└── qc.html
```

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
| 配置工位（recorder、屏幕、session） | [工位配置](collection-setup.md) |
| 跑一条 session（预检、图纸/任务模式、n/r/f/q） | [录制流程](collection-workflow.md) |
| 了解采了什么、怎么处理 | [采集与处理](collection.md) |
| 处理已发布数据 | [磁盘上的格式](format.md)、[读取与对齐](reading.md)、[使用数据](usage.md) |
| 查看版本变化 | 仓库 `CHANGELOG.md` |
