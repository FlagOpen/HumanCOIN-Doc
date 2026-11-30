# Installation

This page installs two layers: the **Python collection program** and the **vendor software that owns the hardware** (SteamVR/VIVE, Curry, Manus Core, Neon, serial drivers). A station is not ready when `pip install` finishes; it is ready when every vendor stack can see its device.

```mermaid
flowchart TD
  A["Python env + third_party"] --> P{"preflight.py"}
  B["SteamVR + VIVE Hub<br/>pair trackers + room map"] --> P
  C["Curry + Manus Core<br/>Neon + serial drivers"] --> P
  P -->|"all green"| R["ready to record"]
  P -->|"red"| F["fix the failing device<br/>rerun preflight"] --> P
```

## 1. Python program

```bash
git clone https://github.com/FlagOpen/HumanCOIN-Collect.git
cd HumanCOIN-Collect

conda create -n collect python=3.10
conda activate collect
python -m pip install -r requirements.txt
python -m pip install -e .
```

Use `python -m pip`; bare `pip` may point at the system interpreter and fail with `externally-managed-environment`.

### third_party

Download `third_party.zip` from the repository **Releases** and extract it into the repository root:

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

### MANUS glove package

```bash
python -m pip install -e third_party/manus_glove
```

### Packing machine (optional)

The packing machine also needs the sibling `mf_lerobot` package:

```bash
git clone https://github.com/Koorye/Multi-Frequency-LeRobot.git ../Multi-Frequency-LeRobot
python -m pip install -e ../Multi-Frequency-LeRobot
python -m pip install lerobot==0.3.3
```

Check the program itself:

```bash
python scripts/preflight.py --help
python -m tests.eye.test_neon_eye_async    # optional hardware GUI test
```

## 2. SteamVR and VIVE Tracker

The station uses VIVE Trackers through OpenVR without a VR headset. The repository's `docs/vive_tracker.md` covers the VIVE Hub / Null Driver flow; the order is:

1. **Install Steam and SteamVR**, then launch SteamVR once so the default settings files exist.
2. **Install VIVE Hub / VIVE Streaming Hub** and its SteamVR plugin. Connect the wireless dongle, power on and pair the three trackers.
3. **Complete the VIVE room setup / map** and sync the map. Confirm all trackers show Ready and keep VIVE Hub and SteamVR running.
4. **Enable the SteamVR Null Driver** so SteamVR starts without a headset:

   ```bash
   # Windows (quote the path if it contains spaces)
   python scripts/setup/configure_steamvr_null.py "C:\Program Files (x86)\Steam"

   # Linux
   python scripts/setup/configure_steamvr_null.py ~/.local/share/Steam

   # preview / rollback
   python scripts/setup/configure_steamvr_null.py <Steam-dir> --dry-run
   python scripts/setup/configure_steamvr_null.py <Steam-dir> --restore
   ```

   Close SteamVR completely before running the script. SteamVR updates can overwrite the settings; rerun the script if a headset is suddenly required again.
5. **Set tracker roles** in SteamVR: Settings → Controllers → Manage Trackers. Use `chest`, `left wrist`, `right wrist`. Do not copy the DexCap `elbow` roles; this station wears the trackers on the wrists.
6. **Verify OpenVR**:

   ```bash
   python scripts/check_vive.py --list
   python scripts/check_vive.py
   ```

   `--list` prints the OpenVR serials. Bind those serials in `position.role_serial_map`; VIVE Hub device IDs (`FA61…`) are not OpenVR serials.

## 3. Curry / Neuroscan EEG

The `curry_eeg` recorder connects to a running Curry acquisition through the CBSDK/NetStream interface; it does not start or configure the amplifier.

1. Install **Curry** (Compumedics) and the amplifier driver per the vendor instructions.
2. Connect the SynAmps2 amplifier, start Curry, and verify the EEG traces in Curry itself.
3. Configure the network interface the recorder will use: default `host: 127.0.0.1`, `port: 4455`.
4. Leave acquisition running when starting the recorder. The recorder's `_open` triggers the impedance gate; when the gate finishes, the amplifier needs roughly 10 s to resume readings. Do not disconnect the amplifier during that recovery.
5. The recorder never sends `AmpConnect` and never disconnects before recovery; violating the vendor timing can put the amplifier into a `Device Error` state that requires a Curry/amplifier restart.

Verification:

```bash
python scripts/preflight.py eeg
```

A healthy log shows the impedance gate result and EEG samples. If Curry is not running, or the port is wrong, preflight fails before a session starts.

## 4. MANUS gloves

1. Install **Manus Core** (the version matching the vendored SDK 3.1.1). On Windows, install the Microsoft Visual C++ Redistributable; on Linux, install the `70-manus-hid.rules` udev rules.
2. Power on both gloves and confirm **both** appear in Manus Core. The recorder requires 2/2; one glove fails the open.
3. Calibrate each glove in Manus Core, then save the calibration profile as `.mcal`:
   - `LeftMetaglovePro.mcal`
   - `RightMetaglovePro.mcal`
   - into `~/.cache/manus_glove/` (Windows: `C:\Users\<user>\.cache\manus_glove\`).
4. The recorder loads these files at open. Wrong left/right files produce mirrored finger data; a missing file fails the hand-pose open.

```bash
python scripts/preflight.py hand_pose
```

The log should show `gloves detected: 2/2` and successful calibration loads. If you change the calibration directory or filenames, update the `hand_pose` slot in [Collection configuration](collection-config.md).

## 5. Pupil Neon eye tracker

1. Install the **Neon Companion** app on the Android phone and pair the Neon sensor; the sensor picture must show in the app.
2. Connect the phone and the collection host to the **same subnet**; the recorder discovers the phone by mDNS. Guest Wi-Fi with AP isolation or a firewall dropping UDP 5353 will fail discovery.
3. Keep the app open and the phone powered during recording; battery optimization can kill it in the background.
4. No IP configuration is needed; `open_timeout: 120` covers discovery plus the three sensor streams.

Verification: `python scripts/preflight.py eye`; the log shows the phone, `pc_to_phone_offset`, and the three streams.

## 6. EMG armbands

1. Install the USB serial driver: **CP210x** (Silicon Labs) or **CH343**, depending on the armband revision. Device Manager must show a COM port.
2. Linux: add the user to `dialout`; the device appears as `/dev/ttyACM*` or `/dev/ttyUSB*`.
3. With both armbands identical, auto-detection cannot tell left from right. Identify them one at a time:

   ```bash
   python scripts/setup/map_emg.py
   python scripts/check_emg.py
   ```

   Put the confirmed ports into `emg_left.port` and `emg_right.port`.

## 7. Cameras

- **USB cameras** use UVC; no vendor driver is normally needed. `opencv-python` is installed by the requirements. Identify indices with `python scripts/setup/map_cameras.py`.
- **RealSense D455f**: install `pyrealsense2` (in requirements). Optional `realsense-viewer` for firmware and cross-checks. If you use the `realsense_camera` recorder, bind by serial with `python scripts/setup/map_realsense.py`; if you use `opencv_camera`, bind by index.
- **OAK-D** (optional): install DepthAI and use the `depthai_camera` recorder.

Camera identification is site-specific; see [Collection configuration](collection-config.md).

## 8. Optional BrainCo EEG

If the station uses BrainCo BCIGo instead of Curry:

1. Install the BrainCo SDK (`bcigo_sdk`) and the vendor runtime.
2. Put the cap on the participant and power it; the recorder can discover it by mDNS or use a fixed IP.
3. The recorder runs a leadoff impedance gate at open; thresholds and exempt channels are in the `eeg` slot.

## 9. Final verification

```bash
python scripts/preflight.py
```

All enabled slots must be green. Preflight opens each recorder, confirms data keeps arriving, closes it, and prints per-device advice on failure. Install is finished only when this passes; then move to [Collection configuration](collection-config.md).
