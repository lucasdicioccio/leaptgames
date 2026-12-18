# Leapt Games

*Leapt*, as in the past tense of Leap. The Leap Motion Controller once made it
feel like the future had arrived: wave a hand in the air and the screen waved
back. The company has moved on, but the little device still tracks every finger.
These games are a way to take one out of the drawer and enjoy it again.

Small games for kids, played with your hands over a Leap Motion Controller. There
are no timers and no way to lose.

- **Bubble Garden:** touch soap bubbles to pop them. Big ones burst into small ones.
- **Lantern Night:** each hand holds a leaf. Bounce the firefly off it to light all
  the lanterns, and tilt your hand to aim.

| Bubble Garden | Lantern Night |
|---|---|
| ![Two cartoon hands popping soap bubbles over green hills](docs/screenshots/bubble-garden.png) | ![Two hands holding leaves, bouncing fireflies up to paper lanterns in a night sky](docs/screenshots/lantern-night.png) |

![The game menu: Leapt Games, with a card for each game](docs/screenshots/menu.png)

## Play

You need Ubuntu 24.04 on a 64-bit Intel/AMD machine, a browser (tested with
Google Chrome), and an original Leap Motion Controller.

```sh
scripts/install-driver.sh   # once; downloads 194 MB and asks for your sudo password
scripts/play.sh
```

Choose a game, click **Play**, then hold your hands above the device. `F` toggles
full screen, `M` toggles sound and `Esc` goes back to the menu. Without a device,
the mouse works too.

Hand size, reach, speed and so on are set in the `TUNING` block of each game's
`index.html`. Hand tracking and drawing are shared, in `shared/leap-hands.js`.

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

The games read hand positions from `leapd` over a local WebSocket,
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
