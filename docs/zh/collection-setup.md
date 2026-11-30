# 工位配置

本页是采集程序的 `configs/` 层：把仓库模板变成一台可用的工位，把每台设备绑定到 slot，并在开录前证明工位就绪。

## 总览

仓库只跟踪 `configs/templates/`；每个工位自己的 `configs/*.yaml` 不入 git。这样 `git pull` 只会更新模板，不会悄悄改掉一台正在工作的工位配置。

工位分三层：

| 层 | 文件 | 控制什么 |
|---|---|---|
| 设备 | `configs/recorders.yaml` | 每个 slot 用哪个 recorder、地址、速率、超时 |
| 显示 | `configs/displays.yaml` | 每块屏幕的全屏/窗口与分辨率 |
| 会话 | `configs/session.yaml` | 图纸/任务模式、刺激程序、采集编号、自动打包 |

`configs/stim.yaml`、`configs/assist_console.yaml`、`configs/tasks.yaml`、`configs/markers.yaml`、`configs/checker.yaml`、`configs/meta.yaml` 是课题级配置，通常原样拷贝。

## 1. 生成工位配置

```bash
cp -n configs/templates/*.yaml configs/
```

`-n` 不会覆盖已有的工位配置。`git pull` 之后，比较模板与工位文件，只把变化的键合进来：

```bash
diff configs/templates/recorders.yaml configs/recorders.yaml
```

## 2. recorders.yaml

`recorders.yaml` 是 **slot → recorder** 的映射。slot 名同时是输出目录和进程身份；`name` 只是写进 `meta.yaml` 的设备显示名。

```yaml
recorders:
  ego_headband:
    enabled: true
    kind: net_ego_headband
    name: "Ego Headband V1.5"
    host: "<HEADBAND_IP>"          # 有线 TCP server 地址
    port: 5577
    hz: 201                        # 轮询上限,不是相机/传感器采样率
    link_timeout: 0.0              # 0 = 关闭;见下方故障保护说明
    open_timeout: 60

  cam_left_wrist:
    enabled: true
    kind: opencv_camera
    name: "JIERUIWEITONG FH868"
    idx: <LEFT_CAM_IDX>
    hz: 30

  cam_right_wrist:
    enabled: true
    kind: opencv_camera
    name: "JIERUIWEITONG FH868"
    idx: <RIGHT_CAM_IDX>
    hz: 30

  cam_third:
    enabled: true
    kind: opencv_camera
    name: "Intel RealSense D455f"
    idx: <THIRD_CAM_IDX>
    hz: 30

  eeg:
    enabled: true
    kind: curry_eeg
    name: "Compumedics Neuroscan SynAmps2"
    host: "127.0.0.1"
    port: 4455
    hz: 1000
    open_timeout: 30               # 含开录阻抗门禁

  emg_left:
    enabled: true
    kind: weili_emg
    name: "WLEMGUV2A"
    port: "<EMG_LEFT_PORT>"        # 如 COM31 或 /dev/ttyACM0;空 = 自动探测
    baud: 921600
    link_timeout: 0.1

  emg_right:
    enabled: true
    kind: weili_emg
    name: "WLEMGUV2A"
    port: "<EMG_RIGHT_PORT>"
    baud: 921600
    link_timeout: 0.1

  eye:
    enabled: true
    kind: neon_eye_async
    name: "Pupil Labs Neon Wearable Eye Tracker"
    hz: 1000
    open_timeout: 120              # Neon 发现 + 传感器预热

  hand_pose:
    enabled: true
    kind: manus_hand_pose
    name: "MANUS Metaglove Pro Haptics"
    hz: 1000
    open_timeout: 60

  position:
    enabled: true
    kind: openvr_position
    name: "HTC VIVE Tracker 3.0"
    device_classes: tracker
    expected_devices: 3
    role_serial_map: {"left_wrist": "<SERIAL_L>", "right_wrist": "<SERIAL_R>", "head": "<SERIAL_H>"}
    require_all_valid: true
    hz: 1000

  marker:
    enabled: true
    kind: udp_marker
    name: "UDP Marker"
    host: "127.0.0.1"
    port: 9999
    hz: 30
```

完整 slot 表：

| Slot | `kind` | 设备 | 关键参数 |
|---|---|---|---|
| `ego_headband` | `net_ego_headband` | Ego Headband V1.5 | `host`、`port`、`open_timeout`、`audio_enabled` |
| `cam_left_wrist`、`cam_right_wrist` | `opencv_camera` | USB 腕部相机 | `idx`、`hz` |
| `cam_third` | `opencv_camera` | RealSense D455f | `idx`、`hz` |
| `eeg` | `curry_eeg` / `brainco_eeg` | Neuroscan SynAmps2 / BCIGo | `host`/`port` 或自动发现、`open_timeout` |
| `emg_left`、`emg_right` | `weili_emg` | WLEMGUV2A | `port`、`baud`、`link_timeout` |
| `eye` | `neon_eye_async` | Pupil Neon | `open_timeout`、`link_timeout` |
| `hand_pose` | `manus_hand_pose` | MANUS Metaglove Pro | `open_timeout` |
| `position` | `openvr_position` | VIVE Tracker 3.0 | `expected_devices`、`role_serial_map`、`require_all_valid` |
| `marker` | `udp_marker` | ParallelBox TTL + UDP | `host`、`port` |

现场最常被问到的几点：

- **`hz` 是轮询上限，不是传感器采样率。** 30 Hz 相机用 `hz: 30`；1 kHz EEG 用 `hz: 1000` 只是为了排空缓冲。把 `hz` 调低不会让慢设备变快。
- **`open_timeout`** 覆盖连接 + 预热。Neon 给 120 s；MANUS 的 landscape + 两只手套给 60 s。
- **`link_timeout`** 是半开链路的静默判死（eye / EMG / 头环）。`0` 关闭；`0.1` 表示“出过首字节后 100 ms 没有新字节即判死”。
- **`require_all_valid`** 在任一 tracker 位姿无效（遮挡/掉线/光塔被挡）时停止本条录制。保持开启。
- **`role_serial_map`** 把角色绑到 OpenVR 序列号；映射顺序就是 npz 列序和打包特征名（`observation.left_wrist_pose` 等）。用序列号，不要用 VIVE Hub 的设备 ID。

## 3. displays.yaml

`displays.yaml` 由图纸窗口、辅助员控制台和刺激程序共同遵守，一个文件控制屏幕落点：

```yaml
displays:
  0:                     # 辅助员大屏
    mode: windowed
    width: 1920
    height: 1080
  1:                     # 采集员小屏
    mode: windowed
    width: 1920
    height: 1080
```

`mode: fullscreen` 全屏并忽略 `width`/`height`；`mode: windowed` 使用它们（0 = 跟随该屏分辨率）。

## 4. session.yaml

```yaml
mode: env                 # env = 图纸模式,tasks = 任务列表模式
stim: paradigm1           # paradigm1 / rgb / simple / sync_test
pack_episode: false       # true = 每条保留后立即打成独立 episode
collector_id: 1
max_runs: 50              # 0 = 不限
```

除 `mode`/`stim` 外的顶层键都是采集信息：开录时抄进 session 的 `meta.yaml`，打包时进 `meta/collect_info.jsonl`。`--collector-id` 与 `--set key=value` 可按次覆盖。

## 5. 工位检查清单

只改和模板不同的值。新工位通常要确认：

| 值 | 文件 | 怎么得到 |
|---|---|---|
| 相机 idx | `recorders.yaml` | `python scripts/setup/map_cameras.py` |
| RealSense idx | `recorders.yaml` | `python scripts/setup/map_realsense.py` |
| EMG 串口 | `recorders.yaml` | `python scripts/setup/map_emg.py` |
| 头环 IP | `recorders.yaml` | 设备网络页面；与主机同网段 |
| tracker 序列号 | `recorders.yaml` | `python scripts/check_vive.py --list` |
| 屏幕布局 | `displays.yaml` | 显示器编号与分辨率 |
| 采集编号 | `session.yaml` | 采集员/工位约定 |
| 刺激程序/模式默认值 | `session.yaml` | 课题协议 |

## 6. 指认设备

改 YAML 前先跑这些工具；它们会打印看到的设备，指认工具让你确认物理设备，而不是猜。

```bash
# 相机:列出全部 OpenCV idx,或全部开窗并烙上 idx
python scripts/setup/map_cameras.py --list
python scripts/setup/map_cameras.py

# RealSense:serial ↔ 实物
python scripts/setup/map_realsense.py

# EMG:一次插一台,工具 diff 新串口
python scripts/setup/map_emg.py
python scripts/check_emg.py --list

# VIVE:tracker 序列号与角色绑定
python scripts/check_vive.py --list

# 无头显时的 SteamVR Null Driver 配置
python scripts/setup/configure_steamvr_null.py --dry-run
```

MANUS 的双手配对与 `.mcal` 标定见 [MANUS Metaglove](https://github.com/FlagOpen/HumanCOIN-Collect/blob/main/docs/manus.md)；recorder 要求两只手套都在线且标定已加载。

## 7. 预检

`preflight.py` 在独立子进程里逐个打开启用的 recorder，确认数据持续到达，关闭并验证收尾；失败时给出分设备排查建议，同时检查磁盘空间。

```bash
python scripts/preflight.py
python scripts/preflight.py cam_left_wrist cam_right_wrist emg_left emg_right --probe-seconds 5
python scripts/preflight.py --out preflight.txt
```

汇总全绿才算就绪。某一 slot 失败就修那台设备再跑，不要带着红点开录。正式 session 的 launcher 里也有同样的确认闸门，但预检更便宜、报告更清楚。

## 下一步

- [录制流程](collection-workflow.md)：预检、图纸/任务模式、n/r/f/q、QC 与打包。
- [采集程序](collection-program.md)：架构与安装。
- [硬件配置](collection.md#硬件配置)：设备表与原生频率。
