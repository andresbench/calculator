"""Read a boss's Stagger gauge and HP bar off a 1920×1080 recording, per frame.

Measurements, #62: the gauge is the thin line under the boss's HP bar, x
722–1200 at 1080p, rows 80–82, filled pink from the left. It updates in one
step per frame, so every jump is one event; 1 px of 478 is 0.59 on
Rhodagn's 280.

    python3 tools/ef/gauge.py VIDEO [FPS]           # time, gauge share, HP share
    python3 tools/ef/gauge.py VIDEO 60 --jumps 280  # only the jumps, in Stagger units
    python3 tools/ef/gauge.py VIDEO 60 --state      # time, gauge, staggered 0/1, HP share

The HP share is read off the red bar above it, on the same span; a frame
with no bar (cutscenes) prints no HP.

--state reads the gauge by its colour (measurements, #80: Rhodagn recordings,
2026-11-26): the fill is pink while it builds; at the break it flashes cream
for ~0.5 s and turns yellow, and the yellow bar is the Staggered countdown,
draining left-to-right (~470 px at 47 px/s = 10 s, standing while the world
is frozen; under a hidden HUD it stands as an interface animation would,
#35, so it proves nothing there). A frame
without the HP bar has no readable gauge: gauge, staggered and HP are all
None there (cutscenes, ultimate and combo cinematics, loading, results).
"""

from __future__ import annotations

import argparse
import subprocess

import numpy as np

X0, WIDTH, Y0, HEIGHT = 712, 500, 60, 26  # the crop: x 712..1211, y 60..85
LEFT, RIGHT = 722 - X0, 1200 - X0
GAUGE_ROWS = slice(80 - Y0, 83 - Y0)
HP_ROW = 68 - Y0


FULL_HP = 476  # px of the HP bar at 100 % (measured on full bars)
TRACK = RIGHT - LEFT + 1  # gauge track, px


def _run(mask: np.ndarray) -> int:
    """Length of the filled run from the left of the span; gaps of 1-2 px (node tick) are closed."""
    m = mask[LEFT : RIGHT + 1]
    d = m | np.roll(m, 1) | np.roll(m, -1)
    m = d & np.roll(d, 1) & np.roll(d, -1)
    return len(m) if m.all() else int(np.argmin(m))


def classify(frame: np.ndarray) -> tuple[int, str, int]:
    """(gauge fill px, kind, HP px) of one cropped frame; kind is 'pink', 'yellow', 'cream' or ''.

    The left ~34 px of the gauge can carry a UI overlay, and the fill head fades
    towards white, so the colour is the median over the body of the fill.
    """
    g = frame[GAUGE_ROWS].mean(axis=0)
    r, gg, b = g[:, 0], g[:, 1], g[:, 2]
    fill = _run((r > 185) & (gg > 90))
    kind = ""
    if fill >= 4:
        x0, x1 = LEFT + 34, LEFT + fill - 3
        if x1 - x0 < 8:
            x0, x1 = LEFT + 2, LEFT + fill - 1
        if x1 - x0 >= 3:
            rg = np.median(r[x0:x1] - gg[x0:x1])
            rb = np.median(r[x0:x1] - b[x0:x1])
            gm = np.median(gg[x0:x1])
            if rg < 45 and rb >= 125:
                kind = "yellow"
            elif fill >= 100 and rg < 30 and gm >= 200:
                kind = "cream"
            else:
                kind = "pink"
    hp = np.median(frame[4:10], axis=0)
    red = (hp[:, 0] > 185) & (hp[:, 1] > 45) & (hp[:, 1] < 115) & (hp[:, 2] > 65) & (hp[:, 2] < 140)
    return fill, kind, _run(red)


def read_state(path: str, fps: int) -> list[tuple[float, float | None, bool | None, float | None]]:
    """(seconds, gauge share, staggered, HP share) per frame; None where the HP bar is not on screen."""
    out: list[tuple[float, float | None, bool | None, float | None]] = []
    for index, frame in enumerate(_frames(path, fps)):
        fill, kind, hp = classify(frame)
        if hp < 3:
            out.append((index / fps, None, None, None))
        else:
            out.append((index / fps, fill / TRACK, kind in ("yellow", "cream"), min(1.0, hp / FULL_HP)))
    return out


def _frames(path: str, fps: int):
    """Cropped RGB frames (HEIGHT, WIDTH, 3) of the recording at fps."""
    cmd = [
        "ffmpeg", "-v", "error", "-i", path,
        "-vf", f"fps={fps},crop={WIDTH}:{HEIGHT}:{X0}:{Y0}",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-",
    ]
    size = WIDTH * HEIGHT * 3
    with subprocess.Popen(cmd, stdout=subprocess.PIPE) as proc:
        assert proc.stdout is not None
        while len(buf := proc.stdout.read(size)) == size:
            yield np.frombuffer(buf, np.uint8).reshape(HEIGHT, WIDTH, 3).astype(int)


def read(path: str, fps: int) -> list[tuple[float, float, float | None]]:
    """(seconds, gauge share, HP share or None) for every sampled frame."""
    out: list[tuple[float, float, float | None]] = []
    for index, frame in enumerate(_frames(path, fps)):
        row = frame[GAUGE_ROWS].mean(axis=0)
        filled = (row[:, 0] > 185) & (row[:, 1] > 90)
        run = 0
        for x in range(LEFT, RIGHT + 1):
            if not filled[x]:
                break
            run += 1
        hp = frame[HP_ROW]
        red = np.nonzero(((hp[:, 0] > 170) & (hp[:, 1] < 130))[LEFT : RIGHT + 1])[0]
        share = (red[-1] + 1) / (RIGHT - LEFT + 1) if len(red) else None
        out.append((index / fps, run / (RIGHT - LEFT + 1), share))
    return out


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("video")
    parser.add_argument("fps", nargs="?", type=int, default=60)
    parser.add_argument("--jumps", type=float, metavar="METER", help="print only gauge jumps, scaled to the meter")
    parser.add_argument("--state", action="store_true", help="print time, gauge, staggered (0/1), HP share; blank where no HP bar")
    args = parser.parse_args()
    if args.state:
        for seconds, gauge, staggered, hp in read_state(args.video, args.fps):
            if gauge is None:
                print(f"{seconds:7.3f}")
            else:
                print(f"{seconds:7.3f} {gauge:.3f} {int(bool(staggered))} {hp:.3f}")
        return 0
    rows = read(args.video, args.fps)
    if args.jumps is None:
        for seconds, gauge, hp in rows:
            print(f"{seconds:7.3f} {gauge:.3f} {'' if hp is None else f'{hp:.3f}'}")
        return 0
    previous = 0.0
    for seconds, gauge, hp in rows:
        value = gauge * args.jumps
        if abs(value - previous) > 0.3:
            print(f"{seconds:7.3f}  {previous:6.1f} -> {value:6.1f}  ({value - previous:+.1f})  hp={'' if hp is None else f'{hp:.3f}'}")
        previous = value
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
