"""Render the animated README cards. Usage: python tools/cards/make_cards.py"""
import hashlib, json, math, pathlib
from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "docs" / "assets"
FONT = pathlib.Path(__file__).with_name("fonts") / "IBMPlexMono.ttf"
BG, GRID, RULE, TEXT = "#0b0c17", "#1d2034", "#34304d", "#eef2ff"
PINK, TEAL, LAV, DIM = "#fb8ed9", "#69c5b7", "#a8a4f0", "#7d7f9e"
FRAMES, MS = 60, 80
TARGETS = ["luau", "javascript", "java", "elixir", "x86-64 asm"]
SOURCE = ["fn area(s: Shape) -> f64 =", "  match s", "    Circle(r) -> pi * r * r", "    Rect(w, h) -> w * h"]


def font(size):
    return ImageFont.truetype(str(FONT), size)


def grid(d, w, h):
    for x in range(0, w, 20):
        for y in range(0, h, 20):
            d.point((x, y), fill=GRID)


def mix(a, b, t):
    a, b = [int(a[i:i + 2], 16) for i in (1, 3, 5)], [int(b[i:i + 2], 16) for i in (1, 3, 5)]
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def card(t):
    w, h = 1000, 390
    im = Image.new("RGB", (w, h), BG)
    d = ImageDraw.Draw(im)
    grid(d, w, h)
    d.text((40, 30), "[ rs ]", font=font(16), fill=LAV)
    d.text((40, 52), "Rosetta", font=font(46), fill=TEXT)
    d.text((40, 118), "write it once, run it in five languages", font=font(17), fill=PINK)
    d.text((40, 144), "one small typed language for agents", font=font(17), fill=TEXT)
    d.text((40, 180), "source > core ir > five backends", font=font(15), fill=LAV)
    d.text((40, 206), "checked by one shared conformance suite", font=font(14), fill=DIM)
    d.line((40, 350, 960, 350), fill=RULE)
    d.text((40, 360), "luau . javascript . java . elixir . x86-64", font=font(13), fill=DIM)
    # panel
    px, py, pw, ph = 470, 30, 490, 300
    d.rectangle((px, py, px + pw, py + ph), outline=RULE)
    f = font(13)
    for i, line in enumerate(SOURCE):
        d.text((px + 14, py + 16 + i * 18), line, font=f, fill=TEXT)
    cx = px + 14 + f.getlength(SOURCE[-1]) + 4
    if (t * 4) % 1.0 < 0.5:
        d.rectangle((cx, py + 16 + 3 * 18 + 2, cx + 7, py + 16 + 3 * 18 + 16), fill=PINK)
    sx, sy = px + 120, py + 110
    d.text((sx - 40, sy - 8), "core ir", font=f, fill=LAV)
    for i, name in enumerate(TARGETS):
        tx, ty = px + 330, py + 100 + i * 38
        d.line((sx + 30, sy, tx - 10, ty + 8), fill=RULE)
        p = (t * 2 + i / len(TARGETS)) % 1.0
        x = sx + 30 + (tx - 10 - sx - 30) * p
        y = sy + (ty + 8 - sy) * p
        d.ellipse((x - 3, y - 3, x + 3, y + 3), fill=PINK)
        glow = 0.5 + 0.5 * math.cos(2 * math.pi * (t - i / len(TARGETS)))
        d.text((tx, ty), name, font=f, fill=mix(DIM, TEAL, glow))
    return im


def strip(t):
    w, h = 1000, 130
    im = Image.new("RGB", (w, h), BG)
    d = ImageDraw.Draw(im)
    grid(d, w, h)
    d.text((40, 22), "[ rs ]", font=font(14), fill=LAV)
    d.text((40, 42), "Rosetta", font=font(30), fill=TEXT)
    d.text((40, 86), "one source . five targets . one suite", font=font(14), fill=PINK)
    for i, name in enumerate(TARGETS):
        x = 470 + i * 104
        glow = 0.5 + 0.5 * math.cos(2 * math.pi * (t - i / len(TARGETS)))
        d.rectangle((x, 46, x + 94, 80), outline=mix(RULE, TEAL, glow))
        d.text((x + 8, 54), name[:11], font=font(12), fill=mix(DIM, TEXT, glow))
    d.line((40, 116, 960, 116), fill=RULE)
    return im


def save(name, fn, meta):
    frames = [fn(i / FRAMES) for i in range(FRAMES)]
    path = OUT / f"{name}.gif"
    frames[0].save(path, save_all=True, append_images=frames[1:], duration=MS, loop=0, optimize=True)
    frames[0].save(OUT / f"{name}.png")
    a, b = frames[-1].tobytes(), frames[0].tobytes()
    seam = sum(abs(x - y) for x, y in zip(a, b)) / len(a)
    data = path.read_bytes()
    meta[f"{name}.gif"] = {"bytes": len(data), "size": list(frames[0].size), "frames": FRAMES,
                           "duration_ms": FRAMES * MS, "loop": 0, "seam_mean_channel_delta": round(seam, 3),
                           "sha256": hashlib.sha256(data).hexdigest()}
    sheet = Image.new("RGB", (frames[0].width, frames[0].height * 4), BG)
    for k, i in enumerate((0, 15, 30, 45)):
        sheet.paste(frames[i], (0, k * frames[0].height))
    return sheet


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    meta = {}
    sheets = [save("card", card, meta), save("strip", strip, meta)]
    (OUT / "artwork.json").write_text(json.dumps(meta, indent=2) + "\n", newline="\n")
    import sys
    if len(sys.argv) > 1:
        for i, s in enumerate(sheets):
            s.save(pathlib.Path(sys.argv[1]) / f"sheet-{i}.png")
    print(json.dumps(meta, indent=2))
