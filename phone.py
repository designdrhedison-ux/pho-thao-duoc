"""Tạo bản cho điện thoại trong ban-dien-thoai/: cùng mã, ảnh nhỏ còn một nửa để tải nhanh và không tràn bộ nhớ.
Chạy: python phone.py"""
import base64, io, json, re, shutil
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

HERE = Path(__file__).parent
OUT = HERE / 'ban-dien-thoai'
SIDE = 512  # cạnh ảnh lớn nhất

def small_image(m):
    kind, raw = m.group(1), base64.b64decode(m.group(2))
    im = Image.open(io.BytesIO(raw))
    if max(im.size) <= SIDE:
        return m.group(0)
    if kind == 'webp':  # ảnh dán chai: bớt một nửa mỗi chiều (hũ bè ngang vẫn đủ nét chữ)
        im = im.resize((im.width // 2, im.height // 2), Image.LANCZOS)
    else:
        im.thumbnail((SIDE, SIDE), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, 'PNG', optimize=True) if kind == 'png' else im.save(buf, kind.upper(), quality=85)
    return f'data:image/{kind};base64,' + base64.b64encode(buf.getvalue()).decode()

def small_sky(m):
    raw = np.frombuffer(base64.b64decode(m.group(1)), np.uint8)
    hdr = cv2.imdecode(raw, cv2.IMREAD_ANYDEPTH | cv2.IMREAD_COLOR)
    if hdr.shape[1] <= 1024:
        return m.group(0)
    ok, data = cv2.imencode('.hdr', cv2.resize(hdr, (1024, 512), interpolation=cv2.INTER_AREA))
    assert ok
    return m.group(0).split(',')[0] + ',' + base64.b64encode(data.tobytes()).decode()

shutil.rmtree(OUT, ignore_errors=True)
(OUT / 'assets').mkdir(parents=True)
(OUT / 'js').mkdir()
for name in ['index.html', 'assets.js', *(f'js/{p.name}' for p in (HERE / 'js').glob('*.js'))]:
    shutil.copyfile(HERE / name, OUT / name)

for src in (HERE / 'assets').glob('*.js'):
    text = src.read_text(encoding='utf-8')
    if src.stem.startswith('sky_'):
        text = re.sub(r'data:application/octet-stream;base64,([A-Za-z0-9+/=]+)', small_sky, text)
    else:
        text = re.sub(r'data:image/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)', small_image, text)
    # tệp tài nguyên chỉ được phép là một phép gán dữ liệu, không kèm mã chạy
    head = f'ASSETS["{src.stem}"]='
    assert text.startswith(head), src.name
    json.loads(text[len(head):].rstrip().rstrip(';'))
    (OUT / 'assets' / src.name).write_text(text, encoding='utf-8')

files = [p for p in OUT.rglob('*') if p.is_file()]
print(len(files), 'tệp,', round(sum(p.stat().st_size for p in files) / 1e6, 1), 'MB, tệp lớn nhất',
      round(max(p.stat().st_size for p in files) / 1e6, 1), 'MB')
