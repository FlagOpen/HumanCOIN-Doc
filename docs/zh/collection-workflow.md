# 录制流程

本页从 [工位配置](collection-setup.md) 之后开始：工位已配置好，采集员准备开录。内容包括预检、三个入口、保留/重采/退出、QC 与打包。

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

## QC

每条录完自动跑 QC。控制台打印报告，数据目录旁写出 `qc_report.json` 和 `qc.html`；HTML 自包含，浏览器直接打开。

```bash
# 手动重跑 QC
python scripts/qc.py data/session-day/2026-10-15-10-00-00

# 重新生成 HTML（可去掉相机画面）
python scripts/qc_report.py data/session-day/2026-10-15-10-00-00
python scripts/qc_report.py data/session-day/2026-10-15-10-00-00 --no-frames

# 刷新一整天
python scripts/qc_batch.py data/session-day --date 2026-10-15
```

QC 只供参考，不改变录制结果。有 ERROR 的 session 不打包；录制中故障退出的 session 跳过 QC，直接判 failed。

## 打包

打包通常在另一台打包机上，也可以在采集机跑。它读取 session，按 `RUN_START..RUN_END` marker 窗口裁剪，把视频截到 30 fps 主时间轴，写出多频率 LeRobot 数据集。

```bash
# 打包今天
python scripts/pack_daily.py

# 指定日期 / 批次根 / 输出根
python scripts/pack_daily.py --date 2026-10-15
python scripts/pack_daily.py --date 2026-10-15 --source data/session-batch1 --out data/lerobot/batch1

# 常用参数
python scripts/pack_daily.py --force            # 覆盖已有输出
python scripts/pack_daily.py --full             # 忽略 marker 窗口
python scripts/pack_daily.py --max-episodes 2   # 只试打包前两条

# 单条 session -> 独立数据集
python scripts/pack_episode.py data/session-day/2026-10-15-10-00-00

# 多进程加速版；参数相同，另有 --workers N
python scripts/pack_daily_fast.py --date 2026-10-15 --workers 8
```

输出：

```text
data/lerobot/2026-10-15-100029-103512/
├── meta/info.json
├── meta/tasks.jsonl
├── meta/qc_reports.jsonl
├── meta/collect_info.jsonl
├── data/chunk-000/episode_000000/observation.state.parquet
├── data/chunk-000/episode_000000/observation.eeg.parquet
└── videos/chunk-000/observation.images.head_left_rgb/episode_000000.mp4
```

完整布局见 [采集程序](collection-program.md#原始-session-与发布数据) 与 [磁盘上的格式](format.md)。

## 常见问题

| 现象 | 可能原因 / 处理 |
|---|---|
| 预检某一 slot 红 | 设备没连、`idx`/串口/IP 错、SDK 没装；修好后重跑 |
| 磁盘低于 50 GB | 先打包或删旧 session；写满会损坏全部 recorder |
| 录制中提示“链路没有数据 / 连接已死” | USB/供电/网络断开；检查设备，按 `r` 重采 |
| 录制中提示“tracker pose 无效” | tracker 被遮挡或光塔被挡；恢复视线，按 `r` |
| 重启后相机 idx 变了 | USB 枚举顺序漂移；用 `map_cameras.py` 重新指认并改 `idx` |
| EMG 时间戳大量重复 | 旧数据未重建；跑一次 `rebuild_emg_timestamps.py` |
| `git pull` 后报配置键不存在 | 模板更新了；diff `configs/templates/*.yaml` 与 `configs/*.yaml`，合并新键 |
| Windows 下 Ctrl+C 不响应 | 入口脚本需以 `__main__` 运行（仓库脚本已处理）；给子进程一点收尾时间 |

## 下一步

- [工位配置](collection-setup.md)：`recorders.yaml`、显示、session 默认值、预检。
- [采集程序](collection-program.md)：架构、安装、原始与发布数据。
- [采集与处理](collection.md)：原始 session 如何变成发布表。
