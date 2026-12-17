# Bubble Garden

Pop soap bubbles with your hands, using a Leap Motion Controller. Both hands show
up on screen; touch a bubble to pop it. Big bubbles burst into small ones. There
is no timer and no way to lose.

## Play

You need Ubuntu 24.04 on a 64-bit Intel/AMD machine, a browser (tested with
Google Chrome), and an original Leap Motion Controller.

```sh
scripts/install-driver.sh   # once; downloads 194 MB and asks for your sudo password
scripts/play.sh
```

Click **Play**, then hold your hands above the device. `F` toggles full screen and
`M` toggles sound. Without a device, the mouse pops bubbles too.

Hand size, bubble count and reach are set in the `TUNING` block of
`bubble-game/index.html`.

## The driver

The Leap Motion software is proprietary, so it is **not** in this repository.
`install-driver.sh` downloads version 2.3.1 (2015) from Ultraleap, the current
owner, and checks its SHA-256. It is linked from
<https://www.ultraleap.com/downloads/leap-controller/>; its use is subject to
Leap Motion's own licence terms.

The original package does not install properly on Ubuntu 24.04, so the script
rebuilds it locally with two changes:

1. **Dependency:** `libgl1-mesa-glx` no longer exists, so it becomes `libgl1`.
2. **Service:** the package only has an upstart job, so `scripts/leapd.service` is
   added to run the `leapd` daemon under systemd, at every boot.

Leap Motion's programs themselves are not modified. Use `--build-only` to produce
the patched package in `build/` without installing it. Do not share that file.

The game reads hand positions from `leapd` over a local WebSocket,
`ws://127.0.0.1:6437/v6.json`. Version 2.3.1 is used because it provides this.

## Troubleshooting

- **"Leap Motion service not found":** run `systemctl status leapd`, then
  `journalctl -u leapd`.
- **No hands on screen:** replug the device. `lsusb` should list `f182:0003` and
  the `leapd` log should say "Leap Motion Controller detected".
- **The installer says this is not a Debian or Ubuntu-compatible distro:** ignore
  it. The 2015 install script does not know about systemd.

## Uninstall

```sh
sudo systemctl disable --now leapd
sudo apt-get remove leap
```

## License

Copyright 2026 Lucas DiCioccio. Licensed under the [Apache License 2.0](LICENSE).
This covers the files in this repository only, not the Leap Motion software that
the install script downloads.
