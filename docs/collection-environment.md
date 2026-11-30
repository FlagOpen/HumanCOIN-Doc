# Environment preparation

This page covers what must be true of the workstation and the room **before** installing the program: operating system, drivers, network, accounts, disk and the physical setup. The goal is to make [Installation](collection-install.md) and [Collection configuration](collection-config.md) mechanical.

## Workstation

| Item | Recommendation | Why |
|---|---|---|
| OS | Windows 10/11 primary; Linux supported for the program | VIVE Hub, Curry and Manus Core are Windows-first |
| CPU | 8 cores or more | one child process per sensor plus video encode |
| RAM | 32 GB or more | camera buffers, ffmpeg, packing |
| GPU | NVIDIA GPU with NVENC (optional) | headband H.265 encode; falls back to CPU |
| Disk | SSD, 50 GB free before a session | ~1 GB/min for a multi-sensor session |
| USB | USB 3.0 controllers, cameras split across them | bandwidth; avoid one hub for all cameras |
| Displays | two screens (operator + assist) | drawing, stimulus, assist console |
| Network | wired LAN or stable Wi-Fi; same subnet as devices | headband TCP, Neon mDNS, Curry TCP |

## Operating system and drivers

- **Python 3.10+** on `PATH`; conda is recommended for the project environment.
- **GPU driver** current enough for NVENC if you use GPU encoding; otherwise CPU libx265 is used.
- **Microsoft Visual C++ Redistributable** on Windows (required by the MANUS SDK).
- **USB serial drivers** for the EMG armbands: Silicon Labs **CP210x** or **CH343**, depending on the cable/armband revision. The device manager must show a COM port.
- **Linux**: install the MANUS udev rules (`70-manus-hid.rules` in the `manus_glove` package), add the user to `dialout` for EMG serial, and install the RealSense udev rules if you use `realsense_camera`.
- **Audio**: the headband microphone is captured over the device link; keep the default audio stack working for preview/monitoring.

## Network

| Device | Link | Requirement |
|---|---|---|
| Ego headband | Wired TCP client from the host | `host`/`port` in `recorders.yaml`; same subnet |
| Pupil Neon | Wi-Fi from the phone to the host | phone and host on the same subnet; mDNS (UDP 5353) not blocked |
| Curry / EEG | TCP from the host | Curry acquisition running, NetStream endpoint reachable (default `127.0.0.1:4455`) |
| VIVE | USB dongle + SteamVR | VIVE Hub running, trackers paired, SteamVR running |
| Marker | UDP localhost | marker port not used by another process |

For Neon, a guest Wi-Fi with AP isolation or a firewall that drops mDNS is the most common failure. For the headband and Curry, a changing IP or a VPN route can silently break the recorder's connection.

## Accounts and vendor software

These are installed separately from the Python program; [Installation](collection-install.md) walks through them:

| Vendor | Needed for | Account/license |
|---|---|---|
| Steam + SteamVR | VIVE Tracker / OpenVR | Steam account |
| VIVE Hub / VIVE Streaming Hub | tracker pairing, dongle, room map | VIVE account |
| Manus Core | MANUS gloves, calibration | Manus license |
| Curry (Compumedics) | Neuroscan EEG acquisition | Curry license |
| Pupil Labs Neon Companion | eye tracker | Neon app, phone |
| BrainCo BCIGo SDK | optional BrainCo EEG | vendor SDK |
| Intel RealSense viewer | optional RealSense check/firmware | none |

## Room and physical setup

- **Lighting** stable and diffuse; avoid direct sunlight or flicker that saturates the eye tracker or cameras.
- **Tracker volume**: set up and map the VIVE tracking volume, keep all three trackers in view, and complete the VIVE room map before recording.
- **Cameras**: wrist cameras point at the hands, third-person camera covers the table; check the field of view with `check_cameras.py`.
- **Cabling**: USB and network cables routed so the operator can move without pulling a device; label the ends.
- **Displays**: operator screen for the drawing/queue, assist screen for the mirror; both configured in `displays.yaml`.
- **Table**: the drawing/task layout must fit the camera views and the tracker volume; keep object positions repeatable.

## Before-install checklist

- [ ] OS and GPU drivers installed; Windows updates paused for the session.
- [ ] Python 3.10+ and conda available; `python -m pip` works.
- [ ] CP210x/CH343 driver installed (EMG COM port visible).
- [ ] VC++ Redistributable installed (Windows).
- [ ] Steam, SteamVR and VIVE Hub installed and launched once.
- [ ] Manus Core installed and both gloves paired.
- [ ] Curry installed and the amplifier reachable.
- [ ] Neon Companion installed, sensor paired, phone on the same subnet.
- [ ] 50 GB free on the data disk.
- [ ] Two displays connected and numbered.
- [ ] Network/firewall allows headband TCP, Neon mDNS and Curry TCP.

Next: [Installation](collection-install.md).
