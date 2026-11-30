# 安装

本页装两层东西：**Python 采集程序**，以及**硬件厂商自己的软件**（SteamVR/VIVE、Curry、Manus Core、Neon、串口驱动）。`pip install` 跑完不等于工位就绪；每个厂商栈都能看到自己的设备，才算装完。

```mermaid
flowchart TD
  A["Python 环境 + third_party"] --> P{"preflight.py"}
  B["SteamVR + VIVE Hub<br/>配对 tracker + 建图"] --> P
  C["Curry + Manus Core<br/>Neon + 串口驱动"] --> P
  P -->|"全绿"| R["可以开录"]
  P -->|"红"| F["修对应设备<br/>重跑预检"] --> P
```

## 1. Python 程序

```bash
git clone https://github.com/FlagOpen/HumanCOIN-Collect.git
cd HumanCOIN-Collect

conda create -n collect python=3.10
conda activate collect
python -m pip install -r requirements.txt
python -m pip install -e .
```

用 `python -m pip`；裸 `pip` 可能指向系统 Python，报 `externally-managed-environment`。

### third_party

从仓库 **Releases** 下载 `third_party.zip`，解压到仓库根目录：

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

### MANUS 手套包

```bash
python -m pip install -e third_party/manus_glove
```

### 打包机（可选）

运行 `pack_daily.py` 的机器还需要姊妹项目 `mf_lerobot`：

```bash
git clone https://github.com/Koorye/Multi-Frequency-LeRobot.git ../Multi-Frequency-LeRobot
python -m pip install -e ../Multi-Frequency-LeRobot
python -m pip install lerobot==0.3.3
```

检查程序本身：

```bash
python scripts/preflight.py --help
python -m tests.eye.test_neon_eye_async    # 可选硬件 GUI 测试
```

## 2. SteamVR 与 VIVE Tracker

工位用 VIVE Tracker，经 OpenVR 采集，不接 VR 头显；VIVE Hub / Null Driver 流程见仓库 `docs/vive_tracker.md`。顺序是：

1. **安装 Steam 和 SteamVR**，并至少启动一次 SteamVR，生成默认配置文件。
2. **安装 VIVE Hub / VIVE Streaming Hub** 及其 SteamVR 插件；接好无线接收器，开机并配对三台 tracker。
3. **完成 VIVE 建图/房间设置**并同步地图。确认所有 tracker 显示 Ready，保持 VIVE Hub 和 SteamVR 运行。
4. **启用 SteamVR Null Driver**，让 SteamVR 不依赖头显启动：

   ```bash
   # Windows（路径含空格要加引号）
   python scripts/setup/configure_steamvr_null.py "C:\Program Files (x86)\Steam"

   # Linux
   python scripts/setup/configure_steamvr_null.py ~/.local/share/Steam

   # 预览 / 回滚
   python scripts/setup/configure_steamvr_null.py <Steam目录> --dry-run
   python scripts/setup/configure_steamvr_null.py <Steam目录> --restore
   ```

   运行前完全退出 SteamVR。SteamVR 更新可能覆盖配置；如果又开始要求头显，重跑脚本即可。
5. **设置 tracker 角色**：SteamVR → Settings → Controllers → Manage Trackers。用 `chest`、`left wrist`、`right wrist`。不要照抄 DexCap 的 `elbow`；本工位 tracker 戴在手腕。
6. **验证 OpenVR**：

   ```bash
   python scripts/check_vive.py --list
   python scripts/check_vive.py
   ```

   `--list` 打印 OpenVR 序列号。把这些序列号填进 `position.role_serial_map`；VIVE Hub 里的设备 ID（`FA61…`）不是 OpenVR 序列号。

## 3. Curry / Neuroscan EEG

`curry_eeg` recorder 通过 CBSDK/NetStream 连接正在采集的 Curry，不负责启动或配置放大器。

1. 按厂商说明安装 **Curry**（Compumedics）和放大器驱动。
2. 连接 SynAmps2，启动 Curry，先在 Curry 里确认 EEG 波形正常。
3. 配置 recorder 使用的网络接口：默认 `host: 127.0.0.1`、`port: 4455`。
4. 启动 recorder 时保持 Curry 采集运行。recorder 的 `_open` 会触发阻抗门禁；门禁结束后放大器约 10 s 恢复读数，恢复前不要断开连接。
5. recorder 不发 `AmpConnect`，也不会在恢复前断开；违反厂商时序可能让放大器进入 `Device Error`，只能重启 Curry/放大器。

验证：

```bash
python scripts/preflight.py eeg
```

正常日志会显示阻抗门禁结果和 EEG 样本。Curry 没开或端口不对，预检会在开录前失败。

## 4. MANUS 手套

1. 安装 **Manus Core**（与 vendored SDK 3.1.1 对应）。Windows 装 Microsoft Visual C++ Redistributable；Linux 装 `70-manus-hid.rules` udev 规则。
2. 两只手套开机，确认 **两只都**出现在 Manus Core。recorder 要求 2/2，缺一只直接开录失败。
3. 在 Manus Core 里逐只标定，然后把标定存成 `.mcal`：
   - `LeftMetaglovePro.mcal`
   - `RightMetaglovePro.mcal`
   - 存进 `~/.cache/manus_glove/`（Windows：`C:\Users\<user>\.cache\manus_glove\`）。
4. recorder 开录时加载这些文件。左右存反会导致手指数据互反；文件缺失会导致 hand_pose 开录失败。

```bash
python scripts/preflight.py hand_pose
```

日志应显示 `gloves detected: 2/2` 和标定加载成功。如果改了标定目录或文件名，同步改 [采集配置](collection-config.md) 的 `hand_pose` slot。

## 5. Pupil Neon 眼动仪

1. 在 Android 手机上安装 **Neon Companion**，配对 Neon 传感器；app 里能看到传感器画面。
2. 手机与采集主机连**同一网段**；recorder 通过 mDNS 发现手机。访客 Wi-Fi 的 AP 隔离、或防火墙拦 UDP 5353，都会导致发现失败。
3. 录制时保持 app 前台、手机插电；电池优化可能把 app 杀掉。
4. 不需要配 IP；`open_timeout: 120` 覆盖发现 + 三路传感器预热。

验证：`python scripts/preflight.py eye`；日志会显示手机、`pc_to_phone_offset` 和三路流。

## 6. EMG 臂环

1. 安装 USB 串口驱动：按臂环版本装 **CP210x**（Silicon Labs）或 **CH343**；设备管理器必须出现 COM 口。
2. Linux 把用户加入 `dialout`；设备出现为 `/dev/ttyACM*` 或 `/dev/ttyUSB*`。
3. 两条臂环硬件一样，自动探测分不出左右。逐台插入指认：

   ```bash
   python scripts/setup/map_emg.py
   python scripts/check_emg.py
   ```

   把确认的端口填进 `emg_left.port` 和 `emg_right.port`。

## 7. 相机

- **USB 相机**走 UVC，通常不需要厂商驱动；requirements 已装 `opencv-python`。用 `python scripts/setup/map_cameras.py` 指认 idx。
- **RealSense D455f**：安装 `pyrealsense2`（requirements 已含）。可选 `realsense-viewer` 用于固件和交叉验证。走 `realsense_camera` 时用 `python scripts/setup/map_realsense.py` 按 serial 绑定；走 `opencv_camera` 时按 idx 绑定。
- **OAK-D**（可选）：安装 DepthAI，使用 `depthai_camera`。

相机指认是工位相关的；见 [采集配置](collection-config.md)。

## 8. 可选 BrainCo EEG

如果工位用 BrainCo BCIGo 而不是 Curry：

1. 安装 BrainCo SDK（`bcigo_sdk`）和厂商运行时。
2. 给被试戴好帽子并开机；recorder 可通过 mDNS 发现，或使用固定 IP。
3. recorder 开录时跑 leadoff 阻抗门禁；阈值和豁免通道在 `eeg` slot 里配。

## 9. 最终验证

```bash
python scripts/preflight.py
```

所有启用的 slot 必须全绿。预检会逐个打开 recorder、确认数据持续到达、关闭并给出分设备排查建议。只有预检通过，安装才算完成；然后进入 [采集配置](collection-config.md)。
