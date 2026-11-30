# Recording workflow

This page starts after [Station setup](collection-setup.md): the station is configured, and the operator is about to record. It covers the preflight, the three session entry points, the keep/retry/quit decision, QC and packing.

## Before every session

Run the preflight again; a station that was green yesterday can lose a camera or a tracker overnight.

```bash
conda activate collect
python scripts/preflight.py
```

The summary must be all green. Preflight also refuses to start when free disk space is below 50 GB (a multi-sensor session uses roughly 1 GB per minute) and warns below 100 GB.

## Choose the entry point

| Entry point | Queue | Use when |
|---|---|---|
| `run_session_env.py` | uncollected drawings in `configs/environments/` | placement / drawing protocol (default) |
| `run_session_tasks.py` | `configs/tasks.yaml` | task-list protocol, no drawings |
| `run_session_video.py` | `configs/videos/<subset>/` | RLHF video-rating paradigm |

All three share the same launcher, recorder set, QC and status handling; only the queue and the stimulus differ.

### Drawing mode

```bash
python scripts/run_session_env.py --session-dir data/session-day
python scripts/run_session_env.py --session-dir data/session-day --seed 42
python scripts/run_session_env.py --session-dir data/session-day --auto-keep
```

After the queue is printed, press Enter to start. For each item:

1. The target drawing opens fullscreen, with the scene name and drawing ID at the top.
2. Place the objects exactly as drawn.
3. Press **s**, then **Enter**. The drawing closes and the launcher starts the recorders and the stimulus.
4. When the stimulus ends, QC runs automatically and the keep/retry/quit prompt appears.

Closing the drawing window without `s + Enter` cancels that item: no recording is made and the drawing stays in the pool.

### Task-list mode

```bash
python scripts/run_session_tasks.py --session-dir data/session-day
python scripts/run_session_tasks.py --session-dir data/session-day --stim paradigm1
```

The queue comes from `configs/tasks.yaml`; the instruction screen shows the task name. The rest of the flow (record → QC → n/r/f/q) is identical.

### Video-rating mode

```bash
python scripts/run_session_video.py --subset 盖笔盖
python scripts/run_session_video.py --subset 盖笔盖 --n-trials 4 --dry-run
```

Each trial is its own recording session; the stimulus plays one success/fail pair, the participant rates it, and the result JSON plus the played video are copied into the session directory. This mode keeps successful takes automatically (no n/r/f/q per trial).

## Keep / retry / quit

After each take, enter one letter plus Enter:

| Input | Meaning | Ledger |
|---|---|---|
| `n` | keep this take, next item | written only if QC has no error |
| `r` | take failed, retake the same item now | not written; the drawing/task returns to the pool |
| `q` | keep this take and quit the session | same as `n` |

The outcome is stored in that session's `meta.yaml` `status` field:

| Condition | `status` |
|---|---|
| QC has an ERROR | `error` (regardless of the key) |
| QC clean and `r` | `failed` |
| QC clean and `n` / `q` | `success` |
| a recorder died mid-take, unattended mode | `failed` |

Only `success` writes the drawing ledger (`configs/environments/<scene>/used.yaml`) or the video subset ledger.

## Session directory

Each take gets a timestamped directory under the batch root; a retake gets a suffix and never overwrites the previous one:

```text
data/session-day/2026-10-15-10-00-00/
├── meta.yaml            # version, task/drawing, start time, recorder names, status
├── ego_headband/        # multi-view mp4 + microphone.wav + timestamp npz
├── cam_left_wrist/      # frames.mp4 + timestamp npz
├── cam_right_wrist/
├── cam_third/
├── eeg/                 # eeg.npz (waveform + impedance gate)
├── emg_left/  emg_right/
├── eye/                 # eye.npz + eye.mp4
├── hand_pose/           # ergonomics + skeleton
├── position/            # tracker poses + roles
├── marker/
├── qc_report.json
└── qc.html
```

The batch root name is yours (`data/session-day` above is an example); use a different root per shift or campaign so data never mixes.

## During recording

The console prints a heartbeat every few seconds with per-field sample counts and rates. A healthy session shows every expected field growing.

If a device dies, the recorder raises and the launcher stops the take immediately; the other recorders still save. The console names the failed slot, the session is marked failed, QC is skipped, and the operator is returned to the n/r/f/q prompt (press `r` to retake). Common causes: USB drop, device power, half-open TCP on eye/EMG/headband, a MANUS glove that stops publishing, a tracker pose that becomes invalid.

## QC

QC runs automatically at the end of every take. The console prints the report; `qc_report.json` and `qc.html` are written next to the data. The HTML is self-contained and opens in a browser.

```bash
# re-run QC manually
python scripts/qc.py data/session-day/2026-10-15-10-00-00

# regenerate the HTML report (optionally without camera frames)
python scripts/qc_report.py data/session-day/2026-10-15-10-00-00
python scripts/qc_report.py data/session-day/2026-10-15-10-00-00 --no-frames

# refresh QC for a whole day
python scripts/qc_batch.py data/session-day --date 2026-10-15
```

QC is for reference: it does not change the recording. A session with an ERROR is not packed; a session that died mid-recording skips QC and is marked failed.

## Packing

Packing is normally a separate machine, but it can run on the collection host. It reads the sessions, crops to the `RUN_START..RUN_END` marker window, cuts video to the 30 fps master timeline, and writes the multi-frequency LeRobot dataset.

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

See [Packing details](collection-program.md#raw-vs-released) and [On-disk format](format.md) for the full layout.

## Troubleshooting

| Symptom | Likely cause / action |
|---|---|
| preflight red on one slot | device not connected, wrong `idx`/port/IP, or SDK missing; fix and rerun |
| disk below 50 GB | pack or delete old sessions before starting; a full disk corrupts every recorder |
| "link has no data / connection dead" mid-take | USB/power/network loss; check the device, press `r` to retake |
| "tracker pose invalid" mid-take | tracker occluded or lighthouse blocked; restore line of sight, press `r` |
| camera index changed after reboot | USB enumeration order moved; use `map_cameras.py`, fix `idx` |
| EMG timestamps mostly identical | old data not rebuilt; run `rebuild_emg_timestamps.py` once |
| program reports a missing config key after `git pull` | templates changed; diff `configs/templates/*.yaml` against `configs/*.yaml` and merge new keys |
| Ctrl+C does not stop on Windows | run the entry script as `__main__` (the repository scripts already do); give the child processes a moment |

## Next

- [Station setup](collection-setup.md): `recorders.yaml`, displays, session defaults, preflight.
- [Collection program](collection-program.md): architecture, install and raw-vs-released.
- [Collection and processing](collection.md): how raw sessions become released tables.
