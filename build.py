# Tạo art.js từ TOÀN BỘ ảnh PNG sản phẩm (nhúng base64) + đường viền chai để tiện tròn thành khối 3D.
# Chạy lại khi thêm/đổi ảnh:  python build.py
import base64, glob, hashlib, io, json, os, re, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageDraw

Image.MAX_IMAGE_PIXELS = None  # ảnh của chính mình, có file tới 180 triệu điểm ảnh
HERE = Path(__file__).resolve().parent
SRC = HERE.parent
CACHE = Path(tempfile.gettempdir()) / "5gf_cache"
ROWS = 40

HEROES = {"cream": ("hero/cream.webp", "5GF Ceramide Barrier Cream"),
          "ampoule": ("hero/ampoule.png", "5GF Ceramide Barrier Ampoule")}
# thứ tự này khớp với lời thoại đồng minh trong index.html
ALLIES = [
    "DOUBLE BARRIER CREAM MIST 100ml (H0D5S7).png",
    "HYA - Water Fluid 100ml (0D5H2S3) - Copy.png",
    "THE JIN JUNG CALMING SERUM 50ml (0H9D2S1).png",
    "EGF CONCENTRATE AMPOULE 100ml (0D9H3S3).png",
    "HIBISCUS ENERGY DROP SERUM 250ml.png",
    "VITA-WHITE 10 SERUM 50ml (0D9H4S1).png",
    "PLANT STEM CELL REPAIR AMPOULE SERUM 50ml (0D9H9S1).png",
    "PREMIUM PEPTIDE 9 MULTI ampoule serum 50ml (0H9D6S1).png",
    "RADIANT CONDENSE OIL SERUM 30ml (0H5D1S1).png",
]
# không phải sản phẩm, hoặc sản phẩm không được đưa vào ảnh nhóm
SKIP = re.compile(r"(?i)clearness.?spot|NMN|Layer 11111")
# hộp, túi, bộ nhiều món: dựng thành tấm có bề dày thay vì tiện tròn (chọn bằng mắt từ bảng ảnh)
FLAT = re.compile(r"(?i)hộp|bộ|miếng|x ?\d+ ?(ea|ống)|\d+ ?pack|1 box|LƯỢC|velvet|cushion|GYP|EXO PEEL|"
                  r"Forehead|HYDRATING MASK|HYDROGEL|MODELING|Meso Peptide Ampoule( |\.|n )|AHA 10_ Scaling|"
                  r"Water Fluid1|ngang|mọc tóc 2|TURN ON")


def cut_white(im):
    # ảnh nền trắng: xoá phần trắng nối liền với mép ảnh
    pad = Image.new("RGB", (im.width + 2, im.height + 2), (255, 255, 255))
    pad.paste(im.convert("RGB"), (1, 1))
    ImageDraw.floodfill(pad, (0, 0), (255, 0, 255), thresh=14)
    pad = pad.crop((1, 1, im.width + 1, im.height + 1))
    im.putalpha(Image.frombytes("L", im.size, bytes(0 if px == (255, 0, 255) else 255 for px in pad.get_flattened_data())))
    return im


def solid_box(im):
    return im.getchannel("A").point(lambda a: 255 if a > 40 else 0).getbbox()


def load(path):
    # ảnh đã tách nền, cắt sát, cạnh dài <= 1400; None nếu không tách được nền
    out = CACHE / (hashlib.md5(f"{path}{os.path.getmtime(path)}".encode()).hexdigest() + ".png")
    if not out.exists():
        im = Image.open(path).convert("RGBA")
        opaque = im.getchannel("A").getextrema()[0] > 40
        box = solid_box(im)
        if box:
            im = im.crop(box)
        im.thumbnail((1400, 1024))
        if opaque:
            im = cut_white(im)
            im = im.crop(solid_box(im) or (0, 0, im.width, im.height))
        im.save(out)
    im = Image.open(out).convert("RGBA")
    return None if im.getchannel("A").getextrema()[0] > 40 or not solid_box(im) else im


def uri(img, **kw):
    buf = io.BytesIO()
    img.save(buf, "WEBP", **kw)
    return "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode()


def lathe(im, height):
    im = im.resize((max(1, round(im.width * height / im.height)), height), Image.LANCZOS)
    w, px = im.width, im.load()
    spans = []
    for y in range(height):
        xs = [x for x in range(w) if px[x, y][3] > 40]
        spans.append((xs[0], xs[-1]) if xs else None)
    mids = sorted((a + b) / 2 for a, b in filter(None, spans[height // 2:]))
    cx = mids[len(mids) // 2]
    # Bán kính đối xứng quanh trục chai, nên vòi bơm lệch một bên không thành cái đĩa.
    radius = [max(0, min(cx - s[0], s[1] - cx)) / height if s else 0 for s in spans]
    profile = [round(radius[round((height - 1) * (1 - i / (ROWS - 1)))], 3) for i in range(ROWS)]  # đáy -> nắp
    # Kéo màu viền ra ngoài để mép khối 3D không bị đen.
    flat = Image.new("RGB", (w, height), (255, 255, 255))
    flat.paste(im, (0, 0), im)
    out = flat.load()
    for y, s in enumerate(spans):
        if not s:
            continue
        a, b = min(s[0] + 2, s[1]), max(s[1] - 2, s[0])
        for x in range(a):
            out[x, y] = out[a, y]
        for x in range(b + 1, w):
            out[x, y] = out[b, y]
    # Đặt trục chai vào giữa texture.
    half = max(cx, w - 1 - cx)
    canvas = Image.new("RGB", (int(2 * half) + 1, height), (255, 255, 255))
    canvas.paste(flat, (int(round(half - cx)), 0))
    return canvas, profile


# tên đúng theo nhãn cho những file đặt tên tắt hoặc thiếu (khoá = tên file, không đuôi)
NAMES = {
    "HA (19)": "HYA-WATER FLUID 13ml",
    "HA ": "HYA-WATER FLUID 100ml",
    "M CLEAR DETOXIFYING FOAM CLEANSER 120ml (D9H4S4)": "MELLISSOM CLEAR DETOXIFYING FOAM CLEANSER 120ml",
    "Pittoresco Lip Oi": "Pittoresco Lip Oil",
    "Tinh chất mọc tóc": "G9 SCALP SOLUTION 5ml",
    "TD-PEPPERMINT": "HEDISON HEAD SPA Essential Oil Peppermint 20ml",
    "TD-ORANGE": "HEDISON HEAD SPA Essential Oil Orange 20ml",
    "TD-LAVENDER": "HEDISON HEAD SPA Essential Oil Lavender 20ml",
    "ALOE VERA GEL 1000ml - Salon (0H5D8S1)": "ALOE VERA GEL 1000ml",
    "EYE CREAM FOR YOUTH(4ea) 30ml (0D9H1S1) 120ml (0D8H3S2)": "EYE CREAM FOR YOUTH 30ml",
    "EGF RENEWAL COMPLEX CREAM 200ml 0D8H6S3)": "EGF RENEWAL COMPLEX CREAM 200ml",
    "EGF RENEWAL COMPLEX CREAM 200ml 0D8H6S3) gg": "EGF RENEWAL COMPLEX CREAM 200ml",
}


def item(im, name, flat, height):
    d = dict(n=name)
    thumb = im.copy()
    thumb.thumbnail((110, 180) if height < 600 else (240, 400))
    d["s"] = uri(thumb, quality=85)
    if not flat:  # ảnh cắt nền sạch cho tranh, trò chơi, sổ tay (t là ảnh quấn chai 3D, hai mép bị kéo vằn)
        pic = im.copy()
        pic.thumbnail((260, 440), Image.LANCZOS)
        d["c"] = uri(pic, quality=82)
    if flat:
        t = im.copy()
        t.thumbnail((height, height), Image.LANCZOS)
        d.update(t=uri(t, quality=86), a=round(t.width / t.height, 3))
    else:
        t, profile = lathe(im, height)
        assert max(profile) > 0.02, f"đường viền rỗng: {name}"
        d.update(t=uri(t, quality=90 if height > 600 else 84), a=round(t.width / height, 3), p=profile)
    return d


def clean(stem):
    name = re.sub(r"\([^)]*\)| - Copy", "", stem).replace("_", "%")
    name = re.sub(r"^\d(?=[A-Z])|[\s-]+[234]\s*$", "", name.strip())
    return re.sub(r"\s+", " ", name).strip(" -")


def main():
    CACHE.mkdir(exist_ok=True)
    os.chdir(SRC)
    rest = sorted(glob.glob("*.png") + glob.glob("NEW/**/*.png", recursive=True))
    files = ALLIES + [f for f in rest if f not in ALLIES and not SKIP.search(f)]
    with ThreadPoolExecutor(6) as ex:
        images = list(ex.map(load, files))
    items, seen, allies, opaque, dup = [], [], [], [], 0
    for f, im in zip(files, images):
        if im is None:
            assert f not in ALLIES, f"không tách được nền: {f}"
            opaque.append(f)
            continue
        bg = Image.new("RGB", im.size, (255, 255, 255))
        bg.paste(im, (0, 0), im)
        ratio, small = round(im.width / im.height, 1), bg.resize((16, 16)).convert("L").tobytes()
        if f not in ALLIES and any(r == ratio and sum(abs(x - y) for x, y in zip(small, s)) < 1024 for r, s in seen):
            dup += 1
            continue
        seen.append((ratio, small))
        if f in ALLIES:
            allies.append(len(items))
        stem = Path(f).stem
        items.append(item(im, NAMES.get(stem) or clean(stem), bool(FLAT.search(Path(f).name)), 384))
    art = dict(allies=allies)
    for key, (file, name) in HEROES.items():
        art[key] = len(items)
        items.append(item(load(str(HERE / file)), name, False, 1024))
    art["items"] = items
    (HERE / "art.js").write_text("const ART=" + json.dumps(art, ensure_ascii=False) + ";\n", encoding="utf-8")
    print(len(items), "sản phẩm,", sum("p" not in d for d in items), "hộp/bộ; bỏ", dup, "trùng,",
          len(opaque), "không tách được nền ->", (HERE / "art.js").stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
