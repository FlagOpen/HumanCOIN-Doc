# 硬件配置

HumanCOIN 在一台工作站上采集，设备如下。工位刻意不做菊花链：单一主机接收所有数据流、记录到达时间，每台设备保留自己的时钟和原生频率。本页是硬件参考；[采集配置](collection-config.md) 负责把设备映射到 recorder slot，[安装](collection-install.md) 讲厂商软件。

```mermaid
flowchart TD
  D["工位传感器"] --> L["一台主机上的 launcher<br/>每传感器一个子进程"]
  L --> S[("session 目录<br/>npz / mp4 / wav + QC")]
```

*工位传感器：ego 头环、相机、EEG、EMG 臂环、Neon、MANUS 手套、VIVE Tracker 与 marker。*

<p align="center">
  <img src="/assets/tier-kits.jpg" alt="按层级划分的采集设备" width="100%">
  <br>
  <sub>三套设备：L1 头环；L2 增加肌电臂环；L3 增加脑电、腕部相机、眼动仪、手套与 tracker。图源：技术报告。</sub>
</p>

## 设备与原生频率

| 层级 | 数据流 | 设备（示例） | 原生分辨率 / 通道 | 频率 | 单位 |
|------|--------|--------------|-------------------|------|------|
| L1 | 头部 RGB | 14 款第三方头环、13 家厂商、2–6 目 | 512×512–3840×1200 | 20–60 fps | RGB |
| L2 | 头部 RGB | 四目头环，前向立体对同步 | 1920×1200 | 30 fps | RGB |
| L2/L3 | 腕部 RGB | JIERUIWEITONG FH868 | 640×480（部分 L2 发布为 1920×1080） | 30 fps | RGB |
| L3 | 眼动场景相机 | Pupil Labs Neon | 1600×1200 | 30 fps | RGB |
| L3 | 第三人称 | Intel RealSense D455f | 640×480 | 30 fps | RGB-D |
| L3 | 注视 | Pupil Labs Neon | x, y 像素 | 200 Hz | px |
| L3 | 头/腕位姿 | HTC VIVE Tracker 3.0 ×3 | 同一坐标系下的 6-DoF | 设备约 800 Hz | mm / deg |
| L3 | 手指运动学 | MANUS Metaglove Pro | 每手 20 个关节 | 设备约 800 Hz | deg |
| L2/L3 | 表面肌电 | WLEMGUV2A ×2 | 每臂 8 通道 | 2 kHz | mV |
| L3 | 脑电（受控） | Neuroscan SynAmps2 | 128 通道 | 1 kHz | µV |
| L3 | 脑电（开放） | BrainCo BCIGo | 32/8 通道 | 250 Hz | µV |

发布流可能被降采样，实际形状以 `meta/info.json` 为准。主机记录到达偏移，因此每台设备保留自己的时钟和原生频率。并口盒把阶段/run 切换写入脑电放大器。

## 工位拓扑

| 部分 | 是什么 | 说明 |
|---|---|---|
| 主机 | 一台 Windows 或 Linux 工作站 | 每个 recorder 都是主机上的子进程 |
| USB | 相机、RealSense、EMG、MANUS 接收器走 USB 3.0 | 高带宽相机分接不同控制器 |
| 网络 | 头环、Pupil Neon 手机、Curry/EEG | Neon 要求手机与主机同网段以走 mDNS |
| 显示 | 采集员屏 + 辅助员屏 | 布局在 `configs/displays.yaml` |
| 时间 | 主机钟 + 各设备时间戳 | 无外部分布式时钟；EEG 用 marker 拟合到 PC 钟 |
| 存储 | 本地 SSD/HDD，至少 50 GB 空闲 | 多路 session 约 1 GB/分钟 |

L1 是纯头环方案；L2 增加两条 EMG 臂环和四目头环；L3 增加受控桌面：EEG、眼动仪、两路腕部相机、MANUS 手套和三台 VIVE Tracker。某次发布的具体设备以上表为准；工位 slot 映射见 [采集配置](collection-config.md)。

## 开放与受控

L1 和 L2 在**开放环境**采集：可穿戴设备、头环计算机、自由走动。L2 和 L3 用任务单固定物体摆放和步骤顺序。L3 还有**受控环境**：固定桌面、稳定光照、有时限 session，以满足高密度脑电、眼动和动捕对静止姿态的要求。

受控 session 分两段。**运动想象（imagery）**：屏幕变蓝，操作者坐直不动，在脑中预演任务，只记录脑电和注视。**执行（execution）**：屏幕变绿，同一任务真正执行，所有模态同时记录。`run start`、`imagine`、`execute`、`run end` 等标记写入记录，因此两段可以按同一时间基切出来。

## 隐私与许可

所有参与者签署书面知情同意，并可随时退出。发布 episode 已去标识化，所有视角中的人脸都做了模糊处理。数据以 CC BY-NC 4.0 发布，代码使用 Apache-2.0。

采集程序、工位配置、采集员流程与打包/QC 见 [安装](collection-install.md)、[采集配置](collection-config.md)、[采集流程](collection-workflow.md) 与 [质量检查与打包](collection-qc-packing.md)。
