# Gói tai-nguyen/ (Poly Haven, CC0) và ảnh sản phẩm thành assets/*.js để mở game thẳng từ file://
# Chạy lại khi đổi tài nguyên:  python pack.py
import base64, json
from pathlib import Path

import shapes  # hình khối 3D và ảnh dán của 45 lọ

HERE = Path(__file__).parent
SRC, OUT = HERE / 'tai-nguyen', HERE / 'assets'
MIME = {'.jpg': 'image/jpeg', '.png': 'image/png', '.bin': 'application/octet-stream', '.hdr': 'application/octet-stream'}

# tên đúng của sản phẩm trong art.js
# Danh sách chốt cứng (người chơi đã khoanh bỏ 10 món: 3 tinh dầu, kem tay, Hayata, dầu jojoba, tinh dầu khuếch tán,
# sữa dê, serum RX, G9). Sửa ở đây, đừng để tự lấy mẫu lại kẻo cả kệ xáo trộn.
ORDERS = ['ALOE VERA GEL 1000ml', 'DEAR HOMME FOR MAN FOAM CLEANSER 140ml', 'HIBISCUS ENERGY DROP SERUM 50ml',
          'HEARTLEAF SPOT CLEAR CREAM', 'Real Mugwort Heating Clay Pack', 'Centella Exosome Calming Cream 100ml',
          'VITA-BRIGHT SERUM 50ml', '5GF Ceramide Barrier Cream', '5GF Ceramide Barrier Ampoule']
# tên lọ -> tên nhân vật tiếng Việt (mỗi người một tên, không nói công dụng)
SHELF = {
    'DOUBLE BARRIER CREAM MIST 100ml': 'Bé Sương', 'VITA-WHITE 10 SERUM 50ml': 'Chị Vitamin',
    'AHA 3% SCALING TONER 150ml': 'Anh AHA', 'ANTI-WRINKLE AMPOULE 200ml': 'Bác Tinh Chất',
    'DEAR HOMME FOR MAN ALL IN ONE': 'Chú Quý Ông', 'Blue Mild Remover 250ml': 'Chị Biển Xanh',
    'Collagen Deep Pore Tightening Pack 200ml': 'Chị Mặt Nạ', 'DEAR HOMME FOR MEN MOISTURE CREAM 200ml': 'Chú Homme',
    'EGF BLEMISH BALM 50ml': 'Bé Kem Nền', 'EGF HYDRA GENTLE SKIN 150ml': 'Cô Dịu Dàng',
    'EGF MOIST CLEANSING MILK 500ml': 'Bác Sữa Rửa', 'EGF RENEWAL COMPLEX CREAM 200ml': 'Bà Kem EGF',
    'EGF REVITALIZE SERUM 50ml': 'Cô Serum EGF', 'EYE CREAM FOR YOUTH 30ml': 'Bé Kem Mắt',
    'GOLD ACTIVATION AMPOULE SERUM 250ml': 'Ông Vàng Óng', 'GOLD ACTIVATION CALMING TONER': 'Cô Kim Nhũ',
    'HYA-WATER FLUID 13ml': 'Bé Giọt Nước', 'Hyaluronic Acid Moisture Toner 300ml': 'Anh Nước Biếc',
    'HIBISCUS ENERGY DROP TONER 150ml': 'Cô Dâm Bụt', 'Hedison Relief Perfume Body Lotion': 'Chị Hương Thơm',
    'Blooming Tone Up Cream': 'Bé Hoa Nở', 'MELLISSOM CLEAR DETOXIFYING FOAM CLEANSER 120ml': 'Anh Bọt Tuyết',
    'MARINE COLLAGEN AMPOULE 50ml': 'Chú Đại Dương', 'Centella Exosome Calming Bubble Toner 160ml': 'Bé Bong Bóng',
    'EXO PDRN Moisture Ampoule 100ml': 'Anh PDRN', 'Peptide 7 Ampoule Serum 50ml': 'Cô Bảy Peptide',
    'WaterFit Sun Serum 50ml': 'Bạn Nắng Mai', 'PLANT STEM CELL REPAIR AMPOULE SERUM 250ml': 'Bác Mầm Xanh',
    'CC CREAM 1 50ml': 'Chị Kem CC', 'Pittoresco Lip Oil': 'Bé Son Dưỡng',
    'BUBBLY FOAMING DEEP CLEANSER 250ml': 'Chú Sủi Bọt', 'PREMIUM PEPTIDE 9 MULTI ampoule serum 50ml': 'Cô Chín Peptide',
    'THE JIN JUNG CALMING CREAM 50ml': 'Chú Jin Jung', 'TIME CONTROL LIFTING EYE SERUM 50ml': 'Bác Thời Gian',
    'The Premium Collagen Serum 250ml': 'Bà Collagen', 'EGF EXFOLIATING PEELING GEL 170ml': 'Bé Gel Hồng',
}
ORDER_NAMES = ['Bà Nha Đam', 'Anh Bọt Xanh', 'Bé Cánh Hồng', 'Chị Diếp Cá', 'Anh Ngải Cứu', 'Chị Rau Má',
               'Cô Cam Vàng', 'Kem Ceramide', 'Tinh Chất Ceramide']
# tên hiển thị đúng theo nhãn, cho vài file đặt tên thiếu
SHOW = {'DEAR HOMME FOR MAN ALL IN ONE': 'DEAR HOMME FOR MAN ALL IN ONE 200ml', 'CC CREAM 1 50ml': 'CC CREAM 50ml',
        'PREMIUM PEPTIDE 9 MULTI ampoule serum 50ml': 'PREMIUM PEPTIDE 9 MULTI AMPOULE SERUM 50ml'}


def uri(path):
    return f'data:{MIME[path.suffix]};base64,' + base64.b64encode(path.read_bytes()).decode()


def emit(name, value):
    (OUT / f'{name}.js').write_text(f'ASSETS[{json.dumps(name)}]={json.dumps(value)};\n', encoding='utf-8')


def pack_model(folder):
    gltf = json.loads((folder / 'model.gltf').read_text(encoding='utf-8'))
    for buf in gltf['buffers']:
        buf['uri'] = uri(folder / buf['uri'])
    # chỉ giữ các ảnh đã tải, bỏ tham chiếu tới ảnh còn lại
    images, textures, image_at, texture_at = [], [], {}, {}
    for i, img in enumerate(gltf.get('images', [])):
        path = folder / img['uri']
        if path.exists():
            image_at[i] = len(images)
            images.append({'uri': uri(path), 'name': img.get('name', path.stem)})
    for i, tex in enumerate(gltf.get('textures', [])):
        if tex['source'] in image_at:
            texture_at[i] = len(textures)
            textures.append({**tex, 'source': image_at[tex['source']]})

    def prune(node):
        for key in list(node):
            val = node[key]
            if isinstance(val, dict):
                if key.endswith('Texture'):
                    if val['index'] in texture_at:
                        val['index'] = texture_at[val['index']]
                    else:
                        del node[key]
                else:
                    prune(val)

    for mat in gltf.get('materials', []):
        had_arm = 'metallicRoughnessTexture' in mat.get('pbrMetallicRoughness', {})
        prune(mat)
        pbr = mat.setdefault('pbrMetallicRoughness', {})
        if had_arm and 'metallicRoughnessTexture' not in pbr:
            pbr['metallicFactor'], pbr['roughnessFactor'] = 0, 0.75
    gltf['images'], gltf['textures'] = images, textures
    emit(folder.name, json.dumps(gltf, separators=(',', ':')))


def pack_products():
    text = (HERE / 'art.js').read_text(encoding='utf-8')
    art = json.loads(text[text.index('=') + 1:].strip().rstrip(';'))
    by_name = {item['n']: item for item in art['items']}
    names = ORDERS + list(SHELF)
    missing = [n for n in names if n not in by_name]
    assert not missing, missing
    assert len(ORDERS) == 9 and len(SHELF) == 36 and len(set(names)) == 45, 'danh sách lệch'
    who = ORDER_NAMES + list(SHELF.values())
    assert len(set(who)) == 45, 'trùng tên nhân vật'
    built = shapes.build(names, {n: by_name[n].get('c', by_name[n]['t']) for n in names})

    def keep(x, v):  # p: đường viền để tiện tròn; không có p là hộp/bộ; v: tên nhân vật
        p, t = built[x['n']]  # nay p là hình khối, t là ảnh dán, cả hai do shapes.py đo từ ảnh gốc
        return {'n': SHOW.get(x['n'], x['n']), 'v': v, 't': t, 'c': x.get('c', x['t']), 'a': float(x['a']), 'p': p}
    order = [keep(by_name[n], v) for n, v in zip(ORDERS, ORDER_NAMES)]
    shelf = [keep(by_name[n], v) for n, v in SHELF.items()]

    print('dạng tấm:', [n for n in ORDERS if 'p' not in by_name[n]])
    emit('products', {'order': order, 'shelf': shelf})


OUT.mkdir(exist_ok=True)
for folder in sorted(SRC.iterdir()):
    if (folder / 'model.gltf').exists():
        pack_model(folder)
for path in (SRC / 'alpha').iterdir():
    emit('alpha_' + path.stem, uri(path))
for path in (SRC / 'textures').iterdir():
    emit('tex_' + path.stem, uri(path))
for path in (SRC / 'sky').iterdir():
    emit('sky_day' if 'kloofendal' in path.name else 'sky_dusk', uri(path))
pack_products()
names = sorted(p.stem for p in OUT.glob('*.js'))
(HERE / 'assets.js').write_text(f'const ASSETS={{}},ASSET_FILES={json.dumps(names)};\n', encoding='utf-8')
print(len(names), 'tệp,', round(sum(p.stat().st_size for p in OUT.glob('*.js')) / 1e6, 1), 'MB')
