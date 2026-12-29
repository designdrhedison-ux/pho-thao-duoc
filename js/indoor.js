'use strict';
// Tranh mỹ phẩm khắp phố, và bên trong mọi nhà: cửa nào cũng mở được.

/* ---------- một tấm ảnh lớn chứa đủ tranh của mọi sản phẩm ---------- */
const ART = { COLS: 8, ROWS: 6, W: 256, H: 320, mat: null, frame: null };
const TONES = [['#F5ECC2', '#437742'], ['#F8B6BA', '#A84222'], ['#FDC57E', '#A84222'], ['#97ACC8', '#22381f']];
function wrap(g, text, width) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const next = (lines[lines.length - 1] + ' ' + word).trim();
    if (g.measureText(next).width > width && lines[lines.length - 1]) lines.push(word);
    else lines[lines.length - 1] = next;
  }
  return lines;
}
// tên dài thì thu nhỏ chữ, xuống tối đa 3 dòng: không được cắt mất chữ nào của tên sản phẩm
function fitRows(g, text, width) {
  for (let size = 20; ; size -= 2) {
    g.font = `bold ${size}px ${FONT}`;
    const rows = wrap(g, text, width);
    if (rows.length <= (size === 20 ? 2 : 3) || size <= 14) return { size, rows };
  }
}
function artMaterial() {
  if (ART.mat) return ART.mat;
  const { COLS, ROWS, W: cw, H: ch } = ART;
  const tex = canvasTex(COLS * cw, ROWS * ch, g => {
    const card = (k, lines, items) => {
      const x = (k % COLS) * cw, y = Math.floor(k / COLS) * ch, [bg, fg] = TONES[(k + Math.floor(k / COLS)) % TONES.length];
      g.fillStyle = bg; g.fillRect(x, y, cw, ch);
      g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(x + 10, y + 10, cw - 20, ch - 20);
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      const { size, rows } = fitRows(g, lines, cw - 30);
      rows.forEach((t, i) => g.fillText(t, x + cw / 2, y + ch - 44 + (i - (rows.length - 1) / 2) * (size + 4), cw - 30));
      return { x, y, items };
    };
    const photo = (item, x, y, w, h) => withImage(item, im => {
      const s = Math.min(w / im.width, h / im.height);
      g.drawImage(im, x + (w - im.width * s) / 2, y + (h - im.height * s) / 2, im.width * s, im.height * s);
      if (ART.mat) ART.mat.map.needsUpdate = true;
    });
    allProducts().forEach((item, k) => {
      const { x, y } = card(k, item.n);
      photo(item, x + 18, y + 18, cw - 36, ch - 92);
    });
    const duo = card(45, '5GF Ceramide Barrier'), P = W.products.order;
    photo(P[7], duo.x + 14, duo.y + 40, 148, ch - 130);
    photo(P[8], duo.x + 170, duo.y + 40, 70, ch - 130);
    for (const [k, big, small] of [[46, 'PHỐ', 'THẢO DƯỢC'], [47, '5GF', 'Dạo phố vui vẻ']]) {
      const c = card(k, small);
      g.font = `bold 72px ${FONT}`;
      g.fillText(big, c.x + cw / 2, c.y + ch / 2 - 30);
    }
  });
  ART.mat = std({ map: tex, emissiveMap: tex, emissive: 0x3a3a3a, roughness: .5, envMapIntensity: .2 });
  ART.frame = std({ color: '#6b4a32', roughness: .5, envMapIntensity: .35 });
  return ART.mat;
}
const PICTURES = 48;
function artGeo(k, w, h) {
  const g = new T.PlaneGeometry(w, h), uv = g.attributes.uv, col = k % ART.COLS, row = Math.floor(k / ART.COLS);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (col + uv.getX(i)) / ART.COLS, 1 - (row + 1 - uv.getY(i)) / ART.ROWS);
  return g;
}
function hang(parts, k, w, x, y, z, ry) { // khung gỗ và ảnh, gộp chung cho nhẹ máy
  const h = w * 1.25, m = matrixAt(x, y, z, 0, ry, 0), mat = artMaterial();
  bucket(parts, ART.frame, new T.BoxGeometry(w + .07, h + .07, .035).translate(0, 0, .018), m);
  bucket(parts, mat, artGeo(k, w, h).translate(0, 0, .038), m);
}

/* ---------- tranh ngoài phố ---------- */
const POSTERS = [[-10.6, -3.4, 1], [-10.6, 5.8, 1], [10.6, -6.6, 1], [10.6, 1.1, 1], [-5.4, 8.9, 0], [5.4, 8.9, 0],
  // vườn, hồ cá, nông trại
  [0, -24, 0], [8.5, -26, 1], [-10.5, -19.5, 0], [15.5, -22, 0], [5.5, -40.5, 0], [-20, -27, 1]];
function buildStreetArt() {
  const parts = new Map(), wood = flat('#5a3f2c');
  POSTERS.forEach(([x, z, side], i) => { // bảng tranh hai mặt đứng ngoài phố
    const ry = side ? Math.PI / 2 : 0, ax = Math.cos(ry), az = -Math.sin(ry);
    for (const s of [-.52, .52]) bucket(parts, wood, new T.CylinderGeometry(.035, .035, 2.05, 8), matrixAt(x + ax * s, 1.02, z + az * s));
    hang(parts, (i * 2) % 45, .92, x, 1.45, z, ry);
    hang(parts, (i * 2 + 1) % 45, .92, x, 1.45, z, ry + Math.PI);
    CAM_WALLS.push({ ...(side ? solid(x - .1, z - .58, x + .1, z + .58) : solid(x - .58, z - .1, x + .58, z + .1)), h: 2.3 });
  });
  // ngõ lên vườn: hai bức tường đầy tranh
  let k = 24;
  for (const [x, ry] of [[4.52, Math.PI / 2], [8.48, -Math.PI / 2]])
    for (const y of [1.35, 2.85]) for (const z of [-12.3, -13.9, -15.5]) hang(parts, k++ % PICTURES, 1.05, x, y, z, ry);
  addMerged(parts);
}

/* ---------- bên trong các nhà ---------- */
const VISIT = { id: null, rooms: {} };
const ROOMS = {
  SHOP: { name: 'Tiệm thảo dược' },
  N1: { name: 'Phòng tranh', sign: 'PHÒNG TRANH' },
  N2: { name: 'Nhà trò chơi', sign: 'TRÒ CHƠI' },
  E0: { name: 'Quán trà', sign: 'QUÁN TRÀ' },
  // back: vào bằng cửa sau (phía vườn) của nhà đó; bốn nhà góc bị nhà bên che mặt tiền
  N0: { name: 'Thư viện', sign: 'THƯ VIỆN', back: 'N0' }, N3: { name: 'Phòng nghỉ', sign: 'PHÒNG NGHỈ', back: 'N3' },
  S0: { name: 'Nhà cây cảnh', sign: 'CÂY CẢNH', back: 'N1' }, S3: { name: 'Tiệm quà', sign: 'QUÀ TẶNG', back: 'N2' },
  S1: { name: 'Nhà Bà Nha Đam' }, S2: { name: 'Nhà Cô Dâm Bụt' }, W0: { name: 'Nhà Chú Quý Ông' }, W1: { name: 'Nhà Chị Diếp Cá' },
  W2: { name: 'Nhà Bác Thời Gian' }, E1: { name: 'Nhà Anh Ngải Cứu' }, E2: { name: 'Nhà Chị Rau Má' },
};
// đồ trong từng phòng: [mã đồ, x, z, góc]
const Q1 = Math.PI / 2;
const SETS = {
  S1: [['rug', 0, -.3, 0], ['round', 0, -.4, 0], ['chair', -1, -.4, Q1], ['chair', 1, -.4, -Q1], ['cabinet', 0, -3.55, 0], ['plant', -4.4, -3.4, 0], ['basket', 4.4, 3.3, 0], ['lamp', 0, 0, 0]],
  S2: [['plant', -4.3, -3.3, 0], ['plant', 4.3, -3.3, 0], ['money', -1, -3.4, 0], ['money', 1, -3.4, 0], ['plant2', -4.4, 0, 0], ['plant', 4.4, 2.8, 0], ['bench', 0, -.4, 0], ['rug', 0, .8, 0], ['lamp', 0, 0, 0]],
  W0: [['bookshelf', 4.66, -2.7, -Q1], ['bookshelf', 4.66, 2.6, -Q1], ['bookshelf', 0, -3.66, 0], ['rug', -.8, -.4, 0], ['lounge', -2, -.6, Q1], ['coffee', -.6, -.6, Q1], ['clock', -4.5, -3.4, 0], ['lamp', 0, 0, 0]],
  W1: [['bed', 3.9, -2, -Q1], ['nightstand', 4.7, -3.45, -Q1], ['rug', 0, .1, 0], ['chair', -2, -1, Q1], ['basket', -4.2, -3.3, 0], ['plant2', -4.4, 3.3, 0], ['lamp', 0, 0, 0]],
  W2: [['bench', -1.6, -1, 0], ['bench', 1.6, -1, 0], ['plant', -4.3, -3.3, 0], ['plant', 4.3, -3.3, 0], ['money', 0, -3.4, 0], ['crate', 4.3, 3.2, 0], ['rug', 0, .7, 0], ['lamp', 0, 0, 0]],
  E1: [['cabinet', 0, -3.55, 0], ['round', -2.6, -1.4, 0], ['chair', -2.6, -.4, Math.PI], ['bookshelf', 4.66, 2.6, -Q1], ['clock', 4.5, -3.4, 0], ['crate', -4.4, 3.2, 0], ['lamp', 0, 0, 0]],
  E2: [['cabinet', 0, -3.55, 0], ['lounge', 3.4, -1.4, -Q1], ['plant', -4.4, -3.4, 0], ['plant2', 4.4, 3.3, 0], ['rug', 0, 0, 0], ['lamp', 0, 0, 0]],
  E0: [['round', -2.2, -1.4, 0], ['chair', -3.1, -1.4, Q1], ['chair', -1.3, -1.4, -Q1], ['round', 2.2, -1.4, 0], ['chair', 1.3, -1.4, Q1], ['chair', 3.1, -1.4, -Q1], ['sofa', 0, -3.3, 0], ['plant', -4.4, -3.4, 0], ['lamp', 0, 0, 0]],
  N1: [['bench', 0, -.4, 0], ['rug', 0, -.4, 0], ['lamp', 0, 0, 0]],
  N2: [['rug', 0, .2, 0], ['lamp', 0, 0, 0]],
  SHOP: [['lamp', 0, 0, 0]],
  N0: [['bookshelf', 4.66, -2.4, -Q1], ['bookshelf', 4.66, 2.4, -Q1], ['bookshelf', 0, -3.66, 0], ['lounge', -2, -.8, Q1], ['coffee', -.5, -.8, Q1], ['rug', -.8, -.6, 0], ['clock', -4.5, -3.4, 0], ['lamp', 0, 0, 0]],
  N3: [['sofa', 0, -3.3, 0], ['coffee', 0, -1.5, 0], ['lounge', -2.2, -1.7, Q1], ['lounge', 2.2, -1.7, -Q1], ['rug', 0, -1.7, 0], ['plant', 4.3, -3.3, 0], ['lamp', 0, 0, 0]],
  S0: [['plant', -4.3, -3.3, 0], ['plant', -1.5, -3.3, 0], ['plant', 1.5, -3.3, 0], ['plant', 4.3, -3.3, 0], ['money', -1.2, -.8, 0], ['money', 1.2, -.8, 0], ['bench', 0, -1.9, 0], ['basket', 4.4, 3.3, 0], ['crate', -4.4, 3.2, 0], ['lamp', 0, 0, 0]],
  S3: [['cabinet', 0, -3.55, 0], ['round', -2.6, -1.4, 0], ['round', 2.6, -1.4, 0], ['basket', -4.4, -3.3, 0], ['basket', 4.4, -3.3, 0], ['rug', 0, .2, 0], ['lamp', 0, 0, 0]],
};
// tường, sàn, rèm riêng của từng phòng (tông Sanzo Wada như ngoài phố)
const NT_ROOMS = {
  SHOP: { wall: '#f7f0d4', accent: '#d3e2cf', floor: 'tile', curtain: '#437742', openSide: true },
  N1: { wall: '#f4f1e8', accent: '#e8e2d3', floor: 'plank', tint: '#a07a55', curtain: '#6b5444' },
  N2: { wall: '#3a4166', accent: '#46305a', floor: 'carpetGame', curtain: '#a84222' },
  E0: { wall: '#f0e4c4', accent: '#d9c79c', floor: 'tatami', curtain: '#437742' },
  N0: { wall: '#3d6347', accent: '#3d6347', floor: 'oak', tint: '#d9b48c', curtain: '#8a3a26' },
  N3: { wall: '#dbd3ea', accent: '#f8d5d8', floor: 'carpet', curtain: '#6d86a8' },
  S0: { wall: '#d2e3c8', accent: '#f6eecb', floor: 'terra', curtain: '#437742' },
  S3: { wall: '#f6c9cd', paper: 'stripe', floor: 'tile', curtain: '#a84222' },
  S1: { wall: '#e2eccd', accent: '#f6eecb', floor: 'oak', curtain: '#437742' },
  S2: { wall: '#f6cfcb', paper: 'floral', accent: '#f5ecc2', floor: 'plank', tint: '#d7b48c', curtain: '#a84222' },
  W0: { wall: '#aebdd2', accent: '#f0e7c8', floor: 'plank', tint: '#8a6446', curtain: '#2f4a6d' },
  W1: { wall: '#f6e2bb', accent: '#d5e5d4', floor: 'oak', curtain: '#d98c3a' },
  W2: { wall: '#eadcb0', paper: 'stripe', accent: '#cbb287', floor: 'plank', tint: '#9c7350', curtain: '#7a2f1e' },
  E1: { wall: '#e9e5d1', accent: '#a9bb96', floor: 'terra', curtain: '#55683a' },
  E2: { wall: '#dbeadb', accent: '#f8dcc0', floor: 'tile', curtain: '#3f7d6b' },
};
const HELLO = ['Chào bạn, vào chơi tự nhiên nhé!', 'Phố mình hôm nay đông vui quá.', 'Ngắm tranh trên tường đi, đủ cả bộ đấy.', 'Ra hồ câu cá sau vườn chưa bạn?', 'Nhà trò chơi mở cả ngày nhé.'];

function roomBlock(r, x, z, hw, hd) { r.blocks.push({ x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd }); }
function roomUse(r, x, z, o) { // điểm bấm chỉ sống khi đang ở đúng phòng đó
  const p = toWorld(x, z), label = o.label;
  interact(Object.assign(o, { zone: 'visit', x: p.x, z: p.z, label: () => VISIT.id === r.id ? label() : null }));
}
function pedestal(r, parts, item, x, z, h = .55) {
  (r.id === 'SHOP' || r.id === 'S3' ? dcPlinth : dcTable)(parts, x, z); // tiệm thì bục gỗ, nhà riêng thì bàn con; mặt trên đúng .71
  put(productMesh(item, Math.min(h, .34 / item.a)), x, .71, z, 0, 1, r.group);
  roomBlock(r, x, z, .22, .22);
  roomUse(r, x, z, { r: 1.15, y: .9, label: () => `Xem ${shortName(item.n)}`, act: () => G.say(item.n, 4) });
}
function resident(r, item, x, z, ry, who, line) {
  const rig = bottle(item);
  put(rig.g, x, 0, z, ry, 1, r.group);
  rig.name = (who || item.v).replace(/ \(.*\)$/, ''); // bỏ '(phụ tiệm)' trong bong bóng
  r.rigs.push(rig);
  roomBlock(r, x, z, .25, .25);
  roomUse(r, x, z, { r: 1.4, y: .9, low: true, label: () => `Trò chuyện · ${who || item.v}`, act: () => G.say(`${who || item.v}: “${line}”`, 4.5) });
}
// tranh trên bốn bức tường; trả về số tranh đã treo
function wallArt(r, parts, list, w, ys, slots) {
  const { W: rw, D: rd } = ROOM;
  const at = { left: v => [-rw / 2 + .002, v, Q1], right: v => [rw / 2 - .002, v, -Q1], front: v => [v, rd / 2 - .002, Math.PI], back: v => [v, -rd / 2 + .002, 0] };
  let n = 0;
  for (const y of ys) for (const [side, values] of slots) for (const v of values) {
    if (n >= list.length) return n;
    const [x, z, ry] = at[side](v), k = list[n++];
    hang(parts, k, w, x, y, z, ry);
    dcFrame(parts, w, x, y, z, ry);
    if (r.id === 'N1') dcPicLamp(parts, x, y, z, ry, w);
    const all = allProducts();
    if (y === ys[0] && all[k]) roomUse(r, x * .96, z * .96, { r: 1.25, y: 1.5, low: true, label: () => `Ngắm ${shortName(all[k].n)}`, act: () => G.say(all[k].n, 4) });
  }
  return n;
}
function arcadeMachine(r, parts, [x, title, color, , kind], k) {
  const z = -3.45;
  dcArcade(parts, x, color, k);
  roomBlock(r, x, z + .1, .5, .42);
  roomUse(r, x, z + .8, { r: 1.2, y: 1.3, label: () => `Chơi ${title}`, act: () => openGame(kind) });
}

/* ---------- đồ đạc và đồ trang trí dựng bằng hình khối, gộp theo vật liệu cho nhẹ máy ---------- */
const dcMats = () => ntMat('dcMats', () => ({
  walnut: ntWood('#8a5a3a', .45), oak: ntWood('#c49a6c', .55),
  beam: (m => (m.emissive.set('#7a5636'), m.emissiveMap = m.map, m))(ntWood('#c49a6c', .55).clone()), // xà nằm sát trần, mặt dưới thiếu sáng nên tự sáng nhẹ
  cream: ntPaint('#efe6cf', .55), white: ntPaint('#f6f2e8', .28),
  iron: ntPaint('#2a231e', .45), sage: ntPaint('#46654a', .8), terra: ntPaint('#b5603c', .8),
  brass: std({ color: '#c9a35c', metalness: .85, roughness: .3, envMapIntensity: .9 }),
  mirror: std({ color: '#d5dee0', metalness: 1, roughness: .04, envMapIntensity: 1.1 }),
  glass: std({ color: '#e6f4ee', transparent: true, opacity: .28, roughness: .05, envMapIntensity: 1.4, depthWrite: false }),
  shade: std({ color: '#f3dfb6', roughness: .8, side: T.DoubleSide, emissive: '#c98a3c', emissiveIntensity: .45 }),
  glow: new T.MeshBasicMaterial({ color: '#ffeec2', toneMapped: false }),
  pink: ntPaint(PAL.pink, .55), amber: ntPaint(PAL.amber, .45), blue: ntPaint(PAL.blue, .45), rust: ntPaint(PAL.rust, .5), green: ntPaint(PAL.green, .55),
}));
function dcAt(parts, x, y, z, ry = 0) { // đặt khối theo toạ độ riêng của một món rồi bỏ vào túi chung
  const base = matrixAt(x, y, z, 0, ry, 0);
  return (mat, geo, lx = 0, ly = 0, lz = 0, rx = 0, yaw = 0, rz = 0) => bucket(parts, mat, ntIndexed(geo), base.clone().multiply(matrixAt(lx, ly, lz, rx, yaw, rz)));
}
const dcCyl = (r0, r1, h, seg = 16, open) => new T.CylinderGeometry(r0, r1, h, seg, 1, open);
const dcBall = (r, sx = 1, sy = 1, sz = 1) => new T.SphereGeometry(r, 14, 10).scale(sx, sy, sz);
const dcLathe = (pts, seg = 20) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), seg);
const dcJar = (s = 1) => dcLathe([[.001, 0], [.05, 0], [.072, .03], [.07, .1], [.045, .128], [.036, .138], [.047, .15], [.03, .165], [.001, .17]]).scale(s, s, s);
const dcShadow = (parts, x, z, w, d) => bucket(parts, ntContact(), ntFlat(w, d), matrixAt(x, .015, z));
function dcRod(p, mat, a, b, r = .006) { // thanh hoặc dây nối hai điểm
  const d = new V3(...b).sub(new V3(...a)), g = dcCyl(r, r, d.length(), 5);
  g.applyQuaternion(new Q().setFromUnitVectors(new V3(0, 1, 0), d.normalize()));
  p(mat, g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}
const dcLeaf = () => ntMat('dcLeaf', () => flatLeaf(heartShape(), .085, (x, z) => x * x * .5 + z * z * .15));
function dcLeaves(p, n, r, y, x = 0, z = 0) { // chùm lá quanh miệng chậu
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, d = r * Math.sqrt((i + .5) / n);
    p(heartMat, dcLeaf(), x + Math.cos(a) * d, y + ntR() * r * .9, z + Math.sin(a) * d, ntR() * .8 - .35, Math.PI / 2 - a + ntR() - .5);
  }
}
const dcPot = (p, x, y, z, s = 1) => { p(dcMats().terra, dcCyl(.062 * s, .046 * s, .095 * s), x, y + .0475 * s, z); dcLeaves(p, 9, .06 * s, y + .095 * s, x, z); };

// bục gỗ cho lọ trưng bày ở tiệm; mặt bục đúng độ cao .71 lọ đang đứng
function dcPlinth(parts, x, z) {
  const m = dcMats(), p = dcAt(parts, x, 0, z);
  p(m.walnut, ntBox(.42, .05, .42), 0, .025);
  p(m.cream, ntBox(.34, .62, .34), 0, .36);
  p(m.brass, ntBox(.362, .016, .362), 0, .65);
  p(m.walnut, ntBox(.42, .046, .42), 0, .687);
  dcShadow(parts, x, z, .66, .66);
}
function dcTable(parts, x, z) { // bàn con một chân trong nhà riêng
  const m = dcMats(), p = dcAt(parts, x, 0, z);
  p(m.walnut, dcCyl(.22, .215, .036, 32), 0, .688);
  p(m.cream, dcCyl(.15, .15, .004, 32), 0, .708);
  p(m.walnut, dcCyl(.024, .036, .65, 12), 0, .345);
  p(m.brass, dcCyl(.046, .046, .022, 12), 0, .655);
  p(m.walnut, dcCyl(.13, .17, .034, 24), 0, .017);
  dcShadow(parts, x, z, .52, .52);
}
// tiệm thảo dược: tủ kệ gỗ kịch tường hai bên, đoạn trước cửa sổ dùng kính cho thoáng
function dcShop(r, parts) {
  const m = dcMats(), jars = [m.cream, m.terra, m.sage], tops = [-1, 1].map(s => ({ s, parts: new Map() }));
  for (const [s, z0, z1] of [[-1, -3.5, 3.1], [1, -3.3, 3.3]]) { // tủ dưới, mặt tủ là tầng kệ .525
    const len = z1 - z0, zc = (z0 + z1) / 2, p = dcAt(parts, 0, 0, zc);
    p(m.iron, ntBox(.4, .036, len), s * 4.8, .018);
    p(m.walnut, ntBox(.44, .44, len), s * 4.775, .255);
    p(m.walnut, ntBox(.49, .05, len + .04), s * 4.75, .5);
    for (let i = 0; i < 6; i++) {
      const z = -len / 2 + (i + .5) * len / 6;
      p(m.oak, ntBox(.014, .34, len / 6 - .08), s * 4.549, .25, z);
      p(m.brass, dcBall(.017), s * 4.532, .31, z + (i % 2 ? -1 : 1) * (len / 12 - .11));
    }
    roomBlock(r, s * 4.72, zc, .26, 3.3);
  }
  for (const [s, z0, z1, posts] of [[-1, -3.5, 3.1, [-3.48, -1.42, .82, 3.08]], [1, -3.3, -1.3, [-3.28, -1.32]], [1, 1.3, 3.3, [1.32, 3.28]]]) {
    const len = z1 - z0, zc = (z0 + z1) / 2, p = dcAt(parts, 0, 0, zc), top = dcAt(tops[s > 0 ? 1 : 0].parts, 0, 0, zc); // top: phần cao, ẩn được
    top(m.sage, ntBox(.012, 1.8, len), s * 4.985, 1.42);
    for (const z of posts) top(m.walnut, ntBox(.43, 1.8, .04), s * 4.775, 1.42, z - zc);
    for (const y of [1.12, 1.74]) {
      p(m.walnut, ntBox(.465, .05, len), s * 4.752, y);
      p(m.brass, ntBox(.008, .014, len), s * 4.517, y + .01);
    }
    top(m.walnut, ntBox(.52, .08, len + .08), s * 4.735, 2.36);
    top(m.oak, ntBox(.55, .024, len + .1), s * 4.722, 2.41);
    for (const y of [1.09, 1.71, 2.315]) top(m.glow, ntBox(.02, .008, len - .12), s * 4.57, y);
    for (let i = 0, n = Math.round(len / .9); i < n; i++) top(jars[(i + (s > 0 ? 1 : 0)) % 3], dcJar(1.25), s * 4.74, 2.422, -len / 2 + (i + .5) * len / n);
  }
  for (const t of tops) { t.g = new T.Group(); t.g.userData.hides = true; addMerged(t.parts, t.g, false); r.group.add(t.g); }
  ANIM.push(() => { // máy quay lùi vào chỗ tủ thì ẩn phần cao bên đó, khỏi bị che cả màn hình
    if (VISIT.id !== r.id) return;
    const c = toLocal(camera.position.x, camera.position.z);
    for (const { s, g } of tops) g.visible = !(s * c.x > 4.3 && Math.abs(c.z) < 3.7 && camera.position.y < 2.75);
  });
  const p = dcAt(parts, 4.72, 0, 0);
  for (const y of [1.139, 1.759]) { p(m.glass, ntBox(.4, .012, 2.6), 0, y); p(m.brass, ntBox(.008, .018, 2.6), -.204, y); }
  signMesh(1.9, .34, [['TIỆM THẢO DƯỢC', 130]], { bg: '#437742', fg: '#fff6dc', border: '#FDBF68' }, 0, 2.77, -ROOM.D / 2 + .012, 0, r.group);
}
const DC_ARCADES = [ // bốn máy chơi: x, tên, màu tủ, màu biển, trò
  [-3.4, 'LẬT HÌNH', '#437742', '#437742', 'memory'], [-1.15, 'HỨNG LỌ', '#A84222', '#A84222', 'catch'],
  [1.15, 'ĐOÁN TÊN', '#97ACC8', '#35507a', 'quiz'], [3.4, 'VÒNG QUAY', '#FDBF68', '#8a5f10', 'wheel'],
];
// hình trên màn và biển đỉnh của bốn máy, chung một tấm ảnh
const dcArcadeArt = () => ntMat('dcArcade', () => new T.MeshBasicMaterial({ toneMapped: false, map: canvasTex(1024, 1024, g => {
  const text = (t, x, y, px, max, color) => { // chữ dài thì thu nhỏ, không bao giờ cắt
    do g.font = `bold ${px}px ${FONT}`; while (g.measureText(t).width > max && --px > 12);
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y);
  };
  const card = (x, y, w, h, c) => { g.fillStyle = c; ntRound(g, x, y, w, h, 10); };
  const dot = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  DC_ARCADES.forEach(([, title, , c], k) => {
    const X = (k % 2) * 512, Y = (k >> 1) * 360, bg = g.createLinearGradient(0, Y, 0, Y + 360);
    bg.addColorStop(0, '#1d2440'); bg.addColorStop(1, '#31406b'); g.fillStyle = bg; g.fillRect(X, Y, 512, 360);
    if (k === 0) for (let i = 0; i < 8; i++) {
      const cx = X + 46 + (i % 4) * 108, cy = Y + 36 + (i >> 2) * 122, up = i === 1 || i === 6;
      card(cx, cy, 96, 108, up ? '#F5ECC2' : '#437742');
      if (up) { g.fillStyle = '#5f9a4c'; g.beginPath(); g.ellipse(cx + 48, cy + 54, 20, 36, .6, 0, TAU); g.fill(); } else text('?', cx + 48, cy + 57, 62, 80, '#F5ECC2');
    }
    if (k === 1) {
      for (const [bx, by, bc] of [[70, 30, '#F8B6BA'], [170, 104, '#F5ECC2'], [280, 46, '#97ACC8'], [390, 120, '#FDBF68']]) { card(X + bx, Y + by + 20, 42, 76, bc); card(X + bx + 11, Y + by, 20, 30, '#d8d2c4'); }
      g.fillStyle = '#b07f45'; g.beginPath(); g.moveTo(X + 180, Y + 216); g.lineTo(X + 332, Y + 216); g.lineTo(X + 308, Y + 280); g.lineTo(X + 204, Y + 280); g.fill();
    }
    if (k === 2) {
      dot(X + 256, Y + 90, 64, '#FDBF68'); text('?', X + 256, Y + 96, 96, 90, '#1d2440');
      for (let i = 0; i < 3; i++) card(X + 96, Y + 170 + i * 40, 320, 30, ['#F5ECC2', '#8fc27a', '#F5ECC2'][i]);
    }
    if (k === 3) {
      const cx = X + 256, cy = Y + 150;
      ['#A84222', '#FDBF68', '#437742', '#F5ECC2', '#F8B6BA', '#97ACC8', '#FDC57E', '#5f9a4c'].forEach((col, i) => { g.fillStyle = col; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, 124, i * TAU / 8, (i + 1) * TAU / 8); g.fill(); });
      dot(cx, cy, 18, '#fff6dc');
      g.beginPath(); g.moveTo(cx - 16, Y + 8); g.lineTo(cx + 16, Y + 8); g.lineTo(cx, Y + 46); g.fill();
    }
    text(K('Bấm để chơi', 'Chạm để chơi'), X + 256, Y + 322, 46, 470, '#fff6dc');
    const MY = 720 + (k >> 1) * 128;
    g.fillStyle = c; g.fillRect(X, MY, 512, 128); g.strokeStyle = '#FDBF68'; g.lineWidth = 8; g.strokeRect(X + 8, MY + 8, 496, 112);
    text(title, X + 256, MY + 68, 82, 450, '#fff6dc');
  });
}) }));
function dcRect(g, x, y, w, h) { // uv của mặt phẳng trỏ vào một ô của tấm ảnh 1024
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + uv.getX(i) * w) / 1024, 1 - (y + (1 - uv.getY(i)) * h) / 1024);
  return g;
}
function dcArcade(parts, x, color, k) { // tủ máy chơi: hai vách cắt dáng, bàn nghiêng, cần gạt, màn hình
  const m = dcMats(), body = ntPaint(color, .42), art = dcArcadeArt(), p = dcAt(parts, x, 0, -3.45);
  const side = new T.Shape([[-.3, .04], [.3, .04], [.3, .86], [.48, .96], [.47, 1.06], [.2, 1.11], [.1, 1.63], [.3, 1.66], [.3, 1.9], [-.3, 1.9]].map(([z, y]) => new T.Vector2(z, y)));
  const wall = new T.ExtrudeGeometry(side, { depth: .045, bevelEnabled: false }).rotateY(-Math.PI / 2);
  p(body, wall, .4775); p(body, wall, -.4325);
  p(body, ntBox(.87, 1.84, .05), 0, .97, -.27);
  p(body, ntBox(.87, .95, .04), 0, .555, .27);
  p(m.iron, ntBox(.87, .09, .02), 0, .09, .295);
  p(m.iron, ntBox(.87, .05, .29), 0, 1.045, .325, .19);
  p(m.iron, dcCyl(.015, .015, .09, 8), -.18, 1.11, .32);
  p(m.rust, dcBall(.038), -.18, 1.165, .32);
  for (const [dx, c] of [[.04, m.pink], [.16, m.amber], [.28, m.blue]]) p(c, dcCyl(.036, .04, .03), dx, 1.082, .32, .19);
  p(m.iron, ntBox(.87, .6, .06), 0, 1.37, .11, -.19);
  p(art, dcRect(new T.PlaneGeometry(.77, .54), (k % 2) * 512, (k >> 1) * 360, 512, 360), 0, 1.376, .1412, -.19);
  p(body, ntBox(.87, .26, .06), 0, 1.78, .25);
  p(m.iron, ntBox(.87, .03, .2), 0, 1.655, .14);
  p(art, dcRect(new T.PlaneGeometry(.82, .205), (k % 2) * 512, 720 + (k >> 1) * 128, 512, 128), 0, 1.78, .283);
  p(m.iron, ntBox(.96, .05, .62), 0, 1.92, 0);
  p(m.iron, ntBox(.27, .3, .016), 0, .5, .298);
  for (const s of [-.055, .055]) p(m.brass, ntBox(.028, .075, .006), s, .555, .309);
  p(m.brass, ntBox(.09, .032, .012), 0, .41, .31);
  for (const s of [-.481, .481]) { p(m.glow, ntBox(.012, .74, .012), s, .47, .303); p(m.glow, ntBox(.012, .22, .012), s, 1.78, .303); }
  dcShadow(parts, x, -3.43, 1.18, .82);
}

/* những món nhỏ: hoa, trà, sách, đồng hồ, đèn… */
function dcVase(parts, x, y, z, mat) {
  const m = dcMats(), p = dcAt(parts, x, y, z), blooms = [m.pink, m.amber, m.white, m.rust];
  p(mat, dcLathe([[.001, 0], [.055, 0], [.082, .05], [.076, .12], [.036, .18], [.033, .2], [.046, .215]]));
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, d = .02 + .08 * Math.sqrt(i / 7), h = .3 + ntR() * .12, to = [Math.cos(a) * d, h, Math.sin(a) * d];
    dcRod(p, m.green, [0, .18, 0], to, .0035);
    p(blooms[i % 4], dcBall(.03, 1, .6, 1), ...to);
    p(m.amber, dcBall(.01), to[0], h + .018, to[2]);
  }
  dcLeaves(p, 8, .06, .215);
}
function dcTea(parts, x, y, z, ry = 0) {
  const m = dcMats(), p = dcAt(parts, x, y, z, ry);
  p(m.walnut, dcCyl(.2, .2, .016, 32), 0, .008);
  p(m.sage, dcLathe([[.001, 0], [.055, 0], [.084, .034], [.082, .066], [.052, .098], [.03, .106], [.012, .112], [.02, .128], [.001, .134]]), -.04, .016);
  p(m.sage, dcCyl(.009, .018, .1, 8), -.135, .085, 0, 0, 0, .85);
  p(m.sage, new T.TorusGeometry(.036, .009, 8, 20, Math.PI * 1.25), .045, .075, 0, 0, 0, -Math.PI * .625);
  for (const [cx, cz] of [[.1, .08], [.095, -.09]]) {
    p(m.white, dcCyl(.052, .044, .007, 20), cx, .0195, cz);
    p(m.white, dcLathe([[.001, 0], [.022, 0], [.034, .046], [.029, .046], [.02, .007], [.001, .007]], 16), cx, .023, cz);
  }
}
function dcBowl(parts, x, y, z) { // bát cam
  const m = dcMats(), p = dcAt(parts, x, y, z);
  p(m.white, dcLathe([[.001, 0], [.065, 0], [.15, .062], [.155, .078], [.138, .078], [.058, .014], [.001, .014]], 28));
  for (const [ox, oy, oz] of [[-.055, .056, .025], [.058, .056, .032], [0, .056, -.06], [.002, .112, -.002]]) p(m.amber, dcBall(.047), ox, oy, oz);
}
function dcBooks(parts, x, y, z, ry = 0, n = 3) {
  const m = dcMats(), p = dcAt(parts, x, y, z, ry), cols = [m.rust, m.green, m.blue, m.amber];
  for (let i = 0, h = 0; i < n; i++) {
    const t = .03 + ntR() * .018, w = .25 - i * .025, yaw = (ntR() - .5) * .35;
    p(cols[i % 4], ntBox(w, t, .175), 0, h + t / 2, 0, 0, yaw);
    p(m.cream, ntBox(w - .012, t - .012, .18), .008, h + t / 2, 0, 0, yaw);
    h += t;
  }
}
const dcFace = () => ntMat('dcFace', () => std({ roughness: .35, map: canvasTex(128, 128, g => {
  g.fillStyle = '#f7f1e1'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#3a2c20';
  for (let i = 0; i < 12; i++) { const a = i * TAU / 12; g.beginPath(); g.arc(64 + Math.sin(a) * 50, 64 - Math.cos(a) * 50, i % 3 ? 2.5 : 4.5, 0, TAU); g.fill(); }
}) }));
function dcClock(parts, x, y, z, ry, s = 1) {
  const m = dcMats(), p = dcAt(parts, x, y, z, ry);
  p(m.walnut, new T.TorusGeometry(.2 * s, .032 * s, 10, 40), 0, 0, .033 * s);
  p(dcFace(), new T.CircleGeometry(.2 * s, 40), 0, 0, .024);
  p(m.iron, ntBox(.016 * s, .11 * s, .004, 0, .045 * s), 0, 0, .029, 0, 0, Math.PI / 3);
  p(m.iron, ntBox(.01 * s, .16 * s, .004, 0, .065 * s), 0, 0, .034, 0, 0, -Math.PI / 3);
  p(m.brass, dcBall(.013 * s), 0, 0, .036);
}
function dcMirror(parts, x, y, z, ry) {
  const m = dcMats(), p = dcAt(parts, x, y, z, ry);
  p(m.brass, new T.TorusGeometry(.26, .028, 10, 48).scale(1, 1.35, 1), 0, 0, .03);
  p(m.mirror, new T.CircleGeometry(.262, 48).scale(1, 1.35, 1), 0, 0, .022);
}
function dcShelf(parts, x, y, z, ry, alt) { // kệ treo có hũ, chậu lá, sách
  const m = dcMats(), p = dcAt(parts, x, y, z, ry);
  p(m.walnut, ntBox(.95, .035, .22), 0, 0, .11);
  for (const s of [-.36, .36]) { p(m.brass, ntBox(.018, .13, .014), s, -.08, .01); p(m.brass, ntBox(.018, .014, .17), s, -.024, .095); }
  p(m.white, dcJar(), -.32, .017, .11);
  p(alt ? m.blue : m.terra, dcJar(.72), -.15, .017, .11);
  dcPot(p, .08, .017, .11);
  for (let i = 0; i < 4; i++) p([m.rust, m.green, m.blue, m.amber][i], ntBox(.033, .17 - (i % 2) * .025, .13), .26 + i * .037, .102 - (i % 2) * .0125, .1);
}
function dcLamp(parts, x, z) { // đèn cây
  const m = dcMats(), p = dcAt(parts, x, 0, z);
  p(m.iron, dcCyl(.14, .16, .035, 24), 0, .018);
  p(m.brass, dcCyl(.013, .013, 1.46, 8), 0, .765);
  p(m.shade, dcCyl(.13, .21, .28, 28, true), 0, 1.6);
  p(m.glow, dcBall(.055), 0, 1.53);
  dcShadow(parts, x, z, .52, .52);
}
function dcTableLamp(parts, x, y, z) {
  const m = dcMats(), p = dcAt(parts, x, y, z);
  p(m.white, dcLathe([[.001, 0], [.07, 0], [.078, .022], [.028, .06], [.058, .13], [.022, .2], [.01, .24]]));
  p(m.shade, dcCyl(.075, .12, .15, 24, true), 0, .29);
  p(m.glow, dcBall(.03), 0, .26);
}
function dcCandles(parts, x, y, z) {
  const m = dcMats(), p = dcAt(parts, x, y, z);
  p(m.brass, dcCyl(.13, .13, .012, 24), 0, .006);
  for (const [cx, cz, h] of [[-.05, 0, .15], [.048, -.032, .11], [.032, .058, .08]]) {
    p(m.cream, dcCyl(.025, .025, h, 14), cx, .012 + h / 2, cz);
    p(m.iron, dcCyl(.002, .002, .014, 4), cx, .018 + h, cz);
    p(m.glow, dcBall(.009, 1, 2.1, 1), cx, .038 + h, cz);
  }
}
function dcCushion(parts, x, y, z, ry, mat, tilt = -.22, s = 1) {
  const g = dcBall(1), v = g.attributes.position, sq = a => Math.sign(a) * Math.abs(a) ** .55;
  for (let i = 0; i < v.count; i++) v.setXYZ(i, sq(v.getX(i)) * .23 * s, sq(v.getY(i)) * .19 * s, v.getZ(i) * .08 * s);
  g.computeVertexNormals();
  dcAt(parts, x, y, z, ry)(mat, g, 0, 0, 0, tilt);
}
function dcDresser(r, parts, x, z) { // tủ ngăn kéo sát tường sau
  const m = dcMats(), p = dcAt(parts, x, 0, z);
  for (const [lx, lz] of [[-.55, -.18], [.55, -.18], [-.55, .18], [.55, .18]]) p(m.walnut, ntBox(.06, .09, .06), lx, .045, lz);
  p(m.walnut, ntBox(1.2, .72, .46), 0, .45);
  p(m.walnut, ntBox(1.28, .035, .5), 0, .827);
  for (const y of [.23, .45, .67]) {
    p(m.oak, ntBox(1.1, .19, .016), 0, y, .234);
    for (const s of [-.27, .27]) p(m.brass, dcBall(.02), s, y, .253);
  }
  dcShadow(parts, x, z, 1.4, .66);
  roomBlock(r, x, z, .64, .25);
}
function dcHanging(parts, x, z, y) { // chậu lá treo trần
  const m = dcMats(), p = dcAt(parts, x, 0, z);
  for (let k = 0; k < 3; k++) dcRod(p, m.iron, [0, ROOM.H - .01, 0], [Math.cos(k * TAU / 3) * .135, y + .11, Math.sin(k * TAU / 3) * .135], .0035);
  p(m.terra, dcLathe([[.001, 0], [.09, .012], [.142, .07], [.148, .115], [.132, .115], [.12, .07]]), 0, y);
  dcLeaves(p, 24, .13, y + .1);
  for (let k = 0; k < 7; k++) for (let j = 0, a = k * TAU / 7 + .3; j < 5; j++) p(heartMat, dcLeaf(), Math.cos(a) * (.14 + j * .012), y + .1 - j * .065, Math.sin(a) * (.14 + j * .012), 1.25, Math.PI / 2 - a);
}
function dcPotting(r, parts, z) { // bàn trồng cây sát tường trái
  const m = dcMats(), x = -ROOM.W / 2 + .27, p = dcAt(parts, x, 0, z, Math.PI / 2); // trục x riêng chạy dọc tường
  p(m.oak, ntBox(2.4, .045, .46), 0, .78);
  p(m.oak, ntBox(2.3, .03, .42), 0, .26);
  for (const [lx, lz] of [[-1.14, -.18], [1.14, -.18], [-1.14, .18], [1.14, .18]]) p(m.walnut, ntBox(.055, .76, .055), lx, .38, lz);
  for (const [lx, s] of [[-.95, 1.3], [-.55, 1], [-.18, 1.55], [.25, 1.1], [.6, 1.35]]) dcPot(p, lx, .803, 0, s);
  for (const lx of [-.8, -.4, .2, .7]) p(m.terra, dcCyl(.085, .062, .14, 16), lx, .345, 0);
  p(m.green, dcCyl(.085, .09, .17, 20), .98, .888, 0); // bình tưới
  p(m.green, new T.TorusGeometry(.07, .012, 8, 20, Math.PI), .98, .97, 0);
  dcRod(p, m.green, [.92, .88, .03], [.82, .99, .12], .016);
  dcShadow(parts, x, z, .62, 2.6);
  roomBlock(r, x, z, .25, 1.22);
}
function dcGift(parts, x, y, z, s, mat, tie, ry = 0) {
  const p = dcAt(parts, x, y, z, ry);
  p(mat, ntBox(s, s * .8, s), 0, s * .4);
  p(tie, ntBox(s + .006, s * .8 + .006, s * .15), 0, s * .4);
  p(tie, ntBox(s * .15, s * .8 + .009, s + .006), 0, s * .4);
  for (const k of [-1, 1]) p(tie, new T.TorusGeometry(s * .13, s * .035, 8, 16).scale(1, .65, 1), k * s * .12, s * .87, 0, 0, 0, k * .5);
}
function dcBunting(parts, y) { // dây cờ tam giác trên tường sau
  const m = dcMats(), p = dcAt(parts, 0, y, -ROOM.D / 2 + .012), cols = [m.pink, m.amber, m.green, m.blue, m.rust];
  const flag = new T.ShapeGeometry(new T.Shape([new T.Vector2(-.085, 0), new T.Vector2(.085, 0), new T.Vector2(0, -.19)]));
  const at = i => [-4.6 + 9.2 * i / 40, -.12 * Math.sin((i % 10) / 10 * Math.PI), 0];
  for (let i = 0; i < 40; i++) { const [x, sag] = at(i + .5); p(cols[i % 5], flag, x, sag - .004); dcRod(p, m.walnut, at(i), at(i + 1), .004); }
}
const dcScrollArt = () => ntMat('dcScroll', () => std({ roughness: .9, map: canvasTex(256, 512, g => {
  g.fillStyle = '#efe6cf'; g.fillRect(0, 0, 256, 512);
  for (const [x, w, c] of [[80, 14, '#3c5b37'], [146, 9, '#5d7a46']]) for (let y = 500; y > 90; y -= 74) {
    const dx = (500 - y) * .07;
    g.fillStyle = c; g.fillRect(x + dx, y - 70, w, 68); g.fillStyle = '#2b3d27'; g.fillRect(x + dx - 2, y - 4, w + 4, 4);
  }
  g.fillStyle = '#3c5b37';
  for (let i = 0; i < 40; i++) { g.save(); g.translate(56 + ntR() * 130, 50 + ntR() * 270); g.rotate(.4 + ntR() * 1.5); g.beginPath(); g.ellipse(18, 0, 22, 4.5, 0, 0, TAU); g.fill(); g.restore(); }
  g.fillStyle = '#a84222'; g.fillRect(196, 434, 30, 30);
}) }));
function dcTeaHouse(parts) { // xà gỗ, mành tre, đèn lồng, tranh cuộn
  const m = dcMats(), { H, D } = ROOM, p = dcAt(parts, 0, 0, 0);
  for (const z of [-2.7, -1, 1, 2.7]) p(m.beam, ntBox(ROOM.W - .02, .13, .16), 0, H - .065, z);
  for (const x of [-2.2, 2.2]) {
    p(m.oak, dcCyl(.05, .05, 2.06, 12), x, 2.36, -D / 2 + .1, 0, 0, Math.PI / 2);
    for (let i = 0; i < 6; i++) p(m.oak, ntBox(2.02, .022, .006), x, 2.29 - i * .032, -D / 2 + .075);
    dcRod(p, m.iron, [x, H - .13, -1], [x, 2.56, -1], .004);
    p(m.shade, dcBall(.17, 1, 1.12, 1), x, 2.37, -1);
    for (const y of [2.18, 2.56]) p(m.walnut, dcCyl(.075, .075, .028, 20), x, y, -1);
    p(m.rust, dcCyl(.008, .035, .13, 8), x, 2.1, -1);
  }
  p(dcScrollArt(), new T.PlaneGeometry(.56, 1.12), 0, 1.85, -D / 2 + .014);
  for (const y of [1.27, 2.43]) p(m.walnut, dcCyl(.022, .022, .66, 10), 0, y, -D / 2 + .024, 0, 0, Math.PI / 2);
}
function dcWainscot(parts) { // ốp gỗ chân tường, chừa cửa ra vào
  const m = dcMats(), W = ROOM.W / 2, D = ROOM.D / 2;
  for (const [ry, x, z, a, b] of [[0, 0, -D, -W, W], [Math.PI / 2, -W, 0, -D, D], [-Math.PI / 2, W, 0, -D, D], [Math.PI, 0, D, -W, -.72], [Math.PI, 0, D, .72, W]]) {
    const p = dcAt(parts, x, 0, z, ry), len = b - a, n = Math.round(len / .62);
    p(m.oak, ntBox(len, .68, .02), (a + b) / 2, .45, .011);
    p(m.walnut, ntBox(len, .045, .044), (a + b) / 2, .81, .023);
    for (let i = 0; i < n; i++) p(m.walnut, ntBox(len / n - .16, .44, .012), a + (i + .5) * len / n, .46, .026);
  }
}
function dcGlobe(r, parts, x, z) {
  const m = dcMats(), p = dcAt(parts, x, 0, z);
  const earth = ntMat('dcEarth', () => std({ roughness: .45, map: canvasTex(256, 128, g => {
    g.fillStyle = '#5f86a8'; g.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 34; i++) {
      const cx = ntR() * 256, cy = 22 + ntR() * 84;
      g.fillStyle = ['#8a9a5b', '#b49a68', '#7d8f4e'][i % 3]; g.beginPath();
      for (let k = 0; k < 10; k++) { const a = k * TAU / 10, s = (i < 6 ? 17 : 8) * (.5 + ntR()); g.lineTo(cx + Math.cos(a) * s, cy + Math.sin(a) * s * .7); }
      g.fill();
    }
  }) }));
  p(m.walnut, dcCyl(.15, .17, .032, 24), 0, .016);
  p(m.walnut, dcCyl(.02, .028, .58, 10), 0, .32);
  p(earth, dcBall(.18), 0, .82);
  p(m.brass, new T.TorusGeometry(.2, .009, 8, 36), 0, .82, 0, 0, 0, .4);
  dcShadow(parts, x, z, .46, .46);
  roomBlock(r, x, z, .2, .2);
}
function dcHerbs(parts, x0, x1, y) { // bó ngải cứu phơi trên thanh gỗ ở tường sau
  const m = dcMats(), p = dcAt(parts, 0, y, -ROOM.D / 2 + .07);
  p(m.walnut, dcCyl(.016, .016, x1 - x0, 8), (x0 + x1) / 2, 0, 0, 0, 0, Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const x = x0 + (i + .5) * (x1 - x0) / 5;
    p(m.iron, dcCyl(.004, .004, .09, 4), x, -.045);
    for (let k = 0; k < 16; k++) p(m.sage, dcLeaf(), x + (ntR() - .5) * .09, -.08 - ntR() * .2, (ntR() - .5) * .06, 1.4 + ntR() * .35, ntR() * TAU);
  }
}
const dcPool = () => ntMat('dcPool', () => new T.MeshBasicMaterial({ transparent: true, opacity: .3, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending,
  map: canvasTex(64, 64, g => { const gr = g.createRadialGradient(32, 0, 2, 32, 6, 54); gr.addColorStop(0, 'rgba(255,230,185,1)'); gr.addColorStop(1, 'rgba(255,230,185,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }) }));
function dcPicLamp(parts, x, y, z, ry, w) { // đèn rọi trên đầu từng tranh ở phòng tranh
  const m = dcMats(), p = dcAt(parts, x, y, z, ry), top = w * .625 + .06;
  dcRod(p, m.brass, [0, top - .01, .02], [0, top + .042, .095], .007);
  p(m.brass, dcCyl(.018, .018, w * .55, 10), 0, top + .045, .1, 0, 0, Math.PI / 2);
  p(m.glow, ntBox(w * .5, .005, .012), 0, top + .025, .1);
  p(dcPool(), new T.PlaneGeometry(w, w * .75), 0, w * .625 - w * .375, .0395);
}
// mỗi phòng một kiểu bày, tránh chỗ người đứng, lọ trưng và cửa
function dcRoom(r, parts) {
  const m = dcMats(), W = ROOM.W / 2 - .002, D = ROOM.D / 2 - .002, L = -Math.PI / 2;
  const lamp = (x, z) => { dcLamp(parts, x, z); roomBlock(r, x, z, .17, .17); };
  const sill = () => { for (const [z, s] of [[-.68, 1], [0, .8], [.68, .9]]) dcPot(dcAt(parts, 4.925, .895, z), 0, 0, 0, s * .7); };
  ({
    S1() { dcTea(parts, -.55, .68, -3.52, .25); dcVase(parts, .7, .68, -3.55, m.blue); dcClock(parts, 0, 1.75, -D, 0); dcBowl(parts, 0, .8, -.4); dcShelf(parts, W, 1.55, 2.6, L); lamp(-4.5, 3.5); },
    S2() { dcMirror(parts, 0, 1.78, -D, 0); dcShelf(parts, W, 1.55, -2.6, L, true); dcShelf(parts, W, 1.55, 2.2, L); dcCushion(parts, -.4, .79, -.41, 0, m.pink, -.22, .75); dcCushion(parts, .4, .79, -.41, 0, m.cream, -.22, .75); sill(); lamp(-4.5, 3.4); },
    W0() { dcBooks(parts, -.62, .52, -.95, .4, 3); dcTea(parts, -.6, .52, -.25, 1.9); dcShelf(parts, 4.3, 1.6, -D, 0, true); lamp(-3.15, -1.55); },
    W1() { dcDresser(r, parts, 0, -3.72); dcMirror(parts, 0, 1.6, -D, 0); dcVase(parts, -.4, .845, -3.72, m.white); dcBooks(parts, .34, .845, -3.72, -.2, 2); dcTableLamp(parts, 4.7, .7, -3.45); dcShelf(parts, W, 1.55, 2.4, L); },
    W2() { dcClock(parts, W, 2.05, -2.9, L, 1.15); dcClock(parts, W, 1.5, -2.2, L, .75); dcClock(parts, W, 2.1, -1.85, L, .6); dcClock(parts, W, 1.8, 2.4, L); dcClock(parts, W, 1.45, 3.1, L, .65); lamp(-4.5, 3.4); },
    E1() { for (const [x, c, s] of [[-.85, m.terra, 1.2], [-.55, m.cream, 1.45], [.55, m.sage, 1.3], [.85, m.cream, 1]]) dcAt(parts, x, .68, -3.55)(c, dcJar(s)); dcHerbs(parts, -.75, .75, 2.02); dcBowl(parts, -2.6, .8, -1.4); lamp(4.55, 3.55); },
    E2() { dcTea(parts, -.6, .68, -3.55, .2); dcVase(parts, .6, .68, -3.55, m.white); dcShelf(parts, W, 1.55, 2.6, L); dcShelf(parts, W, 1.55, -2.6, L, true); sill(); lamp(-4.5, 3.4); },
    E0() { dcWainscot(parts); dcTeaHouse(parts); dcTea(parts, -2.2, .8, -1.4, .2); dcTea(parts, 2.2, .8, -1.4, 3.4); },
    N0() { dcWainscot(parts); dcBooks(parts, -.52, .52, -1.15, .3, 3); dcBooks(parts, -.45, .52, -.45, -.5, 2); dcGlobe(r, parts, 4.4, 3.55); lamp(-3.15, -1.75); },
    N3() { dcCandles(parts, 0, .52, -1.5); dcShelf(parts, W, 1.6, -2.6, L, true); sill(); lamp(-4.7, -1.6); lamp(4.5, 3.5); },
    S0() { for (const [x, z] of [[-2.6, -2.2], [2.6, -2.2], [-2.6, 1.5], [2.6, 1.5]]) dcHanging(parts, x, z, 2.3); dcPotting(r, parts, -.8); sill(); dcShelf(parts, W, 1.55, -2.4, L); dcShelf(parts, W, 1.55, 2.4, L, true); },
    S3() {
      dcBunting(parts, 2.88);
      for (const [x, y, z, s, a, b, ry] of [[-2.72, .8, -1.45, .26, m.pink, m.rust, .3], [-2.4, .8, -1.25, .17, m.blue, m.cream, -.4], [2.55, .8, -1.45, .24, m.green, m.amber, -.2], [2.8, .8, -1.2, .15, m.amber, m.green, .5],
        [-.75, .68, -3.55, .3, m.cream, m.green, .15], [-.35, .68, -3.52, .2, m.rust, m.cream, -.3], [.55, .68, -3.55, .26, m.blue, m.pink, -.1], [-4.5, 0, 3.45, .48, m.rust, m.amber, .2], [-4.52, .384, 3.47, .3, m.cream, m.green, -.3], [4.48, 0, 3.45, .5, m.green, m.cream, -.15], [4.46, .4, 3.43, .28, m.pink, m.rust, .4]]) dcGift(parts, x, y, z, s, a, b, ry);
      for (const x of [-4.5, 4.48]) { dcShadow(parts, x, 3.45, .7, .7); roomBlock(r, x, 3.45, .26, .26); }
      dcShelf(parts, W, 1.55, 2.3, L);
    },
    N2() { // dải đèn chạy quanh tường
      for (const [ry, x, z, len, c] of [[0, 0, -D, 9.9, '#ff9fb4'], [Math.PI, 0, D, 9.9, '#ff9fb4'], [Math.PI / 2, -W, 0, 7.9, '#8fc4ff'], [L, W, 0, 7.9, '#8fc4ff']]) dcAt(parts, x, 3.04, z, ry)(ntMat('led' + c, () => new T.MeshBasicMaterial({ color: c, toneMapped: false })), ntBox(len, .025, .016), 0, 0, .01);
    },
  }[r.id] || (() => {}))();
}
function dcFrame(parts, w, x, y, z, ry) { // viền gỗ ngoài, giấy bo màu kem và bóng mờ sau tranh
  const h = w * 1.25, p = dcAt(parts, x, y, z, ry);
  p(ART.frame, ntBox(w + .13, h + .13, .03), 0, 0, .015);
  p(dcMats().cream, new T.PlaneGeometry(w + .055, h + .055), 0, 0, .0365);
  p(ntFrameShade(), new T.PlaneGeometry(w + .32, h + .32), 0, -.045, .0012);
}

function buildVisit(id) {
  const r = { id, group: new T.Group(), blocks: [], rigs: [] }, parts = new Map(), all = allProducts();
  ROOM.group.add(r.group);
  for (const [name, x, z, ry] of SETS[id]) {
    const def = CATALOG[name], g = def.make();
    g.position.set(x, def.mount === 'ceiling' ? ROOM.H - .95 : 0, z);
    g.rotation.y = ry;
    r.group.add(g);
    if (def.mount !== 'floor') continue;
    r.blocks.push(footprint(name, x, z, ry));
    if (def.sit) {
      const p = toWorld(x, z), bed = def.sit === 'bed';
      roomUse(r, x, z, { r: bed ? 1.9 : 1.5, y: .6, label: () => bed ? 'Nằm nghỉ' : 'Ngồi', act: () => G.sit(p.x, p.z, ROOM.ang + ry + Math.PI, 1.15) });
    }
  }
  const order = ORDERS.findIndex(o => o.house === id), who = order < 0 ? null : ORDERS[order].who;
  const seat = Object.keys(ROOMS).indexOf(id);
  const own = order >= 0 ? order : 9 + seat * 3;
  const host = townCast()[HOSTS.indexOf(id)]; // chủ phòng (phòng của khách đặt hàng thì không dùng)
  if (id === 'SHOP') {
    dcShop(r, parts); // kệ hai bên: đủ 36 lọ
    W.products.shelf.forEach((item, i) => {
      const side = i < 18 ? -1 : 1, j = i % 18, z = -2.9 + (j % 6) * 1.12 + (side < 0 ? -.2 : 0), y = .525 + Math.floor(j / 6) * .62;
      put(productMesh(item, Math.min(.5, .4 / item.a)), side * 4.7, y, z, -side * Q1, 1, r.group);
      if (j < 6) roomUse(r, side * 4.3, z, { r: .9, y: 1.1, label: () => `Xem ${shortName(item.n)}`, act: () => G.say([0, 1, 2].map(f => W.products.shelf[i + f * 6].n).join(' · '), 6) });
    });
    W.products.order.forEach((item, i) => pedestal(r, parts, item, -2.4 + (i % 5) * 1.2, i < 5 ? -2.6 : -.9, .6));
    resident(r, host, -1.6, 1.4, .5, `${host.v} (phụ tiệm)`, 'Kệ ngoại xếp đó, lọ nào cũng có mặt. Cần gì cứ hỏi.');
    wallArt(r, parts, [45, 46, 47], .72, [1.85], [['back', [-4.05, 0, 4.05]]]); // nằm lọt giữa rèm cửa sổ và đầu kệ tủ
  } else if (id === 'N1') {
    wallArt(r, parts, all.map((_, i) => i), .66, [1.15, 2.2], [
      ['left', [-3.3, -2.45, -1.6, -.75, .1, .95, 1.8, 2.65]], ['front', [-4.4, -3.6, -2.8, -2, -1.2, 1.2, 2, 2.8, 3.6, 4.4]],
      ['right', [-3.5, -2.7, -1.9, 1.9, 2.7, 3.5]], ['back', [-4.55, -.38, .38, 4.55]]]);
    resident(r, host, 2.6, 1.2, -.6, `${host.v} (trông tranh)`, 'Đủ bốn mươi lăm bức, bạn ngắm thử từng bức nhé.');
  } else {
    wallArt(r, parts, Array.from({ length: 9 }, (_, i) => (own + i) % 45), .72, [1.85], [['left', [-2.4, -.8, .8, 2.4]], ['front', [-3.6, -2.2, 2.2, 3.6]], id === 'N0' || id === 'W0' ? ['left', [3.5]] : ['back', [-4.3]]]); // N0, W0: hai góc tường sau đã có đồng hồ cây và kệ, bức thứ chín treo tường trái
    if (id === 'N2') {
      DC_ARCADES.forEach((a, k) => arcadeMachine(r, parts, a, k));
      resident(r, host, 3.4, 1.6, -.9, `${host.v} (bạn chơi)`, 'Bốn máy, chơi thoải mái, không tốn đồng nào.');
    } else {
      resident(r, order >= 0 ? all.find(p => p.n === ORDERS[order].self) : host, -2.4, 1.6, .7, who, order >= 0 ? ORDERS[order].hello : HELLO[seat % HELLO.length]);
      for (const [j, [x, z]] of [[-3.5, .9], [2.6, 2.6], [3.9, .6]].entries()) pedestal(r, parts, all[(own + j * 5 + 1) % 45], x, z);
      if (id === 'E2' || id === 'S3') for (let j = 0; j < 4; j++) pedestal(r, parts, all[(j * 7 + 2) % 45], -2.6 + j * 1.3, -2.5);
    }
  }
  dcRoom(r, parts);
  // khung chắn máy quay: từng món, từng chai, từng khối dựng sẵn (trừ phần cao của kệ tiệm, phần đó tự ẩn khi máy quay tới)
  r.group.updateMatrixWorld(true);
  r.solids = r.group.children.filter(o => !o.userData.hides).map(o => new T.Box3().setFromObject(o))
    .concat([...parts.values()].flat().map(g => (g.computeBoundingBox(), g.boundingBox.clone().applyMatrix4(r.group.matrixWorld))));
  addMerged(parts, r.group, false);
  r.group.updateMatrixWorld(true);
  r.rigs.forEach(rig => pose(rig, 0, 0, ''));
  ANIM.push(t => { if (VISIT.id === r.id) r.rigs.forEach((rig, i) => rig.body.position.y = Math.abs(Math.sin(t * 2 + i)) * .012); });
  return r;
}

function enterVisit(id) {
  navStop();
  const r = VISIT.rooms[id] || (VISIT.rooms[id] = buildVisit(id));
  G.zone = 'visit';
  VISIT.id = id;
  PLACED.forEach(p => p.group.visible = false); // cất tạm đồ nhà mình, phòng dùng chung khung
  for (const other of Object.values(VISIT.rooms)) other.group.visible = other === r;
  Object.assign(shadowZone, { x: ROOM.x, z: ROOM.z, half: 9 });
  aimSun();
  const p = toWorld(0, ROOM.D / 2 - 1.6);
  G.teleport(p.x, p.z, ROOM.ang);
  points[0].position.set(ROOM.x, 2.35, ROOM.z);
  points[0].intensity = skyKey === 'dusk' ? 1.4 : .6;
  ROOM.group.visible = true;
  ntApply(NT_ROOMS[id]);
  ntFill();
  renderer.shadowMap.needsUpdate = true;
  G.sfx('door');
  G.say(ROOMS[id].name, 2);
}
function leaveVisit() {
  const { out, yaw } = ROOMS[VISIT.id];
  VISIT.rooms[VISIT.id].group.visible = false;
  VISIT.id = null;
  PLACED.forEach(p => p.group.visible = true);
  G.zone = 'town';
  Object.assign(shadowZone, { x: 0, z: -16, half: 44 });
  aimSun();
  G.teleport(out.x, out.z, yaw); // bước hẳn ra đường, quay lưng vào nhà
  if (blockedAt(PLAYER.x, PLAYER.z)) unstick();
  homeLights();
  renderer.shadowMap.needsUpdate = true;
  G.sfx('door');
}
function leaveRoom() {
  if (G.zone === 'home') leaveHome();
  else if (G.zone === 'visit') leaveVisit();
}
function visitBlocked(x, z) {
  const p = toLocal(x, z);
  if (Math.abs(p.x) > ROOM.W / 2 - RADIUS || Math.abs(p.z) > ROOM.D / 2 - RADIUS) return true;
  return VISIT.rooms[VISIT.id].blocks.some(b => p.x > b.x0 - RADIUS && p.x < b.x1 + RADIUS && p.z > b.z0 - RADIUS && p.z < b.z1 + RADIUS);
}

// Trong nhà chỉ vẽ nội thất: đồ ngoài phố (x < 150) sang lớp 1 rồi máy quay tắt lớp đó, bớt cả nghìn lệnh vẽ và bóng.
// Đồ đi theo người chơi giữ nguyên lớp. Phân loại lại mỗi lần vào nhà vì phố có thể mọc thêm đồ.
let indoorView = false;
function splitLayers() {
  const keep = new Set([PEOPLE.me.g, PEOPLE.buddy.g, PEOPLE.scooter, PEOPLE.inst, marker, NAV.dots]);
  const box3 = new T.Box3(), part = new T.Box3(), m = new T.Matrix4();
  scene.updateMatrixWorld();
  (function walk(o) {
    if (keep.has(o)) return;
    if (o.isSprite) o.layers.set(o.matrixWorld.elements[12] < 150 ? 1 : 0);
    else if (o.isMesh || o.isPoints || o.isLine) {
      const g = o.geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      if (o.isInstancedMesh) {
        box3.makeEmpty();
        for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); box3.union(part.copy(g.boundingBox).applyMatrix4(m.premultiply(o.matrixWorld))); }
      } else box3.copy(g.boundingBox).applyMatrix4(o.matrixWorld);
      o.layers.set(box3.max.x < 150 ? 1 : 0);
    }
    o.children.forEach(walk);
  })(scene);
}
function cullOutdoors() {
  const inside = G.zone === 'home' || G.zone === 'visit';
  if (inside === indoorView) return;
  indoorView = inside;
  if (inside) { splitLayers(); camera.layers.disable(1); } else camera.layers.enable(1);
}

function buildIndoor() {
  camera.layers.enable(1);
  ANIM.push(cullOutdoors);
  buildStreetArt();
  const door = toWorld(0, ROOM.D / 2 - .15);
  interact({ zone: 'visit', x: door.x, z: door.z, r: 1.6, label: () => 'Ra ngoài', act: () => G.fade(leaveVisit) });
  const post_ = flat('#5a3f2c');
  for (const [id, info] of Object.entries(ROOMS)) {
    const h = HOUSES[info.back || id];
    if (id === 'SHOP') h.doorX = 0; // cửa lớn ở giữa, hai cửa bên bị kệ chắn
    const at = d => info.back ? h.world(h.backX, -h.depth - d) : h.world(h.doorX, d);
    Object.assign(info, { door: at(.75), out: at(2.4), yaw: info.back ? h.ry : h.ry + Math.PI });
    if (!info.back) h.door = info.door;
    const mine = () => G.s.stage === 'deliver' && cur().house === id;
    interact({ x: info.door.x, z: info.door.z, r: 1.5, y: 1.4, label: () => mine() ? null : `Vào ${info.name}`, act: () => G.fade(() => enterVisit(id)) });
    if (!info.sign) continue;
    const face = at(.3);
    signMesh(1.7, .42, [[info.sign, 190]], { bg: '#437742', fg: '#fff6dc', border: '#FDBF68' }, face.x, 3.05, face.z, info.back ? h.ry + Math.PI : h.ry);
  }
}
