# Station setup

This page is the `configs/` layer of the collection program: turning the repository templates into a working station, binding each device to a slot, and proving the station is ready before recording.

## Overview

The repository only tracks `configs/templates/`; each station keeps its own `configs/*.yaml` and those files are not in git. This is deliberate: `git pull` updates the templates, never the station config, so a new release cannot silently change a working station.

A station has three layers:

| Layer | File | What it controls |
|---|---|---|
| Devices | `configs/recorders.yaml` | which slot uses which recorder, addresses, rates, timeouts |
| UI | `configs/displays.yaml` | fullscreen/windowed and resolution per screen |
| Session | `configs/session.yaml` | drawing/task mode, stimulus, collector ID, auto-pack |

`configs/stim.yaml`, `configs/assist_console.yaml`, `configs/tasks.yaml`, `configs/markers.yaml`, `configs/checker.yaml` and `configs/meta.yaml` are study-level and normally copied unchanged.

## 1. Generate site configs

```bash
cp -n configs/templates/*.yaml configs/
```

`-n` never overwrites an existing site config. After a `git pull`, compare the template with the station file and merge only the keys that changed:

```bash
diff configs/templates/recorders.yaml configs/recorders.yaml
```

## 2. recorders.yaml

`recorders.yaml` is a mapping of **slot → recorder**. The slot name is also the output directory and the process identity; `name` is only the device display name written into `meta.yaml`.

```yaml
recorders:
  ego_headband:
    enabled: true
    kind: net_ego_headband
    name: "Ego Headband V1.5"
    host: "<HEADBAND_IP>"          # wired TCP server address
    port: 5577
    hz: 201                        # poll ceiling, not the camera/sensor rate
    link_timeout: 0.0              # 0 = disabled; see fail-fast notes
    open_timeout: 60

  cam_left_wrist:
    enabled: true
    kind: opencv_camera
    name: "JIERUIWEITONG FH868"
    idx: <LEFT_CAM_IDX>
    hz: 30

  cam_right_wrist:
    enabled: true
    kind: opencv_camera
    name: "JIERUIWEITONG FH868"
    idx: <RIGHT_CAM_IDX>
    hz: 30

  cam_third:
    enabled: true
    kind: opencv_camera
    name: "Intel RealSense D455f"
    idx: <THIRD_CAM_IDX>
    hz: 30

  eeg:
    enabled: true
    kind: curry_eeg
    name: "Compumedics Neuroscan SynAmps2"
    host: "127.0.0.1"
    port: 4455
    hz: 1000
    open_timeout: 30               # includes the impedance gate

  emg_left:
    enabled: true
    kind: weili_emg
    name: "WLEMGUV2A"
    port: "<EMG_LEFT_PORT>"        # e.g. COM31 or /dev/ttyACM0; empty = auto-detect
    baud: 921600
    link_timeout: 0.1

  emg_right:
    enabled: true
    kind: weili_emg
    name: "WLEMGUV2A"
    port: "<EMG_RIGHT_PORT>"
    baud: 921600
    link_timeout: 0.1

  eye:
    enabled: true
    kind: neon_eye_async
    name: "Pupil Labs Neon Wearable Eye Tracker"
    hz: 1000
    open_timeout: 120              # Neon discovery + sensor warm-up

  hand_pose:
    enabled: true
    kind: manus_hand_pose
    name: "MANUS Metaglove Pro Haptics"
    hz: 1000
    open_timeout: 60

  position:
    enabled: true
    kind: openvr_position
    name: "HTC VIVE Tracker 3.0"
    device_classes: tracker
    expected_devices: 3
    role_serial_map: {"left_wrist": "<SERIAL_L>", "right_wrist": "<SERIAL_R>", "head": "<SERIAL_H>"}
    require_all_valid: true
    hz: 1000

  marker:
    enabled: true
    kind: udp_marker
    name: "UDP Marker"
    host: "127.0.0.1"
    port: 9999
    hz: 30
```

The slot table is the full list:

| Slot | `kind` | Device | Key parameters |
|---|---|---|---|
| `ego_headband` | `net_ego_headband` | Ego Headband V1.5 | `host`, `port`, `open_timeout`, `audio_enabled` |
| `cam_left_wrist`, `cam_right_wrist` | `opencv_camera` | USB wrist cameras | `idx`, `hz` |
| `cam_third` | `opencv_camera` | RealSense D455f | `idx`, `hz` |
| `eeg` | `curry_eeg` / `brainco_eeg` | Neuroscan SynAmps2 / BCIGo | `host`/`port` or auto-discovery, `open_timeout` |
| `emg_left`, `emg_right` | `weili_emg` | WLEMGUV2A | `port`, `baud`, `link_timeout` |
| `eye` | `neon_eye_async` | Pupil Neon | `open_timeout`, `link_timeout` |
| `hand_pose` | `manus_hand_pose` | MANUS Metaglove Pro | `open_timeout` |
| `position` | `openvr_position` | VIVE Tracker 3.0 | `expected_devices`, `role_serial_map`, `require_all_valid` |
| `marker` | `udp_marker` | ParallelBox TTL + UDP | `host`, `port` |

Notes that matter on site:

- **`hz` is a poll ceiling, not the sensor rate.** A 30 Hz camera runs at `hz: 30`; a 1 kHz EEG recorder uses `hz: 1000` only to drain its buffer. Lowering `hz` never speeds a slow device up.
- **`open_timeout`** covers connection plus warm-up. Neon wants 120 s; the MANUS landscape plus two gloves wants 60 s.
- **`link_timeout`** is the silence watchdog for half-open links (eye / EMG / headband). `0` disables it; `0.1` means "100 ms without a byte after the first byte".
- **`require_all_valid`** stops the take if any tracker pose becomes invalid (occlusion, dropout, blocked lighthouse). Leave it on.
- **`role_serial_map`** binds a role to an OpenVR serial; the map's order is the npz column order and the packed feature name (`observation.left_wrist_pose`, …). Use serials, not VIVE Hub device IDs.

## 3. displays.yaml

`displays.yaml` is applied by the drawing window, the assist console and the stimulus programs, so one file controls screen placement:

```yaml
displays:
  0:                     # assist monitor
    mode: windowed
    width: 1920
    height: 1080
  1:                     # operator monitor
    mode: windowed
    width: 1920
    height: 1080
```

`mode: fullscreen` fills the screen and ignores `width`/`height`; `mode: windowed` uses them (0 = follow the screen resolution).

## 4. session.yaml

```yaml
mode: env                 # env = drawing mode, tasks = task-list mode
stim: paradigm1           # paradigm1 / rgb / simple / sync_test
pack_episode: false       # true = pack each kept take immediately
collector_id: 1
max_runs: 50              # 0 = unlimited
```

Every top-level key other than `mode`/`stim` is collection metadata: it is copied into the session `meta.yaml` at recording time and into `meta/collect_info.jsonl` at packing time. `--collector-id` and `--set key=value` override it per run.

## 5. Per-station checklist

Change only the values that differ from the template. On a new station the usual list is:

| Value | File | How to get it |
|---|---|---|
| Camera indices | `recorders.yaml` | `python scripts/setup/map_cameras.py` |
| RealSense index | `recorders.yaml` | `python scripts/setup/map_realsense.py` |
| EMG COM ports | `recorders.yaml` | `python scripts/setup/map_emg.py` |
| Headband IP | `recorders.yaml` | device network page; same subnet as the host |
| Tracker serials | `recorders.yaml` | `python scripts/check_vive.py --list` |
| Screen layout | `displays.yaml` | monitor numbers and resolution |
| Collector ID | `session.yaml` | operator/site convention |
| Stimulus / mode defaults | `session.yaml` | study protocol |

## 6. Identify devices

Run these before touching the YAML; each tool prints what it sees, and the mapping tools let you confirm the physical device rather than guess.

```bash
# cameras: list every OpenCV index, or open every camera with a burned-in index
python scripts/setup/map_cameras.py --list
python scripts/setup/map_cameras.py

# RealSense: serial -> physical unit
python scripts/setup/map_realsense.py

# EMG: plug in one armband at a time; the tool diffs the serial list
python scripts/setup/map_emg.py
python scripts/check_emg.py --list

# VIVE: tracker serials and role binding
python scripts/check_vive.py --list

# SteamVR headless setup (Null Driver), if there is no headset
python scripts/setup/configure_steamvr_null.py --dry-run
```

For MANUS, the glove pair and `.mcal` calibration are handled in [MANUS Metaglove](https://github.com/FlagOpen/HumanCOIN-Collect/blob/main/docs/manus.md); the recorder expects both gloves and a calibration profile.

## 7. Preflight

`preflight.py` opens every enabled recorder in its own subprocess, confirms that data keeps arriving, closes it, and prints per-device advice on failure. It also gates on free disk space.

```bash
python scripts/preflight.py
python scripts/preflight.py cam_left_wrist cam_right_wrist emg_left emg_right --probe-seconds 5
python scripts/preflight.py --out preflight.txt
```

A station is ready when the summary is all green. If one slot fails, fix that device and rerun; do not start a session with a red slot. The same gate runs inside the session launcher, but preflight is cheaper and gives a clearer report.

## Next

- [Recording workflow](collection-workflow.md): preflight, drawing/task modes, n/r/f/q, QC and packing.
- [Collection program](collection-program.md): architecture and install.
- [Hardware configuration](collection.md#hardware-configuration): device table and native rates.
