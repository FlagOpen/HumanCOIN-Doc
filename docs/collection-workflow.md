# Collection workflow

This page starts after [Installation](collection-install.md) and [Collection configuration](collection-config.md): the station is configured and the operator is about to record. It covers preflight, the three session entry points, the keep/retry/quit decision and the raw session. QC and packing are on [Quality check and packing](collection-qc-packing.md).

```mermaid
flowchart TD
  P["preflight all enabled recorders"] --> M{"choose entry"}
  M -->|"drawing"| DR["show drawing<br/>place objects<br/>s + Enter"]
  M -->|"tasks"| TK["task prompt"]
  M -->|"video"| VD["trial prompt"]
  DR --> L["launcher: open → pre-roll → confirm → commit"]
  TK --> L
  VD --> L
  L --> R["record + stimulus"]
  R --> Q["automatic QC"]
  Q --> K{"n / r / q"}
  K -->|"n / q"| OK["success + ledger"]
  K -->|"r"| ITEM["re-show drawing / task / trial"]
  ITEM --> L
```

## Before every session

Run preflight again; a station that was green yesterday can lose a camera or a tracker overnight.

```bash
conda activate collect
python scripts/preflight.py
```

The summary must be all green. Preflight also refuses to start below 50 GB free (a multi-sensor session uses roughly 1 GB per minute) and warns below 100 GB.

## Choose the entry point

| Entry point | Queue | Use when |
|---|---|---|
| `run_session_env.py` | uncollected drawings in `configs/environments/` | placement / drawing protocol (default) |
| `run_session_tasks.py` | `configs/tasks.yaml` | task-list protocol, no drawings |
| `run_session_video.py` | `configs/videos/<subset>/` | RLHF video-rating paradigm |

All three share the launcher, recorder set, QC and status handling; only the queue and stimulus differ.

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

Each trial is its own recording session; the stimulus plays a success/fail pair, the participant rates it, and the result JSON plus the played video are copied into the session directory. This mode keeps successful takes automatically (no n/r/f/q per trial).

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

## Next

- [Quality check and packing](collection-qc-packing.md): QC report, processing and packing.
- [Collection configuration](collection-config.md): per-modality choices and parameters.
- [Hardware configuration](collection.md): devices and native rates.
