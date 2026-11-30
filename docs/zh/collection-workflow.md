# 采集流程

本页从 [安装](collection-install.md) 和 [采集配置](collection-config.md) 之后开始：工位已配置好，采集员准备开录。内容包括预检、三个入口、保留/重采/退出和原始 session。QC 与打包含在 [质量检查与打包](collection-qc-packing.md)。

```mermaid
flowchart TD
  P["预检全部启用的 recorder"] --> M{"选择入口"}
  M -->|"图纸模式"| DR["显示图纸<br/>照图摆放<br/>s + Enter"]
  M -->|"任务列表"| TK["任务提示"]
  M -->|"视频打分"| VD["trial 提示"]
  DR --> L["launcher: open → pre-roll → confirm → commit"]
  TK --> L
  VD --> L
  L --> R["录制 + 刺激"]
  R --> Q["自动 QC"]
  Q --> K{"n / r / q"}
  K -->|"n / q"| OK["success + 台账"]
  K -->|"r"| ITEM["重新显示图纸 / 任务 / trial"]
  ITEM --> L
```

## 每次开录前

再跑一次预检；昨天正常的工位，今天可能少一台相机或一个 tracker。

```bash
conda activate collect
python scripts/preflight.py
```

汇总必须全绿。预检还会检查磁盘：剩余低于 50 GB 拒绝开录（多路 session 约 1 GB/分钟），低于 100 GB 警告。

## 选择入口

| 入口 | 队列 | 适用 |
|---|---|---|
| `run_session_env.py` | `configs/environments/` 里未采集的图纸 | 图纸/摆放协议（默认） |
| `run_session_tasks.py` | `configs/tasks.yaml` | 任务列表协议，不用图纸 |
| `run_session_video.py` | `configs/videos/<子集>/` | RLHF 视频打分范式 |

三个入口共用 launcher、recorder、QC 和 status 处理，区别只在队列和刺激程序。

### 图纸模式

```bash
python scripts/run_session_env.py --session-dir data/session-day
python scripts/run_session_env.py --session-dir data/session-day --seed 42
python scripts/run_session_env.py --session-dir data/session-day --auto-keep
```

打印队列后按 Enter 开始。每一项：

1. 目标图纸全屏打开，顶部显示场景名与图纸编号。
2. 照图摆放实物。
3. 按 **s**，再按 **Enter**。图纸关闭，launcher 启动 recorder 和刺激程序。
4. 刺激结束，自动跑 QC，出现保留/重采/退出提示。

没有按 `s + Enter` 就关掉图纸窗口 = 取消本次：不录制，图纸仍留在池里。

### 任务列表模式

```bash
python scripts/run_session_tasks.py --session-dir data/session-day
python scripts/run_session_tasks.py --session-dir data/session-day --stim paradigm1
```

队列来自 `configs/tasks.yaml`；指令屏显示任务名。后续录制 → QC → n/r/f/q 完全一致。

### 视频打分模式

```bash
python scripts/run_session_video.py --subset 盖笔盖
python scripts/run_session_video.py --subset 盖笔盖 --n-trials 4 --dry-run
```

每条 trial 是一次独立录制：刺激播放一组 success/fail 视频，被试打分，结果 JSON 和播放的视频会拷进本次 session 目录。该模式自动保留成功录制（每条 trial 不问 n/r/f/q）。

## 保留 / 重采 / 退出

每条录完输入一个字母 + Enter：

| 输入 | 含义 | 台账 |
|---|---|---|
| `n` | 保留本条，下一条 | QC 无错才写入 |
| `r` | 本条失败，立即重录同一项 | 不写；图纸/任务回到池里 |
| `q` | 保留本条并退出 session | 同 `n` |

结局写进该 session 的 `meta.yaml` `status` 字段：

| 条件 | `status` |
|---|---|
| QC 有 ERROR | `error`（无论按什么键） |
| QC 无错且按 `r` | `failed` |
| QC 无错且按 `n` / `q` | `success` |
| 录制中 recorder 异常退出、无人值守 | `failed` |

只有 `success` 会写图纸台账（`configs/environments/<场景>/used.yaml`）或视频子集台账。

## Session 目录

每条 take 在批次根下生成一个时间戳目录；重录会加后缀，绝不覆盖上一条：

```text
data/session-day/2026-10-15-10-00-00/
├── meta.yaml            # 版本、任务/图纸、开始时间、recorder 名、status
├── ego_headband/        # 多路 mp4 + microphone.wav + 时间戳 npz
├── cam_left_wrist/      # frames.mp4 + 时间戳 npz
├── cam_right_wrist/
├── cam_third/
├── eeg/                 # eeg.npz（波形 + 阻抗门禁）
├── emg_left/  emg_right/
├── eye/                 # eye.npz + eye.mp4
├── hand_pose/           # ergonomics + 骨架
├── position/            # tracker 位姿 + roles
├── marker/
├── qc_report.json
└── qc.html
```

批次根名字自取（上面的 `data/session-day` 只是示例）；不同班次/批次用不同根目录，数据不要混放。

## 录制中

控制台每隔几秒打印一次心跳，包含每个字段的样本数和速率。正常的 session 应该每个字段都在增长。

设备死亡时，recorder 抛错，launcher 立即停止本条；其余 recorder 仍会落盘。控制台会点名失败的 slot，该 session 标记 failed，跳过 QC，回到 n/r/f/q 提示（按 `r` 重采）。常见原因：USB 掉线、设备断电、eye/EMG/头环的半开 TCP、MANUS 手套停发、tracker 位姿无效。

## 下一步

- [质量检查与打包](collection-qc-packing.md)：QC 报告、处理与打包。
- [采集配置](collection-config.md)：逐模态选择与参数。
- [硬件配置](collection.md)：设备与原生频率。
