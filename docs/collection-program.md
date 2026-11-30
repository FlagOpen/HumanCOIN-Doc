# Collection program

HumanCOIN is recorded with **HumanCOIN-Collect**, the open-source collection program maintained alongside the dataset. It runs on one collection workstation, brings every sensor into a single session, and produces the raw recordings that are later processed into the released tables.

## What it is

The program is the collection side of HumanCOIN. It does not download or read the dataset; it produces the raw session that the release pipeline consumes:

```text
device streams  →  raw session (npz / mp4 / wav + QC)  →  packing  →  per-stream Parquet + master index + MP4/WAV
```

- It owns device integration, session orchestration, the recording clock, failure handling, QC and packing.
- It writes one directory per take: native sensor streams, `meta.yaml`, `qc_report.json` and `qc.html`.
- It runs on a single host; there is no daisy-chain between devices.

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

## Station hardware

The program is built for the devices and native rates in [Hardware configuration](collection.md#hardware-configuration); that table is the reference and is not repeated here. A station is one Windows or Linux host, the devices from that table, stable USB ports or network addresses, and the vendored third-party SDKs.

## Software and quick start

Requirements: Python 3.10+, ffmpeg with libx265, the `third_party` bundle (MANUS SDK, `manus_glove`, Windows ffmpeg binaries), and `mf_lerobot` on packing machines.

```bash
conda create -n collect python=3.10 && conda activate collect
pip install -r requirements.txt && pip install -e .
# extract third_party.zip from the repository Releases into the repository root
pip install -e third_party/manus_glove
cp -n configs/templates/*.yaml configs/          # then edit the site-specific keys
python scripts/preflight.py
python scripts/run_session_env.py --session-dir data/session-day
python scripts/pack_daily.py --date 2026-10-15   # packing machine only
```

This is the shortest path to one session. The full install, station configuration, operator workflow, packing and troubleshooting guides live in the [HumanCOIN-Collect repository](https://github.com/FlagOpen/HumanCOIN-Collect).

## Raw vs released

The raw session is local and keeps every native stream; the released dataset is what the documentation describes in [On-disk format](format.md) and [Reading and alignment](reading.md).

| | Raw session (local) | Released dataset |
|---|---|---|
| Metadata | `meta.yaml` | `meta/info.json`, `meta/tasks.jsonl`, `meta/collect_info.jsonl` |
| Sensor data | per-slot `*.npz`, `*.mp4`, `*.wav` at native rate | per-stream Parquet, MP4 video, WAV audio |
| QC | `qc_report.json`, `qc.html` | `meta/qc_reports.jsonl` |
| Time base | per-sensor PC/device clocks | 30 fps master index plus per-stream timestamps |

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
| Install and run one session | [HumanCOIN-Collect README](https://github.com/FlagOpen/HumanCOIN-Collect) |
| Operate the station (drawings, task list, n/r/f/q) | repository `docs/operator-guide.md` |
| Set up hardware (cameras, EMG, trackers, MANUS) | repository `docs/` guides and [Hardware configuration](collection.md#hardware-configuration) |
| Configure recorders, screens and stations | repository `configs/` |
| See version changes | repository `CHANGELOG.md` |
| Work with the released dataset | [On-disk format](format.md), [Reading and alignment](reading.md), [Using the data](usage.md) |
