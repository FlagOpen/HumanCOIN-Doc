# 环境准备

本页讲安装程序**之前**工作站和房间必须满足的条件：操作系统、驱动、网络、账号、磁盘和物理布置。目标是让 [安装](collection-install.md) 和 [采集配置](collection-config.md) 变成机械步骤。

## 工作站

| 项 | 建议 | 原因 |
|---|---|---|
| 操作系统 | Windows 10/11 为主；Linux 可跑程序 | VIVE Hub、Curry、Manus Core 以 Windows 为先 |
| CPU | 8 核以上 | 每传感器一个子进程 + 视频编码 |
| 内存 | 32 GB 以上 | 相机缓冲、ffmpeg、打包 |
| GPU | 有 NVENC 的 NVIDIA GPU（可选） | 头环 H.265 编码；不可用自动回退 CPU |
| 磁盘 | SSD，开录前 50 GB 空闲 | 多路 session 约 1 GB/分钟 |
| USB | USB 3.0 控制器，相机分接 | 带宽；不要全部挤一个 hub |
| 显示 | 两块屏（采集员 + 辅助员） | 图纸、刺激、辅助台 |
| 网络 | 有线 LAN 或稳定 Wi-Fi；与设备同网段 | 头环 TCP、Neon mDNS、Curry TCP |

## 操作系统与驱动

- **Python 3.10+** 在 `PATH` 上；推荐用 conda 建项目环境。
- **GPU 驱动**满足 NVENC 要求（如果走 GPU 编码）；否则用 CPU libx265。
- Windows 装 **Microsoft Visual C++ Redistributable**（MANUS SDK 依赖）。
- **USB 串口驱动**：EMG 臂环按版本装 Silicon Labs **CP210x** 或 **CH343**，设备管理器必须出现 COM 口。
- **Linux**：装 `manus_glove` 里的 `70-manus-hid.rules`；EMG 用户加入 `dialout` 组；用 `realsense_camera` 时装 RealSense udev 规则。
- **音频**：头环麦克风经设备链路采集；预览/监听需要系统音频栈正常。

## 网络

| 设备 | 链路 | 要求 |
|---|---|---|
| Ego 头环 | 主机主动连设备 TCP | `recorders.yaml` 的 `host`/`port`；同网段 |
| Pupil Neon | 手机 Wi-Fi 到主机 | 手机与主机同网段；不要拦 mDNS（UDP 5353） |
| Curry / EEG | 主机连 Curry | Curry 正在采集，NetStream 端点可达（默认 `127.0.0.1:4455`） |
| VIVE | USB 接收器 + SteamVR | VIVE Hub 运行、tracker 已配对、SteamVR 运行 |
| Marker | 本机 UDP | marker 端口没有被别的进程占用 |

Neon 最常见的故障是访客 Wi-Fi 开了 AP 隔离，或防火墙拦了 mDNS。头环和 Curry 则常因 IP 变化或 VPN 路由导致 recorder 连不上。

## 账号与厂商软件

这些不在 Python 程序里安装；[安装](collection-install.md) 逐项讲：

| 厂商 | 用途 | 账号/许可 |
|---|---|---|
| Steam + SteamVR | VIVE Tracker / OpenVR | Steam 账号 |
| VIVE Hub / VIVE Streaming Hub | tracker 配对、接收器、建图 | VIVE 账号 |
| Manus Core | MANUS 手套、标定 | Manus 许可 |
| Curry（Compumedics） | Neuroscan EEG 采集 | Curry 许可 |
| Pupil Labs Neon Companion | 眼动仪 | Neon app、手机 |
| BrainCo BCIGo SDK | 可选 BrainCo EEG | 厂商 SDK |
| Intel RealSense viewer | 可选 RealSense 检查/固件 | 无 |

## 房间与物理布置

- **光照**稳定、漫射；避免直射阳光或频闪，防止眼动仪/相机饱和。
- **追踪空间**：完成 VIVE 建图与追踪空间设置，三台 tracker 不被遮挡；录制前同步地图。
- **相机**：腕部相机对准双手，第三人称覆盖桌面；用 `check_cameras.py` 确认视野。
- **线缆**：USB 和网线走线留出活动余量，给两端贴标签。
- **显示**：采集员屏放图纸/队列，辅助屏放镜像；两块屏都写进 `displays.yaml`。
- **桌面**：图纸/任务布局必须落在相机视野和追踪空间内；物体位置可复现。

## 安装前检查清单

- [ ] 操作系统和 GPU 驱动装好；采集期间暂停 Windows 更新。
- [ ] Python 3.10+ 与 conda 可用；`python -m pip` 正常。
- [ ] CP210x/CH343 驱动装好（设备管理器有 COM 口）。
- [ ] Windows 装 VC++ Redistributable。
- [ ] Steam、SteamVR、VIVE Hub 已安装并至少启动过一次。
- [ ] Manus Core 已安装，两只手套已配对。
- [ ] Curry 已安装，放大器可达。
- [ ] Neon Companion 已安装，传感器已配对，手机与主机同网段。
- [ ] 数据盘至少 50 GB 空闲。
- [ ] 两块显示器已连接并编号。
- [ ] 网络/防火墙允许头环 TCP、Neon mDNS、Curry TCP。

下一步：[安装](collection-install.md)。
