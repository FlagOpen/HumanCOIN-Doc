# Collection configuration

This page maps the hardware in [Hardware configuration](collection.md) onto recorder slots: which recorder implements each modality, which device alternatives exist, and which parameters actually matter. The repository only tracks `configs/templates/`; each station keeps its own `configs/*.yaml`, so `git pull` never overwrites a working station.

```mermaid
flowchart TD
  T["templates"] --> S["site yaml"]
  S --> ID["identify devices"]
  ID --> P{"preflight"}
  P -->|"green"| R["record"]
  P -->|"red"| S
```

## Configuration layers

| File | Controls | Typical site edits |
|---|---|---|
| `configs/recorders.yaml` | slot → recorder, device address, rate, timeouts | camera idx/serial, EMG ports, headband IP, tracker serials, enabled slots |
| `configs/displays.yaml` | fullscreen/windowed and resolution per screen | monitor numbers |
| `configs/session.yaml` | drawing/task mode, stimulus, collector ID, auto-pack | protocol defaults |
| `configs/stim.yaml` | stimulus timing and fullscreen | study-level |
| `configs/markers.yaml` | marker code table | study-level |
| `configs/checker.yaml` | QC thresholds | study-level |

Generate the site files once:

```bash
cp -n configs/templates/*.yaml configs/
diff configs/templates/recorders.yaml configs/recorders.yaml   # after a git pull
```

## Per-modality choices

### Ego headband — `net_ego_headband`

The headband is a wired TCP server; the recorder is the client. It carries the head cameras, the microphone and (on L2/L3) the four-camera front pair.

| Parameter | Meaning | Typical |
|---|---|---|
| `host` / `port` | device address and push port | site IP, `5577` |
| `hz` | poll ceiling; each poll drains the receive buffer | `201` |
| `encoder` | `auto` uses NVENC when available, else libx265 | `auto` |
| `audio_enabled` | record the headband microphone to WAV | `true` |
| `preview_ports` | UDP preview per camera for the assist console | `{}` or `{left:9990,...}` |
| `open_timeout` | clock-sync handshake plus first data | `60` |
| `link_timeout` | silence watchdog; `0` disables | `0.0` |

### Cameras — `opencv_camera` / `realsense_camera` / `depthai_camera`

| Recorder | Identity | Use when |
|---|---|---|
| `opencv_camera` | OpenCV index (`idx`) | USB UVC cameras (wrist views, D455f color as UVC) |
| `realsense_camera` | serial (`serial`) | D455f with librealsense, especially depth |
| `depthai_camera` | device/USB | OAK-D (optional) |

`opencv_camera` parameters:

| Parameter | Meaning | Typical |
|---|---|---|
| `idx` | OpenCV enumeration index; **not** a physical identity | site-specific |
| `width` / `height` | requested resolution; a downgrade is logged | `640`/`480` |
| `fps` | requested frame rate | `30` |
| `fourcc` | pixel format; MJPG is usually required for high resolution | `MJPG` |
| `hz` | poll ceiling | `30` |
| `preview_port` | UDP JPEG preview for the assist console | `0` = off |

`realsense_camera` parameters: `serial`, `width`, `height`, `fps`, `depth` (record aligned depth; doubles bandwidth), `hz`, `crf`/`preset`.

USB enumeration order drifts. Fix the port, identify with `scripts/setup/map_cameras.py`, and re-check with `scripts/check_cameras.py`. RealSense is identified by serial with `scripts/setup/map_realsense.py`.

### Eye tracking — `neon_eye_async`

Pupil Neon is discovered by mDNS through the phone; no IP is configured.

| Parameter | Meaning | Typical |
|---|---|---|
| `hz` | poll ceiling | `1000` |
| `link_timeout` | stream silence watchdog | `0.1` |
| `open_timeout` | discovery + sensor warm-up | `120` |
| `no_scene_video` | record scene timestamps only | `false` |
| `crf` / `preset` | scene video encoding | `23` / `medium` |

The phone must be on the same subnet and the Neon Companion app must stay open.

### EEG — `curry_eeg` / `brainco_eeg` / `intan_eeg` / `blackrock_eeg`

| Recorder | Device | Identity / transport |
|---|---|---|
| `curry_eeg` | Neuroscan SynAmps2 via Curry | `host` + `port` (default `127.0.0.1:4455`) |
| `brainco_eeg` | BrainCo BCIGo 32/8 | mDNS or fixed `host`/`port` |
| `intan_eeg` / `blackrock_eeg` | Intan / Blackrock | vendor SDK |

`curry_eeg` key parameters: `host`, `port`, `hz`, `open_timeout` (includes the impedance gate). The recorder triggers the impedance gate at open; the amplifier needs ~10 s after the gate before readings resume.

`brainco_eeg` key parameters:

| Parameter | Meaning | Typical |
|---|---|---|
| `host` / `port` | empty/0 = mDNS discovery | `""` / `0` |
| `sample_rate` | 250 / 500 / 1000 / 2000 Hz | `250` |
| `gain` | 1, 2, 4, 6, 8, 12, 24 | `6` |
| `impedance_check` | run the leadoff gate at open | `true` |
| `impedance_max_kohm` | per-channel pass threshold | `100` |
| `impedance_pass_rate` | minimum pass rate | `0.87` |
| `open_timeout` | discovery + impedance window | `60` |

### EMG — `weili_emg`

| Parameter | Meaning | Typical |
|---|---|---|
| `port` | COM port / `/dev/ttyACM*`; empty = auto-detect | site-specific |
| `baud` | serial baud | `921600` |
| `hz` | poll ceiling | `1000` |
| `link_timeout` | armband silence watchdog | `0.1` |

Two identical armbands must have both ports fixed; auto-detect can return the same device for both slots. Use `scripts/setup/map_emg.py` and `scripts/check_emg.py`.

### Hand pose — `manus_hand_pose`

| Parameter | Meaning | Typical |
|---|---|---|
| `hand_motion` | `NoMotion` / `IMU` / `Tracker` / `Auto` | `NoMotion` |
| `calibration_dir` | directory with `.mcal`; empty = `~/.cache/manus_glove` | site-specific |
| `left_calibration` / `right_calibration` | filenames | `LeftMetaglovePro.mcal` / `RightMetaglovePro.mcal` |
| `lib_path` | SDK library override | empty = auto |
| `hz` | poll ceiling | `1000` |
| `open_timeout` | landscape + two gloves + first data | `60` |

The recorder requires both gloves and 25 nodes per hand; the skeleton is written left 0-24 / right 25-49.

### Position — `openvr_position`

| Parameter | Meaning | Typical |
|---|---|---|
| `device_classes` | OpenVR class filter | `tracker` |
| `expected_devices` | refuse to start below this count | `3` |
| `role_serial_map` | role → OpenVR serial; order is the npz column order | site-specific |
| `require_all_valid` | stop the take on an invalid pose | `true` |
| `hz` | poll ceiling | `1000` |

Example:

```yaml
position:
  enabled: true
  kind: openvr_position
  name: "HTC VIVE Tracker 3.0"
  device_classes: tracker
  expected_devices: 3
  role_serial_map: {"left_wrist": "<SERIAL_L>", "right_wrist": "<SERIAL_R>", "chest": "<SERIAL_C>"}
  require_all_valid: true
  hz: 1000
```

VIVE Hub device IDs (`FA61…`) are not OpenVR serials. Get serials from `scripts/check_vive.py --list`.

### Marker — `udp_marker`

| Parameter | Meaning | Typical |
|---|---|---|
| `host` / `port` | UDP listener | `127.0.0.1` / `9999` |
| `hz` | poll ceiling | `30` |

## Minimal station example

```yaml
recorders:
  ego_headband:
    enabled: true
    kind: net_ego_headband
    name: "Ego Headband V1.5"
    host: "<HEADBAND_IP>"
    port: 5577
    hz: 201
    open_timeout: 60

  cam_left_wrist:
    enabled: true
    kind: opencv_camera
    name: "JIERUIWEITONG FH868"
    idx: <LEFT_CAM_IDX>
    hz: 30

  emg_left:
    enabled: true
    kind: weili_emg
    name: "WLEMGUV2A"
    port: "<EMG_LEFT_PORT>"
    baud: 921600
    link_timeout: 0.1

  eeg:
    enabled: true
    kind: curry_eeg
    host: "127.0.0.1"
    port: 4455
    hz: 1000
    open_timeout: 30

  eye:
    enabled: true
    kind: neon_eye_async
    name: "Pupil Labs Neon Wearable Eye Tracker"
    hz: 1000
    open_timeout: 120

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
    role_serial_map: {"left_wrist": "<SERIAL_L>", "right_wrist": "<SERIAL_R>", "chest": "<SERIAL_C>"}
    require_all_valid: true
    hz: 1000

  marker:
    enabled: true
    kind: udp_marker
    host: "127.0.0.1"
    port: 9999
    hz: 30
```

## Displays and session

`displays.yaml` is honored by the drawing window, the assist console and the stimulus programs:

```yaml
displays:
  0: {mode: windowed, width: 1920, height: 1080}
  1: {mode: windowed, width: 1920, height: 1080}
```

`session.yaml`:

```yaml
mode: env                 # env = drawing mode, tasks = task-list mode
stim: paradigm1
pack_episode: false
collector_id: 1
max_runs: 50              # 0 = unlimited
```

Every top-level key other than `mode`/`stim` becomes collection metadata in `meta.yaml` and `meta/collect_info.jsonl`.

## Per-station checklist

| Value | File | Tool |
|---|---|---|
| Camera indices / serials | `recorders.yaml` | `map_cameras.py` / `map_realsense.py` |
| EMG COM ports | `recorders.yaml` | `map_emg.py` |
| Headband IP | `recorders.yaml` | device network page |
| Tracker serials | `recorders.yaml` | `check_vive.py --list` |
| Screen layout | `displays.yaml` | monitor numbers |
| Collector ID / mode | `session.yaml` | site convention |

Then identify devices and run preflight:

```bash
python scripts/setup/map_cameras.py
python scripts/setup/map_realsense.py
python scripts/setup/map_emg.py
python scripts/check_emg.py
python scripts/check_vive.py --list

python scripts/preflight.py
```

Preflight opens every enabled recorder, confirms data keeps arriving, and prints per-device advice on failure. Do not start a session until the summary is all green.

Next: [Collection workflow](collection-workflow.md).
