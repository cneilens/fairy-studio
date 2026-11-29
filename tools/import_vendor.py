#!/usr/bin/env python3
"""Extracts the preset pictures and animations from your own copy of the Hello Fairy APK.

    python3 tools/import_vendor.py hellofairy.apk      # needs: pip install pillow (only for GIFs)

Writes public/vendor/index.json and public/vendor/items/*.json, which the app shows in Library → Vendor
pictures when run locally (npm run dev). The artwork belongs to the vendor, so public/vendor/ is git-ignored:
keep it for personal use and don't publish it.

Based on tools/import_library.py from github.com/Craterbrain/fairy-lights (0BSD).
"""
import colorsys, io, json, re, sys, zipfile
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "public" / "vendor"
OFF, WHITE = 0xFE, 0xFF
# Product id -> (columns, rows) for the app's upload-format files, which store LEDs column by column.
PRODUCT_GRIDS = {"158158": (32, 14), "394394": (60, 6), "398398": (100, 6), "29029": (30, 30),
                 "38038": (15, 10), "843843": (20, 20), "14014": (34, 10), "387387": (30, 10), "399399": (40, 15)}

def hue(r, g, b):
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    if v < 0.15: return OFF
    if s < 0.2: return WHITE
    return min(round(h * 360 / 2), 179)

def hexframe(px): return "".join(f"{b:02X}" for b in px)

def main(apk):
    z = zipfile.ZipFile(apk)
    items_dir = OUT / "items"; items_dir.mkdir(parents=True, exist_ok=True)
    index, seen, skipped = [], set(), {}
    def skip(why): skipped[why] = skipped.get(why, 0) + 1
    def add(product, category, name, w, h, frames, fps, source):
        key = re.sub(r"[^A-Za-z0-9_-]+", "_", f"{product}_{category}_{name}").strip("_")
        while key in seen: key += "_2"
        seen.add(key)
        (items_dir / f"{key}.json").write_text(json.dumps({"w": w, "h": h, "fps": fps, "frames": [hexframe(f) for f in frames]}, separators=(",", ":")))
        index.append({"id": key, "name": name, "product": product, "category": category or "other",
                      "w": w, "h": h, "frames": len(frames), "fps": fps, "thumb": hexframe(frames[0]), "source": source})

    def product_of(parts):
        return (parts[1][8:], parts[2:]) if parts[1].startswith("picture_") else (parts[2], parts[3:])

    for n in sorted(z.namelist()):
        if not n.startswith("assets/") or not n.endswith((".json", ".txt")): continue
        parts = n.split("/")
        try: d = json.loads(z.read(n))
        except Exception: continue
        if not isinstance(d, dict): continue
        src = n[len("assets/"):]
        if d.get("dotList") and n.endswith(".json") and parts[1] != "svg_animation":
            product, rest = product_of(parts)
            f = d.get("form", {}); w, h = f.get("widthPixel"), f.get("heightPixel")
            dl = d["dotList"]
            if not w or not h: skip("no grid size"); continue
            if len(dl) == h and len(dl[0]) == w: srcs = [[p for row in dl for p in row]]
            elif len(dl[0]) == w * h: srcs = dl
            else: skip("odd shape"); continue
            frames = [[hue(*p[:3]) for p in fr] for fr in srcs]
            add(product, rest[0] if len(rest) > 1 else "", Path(n).stem, w, h, frames, 4, src)
        elif d.get("dataList") and n.endswith(".txt"):
            product, rest = product_of(parts)
            grid = PRODUCT_GRIDS.get(product); dl = d["dataList"]
            if not grid or len(dl[0]) != grid[0] * grid[1]: skip(f"unknown grid ({product})"); continue
            w, h = grid
            frames = []
            for fr in dl:
                out = [OFF] * (w * h)
                for x in range(w):
                    for y in range(h):
                        c = fr[x * h + y] & 0xFFFFFF
                        out[y * w + x] = hue(c >> 16 & 255, c >> 8 & 255, c & 255)
                frames.append(out)
            speed = int(d.get("speed") or 50)
            add(product, "preset", "-".join(rest[:-1]) or Path(n).parent.name, w, h, frames, max(1, round(speed / 8)), src)

    gifs = [n for n in sorted(z.namelist()) if re.match(r"assets/gif_Loca/gif_\d+x\d+/\d+\.gif$", n)]
    try:
        from PIL import Image, ImageSequence
    except ImportError:
        print("Pillow not installed; skipping GIFs"); gifs = []
    for n in gifs:
        im = Image.open(io.BytesIO(z.read(n))); w, h = im.size
        frames = []
        for fr in ImageSequence.Iterator(im):
            rgba = fr.convert("RGBA"); bg = Image.new("RGBA", rgba.size, (0, 0, 0, 255)); bg.alpha_composite(rgba)
            px = bg.convert("RGB").load()
            frames.append([hue(*px[x, y]) for y in range(h) for x in range(w)])
            if len(frames) >= 120: break
        size = n.split("/")[2][4:]
        add(f"gif{size}", f"effect previews {size.replace('x', '×')}", Path(n).stem, w, h, frames, 8, n[len("assets/"):])

    # Animations are often stored as numbered single pictures (clown_0, clown_1, ...): join them.
    groups = {}
    for e in index:
        m = re.match(r"^(.*?)_(\d+)$", e["name"])
        if m and e["frames"] == 1: groups.setdefault((e["product"], e["category"], m.group(1), e["w"], e["h"]), []).append((int(m.group(2)), e))
    for (product, category, base, w, h), members in groups.items():
        if len(members) < 2: continue
        members.sort(key=lambda x: x[0])
        frames = []
        for _, e in members:
            f = items_dir / f"{e['id']}.json"
            frames += json.loads(f.read_text())["frames"]
            f.unlink()
            index.remove(e)
        key = members[0][1]["id"].rsplit("_", 1)[0] + "_anim"
        (items_dir / f"{key}.json").write_text(json.dumps({"w": w, "h": h, "fps": 3, "frames": frames}, separators=(",", ":")))
        index.append({"id": key, "name": base, "product": product, "category": category, "w": w, "h": h,
                      "frames": len(frames), "fps": 3, "thumb": frames[0], "source": members[0][1]["source"]})

    index.sort(key=lambda e: (e["product"] != "843843", e["product"], e["category"], e["name"]))
    (OUT / "index.json").write_text(json.dumps(index, separators=(",", ":")))
    print(f"{len(index)} items written to {OUT}; skipped: {skipped or 'none'}")

if __name__ == "__main__":
    main(sys.argv[1])
