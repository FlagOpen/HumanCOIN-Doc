# Collection program

HumanCOIN is recorded with **HumanCOIN-Collect**, the open-source collection program maintained alongside the dataset. It runs on one collection workstation, brings every sensor into a single session, and produces the raw recordings that are later processed into the released tables.

This chapter is the collection-side manual. [Data](data.md) describes what was released, [Download and use](download.md) describes how to consume it, and this chapter describes how it was produced: the program, the station configuration and the recording workflow.

## What it is

The program is the collection side of HumanCOIN. It does not download or read the dataset; it produces the raw session that the release pipeline consumes:

```text
device streams  →  raw session (npz / mp4 / wav + QC)  →  packing  →  per-stream Parquet + master index + MP4/WAV
```

| | |
|---|---|
| Role | Collection side of HumanCOIN |
| Input | ego headband, RGB/depth cameras, eye tracker, EEG, EMG, MANUS gloves, VIVE Trackers, UDP markers |
| Per take | one raw session directory: native streams + `meta.yaml` + QC report |
| Release | per-stream Parquet + master index + MP4/WAV, packed from sessions |
| Host | one Windows or Linux workstation; no daisy-chain between devices |

The program stops at the raw session and the packed dataset. It is not the downloader/reader, the depth/pose/EEG/EMG processing pipeline or the annotation tool; those are covered by [Download and access](download.md), [On-disk format](format.md) and [Using the data](usage.md).

## Architecture

The launcher is the only process that decides when a session starts and stops. Every sensor runs in its own child process, so one slow or dead device cannot block the others.

1. **Per-sensor recorders.** Each device has a recorder process that owns its SDK, its stream and its local timestamps. Optional SDKs are lazy-loaded, and every modality has a `dummy` implementation for running the pipeline without hardware.
2. **Two-phase startup.** The launcher opens all devices, starts a pre-roll, and waits until every stream has produced data. Only then does it broadcast `commit`: pre-roll data is discarded and the session clock starts at zero.
3. **Fail-fast.** If a recorder detects a dead link, a stalled stream or an invalid pose, it raises. The launcher stops the take; the other recorders finish normally and save what they have. A session that cannot prove every stream is healthy never reaches `commit`.
4. **QC and packing.** After the take, QC produces `qc_report.json` and a self-contained `qc.html`. Packing crops to the marker window, aligns video to the 30 fps master timeline, and writes the multi-frequency LeRobot layout.

<p align="center">
  <img src="/assets/collection-program-flow-en.svg" alt="Collection program flow: open devices, pre-roll, confirm streams, commit, record, save and QC" width="100%">
  <br>
  <sub>Two-phase startup and fail-fast: commit is the session's zero, and a dead stream stops the take instead of producing a partial episode.</sub>
</p>

## Install

### Requirements

- Python 3.10+ (the same version runs the recorders and the packer).
- `ffmpeg` with libx265 on `PATH`; on Windows the vendored `ffmpeg.exe` / `ffprobe.exe` under `third_party/` are used instead.
- The vendored `third_party.zip` from the repository Releases: MANUS SDK, `manus_glove`, Windows ffmpeg binaries.
- `mf_lerobot` on packing machines only.

### 1. Python environment

```bash
git clone https://github.com/FlagOpen/HumanCOIN-Collect.git
cd HumanCOIN-Collect

conda create -n collect python=3.10
conda activate collect
python -m pip install -r requirements.txt
python -m pip install -e .
```

Use `python -m pip`, not bare `pip`: bare `pip` may point at the system Python and fail with `externally-managed-environment`.

### 2. third_party

Download `third_party.zip` from the repository **Releases** and extract it into the repository root, so the tree contains:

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

### 3. MANUS glove package

```bash
python -m pip install -e third_party/manus_glove
```

The MANUS SDK must be calibrated first; see [MANUS Metaglove](https://github.com/FlagOpen/HumanCOIN-Collect/blob/main/docs/manus.md).

### 4. Packing machine (optional)

The machine that runs `pack_daily.py` also needs the sibling `mf_lerobot` package:

```bash
git clone https://github.com/Koorye/Multi-Frequency-LeRobot.git ../Multi-Frequency-LeRobot
python -m pip install -e ../Multi-Frequency-LeRobot
python -m pip install lerobot==0.3.3
```

## Quick start

The shortest path to one session on an already configured station:

```bash
# 1. site configs (one-time; existing files are not overwritten)
cp -n configs/templates/*.yaml configs/

# 2. edit configs/recorders.yaml for this station
#    camera idx, EMG ports, headband IP, tracker serials, enabled slots

# 3. preflight every enabled recorder
python scripts/preflight.py

# 4. record one drawing-mode session
python scripts/run_session_env.py --session-dir data/session-day

# 5. pack the day (packing machine only)
python scripts/pack_daily.py --date 2026-10-15
```

The full station configuration is in [Station setup](collection-setup.md); the operator flow, QC and packing are in [Recording workflow](collection-workflow.md).

## Station hardware

The program is built for the devices and native rates in [Hardware configuration](collection.md#hardware-configuration); that table is the reference and is not repeated here. A station is one Windows or Linux host, the devices from that table, stable USB ports or network addresses, and the vendored SDKs.

## Raw vs released

The raw session is local and keeps every native stream; the released dataset is what the documentation describes in [On-disk format](format.md) and [Reading and alignment](reading.md).

| | Raw session (local) | Released dataset |
|---|---|---|
| Metadata | `meta.yaml` | `meta/info.json`, `meta/tasks.jsonl`, `meta/collect_info.jsonl` |
| Sensor data | per-slot `*.npz`, `*.mp4`, `*.wav` at native rate | per-stream Parquet, MP4 video, WAV audio |
| QC | `qc_report.json`, `qc.html` | `meta/qc_reports.jsonl` |
| Time base | per-sensor PC/device clocks | 30 fps master index plus per-stream timestamps |

A raw session directory looks like this:

```text
data/session-day/2026-10-15-10-00-00/
├── meta.yaml
├── ego_headband/        # multi-view mp4 + microphone.wav + timestamps npz
├── cam_left_wrist/      # frames.mp4 + timestamps npz
├── cam_right_wrist/
├── cam_third/
├── eeg/                 # eeg.npz (waveform + impedance gate results)
├── emg_left/  emg_right/
├── eye/                 # eye.npz + eye.mp4
├── hand_pose/           # 40-ch ergonomics + 50-node skeleton
├── position/            # tracker poses + roles
├── marker/
├── qc_report.json
└── qc.html
```

Packing is where the two sides meet: sessions are cropped to `RUN_START..RUN_END`, video is cut to the master timeline, and the QC report is carried into the dataset as `meta/qc_reports.jsonl`. The raw session itself is not part of the release.

## Reproducibility notes

The collection model is reproducible; the exact numbers are not always. Device model, firmware, driver and calibration decide how accurate pose, finger and gaze values are, and the raw streams are not released for bit-for-bit comparison.

| Reproducible from the repository | Site-specific |
|---|---|
| Device list, native rates and session structure | Camera indices, USB ports, serial ports and device IPs |
| Two-phase startup and fail-fast behavior | Tracker serials and role binding |
| QC fields and packing layout | Firmware/driver versions and vendor SDK builds |
| Install, config templates and operator workflow | MANUS `.mcal`, eye-tracker calibration, tracker transforms |
| Processing and release format | Room layout, lighting, object placement and drawing pool |

Reproducing a station therefore means reproducing the **setup and procedure**, then re-calibrating on site; it does not mean reproducing the recorded values.

## Where to go next

| I want to… | Read |
|---|---|
| Configure the station (recorders, screens, session) | [Station setup](collection-setup.md) |
| Run a session (preflight, drawing/task modes, n/r/f/q) | [Recording workflow](collection-workflow.md) |
| Understand what was collected and how it was processed | [Collection and processing](collection.md) |
| Work with the released dataset | [On-disk format](format.md), [Reading and alignment](reading.md), [Using the data](usage.md) |
| Check version changes | repository `CHANGELOG.md` |
