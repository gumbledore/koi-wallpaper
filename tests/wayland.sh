#!/bin/sh
# Exercise both surface layouts on a private, in-memory Wayland display.
set -eu
runtime=$(mktemp -d)
export XDG_RUNTIME_DIR="$runtime" WLR_BACKENDS=headless WLR_RENDERER=pixman
export WLR_LIBINPUT_NO_DEVICES=1 LIBGL_ALWAYS_SOFTWARE=1
unset WAYLAND_DISPLAY DISPLAY SWAYSOCK
cleanup() {
    if [ -n "${client:-}" ]; then
        kill "$client" 2>/dev/null || true
        wait "$client" 2>/dev/null || true
    fi
    kill "$server" 2>/dev/null || true
    wait "$server" 2>/dev/null || true
    rm -rf "$runtime"
}
printf '%s\n' 'output HEADLESS-1 mode 1200x900 scale 1.5' 'xwayland disable' > "$runtime/config"
sway -c "$runtime/config" > "$runtime/sway.log" 2>&1 &
server=$!
trap cleanup EXIT
trap 'exit 1' INT TERM
for i in $(seq 1 100); do
    for socket in "$runtime"/wayland-*; do
        if [ -S "$socket" ]; then
            export WAYLAND_DISPLAY="${socket##*/}"
            break 2
        fi
    done
    sleep 0.05
done
if [ -z "${WAYLAND_DISPLAY:-}" ]; then
    cat "$runtime/sway.log" >&2
    exit 1
fi
./koi --check
for mode in desktop square saturn jupiter sol milky-way; do
    set -- --size 360 --stats --fps 30 --seed 72
    if [ "$mode" = square ]; then set -- "$@" --square-only; fi
    case "$mode" in saturn|jupiter|sol|milky-way) set -- "$@" --scene "$mode" ;; esac
    ./koi "$@" 2>"$runtime/client.log" &
    client=$!
    sleep 2
    if ! kill "$client" 2>/dev/null; then
        cat "$runtime/client.log" >&2
        exit 1
    fi
    wait "$client"
    client=
    cat "$runtime/client.log"
    grep -Eq '^([2-9]|[1-9][0-9]+) frames in ' "$runtime/client.log"
done
