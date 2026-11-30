# Collection program

HumanCOIN is recorded with **HumanCOIN-Collect**, the open-source collection program maintained alongside the dataset. It runs on one collection workstation, brings every sensor into a single session, and produces the raw recordings that are later processed into the released tables.

This page describes the program at a stable, dataset-facing level. Installation commands, station configuration, operator workflow and troubleshooting live in the [HumanCOIN-Collect repository](https://github.com/FlagOpen/HumanCOIN-Collect) and change with releases; the repository is the source of truth for those details.

## What it does

- **Device integration.** One host talks to the ego headband, USB/RealSense cameras, Pupil Neon eye tracking, Curry/BrainCo/Intan/Blackrock EEG, WAVELETECH EMG, MANUS gloves, VIVE Trackers and UDP markers. Optional SDKs are lazy-loaded, and every modality has a `dummy` counterpart for running the pipeline without hardware.
- **One session, one clock.** Each sensor gets its own child process; the launcher starts the session only after every stream has produced its first data.
- **Failure protection.** If a stream dies mid-session — USB drop, power loss, half-open TCP, stalled glove, invalid tracker pose — the recorder raises, the launcher stops the take, and the other modalities still save normally.
- **QC and packing.** Automatic quality checks produce `qc_report.json` and a self-contained `qc.html`; packing turns sessions into the multi-frequency LeRobot layout described in [On-disk format](format.md).

## How a session starts

```text
open every device  →  pre-roll  →  confirm every stream  →  commit  →  record  →  save + QC
                                        │
                                        └─ any stream missing → abort, pre-roll discarded
```

The pre-roll exists so that a device which opens but never streams cannot enter a session. `commit` is the session's zero: pre-roll data is dropped and the session clock starts there. During recording, a recorder that detects a dead link, a stalled stream or an invalid pose raises; the launcher stops the take and lets the other modalities finish.

This is why a released episode does not begin with a stream that never came up: a session that cannot prove every stream is healthy never reaches `commit`, and a session that loses a stream mid-way is marked failed rather than shipped as a success.

## Raw sessions and released data

A raw session keeps the native streams and the QC evidence:

| Path | Content |
|------|---------|
| `meta.yaml` | program version, task/drawing, start time, recorder names |
| `<slot>/` | per-sensor `*.npz` and `*.mp4`/`*.wav`, plus the recorder log |
| `qc_report.json`, `qc.html` | per-session QC verdict and the self-contained report |

Packing crops each session to the marker window (`RUN_START..RUN_END`), cuts video to the 30 fps master timeline, and writes the released layout: one Parquet per stream, a master index, MP4 video, WAV audio, and `meta/qc_reports.jsonl`. See [On-disk format](format.md) and [Reading and alignment](reading.md) for the released side.

## Reproducing a station

At a high level, a collection station needs:

1. A Windows or Linux host with Python 3.10+ and ffmpeg (with libx265).
2. The vendored third-party bundle (MANUS SDK, ffmpeg binaries on Windows, the `manus_glove` package).
3. The devices listed under [Hardware configuration](collection.md#hardware-configuration), each on a stable USB port or network address.
4. Site configs generated from the repository templates, with camera indices, serial ports, device IPs and tracker serials bound to that station.
5. A preflight pass that opens every recorder and confirms data is flowing.

The exact commands, YAML keys and operator steps are maintained in the repository:

| I want to… | Read |
|------------|------|
| Install and run one session | [HumanCOIN-Collect README](https://github.com/FlagOpen/HumanCOIN-Collect) |
| Set up a device, identify cameras/EMG ports/trackers | repository `docs/` hardware guides |
| Operate the station (drawings, task list, n/r/f/q) | repository `docs/` operator guide |
| Configure recorders and screens | repository `configs/` and `docs/` |
| Pack data and read QC | repository `docs/` packing/QC notes |
| Work with the released dataset | [On-disk format](format.md), [Reading and alignment](reading.md), [Using the data](usage.md) |

> The repository is the source of truth for commands, configuration keys and version-specific behavior; this page only describes the stable collection model.

## License

The collection program is released under Apache-2.0; the dataset is CC BY-NC 4.0. See [License](reference.md#license) for details.
