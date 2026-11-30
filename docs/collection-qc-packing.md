# Quality check and packing

This page covers what happens after a take: the automatic QC report, the processing that turns raw sessions into released tables, and the packing command that writes the multi-frequency LeRobot dataset.

```mermaid
flowchart LR
  RAW["raw session"] --> QC["QC"]
  QC -->|"clean"| PACK["pack"]
  QC -->|"ERROR"| DROP["not packed"]
  PACK --> DS["released dataset"]
```

## QC after every take

QC runs automatically when the launcher finishes a session. It writes `qc_report.json` and a self-contained `qc.html` next to the session data; the console prints the same report. The HTML embeds all sensors on one timeline, so a frozen camera and an EMG dropout can be compared at the same instant.

```bash
# re-run QC on one or more sessions
python scripts/qc.py data/session-day/2026-10-15-10-00-00
python scripts/qc.py data/session-day/2026-10-15-10-00-00 --json report.json

# regenerate the HTML (optionally without camera frames)
python scripts/qc_report.py data/session-day/2026-10-15-10-00-00
python scripts/qc_report.py data/session-day/2026-10-15-10-00-00 --no-frames

# refresh a whole day
python scripts/qc_batch.py data/session-day --date 2026-10-15
```

The checks are composable and their thresholds live in `configs/checker.yaml`:

| Check | What it catches |
|---|---|
| `FrameCountMatch` | video frame count and timestamp count disagree |
| `BlackFrame` / `Freeze` | black frames, frozen camera |
| `TimestampGap` / `TimestampSanity` | time holes, non-monotonic or implausible timestamps |
| `DeviceCount` / `ValidAlways` / `Teleport` | tracker count, invalid poses, teleports |
| `ExpectedRate` / `DeadChannel` / `NanFraction` | wrong sample rate, dead channels, NaN dropout |
| `SkeletonDropout` / `ValueJump` | glove skeleton dropouts and jumps |

QC does not change the recording. A session with an ERROR is not packed; a session that died mid-recording skips QC and is marked failed rather than shipped as a success.

## From raw session to released tables

QC is the first gate; the release pipeline then turns the raw session into the tables described in [On-disk format](format.md):

| Stage | What is done | What ships |
|---|---|---|
| Synchronization and calibration | Samples stamped relative to episode start; arrival offsets recorded; cameras, trackers and eye tracker calibrated per session | timestamps, intrinsics, distortion, rectification and tracker transforms |
| Geometry and motion | depth from FoundationStereo on the synchronized pair; point clouds per frame; hands reconstructed over video windows and anchored in depth | depth, point clouds, head/wrist/chest pose and finger kinematics |
| Gaze | measured at 200 Hz by the eye tracker in controlled L3; predicted at 30 Hz elsewhere | `eye_gaze` and `eye_gaze_predict` |
| EMG | zero-phase 20–450 Hz band-pass and 50 Hz comb notch; raw and denoised traces kept | `*_emg_raw` / `*_emg_denoise` |
| EEG | de-mean, 0.5–100 Hz band-pass, 50 Hz notch, bad-channel detection, ICA, interpolation and average reference | raw and cleaned EEG tables |
| Annotation and QC | step labels proposed and human-reviewed; every session checked after writing | annotation JSON, `qc_reports.jsonl`; failing sessions recaptured |

## Packing

Packing crops each session to the `RUN_START..RUN_END` marker window, cuts video to the 30 fps master timeline, rebases timestamps to RUN_START, and writes the multi-frequency LeRobot layout.

```bash
# pack today
python scripts/pack_daily.py

# pack a specific date / batch root / output root
python scripts/pack_daily.py --date 2026-10-15
python scripts/pack_daily.py --date 2026-10-15 --source data/session-batch1 --out data/lerobot/batch1

# useful flags
python scripts/pack_daily.py --force            # overwrite an existing output
python scripts/pack_daily.py --full             # ignore the marker window
python scripts/pack_daily.py --max-episodes 2   # try the first two sessions

# single session -> standalone dataset
python scripts/pack_episode.py data/session-day/2026-10-15-10-00-00

# faster multi-process packer; same flags plus --workers N
python scripts/pack_daily_fast.py --date 2026-10-15 --workers 8
```

Output:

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

Packing details:

- **Master clock**: an independent 30 fps timeline (`t_k = RUN_START + k/30`); no recorder timestamp is used as the master.
- **Video**: ffmpeg cuts the window directly and normalizes to 30 fps; each video is self-checked for frame-count alignment after cutting.
- **Timestamps**: all rebased to RUN_START; the headband uses a device-clock mapping, EEG is fitted to PC time with markers.
- **QC sidecar**: `meta/qc_reports.jsonl` carries the source session's QC report into the dataset.
- **Dropped streams**: a feature present in only some sessions is dropped from the whole dataset, so `meta/info.json` stays complete per episode.
- **Single-row streams**: `observation.eeg_impedance` is a constant stream with timestamp 0; it is not windowed or shifted.

See [On-disk format](format.md) and [Reading and alignment](reading.md) for the released side.

## Troubleshooting

| Symptom | Likely cause / action |
|---|---|
| QC reports a missing modality | device died or was disabled; check the session log and `meta.yaml` `status` |
| QC `TimestampGap` at the start | writer pipeline was not warm; check v1.5.3+ and the session log |
| packing says output directory exists | use `--force` or a different `--out` |
| packing drops a feature | stream missing in at least one session; align the station config and repack |
| qc.html too large | `qc_report.py <session> --no-frames` or lower `--fps` / `--thumb-width` |
| EMG timestamps mostly duplicates in old data | run `rebuild_emg_timestamps.py --write` once |

## Next

- [Collection workflow](collection-workflow.md): preflight, entry points and n/r/f/q.
- [Collection configuration](collection-config.md): per-modality parameters.
- [On-disk format](format.md) / [Reading and alignment](reading.md): the released data.
