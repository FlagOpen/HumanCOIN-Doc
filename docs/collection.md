# Hardware configuration

HumanCOIN is collected on a single workstation with the devices below. The station is deliberately not a daisy chain: one host receives every stream, stamps its own arrival time, and keeps each device's native clock and rate. This page is the hardware reference; [Collection configuration](collection-config.md) maps the devices to recorder slots, and [Installation](collection-install.md) covers the vendor software.

```mermaid
flowchart TD
  D["Station sensors"] --> L["launcher on one host<br/>one process per sensor"]
  L --> S[("session directory<br/>npz / mp4 / wav + QC")]
```

*Station sensors: ego headband, cameras, EEG, EMG armbands, Neon, MANUS gloves, VIVE Trackers and markers.*

<p align="center">
  <img src="/assets/tier-kits.jpg" alt="Instrumentation by tier" width="100%">
  <br>
  <sub>The three kits: L1 headbands; L2 adds EMG armbands; L3 adds EEG, wrist cameras, eye tracker, gloves and trackers. Figure from the technical report.</sub>
</p>

## Devices and native rates

| Tier | Stream | Device (example) | Native resolution / channels | Rate | Unit |
|------|--------|------------------|------------------------------|------|------|
| L1 | head RGB | 14 third-party headbands, 13 vendors, 2–6 lenses | 512×512–3840×1200 | 20–60 fps | RGB |
| L2 | head RGB | four-camera headband, synchronized front pair | 1920×1200 | 30 fps | RGB |
| L2/L3 | wrist RGB | JIERUIWEITONG FH868 | 640×480 (up to 1920×1080 in some L2 releases) | 30 fps | RGB |
| L3 | eye scene camera | Pupil Labs Neon | 1600×1200 | 30 fps | RGB |
| L3 | third-person | Intel RealSense D455f | 640×480 | 30 fps | RGB-D |
| L3 | gaze | Pupil Labs Neon | x, y pixel | 200 Hz | px |
| L3 | head / wrist pose | HTC VIVE Tracker 3.0 ×3 | 6-DoF in one frame | ≈800 Hz device | mm / deg |
| L3 | fingers | MANUS Metaglove Pro | 20 joints per hand | ≈800 Hz device | deg |
| L2/L3 | surface EMG | WLEMGUV2A ×2 | 8 ch per arm | 2 kHz | mV |
| L3 | EEG, controlled | Neuroscan SynAmps2 | 128 ch | 1 kHz | µV |
| L3 | EEG, open | BrainCo BCIGo | 32/8 ch | 250 Hz | µV |

Released streams may be downscaled; read `meta/info.json`. The host stamps arrival offsets, so each device keeps its own clock and rate. A parallel-port box stamps phase/run transitions into the EEG amplifier.

## Station topology

| Part | What it is | Notes |
|---|---|---|
| Host | One Windows or Linux workstation | Every recorder is a child process on this host |
| USB | USB 3.0 controllers for cameras, RealSense, EMG, MANUS dongle | Split high-bandwidth cameras across controllers |
| Network | Headband, Pupil Neon phone, Curry/EEG | Neon needs the phone and host on the same subnet for mDNS |
| Displays | Operator and assist screens | Layout is set in `configs/displays.yaml` |
| Time | Host clock plus per-device timestamps | No external clock distribution; EEG is fitted to PC time with markers |
| Storage | Local SSD/HDD with at least 50 GB free | A multi-sensor session uses roughly 1 GB per minute |

The L1 kit is a headband-only setup. L2 adds the two EMG armbands and the four-camera headband. L3 adds the controlled desk: EEG, eye tracker, two wrist cameras, MANUS gloves and three VIVE Trackers. The exact device set for a release is in the table above; the station's slot mapping is in [Collection configuration](collection-config.md).

## Open vs. controlled

L1 and L2 are collected in the **open setting**: wearable instruments, a headband computer, free movement. L2 and L3 use task sheets to stage objects and step order. L3 also has a **controlled setting** at a fixed desk, where dense EEG, eye tracking and motion capture require a still posture.

Controlled sessions run in two phases. **Imagery:** the screen turns blue, the operator sits still and rehearses the task while EEG and gaze are recorded. **Execution:** the screen turns green and the task is performed with every modality live. Phase markers (`run start`, `imagine`, `execute`, `run end`) let the phases be cut on a common time base.

## Privacy and license

All participants gave written informed consent and could withdraw. Released episodes are de-identified; faces are blurred in every view. Data is CC BY-NC 4.0; code is Apache-2.0.

The collection program, station configuration, operator workflow and packing/QC are documented in [Installation](collection-install.md), [Collection configuration](collection-config.md), [Collection workflow](collection-workflow.md) and [Quality check and packing](collection-qc-packing.md).
