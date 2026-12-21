<h1 align="center">Koi</h1>
<p align="center"><strong>A small, living pond for your Wayland desktop.</strong></p>
<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#desktop-support">Desktop support</a> ·
  <a href="#start-at-login">Start at login</a> ·
  <a href="#tune-the-pond">Controls</a> ·
  <a href="#troubleshooting">Troubleshooting</a>
</p>

![A red and white koi and a gold koi swimming out onto the desktop on opposite sides of the pond](docs/pond.png)

Five koi swim between lily pads. Sometimes one ventures across your desktop,
turns, and darts back into the water. Watch the point where its nose meets the
pond. A ripple bends the reflections, reaches the bank, and echoes back.

Koi draws the scene live with C and OpenGL ES. One executable contains the
shaders. It runs behind your windows, passes clicks through to the desktop,
and leaves your wallpaper settings alone.

## Quick start

You need a Linux machine with a compatible Wayland session and an EGL driver
that supports OpenGL ES 3.0. **Hyprland is optional.** Sway works too.

### 1. Install build dependencies

Use the command for your distribution. These commands assume you already
have a working desktop and graphics driver.

**Arch Linux · Omarchy**

```sh
sudo pacman -S --needed git base-devel wayland wayland-protocols libglvnd libpng
```

**Debian 12+ · Ubuntu 24.04+**

```sh
sudo apt update
sudo apt install git build-essential pkg-config libwayland-dev wayland-protocols \
    libegl-dev libgles-dev libpng-dev
```

**Fedora**

```sh
sudo dnf install git gcc make pkgconf-pkg-config wayland-devel \
    wayland-protocols-devel libglvnd-devel libpng-devel
```

<details>
<summary>Other distributions and build requirements</summary>

Use a C11 compiler (GCC or Clang), GNU Make 4.3 or newer, `awk`, `od`,
`pkg-config`, `wayland-scanner`, and the Wayland protocol XML files for
viewporter, xdg-shell and fractional-scale-v1. The layer-shell declarations
are included in [protocol/layer.xml](protocol/layer.xml).

Check that the development packages and protocol data are discoverable.

```sh
make --version
wayland-scanner --version
pkg-config --modversion wayland-client wayland-egl egl glesv2 libpng wayland-protocols
ls "$(pkg-config --variable=pkgdatadir wayland-protocols)/staging/fractional-scale/fractional-scale-v1.xml"
```

Package references include [Debian protocol data](https://packages.debian.org/bookworm/all/wayland-protocols/filelist),
[Ubuntu Wayland headers](https://packages.ubuntu.com/noble/amd64/libdevel/libwayland-dev)
and [Fedora graphics headers](https://packages.fedoraproject.org/pkgs/libglvnd/libglvnd-devel/).

</details>

### 2. Get the source

Download and extract the repository ZIP, then open a terminal in the directory
containing `Makefile`. To use Git instead, copy this repository's HTTPS clone
URL and paste it at the prompt.

```sh
printf 'Repository URL: '
read -r repo
git clone "$repo" koi-wallpaper
cd koi-wallpaper
```

### 3. Build and try it

Run these commands as your regular user in a terminal on your Wayland desktop.

```sh
make -j"$(nproc)"
./koi --check
./koi --size 480 --fps 60
```

Switch to an empty workspace. You should see a square pond in the middle of a
black background. Return to the terminal and press **Ctrl+C** to stop it.
To keep your current background around the pond, try `./koi --square-only`.

### 4. Install for your user

```sh
make install
"$HOME/.local/bin/koi" --check
```

This installs one executable at `~/.local/bin/koi`. Check for an existing
program at that path before installing. You can run the installed binary from
any directory. Installation does not enable autostart.

## Desktop support

Koi asks the compositor for a click-through surface on the bottom layer.
The compositor chooses **one output**. There is no per-monitor selector.

| Environment | What to expect |
| --- | --- |
| Hyprland, including Omarchy | Use the [Hyprland startup instructions](#start-at-login). No plugin or separate wallpaper daemon is needed. |
| Sway | Both desktop and square-only modes have been exercised on a headless Sway output at 1.5× scale. |
| Other Wayland compositors | Run `./koi --check` in that session. If it passes, start `./koi` to test graphics and layer placement. |
| X11 or a terminal without a Wayland session | The live wallpaper requires Wayland. [PNG snapshots](#save-a-still) can run without a desktop on supported EGL drivers. |

The check queries the registry without drawing anything. Koi needs
`wl_compositor`, [`zwlr_layer_shell_v1`](https://wayland.app/protocols/wlr-layer-shell-unstable-v1)
and [`wp_viewporter`](https://wayland.app/protocols/viewporter).
`wp_fractional_scale_manager_v1` is optional at runtime. When present, Koi
renders at the compositor's preferred scale. Otherwise it uses 1×.
The graphics driver is tested when a render starts.

## Start at login

Run `make install` first. Choose **one** example below, using the file your
session already loads. Stop any manual copy before testing startup.

### Hyprland with Lua

Add this to `~/.config/hypr/hyprland.lua`. On Omarchy you can put the same
block in `~/.config/hypr/autostart.lua` if your main config loads it.

```lua
hl.on("hyprland.start", function()
    hl.exec_cmd('"$HOME/.local/bin/koi" --size 480 --fps 60')
end)
```

If you already have a `hyprland.start` handler, add just the `hl.exec_cmd`
line inside it. See the [Hyprland autostart guide](https://wiki.hypr.land/configuring/core/autostart/).

### Hyprland with a legacy .conf file

If your session still uses [Hyprlang](https://wiki.hypr.land/0.54.0/Configuring/Keywords/),
add this line to `~/.config/hypr/hyprland.conf`.

```ini
exec-once = ~/.local/bin/koi --size 480 --fps 60
```

For either Hyprland configuration, check for errors after saving.

```sh
hyprctl reload
hyprctl configerrors
```

The startup command runs at the next login. To see the result immediately,
run `"$HOME/.local/bin/koi" --size 480 --fps 60` in a terminal.

### Sway

Add this line to [your Sway config](https://man.archlinux.org/man/sway.5.en) at `~/.config/sway/config` and start a new session.

```text
exec ~/.local/bin/koi --size 480 --fps 60
```

## Tune the pond

| Try this from the build directory | Result |
| --- | --- |
| `./koi` | 480 logical pixels, black surround, 60 fps cap and a fresh random seed |
| `./koi --size 720` | A larger pond, 1080 physical pixels across at 1.5× scale |
| `./koi --size 360 --fps 30 --stats` | Smaller pond, lower frame cap and a performance report on exit |
| `./koi --square-only --size 480` | Show your existing wallpaper around the square and keep the fish inside |
| `./koi --seed 41` | Repeat a particular swim pattern on the same layout |
| `./koi --scene saturn` | Swap the pond for [Saturn or Jupiter and their moons](#saturn-and-jupiter) |
| `./koi --scene sol` | Swap it for [the Solar System or the Milky Way](#the-solar-system-and-the-milky-way) |
| `./koi --help` | Show all switches and ranges |

Combine settings freely. The size range is 120–2160 and the frame cap is
10–120. Full desktop mode fits the square to the output and allows trips
only where there is room to turn. Each koi has its own timer. Several may
leave together, spend 5–10 seconds outside, then dash back. A dragonfly
occasionally flies in and lands on a lily pad.

### From sunrise to night

![Four renders of the pond in warm morning light, bright teal daylight, gold evening light and deep blue night](docs/lighting.png)

| Morning · 06:30 | Day · 10:00–15:00 | Evening · 17:30 | Night · 19:30–05:00 |
| :---: | :---: | :---: | :---: |
| Soft amber | Bright teal | Golden reflections | Deep blue |

The colours fade between these points using your computer's local clock.
The schedule stays the same year-round. Motion uses a separate clock, so a
time zone change affects the light without skipping the fish forward.

### Saturn and Jupiter

![Saturn and its rings in a field of stars, with Titan and other moons out on the desktop](docs/saturn.png)

`./koi --scene saturn` turns the square into an orrery. Mimas, Enceladus,
Tethys, Dione, Rhea, Titan and Iapetus circle the planet with their true
period ratios, one day every 32 seconds. Mimas laps Saturn in half a minute
and Iapetus takes 42 minutes.

![Jupiter with its red spot and the shadow of Io on the clouds, with an outer moon out on the desktop](docs/jupiter.png)

`./koi --scene jupiter` shows Io, Europa, Ganymede and Callisto, one day
every 17 seconds. Io laps Jupiter in half a minute and Callisto takes under
five. The inner moons cross the face of the planet, drop their shadows on
the clouds, and fade as they pass through Jupiter's own shadow behind it.

In both scenes, distances are compressed so the inner moons stay near the
planet while the outer ones travel across your desktop. The outermost
swings past the edge of the screen and back. Moon sizes are
exaggerated. The local clock sets the phase. The planet is nearly full by
day and a crescent at night. Every other switch works as it does for the
pond, and `--seed` picks the starting positions of the moons.

### The Solar System and the Milky Way

![The Sun with the inner planets close by and Jupiter, Saturn, Uranus and Neptune out on the desktop](docs/sol.png)

`./koi --scene sol` puts the Sun in the square with all eight planets
around it, one year every 80 seconds. Mercury laps the Sun in 19 seconds
and Neptune takes 3 hours and 40 minutes. Each planet is lit from the
middle, so it shows a full face beyond the Sun and a dim one in front of it.

![A barred spiral galaxy with blue arms, with the two Magellanic Clouds and other dwarf galaxies around it](docs/milky-way.png)

`./koi --scene milky-way` shows the galaxy from outside. The bar and the
trailing arms turn once in five minutes. The Sagittarius, Sculptor and
Fornax dwarf galaxies and the two Magellanic Clouds circle it. This scene
is the least literal. The real satellites follow tilted, stretched orbits
that take a billion years or more. Here they share one plane and their
periods grow with their distance.

Distances and sizes are compressed as in the planet scenes. The local clock
only tints the colours of these two.

### Omarchy theme

`make install-theme` installs Koi and a dark theme named Solarium for
[Omarchy](https://omarchy.org). Its backgrounds are stills of Saturn, Jupiter,
the pond, the Solar System and the Milky Way, rendered during installation.
The colours stay the same for all five.

```sh
make install-theme
omarchy theme set Solarium
```

While Solarium is the current theme, the live scene of the chosen background
runs over the still. Cycle backgrounds to change scene. Choosing another
theme stops it. The scene also starts at login. Set `KOI_SIZE` in your
session to change the side from 720.

This adds `~/.local/bin/koi-theme`, the theme in
`~/.config/omarchy/themes/solarium` and a hook named `koi` in the
`theme-set.d` and `post-boot.d` folders of `~/.config/omarchy/hooks`.
The source directory is not needed afterwards. `make uninstall-theme`
removes them.

### Save a still

Recreate the opening illustration's layout and motion, or save a square
close-up. Both commands render a PNG and exit.

```sh
./koi --seed 41 --size 500 --desktop 1440x580 --seconds 12 --snapshot pond.png
./koi --size 1080 --seconds 5 --snapshot closeup.png
```

Snapshot sizes are physical pixels, with a default side of 720.
`--desktop WIDTHxHEIGHT` sets the canvas (120–8192 per side) and must
fit the pond. `--seconds` advances motion by 0–600 whole seconds. Lighting
follows the current local time unless you pass `--hour 0`–`23`. Snapshots use surfaceless Mesa EGL
and capture only Koi's own rendering.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Cannot connect to Wayland | Use a terminal inside the graphical session. Check `echo "$WAYLAND_DISPLAY"` and run Koi as the logged-in desktop user. |
| A required interface is missing | Read `./koi --check`. The running compositor must expose each required protocol. Installing protocol XML files only helps the build. |
| Missing `fractional-scale-v1.xml` or `wayland-scanner` | Check the development packages above and run the commands under **Other distributions**. Older protocol packages may need an upgrade. |
| EGL or OpenGL ES error | Check your graphics driver for Wayland EGL and OpenGL ES 3. Try `LIBGL_ALWAYS_SOFTWARE=1 ./koi --snapshot test.png` with Mesa to isolate a driver issue. |
| High CPU use | Check the printed renderer. `llvmpipe` means software rendering. Try `--fps 30 --size 360` and check GPU acceleration. `--stats` excludes compositor and GPU work. |
| No pond or multiple copies | Try a blank workspace on each monitor. Check `pgrep -ax koi` and review competing layers or duplicate autostart entries. On Hyprland, look for `koi-pond` in `hyprctl layers`. |
| Fish stay inside | Omit `--square-only` and use a smaller `--size` to give them space. Departure times and directions vary. |
| Works manually but not at login | Verify the installed path, use the syntax for the loaded configuration file and log in again. A config reload alone does not rerun startup handlers. |

## Update or remove

For a Git checkout, update from the project directory and restart Koi
to load the new executable.

```sh
git pull --ff-only
make clean
make -j"$(nproc)"
make install
```

To remove Koi, delete your autostart entry. Stop the foreground process
with **Ctrl+C**. For an autostarted instance, use `pgrep -ax koi` to find
its process ID, then run `kill -TERM PID` with that number.

```sh
make uninstall
make clean
```

`make uninstall` removes the installed binary. `make clean` removes the
local build products. If you used a custom `PREFIX` during installation,
use the same value for removal.

## Inside Koi

The fish have flexible spines, the ripples reflect at the banks, and the
renderer draws individual strokes at display resolution. See the
[development guide](docs/development.md) for the code map, rendering details
and tests.
