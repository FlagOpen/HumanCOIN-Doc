# 质量检查与打包

本页讲一条 take 之后的事：自动 QC 报告、把原始 session 处理成发布表的流程，以及写出多频率 LeRobot 数据集的打包命令。

```mermaid
flowchart LR
  RAW["原始 session"] --> QC["QC"]
  QC -->|"无错"| PACK["打包"]
  QC -->|"ERROR"| DROP["不打包"]
  PACK --> DS["发布数据集"]
```

## 每条录完自动 QC

launcher 结束 session 时自动跑 QC，在数据目录旁写出 `qc_report.json` 和自包含的 `qc.html`；控制台同时打印报告。HTML 把所有传感器画在同一条时间轴上，方便对比同一时刻的相机冻结和 EMG 掉线。

```bash
# 手动重跑一条或多条 session
python scripts/qc.py data/session-day/2026-10-15-10-00-00
python scripts/qc.py data/session-day/2026-10-15-10-00-00 --json report.json

# 重新生成 HTML（可去掉相机画面）
python scripts/qc_report.py data/session-day/2026-10-15-10-00-00
python scripts/qc_report.py data/session-day/2026-10-15-10-00-00 --no-frames

# 刷新一整天
python scripts/qc_batch.py data/session-day --date 2026-10-15
```

检查项可组合，阈值在 `configs/checker.yaml`：

| 检查 | 抓什么 |
|---|---|
| `FrameCountMatch` | 视频帧数与时间戳数不一致 |
| `BlackFrame` / `Freeze` | 黑屏、相机冻结 |
| `TimestampGap` / `TimestampSanity` | 时间缺口、非单调或异常时间戳 |
| `DeviceCount` / `ValidAlways` / `Teleport` | tracker 台数、无效位姿、瞬移 |
| `ExpectedRate` / `DeadChannel` / `NanFraction` | 采样率异常、死通道、NaN 掉线 |
| `SkeletonDropout` / `ValueJump` | 手套骨架掉线、跳变 |

QC 不改变录制结果。有 ERROR 的 session 不打包；录制中故障退出的 session 跳过 QC，直接判 failed，不冒充成功。

## 从原始 session 到发布表

QC 是第一道门；发布流水线再把原始 session 变成 [磁盘上的格式](format.md) 里的表：

| 阶段 | 做什么 | 发布什么 |
|---|---|---|
| 同步与标定 | 样本相对 episode 起点打时间戳；记录到达偏移；相机、tracker 与眼动仪按 session 标定 | 时间戳、内参、畸变、校正参数与 tracker 变换 |
| 几何与运动 | 深度由同步立体对经 FoundationStereo 得到；逐帧投影点云；手部在重叠视频窗口上重建并锚定到深度 | 深度、点云、头/腕/胸位姿与手指运动学 |
| 注视 | 受控 L3 由眼动仪以 200 Hz 实测；其余由视频模型以 30 Hz 预测 | `eye_gaze` 与 `eye_gaze_predict` |
| 肌电 | 零相位 20–450 Hz 带通与 50 Hz 梳状陷波；保留原始与去噪轨迹 | `*_emg_raw` / `*_emg_denoise` |
| 脑电 | 去均值、0.5–100 Hz 带通、50 Hz 陷波、坏导联检测、ICA、插值与平均参考 | 原始与清洗后的脑电表 |
| 标注与质检 | 生成步骤标注并人工审核；每条 session 写完后逐流检查 | 结构化标注 JSON、`qc_reports.jsonl`；失败 session 重采 |

## 打包

打包按 `RUN_START..RUN_END` marker 窗口裁剪，把视频截到 30 fps 主时间轴，把时间戳 rebase 到 RUN_START，写出多频率 LeRobot 布局。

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

打包细节：

- **主时钟**：独立 30 fps 时间轴（`t_k = RUN_START + k/30`）；不用任何 recorder 时间戳当主轴。
- **视频**：ffmpeg 直接截窗并归一化到 30 fps；每路截完自验帧数对齐。
- **时间戳**：统一 rebase 到 RUN_START；头环用设备钟映射，EEG 用 marker 拟合到 PC 钟。
- **QC 边车**：`meta/qc_reports.jsonl` 把源 session 的 QC 报告带进数据集。
- **丢弃流**：只在部分 session 出现的特征会从整个数据集剔除，保证 `meta/info.json` 在每个 episode 完整。
- **单行流**：`observation.eeg_impedance` 是 timestamp 固定 0 的常量流，不过窗口、不平移。

发布侧细节见 [磁盘上的格式](format.md) 与 [读取与对齐](reading.md)。

## 常见问题

| 现象 | 可能原因 / 处理 |
|---|---|
| QC 报缺模态 | 设备死了或被禁用；看 session 日志和 `meta.yaml` 的 `status` |
| QC 首端 `TimestampGap` | 写盘管线没预热；确认 v1.5.3+ 并看 session 日志 |
| 打包报输出目录已存在 | 用 `--force` 或换 `--out` |
| 打包丢了某个特征 | 至少一个 session 缺该流；统一工位配置后重打 |
| qc.html 太大 | `qc_report.py <session> --no-frames` 或调低 `--fps` / `--thumb-width` |
| 旧数据 EMG 时间戳大量重复 | 跑一次 `rebuild_emg_timestamps.py --write` |

## 下一步

- [采集流程](collection-workflow.md)：预检、入口与 n/r/f/q。
- [采集配置](collection-config.md)：逐模态参数。
- [磁盘上的格式](format.md) / [读取与对齐](reading.md)：发布数据。
