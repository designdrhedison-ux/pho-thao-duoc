"""Hình khối 3D của 45 lọ trong game (pack.py gọi), đo thẳng từ ảnh gốc độ phân giải cao.

- Mỗi hàng ảnh cho một vòng: thân tiện theo tiết diện tròn, bầu dẹt, vuông bo, hoặc ống tuýp bóp dẹt ở đuôi.
- Nắp trong suốt: vỏ trong, ruột bơm và cổ bên trong là khối riêng, dán ảnh chiếu thẳng.
- Vòi bơm một bên: khối quét ngang theo đúng đường viền từng cột ảnh.
- Ảnh dán: trải ảnh gốc theo chiều dài cung của tiết diện (mặt sau dùng lại ảnh trước, chữ vẫn đọc xuôi).

Giới hạn: không có ảnh mặt sau, và độ sâu (tiết diện nhìn từ trên) không đo được từ ảnh chụp thẳng,
nên được chọn bằng mắt cho từng chai (bảng SPEC). Chạy `python shapes.py` để tự kiểm cả 45.
"""
import base64, glob, importlib.util, io, json, math, os
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None  # ảnh của chính mình, có file tới 180 triệu điểm ảnh
HERE = Path(__file__).resolve().parent

HT, HT_JAR = 1024, 768   # chiều cao ảnh dán (hũ bè ngang nên thấp hơn)
EPS = .0015              # sai số đường viền cho phép, tính theo chiều cao chai
MAX_RINGS = 34           # số vòng tối đa của thân, giữ dưới TRI_MAX tam giác
K_BODY, K_EXTRA = 14, 12  # số đoạn mỗi nửa vòng (chai có ruột hoặc vòi thì dùng K_EXTRA)
SEG_IN, SEG_SWEEP = 16, 10
TRI_MAX = 2500
LABEL, METAL, CLEAR = 0, 1, 2
ARC_M = 64               # số bước đo chiều dài cung, giống hệt arcHalf() trong js/core.js


def serum(top, head, mid, collar, cap, m=METAL, cx=0.0):
    """Ruột bơm serum: đầu bơm bán kính head từ top tới mid, cổ bán kính collar tới đáy nắp."""
    return (cx, m, [(top, head), (mid, head), (mid, collar), (cap, collar)])


# Khoá là tên trong art.js. Các khoá con:
#   tube=(mép ép đuôi, vai): tuýp; flat=[(y0, y1, n, k)]: tiết diện siêu elip, nửa độ sâu = k * nửa bề rộng lớn nhất
#   metal=[(y0, y1)]: đoạn kim loại; cap=y: đáy nắp trong suốt; inner: ruột trong nắp (cx, chất liệu, [(y, bán kính)])
#   glass=(bên, mép trong[, ô hạt]): chai trong, hông lặp gương dải chất lỏng sát mép của bên không vướng chữ (-1 trái, 1 phải;
#     0: bên nào dùng bên đó và xoá chữ trước) thay vì tô một màu; ô hạt=(y0, y1): đoạn giữa chai không có chữ để
#     ghép hạt nhũ thưa ra hông
#   bowl=độ võng: ảnh chụp từ hơi cao nên ranh giới đáy thủy tinh võng ở giữa (phần chiều cao ảnh), nắn phẳng ở lưng chừng
#   pump=(đáy đầu bơm, nửa độ sâu nút bấm[, tâm x]): vòi bơm một bên; y tính từ đỉnh, theo chiều cao chai
SPEC = {
    'ALOE VERA GEL 1000ml': dict(pump=(.048, .032)),                                   # chai tròn
    'DEAR HOMME FOR MAN FOAM CLEANSER 140ml': dict(ragged=True, tube=(.05, .849)),                  # tuýp, nắp bật tròn
    'HIBISCUS ENERGY DROP SERUM 50ml': dict(cap=.346, inner=[serum(.058, .062, .170, .083, .346)]),
    'HEARTLEAF SPOT CLEAR CREAM': dict(tube=(.05, .82), metal=[(.82, 1)]),             # tuýp nhỏ, đầu nhọn kim loại
    'Real Mugwort Heating Clay Pack': dict(),                                          # hũ tròn
    'Centella Exosome Calming Cream 100ml': dict(tube=(.04, .84)),
    'VITA-BRIGHT SERUM 50ml': dict(cap=.341, inner=[serum(.055, .060, .171, .084, .341)]),
    '5GF Ceramide Barrier Cream': dict(metal=[(0, .34)]),                              # hũ tròn, nắp đỏ ánh kim
    '5GF Ceramide Barrier Ampoule': dict(cap=.285, metal=[(.285, .333), (.89, 1)], inner=[
        (0, METAL, [(.085, .054), (.165, .054), (.18, .078), (.26, .078), (.26, .097), (.285, .097)])]),
    'DOUBLE BARRIER CREAM MIST 100ml': dict(cap=.312, inner=[
        (0, LABEL, [(.045, .034), (.115, .034), (.115, .078), (.19, .078), (.19, .108), (.312, .108)])]),
    'VITA-WHITE 10 SERUM 50ml': dict(glass=(1, .85), cap=.345, inner=[serum(.060, .062, .172, .083, .345)]),
    'AHA 3% SCALING TONER 150ml': dict(metal=[(0, .215)]),
    'ANTI-WRINKLE AMPOULE 200ml': dict(pump=(.048, .038), metal=[(.11, .23)]),
    'DEAR HOMME FOR MAN ALL IN ONE': dict(metal=[(0, .165)], flat=[(.17, 1, 3, .55)]),  # chai dẹt, nắp tròn
    'Blue Mild Remover 250ml': dict(glass=(0, .73), metal=[(0, .134)]),
    'Collagen Deep Pore Tightening Pack 200ml': dict(tube=(.03, .87)),
    'DEAR HOMME FOR MEN MOISTURE CREAM 200ml': dict(tube=(.04, .85)),
    'EGF BLEMISH BALM 50ml': dict(tube=(.05, .80), metal=[(.80, 1)]),
    'EGF HYDRA GENTLE SKIN 150ml': dict(bowl=.048, metal=[(0, .20)]),
    'EGF MOIST CLEANSING MILK 500ml': dict(pump=(.043, .037), metal=[(.10, .21)]),
    'EGF RENEWAL COMPLEX CREAM 200ml': dict(tube=(.035, .85), metal=[(.855, .875)]),
    'EGF REVITALIZE SERUM 50ml': dict(glass=(-1, .78, (.785, .86)), cap=.34, inner=[serum(.046, .063, .161, .085, .34)]),
    'EYE CREAM FOR YOUTH 30ml': dict(tube=(.05, .825), metal=[(.825, 1)]),
    'GOLD ACTIVATION AMPOULE SERUM 250ml': dict(glass=(-1, .83, (.62, .85)), pump=(.038, .05), metal=[(.115, .217)]),
    'GOLD ACTIVATION CALMING TONER': dict(glass=(1, .81, (.58, .86)), bowl=.053, metal=[(0, .20)]),
    'HYA-WATER FLUID 13ml': dict(metal=[(.238, .51)]),                                  # lọ nhỏ giọt, bóp cao su
    'Hyaluronic Acid Moisture Toner 300ml': dict(),
    'HIBISCUS ENERGY DROP TONER 150ml': dict(bowl=.051, metal=[(0, .20)]),
    'Hedison Relief Perfume Body Lotion': dict(pump=(.115, .095, -.028)),
    'Blooming Tone Up Cream': dict(tube=(.04, .84), metal=[(.84, 1)]),
    'MELLISSOM CLEAR DETOXIFYING FOAM CLEANSER 120ml': dict(tube=(.025, .85)),
    'MARINE COLLAGEN AMPOULE 50ml': dict(cap=.34, inner=[serum(.03, .056, .14, .080, .34)]),
    'Centella Exosome Calming Bubble Toner 160ml': dict(cap=.27, inner=[
        (.005, LABEL, [(.05, .05), (.215, .05), (.215, .075), (.27, .075)])],
        sweeps=[(LABEL, [(-.084, .07, .02, .02), (-.02, .07, .02, .02)])]),             # vòi bọt nhỏ trong nắp
    'EXO PDRN Moisture Ampoule 100ml': dict(cap=.298, inner=[
        (0, LABEL, [(.065, .055), (.14, .055)]), (0, METAL, [(.14, .084), (.298, .084)])]),
    'Peptide 7 Ampoule Serum 50ml': dict(cap=.345, inner=[serum(.057, .061, .169, .082, .345)]),
    'WaterFit Sun Serum 50ml': dict(flat=[(0, 1, 8, .55)]),                             # chai dẹt, nắp cùng dáng
    'PLANT STEM CELL REPAIR AMPOULE SERUM 250ml': dict(pump=(.044, .036), metal=[(.10, .21)]),
    'CC CREAM 1 50ml': dict(tube=(.03, .83), metal=[(.83, 1)]),
    'Pittoresco Lip Oil': dict(flat=[(0, 1, 10, .85)]),                                  # thỏi vuông bo góc
    'BUBBLY FOAMING DEEP CLEANSER 250ml': dict(pump=(.048, .035), metal=[(.107, .205)]),
    'PREMIUM PEPTIDE 9 MULTI ampoule serum 50ml': dict(cap=.34, inner=[
        (-.006, METAL, [(.054, .054), (.173, .054), (.173, .075), (.34, .075)])]),
    'THE JIN JUNG CALMING CREAM 50ml': dict(tube=(.05, .81), metal=[(.81, 1)]),
    'TIME CONTROL LIFTING EYE SERUM 50ml': dict(tube=(.03, .82), metal=[(.82, 1)]),
    'The Premium Collagen Serum 250ml': dict(pump=(.035, .035), metal=[(.078, .181)]),
    'EGF EXFOLIATING PEELING GEL 170ml': dict(tube=(.04, .855), metal=[(.855, .87)]),
}


# ---------- ảnh gốc ----------
def art_pictures():
    """Ảnh phẳng 'c' trong art.js theo tên; tên trùng thì lấy mục cuối, như pack.py."""
    text = (HERE / 'art.js').read_text(encoding='utf-8')
    return {x['n']: x.get('c', x['t']) for x in json.loads(text[text.index('=') + 1:].strip().rstrip(';'))['items']}


def source_paths(names, pictures):
    """Đường dẫn ảnh gốc của từng tên. Nhiều tệp cùng tên thì chọn tệp giống ảnh art.js đang dùng."""
    spec = importlib.util.spec_from_file_location('game_build', HERE / 'build.py')
    b = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(b)
    root = glob.escape(str(b.SRC))
    rest = sorted(os.path.relpath(p, b.SRC) for p in
                  glob.glob(root + '/*.png') + glob.glob(root + '/NEW/**/*.png', recursive=True))
    files = [b.SRC / f for f in b.ALLIES] + [b.SRC / f for f in rest if f not in b.ALLIES and not b.SKIP.search(f)]
    files = [HERE / file for file, _ in b.HEROES.values()] + files
    hero = {HERE / file: name for file, name in b.HEROES.values()}
    candidates = {n: [] for n in names}
    for f in files:
        name = hero.get(f) or b.NAMES.get(f.stem) or b.clean(f.stem)
        if name in candidates and f.exists():
            candidates[name].append(f)
    missing = [n for n, c in candidates.items() if not c]
    assert not missing, f'không thấy ảnh gốc: {missing}'

    def difference(path, ref):
        def flat(im):
            return np.asarray(Image.alpha_composite(Image.new('RGBA', ref.size, (255,) * 4), im), float)
        return np.abs(flat(cut(path, 600).resize(ref.size, Image.LANCZOS)) - flat(ref)).mean()

    found = {}
    for name, c in candidates.items():
        if len(c) > 1:
            ref = Image.open(io.BytesIO(base64.b64decode(pictures[name].split(',', 1)[1]))).convert('RGBA')
            c = sorted(c, key=lambda p: difference(p, ref))
        found[name] = c[0]
    return found


def cut(path, max_side=1600):
    """Ảnh đã tách nền, cắt sát theo độ phân giải gốc rồi thu cạnh dài về max_side."""
    im = Image.open(path).convert('RGBA')
    a = np.asarray(im.getchannel('A'))
    opaque = a.min() > 40
    if opaque:  # tìm chai trên bản thu nhỏ rồi cắt trên ảnh gốc
        small = im.convert('RGB').resize((max(1, im.width // 4), max(1, im.height // 4)))
        ys, xs = np.nonzero(np.abs(np.asarray(small, int) - 255).sum(2) > 30)
        box = (max(0, xs.min() * 4 - 12), max(0, ys.min() * 4 - 12),
               min(im.width, xs.max() * 4 + 16), min(im.height, ys.max() * 4 + 16))
    else:
        ys, xs = np.nonzero(a > 40)
        box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    im = im.crop(box)
    im.thumbnail((max_side, max_side), Image.LANCZOS)
    if opaque:  # phần trắng nối với mép ảnh (tổng chênh lệch <= 14, như build.py)
        rgb = np.asarray(im.convert('RGB'), int)
        near = np.pad((np.abs(rgb - 255).sum(2) <= 14).astype(np.uint8), 1, constant_values=1)
        _, lab = cv2.connectedComponents(near, connectivity=4)
        im.putalpha(Image.fromarray(np.where(lab[1:-1, 1:-1] == lab[0, 0], 0, 255).astype(np.uint8)))
    ys, xs = np.nonzero(np.asarray(im.getchannel('A')) > 40)
    return im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def silhouette(rgba, cap):
    """Mặt nạ chai; trong nắp trong suốt thì lấp kín giữa hai mép (ảnh có lỗ trong suốt)."""
    rgb, mask = rgba[..., :3].astype(np.float32), rgba[..., 3] > 127
    al = rgba[..., 3:].astype(np.float32) / 255
    rgb = (rgb * al + 255 * (1 - al)).astype(np.uint8)
    for r in range(int(cap * len(mask))):
        cols = np.flatnonzero(mask[r])
        if len(cols):
            mask[r, cols[0]:cols[-1] + 1] = True
    return rgb, mask


def axis_px(mask):
    """Trục chai: trung vị điểm giữa các hàng ở nửa dưới."""
    mids = []
    for r in range(len(mask) // 2, len(mask)):
        cols = np.flatnonzero(mask[r])
        if len(cols):
            mids.append((cols[0] + cols[-1] + 1) / 2)
    return float(np.median(mids))


# ---------- đường viền ----------
def rows_lr(mask, ax):
    """Mép trái, phải của từng hàng (đơn vị chiều cao chai, x = 0 là trục). Hàng trống thì nội suy."""
    h = len(mask)
    L, R = np.full(h, np.nan), np.full(h, np.nan)
    for r in range(h):
        cols = np.flatnonzero(mask[r])
        if len(cols):
            L[r], R[r] = (cols[0] - ax) / h, (cols[-1] + 1 - ax) / h
    ok = ~np.isnan(L)
    idx = np.arange(h)
    return np.interp(idx, idx[ok], L[ok]), np.interp(idx, idx[ok], R[ok])


def median5(v):
    pad = np.pad(v, 2, mode='edge')
    return np.median(np.lib.stride_tricks.sliding_window_view(pad, 5), axis=1)


def seg_dist(py, px, y0, x0, y1, x1):
    """Khoảng cách từ các điểm tới đoạn thẳng (mặt phẳng y, x)."""
    dy, dx = y1 - y0, x1 - x0
    d = dy * dy + dx * dx
    t = np.clip(((py - y0) * dy + (px - x0) * dx) / d, 0, 1) if d > 0 else 0
    return np.hypot(py - y0 - t * dy, px - x0 - t * dx)


def simplify(y, curves, forced, eps):
    """Douglas-Peucker chung cho vài đường cùng hoành độ y, giữ sẵn các chỉ số forced."""
    keep = sorted(set(forced) | {0, len(y) - 1})
    out = set(keep)
    stack = list(zip(keep, keep[1:]))
    while stack:
        i, j = stack.pop()
        if j - i < 2:
            continue
        d = np.max([seg_dist(y[i + 1:j], c[i + 1:j], y[i], c[i], y[j], c[j]) for c in curves], axis=0)
        k = i + 1 + int(np.argmax(d))
        if d[k - i - 1] > eps:
            out.add(k)
            stack += [(i, k), (k, j)]
    return sorted(out)


# ---------- tiết diện ----------
def arc(a, b, n):
    """Nửa trước tiết diện siêu elip từ x = -a tới x = +a: chiều dài cung cộng dồn, x, z."""
    t = np.linspace(0, math.pi, ARC_M + 1)
    c, s = np.cos(t), np.sin(t)
    x = -a * np.sign(c) * np.abs(c) ** (2 / n)
    z = b * np.abs(s) ** (2 / n)
    return np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(z)))]), x, z


def section(y, a, spec, amax, a_shoulder):
    """Nửa độ sâu b và số mũ n của tiết diện tại độ cao y."""
    for y0, y1, n, k in spec.get('flat', ()):
        if y0 - 1e-6 <= y <= y1 + 1e-6:
            b = min(a, k * amax)
            return b, (n if b < .98 * a else 2)
    if 'tube' in spec:
        crimp, shoulder = spec['tube']
        if y < shoulder:
            if y <= crimp:
                return min(a, .009), 6
            t = (shoulder - y) / (shoulder - crimp)
            return min(a, max(.009, a_shoulder * (1 - t ** 1.3))), 2
    return a, 2


def material(y, spec):
    if y < spec.get('cap', 0) - 1e-6:
        return CLEAR
    return METAL if any(y0 - 1e-6 <= y < y1 - 1e-6 for y0, y1 in spec.get('metal', ())) else LABEL


def body_rings(mask, ax, spec):
    """Các vòng thân [y, cx, a, b, n, chất liệu] từ trên xuống."""
    h = len(mask)
    top = spec['pump'][0] if 'pump' in spec else 0
    body = mask.copy()
    body[:int(round(top * h))] = False
    first = int(round(top * h))
    L, R = rows_lr(body, ax)
    L, R = median5(L)[first:], median5(R)[first:]
    if 'ragged' in spec:  # ảnh tách nền bị răng cưa: bỏ các mấu hẹp ở đường viền (trung vị rộng giữ bậc thang thật)
        L, R = (np.median(np.lib.stride_tricks.sliding_window_view(np.pad(v, 40, mode='edge'), 81), axis=1) for v in (L, R))
    if 'tube' in spec:  # gờ vài px ở thân tuýp làm chữ trên nhãn nhảy ngang: vuốt thành dốc, bậc thật (nắp, vai) giữ nguyên
        yy, (crimp, shoulder) = (np.arange(first, h) + .5) / h, spec['tube']
        for v in (L, R):
            soft = np.convolve(np.pad(v, 30, mode='edge'), np.full(61, 1 / 61), 'valid')
            small = (yy > crimp + .01) & (yy < shoulder - .01) & (np.abs(soft - v) * h < 4)
            v[small] = soft[small]
    y = (np.arange(first, h) + .5) / h
    y = np.concatenate([[top], y, [1]])
    L, R = np.concatenate([L[:1], L, L[-1:]]), np.concatenate([R[:1], R, R[-1:]])

    marks = [spec.get('cap')] + [v for r in spec.get('metal', ()) for v in r] + \
            [v for y0, y1, _, _ in spec.get('flat', ()) for v in (y0, y1)]
    if 'tube' in spec:
        crimp, shoulder = spec['tube']
        marks += [crimp, shoulder] + list(np.arange(shoulder - .07, crimp + .02, -.07))
    forced = []
    for m in marks:  # mỗi mốc (đổi chất liệu, đổi tiết diện) có một vòng nằm đúng mốc
        if m is not None and top < m < 1:
            k = int(np.searchsorted(y, m - 1e-6))
            y[k] = m
            forced.append(k)
    eps = EPS
    while True:
        keep = simplify(y, [L, R], forced, eps)
        if len(keep) <= MAX_RINGS:
            break
        eps *= 1.15
    pts = [(float(y[i]), float((L[i] + R[i]) / 2), float((R[i] - L[i]) / 2)) for i in keep]

    a_sh = 0
    if 'tube' in spec:
        sh = spec['tube'][1]
        a_sh = float(np.median(((R - L) / 2)[(y > sh - .03) & (y < sh - .005)]))
    amax = max(a for _, _, a in pts)
    rings = []
    for (yy, cx, a) in pts:
        b, n = section(yy, a, spec, amax, a_sh)
        rings.append([yy, cx, a, b, n])

    out = []  # lặp vòng ở cạnh gấp khúc để pháp tuyến không bị làm mềm
    for i, r in enumerate(rings):
        out.append(r)
        # so hướng với vòng gần nhất cách đủ xa, bỏ qua nhiễu giữa hai vòng sát nhau một điểm ảnh
        p = next((q for q in reversed(rings[:i]) if math.hypot(r[0] - q[0], r[2] - q[2]) > .004), None)
        q = next((q for q in rings[i + 1:] if math.hypot(r[0] - q[0], r[2] - q[2]) > .004), None)
        if p and q:
            u, v = (r[0] - p[0], r[2] - p[2]), (q[0] - r[0], q[2] - r[2])
            if (u[0] * v[0] + u[1] * v[1]) / (math.hypot(*u) * math.hypot(*v)) < math.cos(math.radians(40)):
                out.append(list(r))
    n = len(out)
    for i in range(n):  # chất liệu của dải dưới mỗi vòng
        j = i + 1
        while j < n and out[j][:4] == out[i][:4]:
            j += 1
        m = material((out[i][0] + out[j][0]) / 2, spec) if j < n else (out[i - 1][5] if i else LABEL)
        out[i] = out[i][:5] + [m]
    return out


def pump_sweep(mask, ax, spec):
    """Đầu vòi bơm: mỗi cột ảnh một vòng elip trong mặt phẳng (y, z)."""
    h = len(mask)
    y_head, R = spec['pump'][0], spec['pump'][1]
    head = mask[:int(round(y_head * h))]
    cols = np.flatnonzero(head.any(0))
    xc = spec['pump'][2] if len(spec['pump']) > 2 else None
    if xc is None:  # tâm nút bấm = tâm cổ bơm ngay dưới đầu vòi
        stem = np.flatnonzero(mask[int(round((y_head + .008) * h))])
        xc = ((stem[0] + stem[-1] + 1) / 2 - ax) / h
    x = (cols + .5 - ax) / h
    x[0], x[-1] = (cols[0] - ax) / h, (cols[-1] + 1 - ax) / h
    top = np.array([np.argmax(head[:, c]) for c in cols]) / h
    bot = np.array([len(head) - np.argmax(head[::-1, c]) for c in cols]) / h
    forced = [int(np.argmin(np.abs(x - v))) for v in (xc - R, xc - .7 * R, xc, xc + .7 * R, xc + R) if x[0] < v < x[-1]]
    eps = EPS
    while True:
        keep = simplify(x, [median5(top), median5(bot)], forced, eps)
        if len(keep) <= 22:
            break
        eps *= 1.15
    out = []
    for i in keep:
        ry = max(float(bot[i] - top[i]) / 2, .003)
        rz = max(ry, math.sqrt(max(0, R * R - (float(x[i]) - xc) ** 2)))
        out.append([float(x[i]), float(top[i] + bot[i]) / 2, ry, rz])
    return out


# ---------- ảnh dán ----------
def fill_colors(rgb, mask):
    """Điểm ngoài chai nhận màu điểm trong chai gần nhất (bỏ viền mép để không lem trắng)."""
    core = cv2.erode(mask.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=1)
    src = np.where(core > 0, 0, 255).astype(np.uint8)
    _, lab = cv2.distanceTransformWithLabels(src, cv2.DIST_L2, 3, labelType=cv2.DIST_LABEL_PIXEL)
    lut = np.zeros((int(lab.max()) + 1, 3), np.uint8)
    lut[lab[core > 0]] = rgb[core > 0]
    return lut[lab]


def remap(img, mx, my, interp=cv2.INTER_CUBIC):
    return cv2.remap(img, mx.astype(np.float32), my.astype(np.float32), interp, borderMode=cv2.BORDER_REPLICATE)


def atlas(rgb, mask, ax, rings, planar, Ht, glass=None, bowl=0):
    """[thân trải theo cung | 8 px đệm | ảnh chiếu thẳng phần ruột/vòi]. Trả về ảnh và toạ độ uv."""
    h, w = mask.shape
    s = Ht / h
    photo = fill_colors(cv2.resize(rgb, (round(w * s), Ht), interpolation=cv2.INTER_AREA),
                        cv2.resize(mask.astype(np.float32), (round(w * s), Ht), interpolation=cv2.INTER_AREA) > .5)
    X0 = ax * s
    arcs = [arc(r[2], r[3], r[4]) for r in rings]
    wb = int(min(1600, max(64, round(max(t[0][-1] for t, r in zip(arcs, rings) if r[5] != CLEAR) * Ht))))
    frac = np.linspace(0, 1, wb)
    xs = np.array([np.interp(frac * t[-1], t, x) for t, x, _ in arcs])          # (vòng, cột)
    xs += np.array([r[1] for r in rings])[:, None]
    ys = np.array([r[0] for r in rings])
    yrow = (np.arange(Ht) + .5) / Ht
    i = np.clip(np.searchsorted(ys, yrow, side='right') - 1, 0, len(rings) - 2)
    f = np.clip((yrow - ys[i]) / np.maximum(ys[i + 1] - ys[i], 1e-9), 0, 1)[:, None]
    X = xs[i] * (1 - f) + xs[i + 1] * f
    cx = np.interp(yrow, ys, [r[1] for r in rings])[:, None]
    a = np.maximum(np.interp(yrow, ys, [r[2] for r in rings]), 1e-4)[:, None]
    rows = np.arange(Ht, dtype=np.float32)[:, None]
    rel = np.abs(X - cx) / a
    # nắn đáy võng trước khi trải, hông và mặt trước mới cùng một độ cao
    sag = bowl * Ht * (np.sqrt(np.clip(1 - rel ** 2, 0, 1)) - .5) * np.clip((yrow - .92) / .025, 0, 1)[:, None]
    body = remap(photo, X0 + X * Ht - .5, (rows + sag).astype(np.float32))
    # hai mép cong: ảnh chụp bị viền tối/sáng kéo vằn, thay dần bằng màu nền của hàng đó
    def median_y(col, k):  # đệm phản chiếu: hàng cuối đoạn (hay lẫn màu đoạn kế) không được lặp lại mà lấn cả đoạn
        pad = np.pad(col, ((k // 2, k // 2), (0, 0)), mode='reflect')
        return np.median(np.lib.stride_tricks.sliding_window_view(pad, k, axis=0), axis=-1).astype(np.float32)

    mat = np.array([r[5] for r in rings])[i]  # chất liệu của từng hàng ảnh

    def edge(sign):  # màu nền một bên: dải ngay trong viền bóng, trung vị ngang rồi dọc (giữ mép dải màu, bỏ nét chữ, hạt;
        # không gộp hai chiều một lần: lấy trung vị từng kênh trên cả ô sẽ pha ra màu lạ gần mép dải)
        pick = np.linspace(.86, .93, 31)  # sát chỗ chuyển sang màu hông để liền tông, chữ và logo hiếm khi tới đó
        px = remap(photo, X0 + (cx + sign * a * pick[None, :]) * Ht - .5, np.repeat(rows, len(pick), 1), cv2.INTER_LINEAR)
        col = np.median(px, axis=1)
        if not glass:  # hàng có chữ lọt vào dải lấy mẫu: lấy màu từ hàng sạch liền trên và dưới, không thì chữ kéo thành vệt
            br = px.mean(2)  # chữ = sáng tối chênh lớn theo bề ngang VÀ khác hẳn các hàng quanh đó (vệt bóng chạy dọc thì không)
            med = lambda v: np.median(np.lib.stride_tricks.sliding_window_view(np.pad(v, ((75, 75), (0, 0), (0, 0)), mode='reflect'), 151, axis=0), axis=-1)
            tall = med(px)
            far = np.linspace(.95, .975, 6)  # sát viền bóng: chữ không ra tới đó, còn bóng đáy lọ, gợn thủy tinh thì chạy tận viền
            q = remap(photo, X0 + (cx + sign * a * far[None, :]) * Ht - .5, np.repeat(rows, len(far), 1), cv2.INTER_LINEAR)
            dq = np.abs(q - med(q)).sum(2).mean(1)
            busy = (np.percentile(br, 95, axis=1) - np.percentile(br, 5, axis=1) > 30) & (np.percentile(np.abs(px - tall).sum(2), 90, axis=1) > 60)
            busy = (np.convolve(busy & (mat == LABEL), np.ones(9), 'same') > .5) & (mat == LABEL)  # nới ±4 hàng: viền chữ còn lẫn mực
            ed = np.flatnonzero(np.diff(np.r_[0, busy, 0]))
            for r0, r1 in zip(ed[::2], ed[1::2]):
                if r0 and r1 < len(col):  # chỉ thay đoạn mà màu trên và dưới khớp nhau; bóng đáy lọ, ranh hai màu thì giữ nguyên
                    up, dn = np.median(col[max(r0 - 6, 0):r0], axis=0), np.median(col[r1:r1 + 6], axis=0)
                    if np.abs(up - dn).sum() < 30 and dq[r0:r1].max() < 30:
                        col[r0:r1] = np.linspace(up, dn, r1 - r0 + 2)[1:-1]
        return median_y(col, 31)

    eL, eR = edge(-1), edge(1)
    at = np.flatnonzero(mat == METAL)
    for run in np.split(at, np.flatnonzero(np.diff(at) > 1) + 1):
        if len(run):  # kim loại: san cả đoạn cho ánh phản chiếu không thành đốm loang bên hông
            eL[run], eR[run] = (median_y(e[run], max(3, min(61, len(run)) - 1 | 1)) for e in (eL, eR))
    printed = mat == LABEL
    ref = np.median(np.concatenate([eL[printed], eR[printed]]), axis=0)  # màu thân chai
    # mỗi hông bắt đầu bằng màu bên đó (liền với ảnh) rồi chuyển về một màu chung ở đúng cạnh bên, nên mặt trước
    # và mặt sau nối liền, không hiện vạch dọc. Màu chung: trung bình hai bên; bên nào khác hẳn màu thân thì bỏ.
    # Chuyển mềm, không chọn qua chọn lại theo ngưỡng từng hàng, nếu không sẽ thành bậc thang bên hông.
    dl, dr = np.abs(eL - ref).sum(1), np.abs(eR - ref).sum(1)
    off = dl - dr  # bên nào gần màu thân hơn thì nghiêng dần về bên đó, chuyển mềm nên không thành bậc
    wl = np.where(mat == METAL, .5, 1 / (1 + np.exp(np.clip(off / 25, -30, 30))))[:, None]
    both = eL * wl + eR * (1 - wl)
    # đoạn khác màu thân: hai hông giống nhau là dải màu quấn kín vòng chai; lệch nhau là mảng in chỉ nằm ở mặt
    # trước, hông của cả đoạn lấy màu thân nối từ hàng trên xuống hàng dưới
    nbL, nbR = printed & (dl > 90), printed & (dr > 90)
    wrap, panel = np.zeros(Ht, bool), np.zeros(Ht, bool)
    at = np.flatnonzero(nbL | nbR)
    for run in np.split(at, np.flatnonzero(np.diff(at) > 8) + 1):
        if len(run):
            r = slice(run[0], run[-1] + 1)
            if np.mean(nbL[r] != nbR[r]) > .2:
                panel[r] = True
            else:
                wrap[r] = nbL[r] & nbR[r]
    if panel.any():  # nới thêm vài hàng: hàng sát mảng in còn lẫn màu mảng, nội suy từ đó ra hông bị ám màu
        panel = printed & ~wrap & (np.convolve(panel, np.ones(17), 'same') > .5)
    if bowl:  # đáy thủy tinh không phải mảng in: hông giữ đúng màu từng hàng, không lấp màu thân
        panel[yrow > .92] = False
    eL0, eR0 = eL.copy(), eR.copy()
    if panel.any():  # hàng mảng in: hông giữ màu chung đã nghiêng về bên thân; cả hai bên đều khác thân thì nội suy
        rest = np.minimum(dl, dr) > 90
        rest = panel & (np.convolve(rest, np.ones(17), 'same') > .5)  # nới vài hàng: hàng chuyển tiếp còn lẫn màu mảng, lấy làm mốc nội suy thì hông thành bậc
        if rest.any() and not rest.all():
            for c in range(3):
                both[rest, c] = np.interp(np.flatnonzero(rest), np.flatnonzero(~rest), both[~rest, c])
        eL[panel] = eR[panel] = both[panel]
    if not glass:  # đèn trong ảnh chiếu lệch một bên, gập gương ra hông thành sọc: kéo dần màu gần mép về màu chung của hàng
        fade = np.clip((rel - .55) / .38, 0, 1)[..., None]
        # lệch quá lớn là mảng in chứ không phải đèn thì để nguyên; chặn ±40 và làm mượt dọc để không thành khối chữ nhật
        sl, sr = (np.clip(both - e, -40, 40) * np.clip((220 - np.abs(both - e).sum(1)) / 40, 0, 1)[:, None] for e in (eL0, eR0))
        sl, sr = (cv2.blur(median_y(v.astype(np.float32), 61)[:, None], (1, 81), borderType=cv2.BORDER_REFLECT)[:, 0]
                  * printed[:, None] for v in (sl, sr))
        body = np.clip(body + np.where((X < cx)[..., None], sl[:, None, :], sr[:, None, :]) * fade, 0, 255).astype(np.uint8)
        eL, eR = (np.clip(np.where(panel[:, None], e, e + v), 0, 255) for e, v in ((eL, sl), (eR, sr)))
    own = np.where((X < cx)[..., None], eL[:, None, :], eR[:, None, :])
    t = np.clip((rel - .93) / .06, 0, 1)[..., None]
    side = own * (1 - t) + both[:, None, :] * t
    weight = np.clip((rel - .93) / .03, 0, 1)
    # viền sáng của ảnh ở mép làm đứt dải quấn: lấp các điểm màu thân liền nhau tính từ mép vào, gặp màu dải (rồi
    # mới tới chữ) thì dừng
    near = (np.abs(body - ref).sum(2) < np.abs(body - side).sum(2)) | (rel > .96)
    lead = np.where(X < cx, np.logical_and.accumulate(near, 1), np.logical_and.accumulate(near[:, ::-1], 1)[:, ::-1])
    weight = np.maximum(weight, wrap[:, None] & lead & (rel > .84))[..., None]
    if glass:  # chai trong: hông lặp gương dải chất lỏng sát mép, giữ được hạt, vệt sáng, mực chất lỏng
        source, lo, *patch = glass
        clean = body
        if not source:
            lum = cv2.cvtColor(body, cv2.COLOR_RGB2GRAY)
            ink = cv2.morphologyEx(lum, cv2.MORPH_BLACKHAT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25))) > 45
            clean = cv2.inpaint(body, cv2.dilate((ink | (lum < 120)).astype(np.uint8), np.ones((5, 5), np.uint8)), 6,
                                cv2.INPAINT_TELEA)
        nL, nR, mL, mR = (np.logical_and.accumulate(r > t, 1).sum(1, keepdims=True)
                          for t in (.95, lo) for r in (rel, rel[:, ::-1]))
        c = np.arange(wb)[None, :]
        left, right = c < nL, c >= wb - nR
        d = np.where(left, nL - c, c - (wb - nR) + 1)  # số cột tính từ mốc .95 ra mép bóng

        def wave(w):  # gập qua lại trong dải nguồn rộng w cột
            w = np.maximum(w, 1)
            o = d % (2 * w)
            return np.where(o > w, 2 * w - o, o)

        fromL = left if not source else source < 0
        src = np.where(left | right, np.where(fromL, nL + wave(mL - nL), wb - 1 - nR - wave(mR - nR)), c)
        side = np.where(printed[:, None, None], np.take_along_axis(clean, np.clip(src, 0, wb - 1)[..., None], 1), side)
        pL, pR = (np.logical_and.accumulate(r > .92, 1).sum(1) for r in (rel, rel[:, ::-1]))
        tone = np.zeros((2, Ht, 3), np.float32)  # màu nền chất lỏng từng hàng hai bên, lấy ngay trong mốc .95
        for y in np.flatnonzero(printed):
            tone[0, y] = np.median(clean[y, nL[y, 0]:pL[y] + 1], 0)
            tone[1, y] = np.median(clean[y, wb - 1 - pR[y]:wb - nR[y, 0]], 0)
        tl, tr = tone[int(source > 0)], tone[int(source >= 0)]

        def across(l, r):  # trải màu từng hàng ra hai hông
            return np.where((X < cx)[..., None], l[:, None, :], r[:, None, :])

        sides = (left | right) & printed[:, None]
        if patch:  # hạt nhũ thưa: hạt sát mép bị trải rộng thành vạch ngang, nên hông ghép hạt lấy ở giữa chai, đúng tỷ lệ
            y0, y1 = (int(v * Ht) for v in patch[0])
            t = (np.arange(Ht) - y0) % (2 * (y1 - y0))
            k = np.arange(1, max(nL.max(), nR.max()) + 1)
            tile = remap(photo, X0 + cx * Ht - .5 + (k - k.mean()) * np.pi * a * Ht / wb,
                         np.repeat(y0 + np.minimum(t, 2 * (y1 - y0) - t)[:, None], len(k), 1)).astype(np.float32)
            # chỉ giữ hạt (tối hơn nền), màu nền theo từng hàng; làm dịu vì mặt sau lật gương nên hạt đối xứng ở hông
            tile = .6 * np.minimum(tile - np.median(tile, 1, keepdims=True), 0)
            turn = 13 * ((np.arange(Ht) - y0) // (y1 - y0))[:, None]  # mỗi lượt lặp lệch cột, không thành hoa văn đều
            # hông phải lấy hạt lệch hàng và lệch cột, không soi gương hông trái thành hoa văn đối xứng
            tileR = np.roll(tile, (y1 - y0) // 2 + 7, 0)
            grain = np.where(left[..., None], np.take_along_axis(tile, ((d - 1 + turn) % len(k))[..., None], 1),
                             np.take_along_axis(tileR, ((d - 1 + turn + len(k) // 2) % len(k))[..., None], 1))
            liquid = (yrow > .3) & (yrow < .92)
            smooth = across(median_y(tl, 31), median_y(tr, 31))  # hạt đứng sát mép không được kéo thành vạch ngang
            side = np.where((sides & liquid[:, None])[..., None], np.clip(smooth + grain, 0, 255), side)
        # đáy thủy tinh: ranh giới chất lỏng trong ảnh cong lên ở mép, lật gương thành răng cưa nên hông tô phẳng từng hàng
        side = np.where((sides & (yrow > .92)[:, None] & bool(bowl))[..., None], across(tl, tr), side)
        weight = np.where(printed[:, None, None], np.clip((rel - .95) / .02, 0, 1)[..., None], weight)
    body = np.clip(body * (1 - weight) + side * weight, 0, 255).round().astype(np.uint8)
    # dải gần nằm ngang (đỉnh nắp, vai, đáy): chiếu ảnh sẽ thành vằn toả tròn, nên tô một màu chung
    flat = []
    for (y0, _, a0, *_), (y1, _, a1, *_) in zip(rings, rings[1:]):
        if abs(a1 - a0) > .006 and 0 < abs(y1 - y0) < .35 * abs(a1 - a0):  # bậc li ti thì giữ ảnh, tô màu sẽ cắt ngang chữ
            if flat and y0 <= flat[-1][1] + 1e-9:  # các dải liền nhau chung một màu, không thành vòng đồng tâm
                flat[-1][1] = y1
            else:
                flat.append([y0, y1])
    for y0, y1 in flat:
        r0, r1 = max(0, int(y0 * Ht) - 2), min(Ht, int(math.ceil(y1 * Ht)) + 3)
        body[r0:r1] = np.median(body[r0:r1, wb // 5:wb * 4 // 5].reshape(-1, 3), axis=0).round()
    if not planar:
        return body, [.5 / wb, (wb - .5) / wb], None
    x0, x1 = planar
    n = int(math.ceil((x1 - x0) * Ht))
    mx = np.repeat((X0 + x0 * Ht + np.arange(n))[None, :], Ht, 0)
    flat = remap(photo, mx, np.repeat(rows, n, 1), cv2.INTER_LINEAR)
    img = np.concatenate([body, np.repeat(body[:, -1:], 4, 1), np.repeat(flat[:, :1], 4, 1), flat], 1)
    W = img.shape[1]
    return img, [.5 / W, (wb - .5) / W], [(wb + 8) / W, x0, Ht / W]


def typical(img, y, c0, c1):
    """Cột (trong c0..c1) có màu sát màu chung nhất quanh hàng y: tô đỉnh và đáy, tránh dính đốm sáng hay lỗ xịt."""
    r = int(min(max(y, 0), .999) * len(img))
    band = img[max(0, r - 4):r + 5, c0:c1 + 1].astype(np.float32).mean(0)
    return c0 + int(np.argmin(np.abs(band - np.median(band, axis=0)).sum(1)))


def webp(rgb, quality=90):
    buf = io.BytesIO()
    Image.fromarray(rgb).save(buf, 'WEBP', quality=quality, method=5)
    return 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()


# ---------- ghép một chai ----------
def triangles(shape):
    k, rings = shape['k'], shape['b']
    n = sum(4 * k for r, s in zip(rings, rings[1:]) if r[:4] != s[:4])
    ends = 2 + sum(1 for r, s in zip(rings, rings[1:]) if r[5] == CLEAR and s[5] != CLEAR)
    n += ends * 2 * k
    n += sum((len(prof) - 1) * SEG_IN * 2 + SEG_IN for _, _, prof, *_ in shape['i'])
    n += sum((len(cols) - 1) * SEG_SWEEP * 2 + 2 * SEG_SWEEP for _, cols in shape['s'])
    return n


def build_one(name, path):
    """Trả về (dữ liệu hình khối p, ảnh dán t) cho một chai."""
    spec = SPEC[name]
    rgba = np.asarray(cut(path))
    rgb, mask = silhouette(rgba, spec.get('cap', 0))
    ax = axis_px(mask)
    h = len(mask)
    rings = body_rings(mask, ax, spec)
    sweeps = [(m, [list(c) for c in cols]) for m, cols in spec.get('sweeps', ())]
    if 'pump' in spec:
        sweeps.append((LABEL, pump_sweep(mask, ax, spec)))
    inner = [(cx, m, [list(p) for p in prof]) for cx, m, prof in spec.get('inner', ())]
    ext = [c[0] for _, cols in sweeps for c in cols] + \
          [cx + s * r for cx, _, prof in inner for _, r in prof for s in (-1, 1)]
    planar = (min(ext) - .01, max(ext) + .01) if ext else None
    img, u, q = atlas(rgb, mask, ax, rings, planar, HT_JAR if mask.shape[1] > .7 * h else HT, spec.get('glass'), spec.get('bowl', 0))

    def r4(v):
        return round(float(v), 4)

    W = img.shape[1]
    wb = int(round((u[1] - u[0]) * W)) + 1  # số cột của phần thân
    lids = {0: rings[0][0] + .004, len(rings) - 1: 1 - .004}
    lids.update({i + 1: rings[i + 1][0] + .004 for i, (r, s) in enumerate(zip(rings, rings[1:]))
                 if r[5] == CLEAR and s[5] != CLEAR})
    lid_u = {i: (typical(img, y, wb // 5, wb * 4 // 5) + .5) / W for i, y in lids.items()}

    def cap_u(cx, y, r):  # cột ảnh chiếu thẳng để tô đỉnh ruột
        x0 = planar[0]
        c0 = W - int(math.ceil((planar[1] - x0) * len(img)))
        a, b = (c0 + int((cx + d * r * .7 - x0) * len(img)) for d in (-1, 1))
        return (typical(img, y + .006, a, max(a, b)) + .5) / W

    shape = {'k': K_EXTRA if (inner or sweeps) else K_BODY, 'u': [round(v, 6) for v in u],
             'q': [round(q[0], 6), r4(q[1]), round(q[2], 6)] if q else None,
             'b': [[r4(r[0]), r4(r[1]), r4(r[2]), r4(r[3]), r[4], r[5]] + ([round(lid_u[i], 6)] if i in lid_u else [])
                   for i, r in enumerate(rings)],
             'i': [[r4(cx), m, [[r4(y), r4(r)] for y, r in prof], round(cap_u(cx, *prof[0]), 6)] for cx, m, prof in inner],
             's': [[m, [[r4(v) for v in c] for c in cols]] for m, cols in sweeps]}
    n = triangles(shape)
    assert n <= TRI_MAX, f'{name}: {n} tam giác'
    return shape, webp(img)


def build(names, pictures=None):
    paths = source_paths(names, pictures or art_pictures())
    assert set(names) <= set(SPEC), [n for n in names if n not in SPEC]
    return {n: build_one(n, paths[n]) for n in names}


if __name__ == '__main__':  # tự kiểm: dựng cả 45, in số tam giác và cỡ ảnh
    import sys, time
    sys.stdout.reconfigure(encoding='utf-8')
    t0 = time.time()
    out = build(list(SPEC))
    tri = {n: triangles(s) for n, (s, _) in out.items()}
    kb = {n: len(t) * 3 // 4 // 1024 for n, (_, t) in out.items()}
    for i, (n, (s, t)) in enumerate(out.items()):
        ys = [r[0] for r in s['b']]
        assert ys == sorted(ys) and ys[-1] == 1, n
        assert all(r[3] <= r[2] + 1e-6 and r[2] >= 0 for r in s['b']), n
        im = Image.open(io.BytesIO(base64.b64decode(t.split(',')[1])))
        print(i, f'{tri[n]} tam giác, ảnh {im.width}x{im.height} {kb[n]} KB, vòng {len(s["b"])}, {n[:40]}')
    print(f'{len(out)} chai, tam giác lớn nhất {max(tri.values())}, ảnh tổng {sum(kb.values())} KB, {time.time() - t0:.0f}s')
