# 采集配置

本页把 [硬件配置](collection.md) 里的设备映射到 recorder slot：每个模态有哪些 recorder 可选、关键参数是什么。仓库只跟踪 `configs/templates/`；每个工位保留自己的 `configs/*.yaml`，因此 `git pull` 不会覆盖正在工作的工位。

```mermaid
flowchart TD
  T["templates"] --> S["工位 yaml"]
  S --> ID["指认设备"]
  ID --> P{"预检"}
  P -->|"全绿"| R["开录"]
  P -->|"红"| S
```

## 配置分层

| 文件 | 控制什么 | 常见工位改动 |
|---|---|---|
| `configs/recorders.yaml` | slot → recorder、设备地址、速率、超时 | 相机 idx/serial、EMG 串口、头环 IP、tracker 序列号、启用哪些 slot |
| `configs/displays.yaml` | 每块屏幕的全屏/窗口与分辨率 | 显示器编号 |
| `configs/session.yaml` | 图纸/任务模式、刺激程序、采集编号、自动打包 | 协议默认值 |
| `configs/stim.yaml` | 刺激时序与全屏 | 课题级 |
| `configs/markers.yaml` | marker 码表 | 课题级 |
| `configs/checker.yaml` | QC 阈值 | 课题级 |

一次性生成工位配置：

```bash
cp -n configs/templates/*.yaml configs/
diff configs/templates/recorders.yaml configs/recorders.yaml   # git pull 之后
```

## 逐模态选择

### Ego 头环 — `net_ego_headband`

头环是 TCP server，recorder 是 client。它带头部相机、麦克风和 L2/L3 的四目前向立体对。

| 参数 | 含义 | 典型值 |
|---|---|---|
| `host` / `port` | 设备地址和推流端口 | 工位 IP、`5577` |
| `hz` | 轮询上限；每 poll 排空接收缓冲 | `201` |
| `encoder` | `auto` 优先 NVENC，否则 libx265 | `auto` |
| `audio_enabled` | 录头环麦克风到 WAV | `true` |
| `preview_ports` | 辅助台每路相机 UDP 预览 | `{}` 或 `{left:9990,...}` |
| `open_timeout` | 时钟同步握手 + 首份数据 | `60` |
| `link_timeout` | 静默判死；`0` 关闭 | `0.0` |

### 相机 — `opencv_camera` / `realsense_camera` / `depthai_camera`

| Recorder | 身份 | 适用 |
|---|---|---|
| `opencv_camera` | OpenCV 索引（`idx`） | USB UVC 相机（腕部视角、D455f 彩色当 UVC） |
| `realsense_camera` | serial | D455f + librealsense，尤其要深度 |
| `depthai_camera` | 设备/USB | OAK-D（可选） |

`opencv_camera` 参数：

| 参数 | 含义 | 典型值 |
|---|---|---|
| `idx` | OpenCV 枚举索引，**不是**物理身份 | 工位相关 |
| `width` / `height` | 请求分辨率；谈不下来会记日志 | `640`/`480` |
| `fps` | 请求帧率 | `30` |
| `fourcc` | 像素格式；高分辨率高帧率通常要 MJPG | `MJPG` |
| `hz` | 轮询上限 | `30` |
| `preview_port` | 辅助台 UDP JPEG 预览 | `0` = 关闭 |

`realsense_camera` 参数：`serial`、`width`、`height`、`fps`、`depth`（同时录对齐深度，带宽翻倍）、`hz`、`crf`/`preset`。

USB 枚举顺序会漂移。固定 USB 口，用 `scripts/setup/map_cameras.py` 指认，用 `scripts/check_cameras.py` 复核。RealSense 用 `scripts/setup/map_realsense.py` 按 serial 指认。

### 眼动 — `neon_eye_async`

Pupil Neon 通过手机 mDNS 发现，不需要配 IP。

| 参数 | 含义 | 典型值 |
|---|---|---|
| `hz` | 轮询上限 | `1000` |
| `link_timeout` | 流静默判死 | `0.1` |
| `open_timeout` | 发现 + 传感器预热 | `120` |
| `no_scene_video` | 只记 scene 时间戳 | `false` |
| `crf` / `preset` | scene 视频编码 | `23` / `medium` |

手机必须与主机同网段，Neon Companion app 必须保持打开。

### EEG — `curry_eeg` / `brainco_eeg` / `intan_eeg` / `blackrock_eeg`

| Recorder | 设备 | 身份/传输 |
|---|---|---|
| `curry_eeg` | Neuroscan SynAmps2 + Curry | `host` + `port`（默认 `127.0.0.1:4455`） |
| `brainco_eeg` | BrainCo BCIGo 32/8 | mDNS 或固定 `host`/`port` |
| `intan_eeg` / `blackrock_eeg` | Intan / Blackrock | 厂商 SDK |

`curry_eeg` 关键参数：`host`、`port`、`hz`、`open_timeout`（含阻抗门禁）。recorder 开录时触发阻抗门禁；门禁后放大器约 10 s 恢复读数。

`brainco_eeg` 关键参数：

| 参数 | 含义 | 典型值 |
|---|---|---|
| `host` / `port` | 空/0 = mDNS 发现 | `""` / `0` |
| `sample_rate` | 250 / 500 / 1000 / 2000 Hz | `250` |
| `gain` | 1、2、4、6、8、12、24 | `6` |
| `impedance_check` | 开录时跑 leadoff 门禁 | `true` |
| `impedance_max_kohm` | 单通道通过阈值 | `100` |
| `impedance_pass_rate` | 通过率下限 | `0.87` |
| `open_timeout` | 发现 + 阻抗窗口 | `60` |

### EMG — `weili_emg`

| 参数 | 含义 | 典型值 |
|---|---|---|
| `port` | COM 口 / `/dev/ttyACM*`；空 = 自动探测 | 工位相关 |
| `baud` | 串口波特率 | `921600` |
| `hz` | 轮询上限 | `1000` |
| `link_timeout` | 臂环静默判死 | `0.1` |

两条同款臂环必须都固定端口；自动探测可能让两个 slot 抓到同一台。用 `scripts/setup/map_emg.py` 和 `scripts/check_emg.py`。

### 手部姿态 — `manus_hand_pose`

| 参数 | 含义 | 典型值 |
|---|---|---|
| `hand_motion` | `NoMotion` / `IMU` / `Tracker` / `Auto` | `NoMotion` |
| `calibration_dir` | `.mcal` 所在目录；空 = `~/.cache/manus_glove` | 工位相关 |
| `left_calibration` / `right_calibration` | 文件名 | `LeftMetaglovePro.mcal` / `RightMetaglovePro.mcal` |
| `lib_path` | SDK 库路径覆盖 | 空 = 自动 |
| `hz` | 轮询上限 | `1000` |
| `open_timeout` | landscape + 双手套 + 首份数据 | `60` |

recorder 要求两只手套、每手 25 节点；骨架固定左 0-24 / 右 25-49。

### 位置 — `openvr_position`

| 参数 | 含义 | 典型值 |
|---|---|---|
| `device_classes` | OpenVR 设备类过滤 | `tracker` |
| `expected_devices` | 少于该数拒绝开录 | `3` |
| `role_serial_map` | 角色 → OpenVR 序列号；顺序即 npz 列序 | 工位相关 |
| `require_all_valid` | 位姿无效时停止本条 | `true` |
| `hz` | 轮询上限 | `1000` |

示例：

```yaml
position:
  enabled: true
  kind: openvr_position
  name: "HTC VIVE Tracker 3.0"
  device_classes: tracker
  expected_devices: 3
  role_serial_map: {"left_wrist": "<SERIAL_L>", "right_wrist": "<SERIAL_R>", "chest": "<SERIAL_C>"}
  require_all_valid: true
  hz: 1000
```

VIVE Hub 里的设备 ID（`FA61…`）不是 OpenVR 序列号。序列号从 `scripts/check_vive.py --list` 拿。

### Marker — `udp_marker`

| 参数 | 含义 | 典型值 |
|---|---|---|
| `host` / `port` | UDP 监听地址 | `127.0.0.1` / `9999` |
| `hz` | 轮询上限 | `30` |

## 最小工位示例

```yaml
recorders:
  ego_headband:
    enabled: true
    kind: net_ego_headband
    name: "Ego Headband V1.5"
    host: "<HEADBAND_IP>"
    port: 5577
    hz: 201
    open_timeout: 60

  cam_left_wrist:
    enabled: true
    kind: opencv_camera
    name: "JIERUIWEITONG FH868"
    idx: <LEFT_CAM_IDX>
    hz: 30

  emg_left:
    enabled: true
    kind: weili_emg
    name: "WLEMGUV2A"
    port: "<EMG_LEFT_PORT>"
    baud: 921600
    link_timeout: 0.1

  eeg:
    enabled: true
    kind: curry_eeg
    host: "127.0.0.1"
    port: 4455
    hz: 1000
    open_timeout: 30

  eye:
    enabled: true
    kind: neon_eye_async
    name: "Pupil Labs Neon Wearable Eye Tracker"
    hz: 1000
    open_timeout: 120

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
    role_serial_map: {"left_wrist": "<SERIAL_L>", "right_wrist": "<SERIAL_R>", "chest": "<SERIAL_C>"}
    require_all_valid: true
    hz: 1000

  marker:
    enabled: true
    kind: udp_marker
    host: "127.0.0.1"
    port: 9999
    hz: 30
```

## 显示与 session

`displays.yaml` 由图纸窗口、辅助台和刺激程序共同遵守：

```yaml
displays:
  0: {mode: windowed, width: 1920, height: 1080}
  1: {mode: windowed, width: 1920, height: 1080}
```

`session.yaml`：

```yaml
mode: env                 # env = 图纸模式,tasks = 任务列表模式
stim: paradigm1
pack_episode: false
collector_id: 1
max_runs: 50              # 0 = 不限
```

除 `mode`/`stim` 外的顶层键都会变成 `meta.yaml` 和 `meta/collect_info.jsonl` 里的采集信息。

## 工位检查清单

| 值 | 文件 | 工具 |
|---|---|---|
| 相机 idx / serial | `recorders.yaml` | `map_cameras.py` / `map_realsense.py` |
| EMG 串口 | `recorders.yaml` | `map_emg.py` |
| 头环 IP | `recorders.yaml` | 设备网络页面 |
| tracker 序列号 | `recorders.yaml` | `check_vive.py --list` |
| 屏幕布局 | `displays.yaml` | 显示器编号 |
| 采集编号 / 模式 | `session.yaml` | 工位约定 |

然后指认设备并跑预检：

```bash
python scripts/setup/map_cameras.py
python scripts/setup/map_realsense.py
python scripts/setup/map_emg.py
python scripts/check_emg.py
python scripts/check_vive.py --list

python scripts/preflight.py
```

预检逐个打开启用的 recorder、确认数据持续到达，失败时给出分设备建议。汇总全绿前不要开录。

下一步：[采集流程](collection-workflow.md)。
