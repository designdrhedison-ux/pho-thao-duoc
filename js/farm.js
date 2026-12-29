'use strict';
// Ngoài phố: cây cỏ, vườn thảo dược, nông trại riêng.

const HERBS = {
  aloe: { name: 'Nha đam', color: '#6ea060' },
  mint: { name: 'Bạc hà', color: '#3fae55' },
  orange: { name: 'Cam', color: '#f28c18' },
  heartleaf: { name: 'Diếp cá', color: '#4e8a3a' },
  mugwort: { name: 'Ngải cứu', color: '#8fae98' },
  centella: { name: 'Rau má', color: '#7cbd4c' },
  lavender: { name: 'Oải hương', color: '#8a6cc8' },
};
const GROW_SECONDS = 25, REGROW_SECONDS = 25;

/* ---------- vân lá, đất, vỏ cây ---------- */
const rand = s => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
function dualTex(w, h, bg, draw) { // màu và mặt nạ trong suốt tách riêng để mép lá không bị viền đen
  const map = canvasTex(w, h, g => { g.fillStyle = bg; g.fillRect(0, 0, w, h); draw(g, false); });
  const alphaMap = canvasTex(w, h, g => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); draw(g, true); });
  alphaMap.encoding = T.LinearEncoding;
  return { map, alphaMap };
}
const cardMat = (tex, o) => std(Object.assign({ map: tex.map, alphaMap: tex.alphaMap, alphaTest: .45, side: T.DoubleSide, roughness: .9, emissive: 0x0a1406 }, o));

const soilTex = canvasTex(256, 256, g => {
  const r = rand(11);
  g.fillStyle = '#5f4129'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) { // mảng đất ẩm khô loang lổ
    const x = r() * 256, y = r() * 256, R = 8 + r() * 26, gr = g.createRadialGradient(x, y, 0, x, y, R);
    gr.addColorStop(0, r() < .5 ? 'rgba(35,20,8,.35)' : 'rgba(150,110,70,.24)'); gr.addColorStop(1, 'rgba(95,65,41,0)');
    g.fillStyle = gr; g.fillRect(x - R, y - R, R * 2, R * 2);
  }
  for (let i = 0; i < 3400; i++) { // viên đất nhỏ: bóng ở dưới, mặt sáng ở trên
    const x = r() * 256, y = r() * 256, size = .5 + r() * r() * 2.6, turn = r() * 3;
    g.fillStyle = 'rgba(25,14,6,.45)'; g.beginPath(); g.ellipse(x + size * .35, y + size * .45, size, size * .8, turn, 0, TAU); g.fill();
    g.fillStyle = `hsl(${22 + r() * 14},${26 + r() * 20}%,${17 + r() * 16}%)`; g.beginPath(); g.ellipse(x, y, size, size * (.55 + r() * .4), turn, 0, TAU); g.fill();
  }
  for (let k = 0, h = 256 / 6; k < 6; k++) { // luống: rãnh tối, sống luống sáng, chuyển mềm
    const gr = g.createLinearGradient(0, k * h, 0, (k + 1) * h);
    for (const [at, c] of [[0, 'rgba(16,8,3,.62)'], [.3, 'rgba(16,8,3,0)'], [.55, 'rgba(255,215,160,.12)'], [.78, 'rgba(16,8,3,0)'], [1, 'rgba(16,8,3,.62)']]) gr.addColorStop(at, c);
    g.fillStyle = gr; g.fillRect(0, k * h, 256, h + 1);
  }
}, true);
const barkTex = canvasTex(128, 256, g => {
  const r = rand(23);
  g.fillStyle = '#6a513c'; g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 700; i++) {
    g.fillStyle = r() < .5 ? 'rgba(35,22,12,.45)' : 'rgba(190,165,130,.28)';
    g.fillRect(r() * 128, r() * 256, 1 + r() * 3, 8 + r() * 30);
  }
}, true);

/* ---------- vẽ hàng loạt, chia ô để máy bỏ qua phần khuất ---------- */
function instances(geo, mat, list, cast = true, receive = true) { // list: [{m: Matrix4, c?: Color}]
  const chunks = new Map();
  for (const it of list) {
    const k = Math.floor(it.m.elements[12] / 48) + ',' + Math.floor(it.m.elements[14] / 48); // ô to hơn, ít lần vẽ hơn
    if (!chunks.has(k)) chunks.set(k, []);
    chunks.get(k).push(it);
  }
  geo.computeBoundingSphere();
  const reach0 = geo.boundingSphere.center.length() + geo.boundingSphere.radius;
  for (const items of chunks.values()) {
    const g = new T.BufferGeometry();
    g.index = geo.index;
    g.attributes = geo.attributes;
    const m = new T.InstancedMesh(g, mat, items.length), bb = new T.Box3();
    let reach = 0;
    items.forEach((it, i) => {
      m.setMatrixAt(i, it.m);
      if (it.c) m.setColorAt(i, it.c);
      bb.expandByPoint(new V3().setFromMatrixPosition(it.m));
      reach = Math.max(reach, reach0 * it.m.getMaxScaleOnAxis());
    });
    g.boundingSphere = bb.getBoundingSphere(new T.Sphere());
    g.boundingSphere.radius += reach;
    m.castShadow = cast;
    m.receiveShadow = receive;
    scene.add(m);
  }
}

/* ---------- cây từ mô hình chụp thật ---------- */
const parts = {};
function variantParts(name, key) { // một biến thể, bỏ vị trí bày hàng trong file
  if (!parts[name + key]) {
    const node = MODELS[name].children.find(c => c.name.includes(key));
    const m = new M4().compose(new V3(), node.quaternion, node.scale), out = [];
    node.traverse(o => o.isMesh && out.push({ geo: o.geometry.clone().applyMatrix4(m), mat: o.material }));
    parts[name + key] = out;
  }
  return parts[name + key];
}
const tinted = {};
function tint(mat, color) {
  const k = mat.uuid + color;
  if (!tinted[k]) { tinted[k] = mat.clone(); tinted[k].color.set(color); }
  return tinted[k];
}
// dừa cạn và cúc ở bồn, sân nhà: vài thẻ hoa lá từ ảnh quét, nhẹ hơn mô hình hàng nghìn tam giác mỗi khóm
const SPRIG_CELL = { periwinkle_plant: 14, flower_ursinia: 13 }, sprigGeo = {};
function sprig(name, key, x, z, s, ry, color, parent) {
  const cell = SPRIG_CELL[name];
  if (cell && !sprigGeo[name]) {
    const b = floraBuf(), r = rand(cell);
    floraTuft(b, r, cell, 0, 0, 5, .13, .55);
    floraTuft(b, r, 0, 0, 0, 4, .1, .9);
    sprigGeo[name] = [{ geo: floraGeo(b), mat: floraMat() }];
  }
  for (const p of sprigGeo[name] || variantParts(name, key)) {
    const m = mesh(p.geo, color ? tint(p.mat, color) : p.mat, x, 0, z, parent);
    m.scale.setScalar(s);
    m.rotation.y = ry;
    if (cell) m.receiveShadow = false;
  }
}

/* ---------- tán lá ghép từ ảnh chụp lá thật ---------- */
// Một ảnh ghép 4×4 ô (cành lá, tàu lá, khóm hoa, vỏ cây) cắt từ ảnh quét, dùng chung cho mọi cây cỏ ngoài phố.
const FLORA = { time: { value: 0 }, UP: new V3(0, 1, 0), XA: new V3(1, 0, 0) };
const floraCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const floraCtx = c => c.getContext('2d', { willReadFrequently: true });
function floraCut(slug, [x, y, w, h], turn = 0, tintColor) { // một chiếc lá / bông hoa, xoay cho ngọn lên trên
  let photo;
  MODELS[slug].traverse(o => { if (o.isMesh && o.material.alphaMap && !photo) photo = o.material; });
  const img = photo.map.image, mask = photo.alphaMap.image, k = img.width / 1024, m = mask.width / 1024; // bản điện thoại ảnh nhỏ một nửa
  const f = Math.min(1, 192 / Math.max(w, h)), sw = Math.round(w * f), sh = Math.round(h * f);
  const c = floraCanvas(sw, sh), g = floraCtx(c), mg = floraCtx(floraCanvas(sw, sh));
  g.drawImage(img, x * k, y * k, w * k, h * k, 0, 0, sw, sh);
  mg.drawImage(mask, x * m, y * m, w * m, h * m, 0, 0, sw, sh);
  const d = g.getImageData(0, 0, sw, sh), a = mg.getImageData(0, 0, sw, sh).data;
  for (let i = 0; i < a.length; i += 4) d.data[i + 3] = a[i];
  g.putImageData(d, 0, 0);
  const rad = turn * Math.PI / 180, cs = Math.abs(Math.cos(rad)), sn = Math.abs(Math.sin(rad));
  const rot = floraCanvas(Math.ceil(sw * cs + sh * sn), Math.ceil(sw * sn + sh * cs)), rg = floraCtx(rot);
  rg.translate(rot.width / 2, rot.height / 2); rg.rotate(rad); rg.drawImage(c, -sw / 2, -sh / 2);
  const r = rg.getImageData(0, 0, rot.width, rot.height).data; // cắt sát phần có lá
  let x0 = rot.width, y0 = rot.height, x1 = 0, y1 = 0;
  for (let j = 0; j < rot.height; j++) for (let i = 0; i < rot.width; i++) if (r[(j * rot.width + i) * 4 + 3] > 96) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); }
  const out = floraCanvas(Math.max(1, x1 - x0 + 1), Math.max(1, y1 - y0 + 1));
  out.getContext('2d').drawImage(rot, -x0, -y0);
  return floraSprite(out, tintColor);
}
function floraSprite(src, tintColor) { // nhuộm (nếu cần) và kèm mặt nạ trắng
  const layer = (color, mode) => {
    const c = floraCanvas(src.width, src.height), g = c.getContext('2d');
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = mode; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
    if (mode === 'multiply') { g.globalCompositeOperation = 'destination-in'; g.drawImage(src, 0, 0); }
    return c;
  };
  const s = tintColor ? layer(tintColor, 'multiply') : src;
  s.mask = layer('#fff', 'source-in');
  return s;
}
function floraPen(g, a, ox, oy) { // vẽ cùng lúc vào ảnh màu và mặt nạ, trong một ô 256
  const both = fn => {
    for (const [c, mask] of [[g, false], [a, true]]) {
      c.save(); c.translate(ox, oy); c.beginPath(); c.rect(3, 3, 250, 250); c.clip();
      fn(c, mask); c.restore();
    }
  };
  return {
    both,
    leaf(s, x, y, len, angle = 0, squeeze = 1) { // cuống ở (x, y), ngọn hướng lên rồi xoay angle
      const w = len * s.width / s.height * squeeze;
      both((c, mask) => { c.translate(x, y); c.rotate(angle); c.drawImage(mask ? s.mask : s, -w / 2, -len, w, len); });
    },
    flower(s, x, y, size, angle = 0) {
      both((c, mask) => { c.translate(x, y); c.rotate(angle); c.drawImage(mask ? s.mask : s, -size / 2, -size / 2, size, size * s.height / s.width); });
    },
    line(pts, width, color) {
      both((c, mask) => {
        c.strokeStyle = mask ? '#fff' : color; c.lineWidth = width; c.lineCap = 'round';
        c.beginPath(); c.moveTo(...pts[0]); for (const p of pts.slice(1)) c.lineTo(...p); c.stroke();
      });
    },
  };
}
function floraSprig(pen, r, leaves, n, len) { // một cành: cuống từ đáy ô, lá so le hai bên, một lá ở ngọn
  const sway = (r() - .5) * 40, at = t => [128 + sway * t * t, 244 - 188 * t];
  pen.line([at(0), at(.5), at(.95)], 4, '#5b4a2c');
  for (let i = 0; i < n; i++) {
    const t = .1 + .84 * i / n, [x, y] = at(t), side = i % 2 ? 1 : -1;
    pen.leaf(leaves[Math.floor(r() * leaves.length)], x, y, len * (.75 + r() * .4) * (1 - t * .2), side * (1.05 + (r() - .5) * .6) * (1 - t * .35));
  }
  pen.leaf(leaves[0], ...at(.92), len * .72, (r() - .5) * .3);
}
function floraMips(color, alpha) { // thu nhỏ từng cấp mà vẫn giữ độ phủ của lá, nhìn xa không bị thưa dần
  const cut = .45 * 255, maps = [color], masks = [alpha];
  const read = c => floraCtx(c).getImageData(0, 0, c.width, c.height);
  const each = (i, size, fn) => { const cs = size / 4, ox = (i % 4) * cs, oy = (i >> 2) * cs; for (let y = oy; y < oy + cs; y++) for (let x = ox; x < ox + cs; x++) fn((y * size + x) * 4); };
  const full = read(alpha).data;
  const want = Array.from({ length: 16 }, (_, i) => { let n = 0; each(i, 1024, j => { if (full[j] >= cut) n++; }); return n / 65536; });
  let rawC = color, rawA = alpha;
  for (let size = 512; size >= 1; size >>= 1) {
    const c = floraCanvas(size, size), a = floraCanvas(size, size);
    floraCtx(c).drawImage(rawC, 0, 0, size, size);
    floraCtx(a).drawImage(rawA, 0, 0, size, size);
    rawC = c; rawA = a;
    maps.push(c);
    if (size < 16) { masks.push(a); continue; }
    const d = read(a);
    want.forEach((part, i) => {
      const hist = new Array(256).fill(0), need = part * size * size / 16;
      each(i, size, j => hist[d.data[j]]++);
      let t = 255, n = hist[255];
      while (t > 1 && n < need) n += hist[--t];
      const k = clamp(cut / t, 1, 4);
      each(i, size, j => { d.data[j] = d.data[j + 1] = d.data[j + 2] = Math.min(255, d.data[j] * k); });
    });
    const out = floraCanvas(size, size);
    floraCtx(out).putImageData(d, 0, 0);
    masks.push(out);
  }
  return { maps, masks };
}
function floraAtlas() {
  if (FLORA.atlas) return FLORA.atlas;
  const color = floraCanvas(1024, 1024), alpha = floraCanvas(1024, 1024), g = floraCtx(color), a = floraCtx(alpha), r = rand(131);
  a.fillStyle = '#000'; a.fillRect(0, 0, 1024, 1024);
  // nền mỗi ô là màu lá trung bình để mép lá không bị viền tối khi thu nhỏ
  ['#4a7a2a', '#5a7f2a', '#3b5e22', '#7a9a3a', '#4f7d2c', '#3d6a24', '#6a6c2c', '#56703c', '#5b8a2e', '#4c8a30', '#4f7a30', '#7a8f6a', '#5d8030', '#5d8030', '#5d8030', '#6a533e']
    .forEach((c, i) => { g.fillStyle = c; g.fillRect((i % 4) * 256, (i >> 2) * 256, 256, 256); });
  const cell = i => floraPen(g, a, (i % 4) * 256, (i >> 2) * 256);
  const P = 'periwinkle_plant', broad = [floraCut(P, [324, 819, 300, 174], -60), floraCut(P, [619, 816, 278, 178], -58)];
  const yellow = floraCut(P, [760, 148, 224, 118], -90);
  const small = [floraCut(P, [562, 675, 201, 102], -80, '#a8c878'), floraCut(P, [149, 231, 108, 190], -30, '#b0d080'), floraCut(P, [600, 68, 169, 79], -100, '#c0d890')];
  const long = [[175, 310, 139, 586], [533, 298, 160, 632], [698, 419, 117, 423], [850, 489, 115, 353]].map(q => floraCut('shrub_02', q));
  const fronds = [[90, 114, 151, 858], [731, 111, 126, 913], [320, 25, 147, 757]].map(q => floraCut('fern_02', q));
  const nettle = [floraCut('nettle_plant', [19, 70, 202, 186], 90), floraCut('nettle_plant', [12, 302, 267, 215], 90), floraCut('nettle_plant', [384, 640, 198, 244])];
  const feather = [floraCut('flower_ursinia', [25, 873, 276, 151], -90, '#d8e4c8'), floraCut('flower_ursinia', [601, 26, 275, 140], -90, '#d8e4c8')];
  const blossom = [floraCut(P, [295, 252, 244, 248]), floraCut(P, [815, 613, 175, 178])];
  const red = blossom.map(s => floraSprite(s, '#ff5026')), purple = blossom.map(s => floraSprite(s, '#b684ff'));
  const daisy = [floraCut('dandelion_01', [591, 22, 215, 240]), floraCut('dandelion_01', [825, 19, 199, 231])];
  const marigold = [floraCut('flower_ursinia', [484, 232, 312, 266])];
  let pen = cell(0); floraSprig(pen, r, broad, 17, 84);
  pen = cell(1); floraSprig(pen, r, [...broad, ...broad, yellow], 16, 82);
  pen = cell(2); // lá xoài dài rủ quanh đầu cành
  pen.line([[128, 250], [124, 170], [128, 100]], 5, '#5b4a2c');
  for (let i = 0; i < 18; i++) pen.leaf(long[i % 4], 128 + (r() - .5) * 34, 92 + r() * 50, 92 + r() * 30, (i / 17 - .5) * 5.2 + (r() - .5) * .3);
  pen = cell(3); // cành tre
  for (const s of [-1, 1]) {
    pen.line([[128, 252], [128 + s * 36, 158], [128 + s * 74, 62]], 3, '#8a9a48');
    for (let i = 0; i < 9; i++) {
      const u = i / 8, x = u < .5 ? 128 + s * 72 * u : 128 + s * (36 + 76 * (u - .5)), y = u < .5 ? 252 - 188 * u : 158 - 192 * (u - .5);
      pen.leaf(long[i % 4], x, y, 66 + r() * 34, (i % 2 ? 1 : -1) * (1.3 + r() * 1.1), .6);
    }
  }
  pen = cell(4); // lá kép lông chim (phượng)
  for (let i = 0; i < 7; i++) pen.leaf(fronds[i % 3], 128, 250, 236 - Math.abs(i - 3) * 36 + r() * 8, (i - 3) * .42 + (r() - .5) * .15, 1.6);
  pen = cell(5); // lá cam nhỏ, dày
  for (const [x1, y1] of [[44, 62], [128, 22], [212, 68], [84, 30], [176, 34]]) {
    pen.line([[128, 252], [x1, y1]], 3, '#5b5a2c');
    for (let i = 0; i < 10; i++) {
      const t = .18 + .8 * i / 10;
      pen.leaf(small[i % 3], 128 + (x1 - 128) * t, 252 + (y1 - 252) * t, 40 + r() * 16, (i % 2 ? 1 : -1) * (.5 + r() * .8) + Math.atan2(x1 - 128, 252 - y1), 1.35); // lá cam bầu hơn
    }
  }
  pen = cell(6); // phượng nở đỏ
  for (let i = 0; i < 5; i++) pen.leaf(fronds[i % 3], 128, 250, 204 - Math.abs(i - 2) * 36, (i - 2) * .55, 1.5);
  for (const [cx, cy] of [[78, 96], [146, 56], [188, 128], [108, 154], [134, 108]]) for (let i = 0; i < 11; i++) pen.flower(red[i % 2], cx + (r() - .5) * 54, cy + (r() - .5) * 46, 26 + r() * 15, r() * TAU);
  pen = cell(7); // bằng lăng: chùm hoa tím ở ngọn cành
  floraSprig(pen, r, broad, 11, 74);
  for (let i = 0; i < 34; i++) { const t = i / 34; pen.flower(purple[i % 2], 128 + (r() - .5) * 130 * (1 - t * .7), 136 - t * 108 + (r() - .5) * 30, 28 + r() * 16, r() * TAU); }
  pen = cell(8); // tàu cau: sống lá giữa, lá chét xếp hai bên
  pen.line([[128, 254], [128, 8]], 6, '#8a9a3c');
  for (let i = 0; i < 46; i++) {
    const t = i / 46;
    pen.leaf(long[i % 4], 128, 250 - 232 * t, (132 - 62 * t) * (t < .08 ? .55 : 1), (i % 2 ? 1 : -1) * (.95 - t * .55) + (r() - .5) * .08, .34);
  }
  cell(9).both((c, mask) => { // tàu chuối: phiến lớn, gân giữa, mép rách
    c.beginPath(); c.moveTo(128, 252); c.bezierCurveTo(28, 214, 22, 68, 128, 4); c.bezierCurveTo(234, 68, 228, 214, 128, 252);
    c.fillStyle = '#fff';
    if (!mask) {
      const gr = c.createLinearGradient(40, 0, 216, 0);
      gr.addColorStop(0, '#5f9a34'); gr.addColorStop(.5, '#3f7c2a'); gr.addColorStop(1, '#68a83c');
      c.fillStyle = gr;
    }
    c.fill();
    if (mask) {
      c.fillStyle = '#000';
      for (const [s, y] of [[-1, 72], [1, 112], [-1, 152], [1, 178], [1, 58]]) { c.beginPath(); c.moveTo(128 + s * 125, y - 30); c.lineTo(128 + s * 24, y + 8); c.lineTo(128 + s * 125, y - 20); c.fill(); }
      return;
    }
    c.clip(); c.lineWidth = 2;
    for (let y = 30; y < 256; y += 7) for (const s of [-1, 1]) {
      c.strokeStyle = y % 14 ? 'rgba(196,224,124,.34)' : 'rgba(20,60,10,.24)';
      c.beginPath(); c.moveTo(128, y); c.quadraticCurveTo(128 + s * 55, y - 14, 128 + s * 112, y - 44); c.stroke();
    }
    c.strokeStyle = '#c3d58a'; c.lineWidth = 7; c.beginPath(); c.moveTo(128, 254); c.lineTo(128, 10); c.stroke();
  });
  pen = cell(10); // lá tầm ma, bạc hà
  for (let i = 0; i < 20; i++) pen.leaf(nettle[i % 3], 128 + (r() - .5) * 100, 252 - (i % 3) * 42 - r() * 20, 78 + r() * 40, (r() - .5) * 2);
  pen = cell(11); // ngải cứu
  for (let i = 0; i < 18; i++) pen.leaf(feather[i % 2], 128 + (r() - .5) * 70, 252 - r() * 70, 128 + r() * 52, (r() - .5) * 2.1);
  [[12, daisy], [13, marigold], [14, blossom]].forEach(([i, heads]) => { // khóm hoa nhìn ngang: lá thấp, cuống và hoa ở ngọn
    const p = cell(i);
    for (let k = 0; k < 16; k++) p.leaf(i === 13 ? feather[k % 2] : small[k % 3], 128 + (r() - .5) * 150, 254, 50 + r() * 62, (r() - .5) * 1.7);
    for (let k = 0; k < 11; k++) {
      const x = 40 + r() * 176, y = 42 + r() * 120;
      p.line([[128 + (x - 128) * .2, 252], [(128 + x) / 2 + (r() - .5) * 22, (252 + y) / 2], [x, y]], 3, '#5a7a2a');
      p.flower(heads[k % heads.length], x, y, 42 + r() * 22, r() - .5);
    }
  });
  g.save(); g.translate(768, 768); g.beginPath(); g.rect(0, 0, 256, 256); g.clip(); // vỏ cây
  for (let i = 0; i < 560; i++) {
    const x = r() * 256, y = r() * 270 - 30;
    g.strokeStyle = r() < .55 ? 'rgba(42,28,16,.55)' : 'rgba(200,180,150,.36)'; g.lineWidth = 1.5 + r() * 4;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 10, y + 14 + r() * 40); g.stroke();
  }
  g.restore();
  a.fillStyle = '#fff'; a.fillRect(768, 768, 256, 256);
  // chùm lá tròn cho những tán cây dựng bằng thẻ đơn (home.js dùng LEAVES.green)
  const clump = dualTex(256, 256, '#4a7a2a', (cg, mask) => {
    const rc = rand(71);
    for (let i = 0; i < 46; i++) {
      const s = broad[i % 2], ang = rc() * TAU, d = Math.sqrt(rc()) * 56, len = 52 + rc() * 22;
      cg.save(); cg.translate(128 + Math.cos(ang) * d, 128 + Math.sin(ang) * d); cg.rotate(ang + Math.PI / 2);
      cg.drawImage(mask ? s.mask : s, -len * s.width / s.height / 2, -len, len * s.width / s.height, len); cg.restore();
    }
  });
  const { maps, masks } = floraMips(color, alpha);
  const map = new T.CanvasTexture(maps[0]), mask = new T.CanvasTexture(masks[0]);
  map.encoding = T.sRGBEncoding;
  Object.assign(map, { mipmaps: maps, generateMipmaps: false, anisotropy: MAXANI });
  Object.assign(mask, { mipmaps: masks, generateMipmaps: false, anisotropy: MAXANI });
  return (FLORA.atlas = { map, mask, clump, color, alpha });
}
// lá thật hai mặt: cùng nhận sáng theo pháp tuyến đỉnh, có ánh sáng xuyên lá và đung đưa trong gió
function floraMat() {
  if (FLORA.mat) return FLORA.mat;
  const atlas = floraAtlas();
  const m = std({ map: atlas.map, alphaMap: atlas.mask, alphaTest: .45, side: T.DoubleSide, roughness: .74, envMapIntensity: .6, vertexColors: true, emissive: new T.Color(.07, .08, .045), emissiveMap: atlas.map });
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = FLORA.time;
    sh.vertexShader = 'uniform float uTime;\nattribute float sway;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 wp = instanceMatrix[3].xyz;
      #else
        vec3 wp = modelMatrix[3].xyz;
      #endif
      float ph = wp.x * .37 + wp.z * .53 + position.x * 1.7 + position.z * 1.3;
      transformed.x += (sin(uTime * 1.6 + ph) + .4 * sin(uTime * 3.7 + ph * 2.1)) * sway;
      transformed.z += cos(uTime * 1.2 + ph) * sway * .7;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  ANIM.push(t => { FLORA.time.value = t; });
  return (FLORA.mat = m);
}

/* ---------- dựng cây từ thân, cành và thẻ lá ---------- */
const floraBuf = () => ({ p: [], n: [], u: [], c: [], s: [], i: [] });
function floraVert(b, p, n, uv, c, sway) {
  b.p.push(p.x, p.y, p.z); b.n.push(n.x, n.y, n.z); b.u.push(uv[0], uv[1]); b.c.push(c.r, c.g, c.b); b.s.push(sway);
  return b.p.length / 3 - 1;
}
function floraGeo(b) {
  const g = new T.BufferGeometry();
  g.setIndex(b.i);
  for (const [name, arr, size] of [['position', b.p, 3], ['normal', b.n, 3], ['uv', b.u, 2], ['color', b.c, 3], ['sway', b.s, 1]]) g.setAttribute(name, new T.Float32BufferAttribute(arr, size));
  g.computeBoundingSphere();
  return g;
}
const floraUV = cell => (s, t) => [(cell % 4) / 4 + .004 + s * .242, .75 - (cell >> 2) / 4 + .004 + t * .242];
// thẻ lá gập dọc: cuống ở p, vươn theo d, pháp tuyến bẻ ra ngoài tán để tán lá nhận sáng tròn khối
function floraCard(b, cell, p, d, size, centre, col, roll, plain = false, sway = .03) {
  const side = new V3().crossVectors(d, Math.abs(d.y) > .95 ? FLORA.XA : FLORA.UP).normalize().applyAxisAngle(d, roll);
  const face = new V3().crossVectors(side, d).normalize();
  const uv = floraUV(cell), cols = plain ? [0, 1] : [0, .5, 1], idx = [];
  for (const t of [0, 1]) for (const s of cols) {
    const q = p.clone().addScaledVector(d, size * t).addScaledVector(side, (s - .5) * size).addScaledVector(face, plain ? 0 : (s === .5 ? -.09 : .05) * size);
    const n = q.clone().sub(centre).normalize().add(new V3(0, .4, 0)).normalize();
    idx.push(floraVert(b, q, n, uv(s, t), t ? col : col.clone().multiplyScalar(.8), sway * (.35 + t)));
  }
  const w = cols.length;
  for (let j = 0; j < w - 1; j++) b.i.push(idx[j], idx[j + 1], idx[w + j + 1], idx[j], idx[w + j + 1], idx[w + j]);
}
function floraTube(b, pts, radii, seg, tintColor) { // thân, cành: ống thuôn dần đi qua các điểm
  const uv = floraUV(15), e1 = new V3(), e2 = new V3();
  for (let k = 0; k < pts.length - 1; k++) {
    const a = pts[k], c = pts[k + 1], dir = c.clone().sub(a).normalize(), col = typeof tintColor === 'function' ? tintColor(k) : tintColor;
    e1.crossVectors(dir, Math.abs(dir.y) > .95 ? FLORA.XA : FLORA.UP).normalize();
    e2.crossVectors(dir, e1);
    const ring = (q, radius, v) => Array.from({ length: seg + 1 }, (_, j) => {
      const t = j / seg * TAU, n = e1.clone().multiplyScalar(Math.cos(t)).addScaledVector(e2, Math.sin(t));
      return floraVert(b, q.clone().addScaledVector(n, radius), n, uv(j / seg, v), col, 0);
    });
    const lo = ring(a, radii[k], 0), hi = ring(c, radii[k + 1], 1);
    for (let j = 0; j < seg; j++) b.i.push(lo[j], lo[j + 1], hi[j + 1], lo[j], hi[j + 1], hi[j]);
  }
}
function floraRibbon(b, cell, pts, widths, centre, col, cols = 3) { // tàu lá dài uốn cong: cuống ở dưới ô ảnh, ngọn ở trên
  const uv = floraUV(cell), rows = pts.length, idx = [], dir = new V3(), side = new V3(), face = new V3();
  for (let k = 0; k < rows; k++) {
    const t = k / (rows - 1);
    dir.copy(pts[Math.min(k + 1, rows - 1)]).sub(pts[Math.max(k - 1, 0)]).normalize();
    side.crossVectors(dir, FLORA.UP).normalize(); face.crossVectors(side, dir).normalize();
    for (let j = 0; j < cols; j++) {
      const s = j / (cols - 1), q = pts[k].clone().addScaledVector(side, (s - .5) * widths[k]).addScaledVector(face, cols > 2 && j === 1 ? -.2 * widths[k] : .05 * widths[k]);
      idx.push(floraVert(b, q, q.clone().sub(centre).normalize().add(face).normalize(), uv(s, t), col, .008 + t * t * .06));
    }
  }
  for (let k = 0; k < rows - 1; k++) for (let j = 0; j < cols - 1; j++) {
    const a = idx[k * cols + j], c = idx[(k + 1) * cols + j];
    b.i.push(a, a + 1, c + 1, a, c + 1, c);
  }
}
// thân, tán và ô ảnh lá của từng loài
const floraSpec = {
  bang: { trunk: 2.5, r0: .19, tiers: [[2.8, 2.2], [3.65, 1.7], [4.45, 1.1]], cells: [0, 0, 0, 1], size: .62, per: 5 },
  phuong: { trunk: 2.1, r0: .22, y: 3.75, rx: 2.7, ry: 1.1, cells: [4], bloom: 6, bloomAt: .5, size: .82, clumps: 36, per: 10 },
  banglang: { trunk: 1.9, r0: .15, y: 3.35, rx: 1.65, ry: 1.55, cells: [0, 0, 1], bloom: 7, bloomAt: .5, size: .58, clumps: 32, per: 11 },
  xoai: { trunk: 1.7, r0: .23, y: 3.25, rx: 2.15, ry: 1.75, cells: [2, 2, 0], size: .68, clumps: 40, per: 11 },
  cam: { trunk: 1.15, r0: .11, y: 2.2, rx: 1.4, ry: 1.1, cells: [5], size: .46, clumps: 46, per: 9 },
  camlun: { trunk: 1.15, r0: .11, y: 2.2, rx: 1.4, ry: 1.1, cells: [5], size: .66, clumps: 24, per: 5 },
  pho: { trunk: 2.5, r0: .16, y: 3.85, rx: 1.45, ry: 1.15, cells: [0, 0, 1], bloom: 7, bloomAt: .55, size: .55, clumps: 30, per: 11 }, // bằng lăng phố: tán cao hơn đầu người
};
function floraBroad(b, r, lod, sp, fruit) { // cây tán rộng: thân, cành, các chùm lá
  const rv = (a, c) => a + r() * (c - a);
  const bark = new T.Color(.95, .9, .84), lx = rv(-.2, .2), lz = rv(-.2, .2), top = new V3(lx, sp.trunk, lz), seg = [8, 5, 4][lod];
  floraTube(b, [new V3(0, -.05, 0), new V3(lx * .12, .24, lz * .12), new V3(lx * .55, sp.trunk * .55, lz * .55), top], [sp.r0 * 1.6, sp.r0, sp.r0 * .82, sp.r0 * .72], seg, bark);
  const centre = new V3(lx * 1.4, sp.tiers ? sp.tiers[1][0] : sp.y, lz * 1.4), rx = sp.rx || 2, ry = sp.ry || 1.3, clumps = [];
  if (sp.tiers) { // bàng: cành ngang xếp tầng
    floraTube(b, [top, new V3(lx * 1.25, sp.tiers[2][0] + .2, lz * 1.25)], [sp.r0 * .72, sp.r0 * .16], seg, bark);
    sp.tiers.forEach(([y, rad], level) => {
      for (let i = 0, n = [7, 4, 3][lod]; i < n; i++) {
        const a = i * TAU / n + level * 1.1 + rv(-.3, .3), from = new V3(lx, y - .36, lz);
        const tip = from.clone().add(new V3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(rad * rv(.75, 1.05))).add(new V3(0, rv(.22, .48), 0));
        if (lod < 2) floraTube(b, [from, from.clone().lerp(tip, .55), tip], [sp.r0 * .34, sp.r0 * .2, sp.r0 * .08], lod ? 3 : 5, bark);
        for (const k of lod === 0 ? [.34, .58, .8, 1] : lod === 1 ? [.55, .92] : [.75]) clumps.push(from.clone().lerp(tip, k).add(new V3(0, .12, 0)));
      }
    });
  } else {
    for (let i = 0, n = [sp.clumps, Math.ceil(sp.clumps / 3), 7][lod]; i < n; i++) {
      const u = 1 - (i + .5) / n * 1.72, a = i * 2.39996 + r(), s = Math.sqrt(Math.max(0, 1 - u * u)), k = rv(.62, 1);
      clumps.push(new V3(centre.x + Math.cos(a) * s * rx * k, centre.y + u * ry * k, centre.z + Math.sin(a) * s * rx * k));
    }
    for (let i = 0, n = [6, 3, 0][lod]; i < n; i++) { // cành chính toả ra các chùm lá
      const to = clumps[Math.floor((i + .5) / n * clumps.length)], from = new V3(lx, sp.trunk - .16, lz);
      floraTube(b, [from, from.clone().lerp(to, .5).add(new V3(0, .25, 0)), to.clone().lerp(centre, .12)], [sp.r0 * .55, sp.r0 * .32, sp.r0 * .1], lod ? 3 : 5, bark);
    }
  }
  const per = [sp.per, sp.tiers ? 2 : 4, 2][lod], size = sp.size * [1, 1.8, 3][lod];
  for (const p of clumps) {
    const cells = sp.bloom && p.y > centre.y - ry * .2 && r() < sp.bloomAt ? [sp.bloom] : sp.cells;
    for (let i = 0; i < per; i++) {
      const q = p.clone().add(new V3(rv(-.5, .5), rv(-.34, .34), rv(-.5, .5)).multiplyScalar(sp.size * (lod ? .7 : 1.3)));
      const d = sp.tiers ? new V3(q.x - lx, rv(-.25, .45), q.z - lz).normalize().add(new V3(rv(-.5, .5), 0, rv(-.5, .5))).normalize()
        : q.clone().sub(centre).normalize().add(new V3(rv(-.75, .75), rv(-.55, .5), rv(-.75, .75))).normalize();
      const depth = clamp(Math.hypot((q.x - centre.x) / rx, (q.y - centre.y) / ry, (q.z - centre.z) / rx), 0, 1);
      const shade = (.42 + .55 * depth) * (1 + .16 * clamp((q.y - centre.y) / ry, -1, 1)) * rv(.86, 1.14), w = size * rv(.8, 1.2);
      floraCard(b, cells[Math.floor(r() * cells.length)], q.addScaledVector(d, -w * .45), d, w, centre,
        new T.Color(shade * rv(.93, 1.06), shade, shade * rv(.82, 1)), sp.tiers ? rv(-1.1, 1.1) : r() * TAU, lod === 2);
    }
  }
  for (const f of fruit) for (let i = 0; i < 3; i++) { // lá ôm quanh từng quả
    const d = new V3(rv(-1, 1), rv(-.8, .4), rv(-1, 1)).normalize();
    const q = f.clone().lerp(centre, .14).add(new V3(rv(-.12, .12), rv(.04, .17), rv(-.12, .12))).addScaledVector(d, -.16);
    floraCard(b, 5, q, d, .36, centre, new T.Color(.88, .93, .82), rv(-1.5, 1.5));
  }
}
function floraPalm(b, r, lod) { // cau
  const rv = (a, c) => a + r() * (c - a), H = rv(4.4, 6), lx = rv(-.35, .35), lz = rv(-.35, .35);
  const n = [16, 6, 3][lod], pts = [], radii = [];
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push(new V3(lx * t * t, H * t - .05, lz * t * t)); radii.push(i ? .11 - .028 * t : .17); }
  floraTube(b, pts, radii, [9, 6, 4][lod], k => k % 2 ? new T.Color(1.15, 1.35, 1.05) : new T.Color(1.7, 2, 1.55));
  const top = pts[n], head = top.clone().add(new V3(lx * .15, .85, lz * .15));
  floraTube(b, [top, head], [.095, .055], [8, 6, 4][lod], new T.Color(1, 2.8, .8));
  const centre = head.clone().add(new V3(0, -.25, 0));
  for (let i = 0, nf = [13, 9, 6][lod]; i < nf; i++) {
    const a = i * 2.39996 + rv(-.2, .2), len = rv(1.9, 2.6), up = i % 3 ? rv(.2, .8) : rv(.9, 1.25), out = new V3(Math.cos(a), 0, Math.sin(a));
    const rows = [8, 5, 4][lod], line = [], widths = [];
    for (let k = 0; k < rows; k++) {
      const t = k / (rows - 1);
      line.push(head.clone().addScaledVector(out, len * t * Math.cos(up * (1 - t))).add(new V3(0, len * (Math.sin(up) * t - .75 * t * t), 0)));
      widths.push(1.05 * Math.sin(Math.PI * (.12 + .86 * t)));
    }
    const s = rv(.85, 1.15);
    floraRibbon(b, 8, line, widths, centre, new T.Color(s, s * 1.04, s * .88), lod ? 2 : 3);
  }
}
const floraAlong = (pts, t) => { const i = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1))); return pts[i].clone().lerp(pts[i + 1], t * (pts.length - 1) - i); };
function floraBamboo(b, r, lod) { // bụi tre
  const rv = (a, c) => a + r() * (c - a), n = [17, 9, 5][lod], seg = [6, 3, 2][lod];
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996, d0 = .6 * Math.sqrt((i + .5) / n), H = rv(3.4, 5.6), lean = rv(.25, 1.2), az = a + rv(-.4, .4), pts = [], radii = [];
    for (let k = 0; k <= seg; k++) {
      const t = k / seg;
      pts.push(new V3(Math.cos(a) * d0 + Math.cos(az) * lean * t * t, H * t * (1 - .1 * lean * t) - .05, Math.sin(a) * d0 + Math.sin(az) * lean * t * t));
      radii.push(.046 - .03 * t);
    }
    floraTube(b, pts, radii, [5, 4, 3][lod], k => k % 2 ? new T.Color(2.2, 3.8, .9) : new T.Color(1.7, 2.9, .75));
    for (let j = 0, nl = [11, 5, 3][lod]; j < nl; j++) {
      const p = floraAlong(pts, rv(.42, 1)), d = new V3(rv(-1, 1), rv(-.35, .65), rv(-1, 1)).normalize(), s = rv(.78, 1.16);
      floraCard(b, 3, p, d, [.66, 1, 1.55][lod] * rv(.8, 1.15), new V3(0, H * .6, 0), new T.Color(s, s * 1.06, s * .78), rv(-1.3, 1.3), lod === 2, .045);
    }
  }
}
function floraBanana(b, r, lod) { // bụi chuối
  const rv = (a, c) => a + r() * (c - a);
  for (let s = 0, stems = [3, 3, 2][lod]; s < stems; s++) {
    const base = new V3(s ? rv(-.45, .45) : 0, -.05, s ? rv(-.45, .45) : 0), H = s ? rv(.8, 1.5) : rv(1.7, 2.2);
    const top = base.clone().add(new V3(rv(-.15, .15), H, rv(-.15, .15)));
    floraTube(b, [base, top], [.12, .07], [8, 5, 4][lod], new T.Color(1.3, 2.4, .9));
    for (let i = 0, nl = [7, 5, 4][lod]; i < nl; i++) {
      const a = i * 2.39996 + s, len = rv(1.25, 1.9) * (s ? .8 : 1), up = rv(.3, 1.35), out = new V3(Math.cos(a), 0, Math.sin(a)), rows = [7, 4, 3][lod], line = [], widths = [];
      for (let k = 0; k < rows; k++) {
        const t = k / (rows - 1);
        line.push(top.clone().addScaledVector(out, .06 + len * .85 * t * Math.cos(up * (1 - t) * .8)).add(new V3(0, len * (Math.sin(up) * t - .7 * t * t), 0)));
        widths.push(.42 * len * Math.sin(Math.PI * (.09 + .89 * t)));
      }
      const k = rv(.85, 1.15);
      floraRibbon(b, 9, line, widths, top, i === 0 && !s ? new T.Color(3.6, 1.5, .8) : new T.Color(k, k * 1.05, k * .84), lod ? 2 : 3);
    }
  }
}
function floraTree(kind, seed, lod, fruit = []) { // lod 0: gần, 1: vừa, 2: xa
  const r = rand(seed), b = floraBuf();
  if (kind === 'cau') floraPalm(b, r, lod);
  else if (kind === 'tre') floraBamboo(b, r, lod);
  else if (kind === 'chuoi') floraBanana(b, r, lod);
  else floraBroad(b, r, lod, floraSpec[kind], fruit);
  return floraGeo(b);
}

/* ---------- đất không giới hạn: ra khỏi khu dựng sẵn thì rừng và cỏ mọc tiếp theo người chơi ---------- */
const WILD = { CELL: 16, R: 6, KINDS: ['xoai', 'bang', 'cau', 'tre'], PER: 90, cells: new Map(), key: '' };
const trunkR = (kind, s) => ({ tre: .55, chuoi: .35, cau: .2 }[kind] || .3) * s;
function wildCell(i, j) { // cây của một ô: quay lại vẫn y chỗ cũ
  const key = trunkKey(i, j);
  if (WILD.cells.has(key)) return WILD.cells.get(key);
  const r = rand((Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 0), list = [];
  for (let k = 0; k < 2; k++) {
    const x = (i + .12 + k * .42 + r() * .34) * WILD.CELL, z = (j + .12 + r() * .76) * WILD.CELL;
    const kind = (((i + 2 * j + k) % 4) + 4) % 4, s = 1.05 + r() * .6, ry = r() * TAU;
    if (Math.hypot(x, z + 16) < 108) continue; // trong vòng này đã có cây dựng sẵn
    list.push({ x, z, kind, s, ry });
    trunk(x, z, trunkR(WILD.KINDS[kind], s));
  }
  WILD.cells.set(key, list);
  return list;
}
// cây dự trữ, ban đầu cất thật xa; rừng cây vẽ chúng như mọi cây khác
function wildPool(trees) {
  WILD.pool = WILD.KINDS.map(kind => Array.from({ length: WILD.PER }, () => ({ kind, v: 0, x: 1e5, z: 1e5, s: 1, ry: 0 })));
  for (const list of WILD.pool) trees.push(...list);
}
function wildStart(trees) {
  const shade = new Map(), up = FLORA.UP;
  const move = () => {
    const ci = Math.floor(PLAYER.x / WILD.CELL), cj = Math.floor(PLAYER.z / WILD.CELL), used = [0, 0, 0, 0];
    for (let i = -WILD.R; i <= WILD.R; i++) for (let j = -WILD.R; j <= WILD.R; j++)
      for (const c of wildCell(ci + i, cj + j)) {
        const t = WILD.pool[c.kind][used[c.kind]++];
        Object.assign(t, c, { kind: t.kind });
        t.m.compose(new V3(c.x, 0, c.z), new Q().setFromAxisAngle(up, c.ry), new V3(c.s, c.s, c.s));
      }
    WILD.pool.forEach((list, k) => { for (let n = used[k]; n < WILD.PER; n++) list[n].x = list[n].z = 1e5; });
    const mi = Math.floor(PLAYER.x / 8), mj = Math.floor(PLAYER.z / 8);
    // nền cỏ đi theo người chơi, nhảy từng bước 24 m (10 ô ảnh) nên mắt không thấy trượt
    W.grass.position.set(Math.round(PLAYER.x / 24) * 24, W.grass.position.y, -15 + Math.round(PLAYER.z / 24) * 24);
    // bóng đổ cũng đi theo khi ra xa phố
    const far = Math.abs(PLAYER.x) > 30 || PLAYER.z > 24 || PLAYER.z < -58;
    Object.assign(shadowZone, far ? { x: mi * 8 + 4, z: mj * 8 + 4, half: 30 } : { x: 0, z: -16, half: 44 });
    for (const m of shade.values()) m.count = 0;
    if (far) for (const t of trees) {
      if (t.shaded || Math.abs(t.x - shadowZone.x) > 34 || Math.abs(t.z - shadowZone.z) > 34) continue;
      const key = t.kind + t.v;
      if (!shade.has(key)) {
        const m = new T.InstancedMesh(t.meshes[1].geometry, t.meshes[1].material, trees.filter(o => o.kind + o.v === key).length);
        m.castShadow = true; m.frustumCulled = false; m.count = 0;
        floraShadows().add(m);
        shade.set(key, m);
      }
      const m = shade.get(key);
      m.setMatrixAt(m.count++, t.m);
      m.instanceMatrix.needsUpdate = true;
    }
    aimSun();
  };
  ANIM.push(() => {
    if (G.zone !== 'town') return;
    const key = Math.floor(PLAYER.x / 8) + ',' + Math.floor(PLAYER.z / 8);
    if (key === WILD.key) return;
    WILD.key = key;
    move();
  });
}

/* ---------- rừng cây: chỉ vẽ cây trong tầm nhìn, càng xa càng ít hình ---------- */
function floraShadows() { // nhóm chỉ hiện lúc vẽ bóng: bóng tán lá mà không tốn hình trong khung hình chính
  if (FLORA.shadows) return FLORA.shadows;
  const group = (FLORA.shadows = new T.Group()), render = renderer.shadowMap.render;
  group.visible = false;
  scene.add(group);
  renderer.shadowMap.render = function (...args) { group.visible = true; render.apply(this, args); group.visible = false; };
  return group;
}
function floraForest(trees) { // trees: [{kind, v, x, z, s, ry}]
  const mat = floraMat(), all = [], made = {};
  const make = (key, kind, seed, lod, n) => {
    if (!made[key]) {
      const m = (made[key] = new T.InstancedMesh(floraTree(kind, seed, lod), mat, n));
      m.frustumCulled = false; m.receiveShadow = false;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      for (let i = 0; i < n; i++) m.setColorAt(i, new T.Color(1, 1, 1));
      scene.add(m);
      all.push(m);
    }
    return made[key];
  };
  const count = key => trees.filter(t => t.kind + t.v === key || t.kind === key).length;
  const r = rand(77), seedOf = { bang: 11, phuong: 23, banglang: 37, xoai: 41, cau: 53, tre: 67, chuoi: 79, pho: 83 };
  for (const t of trees) {
    const key = t.kind + t.v, seed = seedOf[t.kind] + t.v * 101;
    t.meshes = [make(key + 'a', t.kind, seed, 0, count(key)), make(key + 'b', t.kind, seed, 1, count(key)), make(t.kind + 'c', t.kind, seedOf[t.kind], 2, count(t.kind))];
    t.m = new M4().compose(new V3(t.x, 0, t.z), new Q().setFromAxisAngle(FLORA.UP, t.ry), new V3(t.s, t.s, t.s));
    const k = .86 + r() * .28;
    t.tint = new T.Color(k * (.94 + r() * .12), k, k * (.88 + r() * .2));
  }
  // bóng đổ cố định cho cây quanh phố
  const near = trees.filter(t => Math.abs(t.x - shadowZone.x) < shadowZone.half + 2 && Math.abs(t.z - shadowZone.z) < shadowZone.half + 4);
  for (const t of near) t.shaded = true;
  for (const key of new Set(near.map(t => t.kind + t.v))) {
    const list = near.filter(t => t.kind + t.v === key), p = new T.InstancedMesh(list[0].meshes[1].geometry, mat, list.length);
    list.forEach((t, i) => p.setMatrixAt(i, t.m));
    p.castShadow = true; p.frustumCulled = false;
    floraShadows().add(p);
  }
  const frustum = new T.Frustum(), view = new M4(), ball = new T.Sphere(), dir = new V3(), last = { p: new V3(1e9, 0, 0), d: new V3(), fov: 0 };
  ANIM.push(() => {
    camera.updateMatrixWorld();
    camera.getWorldDirection(dir);
    if (camera.position.distanceToSquared(last.p) < .36 && dir.dot(last.d) > .997 && camera.fov === last.fov) return;
    last.p.copy(camera.position); last.d.copy(dir); last.fov = camera.fov;
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const m of all) m.count = 0;
    for (const t of trees) {
      const far = Math.hypot(t.x - camera.position.x, t.z - camera.position.z);
      ball.center.set(t.x, 3 * t.s, t.z);
      ball.radius = 3.6 * t.s + 1 + far * .12; // dư ra để quay nhẹ không thấy cây hiện muộn
      if (!frustum.intersectsSphere(ball)) continue;
      const m = t.meshes[far < 23 ? 0 : far < 52 ? 1 : 2];
      m.setMatrixAt(m.count, t.m);
      m.setColorAt(m.count++, t.tint);
    }
    for (const m of all) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }
  });
  renderer.shadowMap.needsUpdate = true;
}

/* ---------- cây dựng bằng tay ---------- */
const stemMat = flat('#5f8a3a', { roughness: .9 });
const aloeMat = std({
  roughness: .55, side: T.DoubleSide,
  map: canvasTex(128, 256, g => {
    const r = rand(31), gr = g.createLinearGradient(0, 256, 0, 0);
    gr.addColorStop(0, '#8db06a'); gr.addColorStop(.35, '#5d9457'); gr.addColorStop(1, '#6f9c5c');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(214,233,180,${.15 + r() * .45})`;
      g.beginPath(); g.ellipse(r() * 128, r() * 256, 1 + r() * 2, 2 + r() * 6, 0, 0, TAU); g.fill();
    }
  }),
});
function aloeLeaf(len, width, th0, bend) {
  const S = 10, K = 10, pos = [], uv = [], idx = [];
  let px = 0, py = 0;
  for (let i = 0; i <= S; i++) {
    const t = i / S, a = th0 + bend * t * t;
    const w = width * Math.pow(1 - t, .7) * (.72 + .28 * Math.min(1, t * 4)) + .0015, th = w * .5;
    for (let k = 0; k <= K; k++) {
      const al = TAU * k / K, c = Math.cos(al), s = Math.sin(al);
      const up = (s > 0 ? -s * th * .15 : -s * th) + th * .75 * c * c; // mặt trên lõm lòng máng
      pos.push(px - Math.cos(a) * up, py + Math.sin(a) * up, c * w);
      uv.push(k / K, t);
    }
    px += Math.sin(a) * len / S;
    py += Math.cos(a) * len / S;
  }
  for (let i = 0; i < S; i++) for (let k = 0; k < K; k++) {
    const a = i * (K + 1) + k, b = a + K + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const herbGeo = {};
function aloeGeo() {
  const list = [];
  for (let i = 0; i < 15; i++) {
    const k = i / 14;
    const g = aloeLeaf(.5 - k * .12 + rr(-.04, .04), .052 - k * .008, 1.05 - k * .95, -.45 + k * .3);
    g.applyMatrix4(matrixAt(0, .02, 0, 0, i * 2.4, 0));
    list.push(g);
  }
  return T.BufferGeometryUtils.mergeBufferGeometries(list);
}
const flatLeafTex = (base, edge, veinFrom) => canvasTex(256, 256, g => {
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = edge; g.lineWidth = 26; g.strokeRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(215,240,170,.55)'; g.lineWidth = 3;
  for (let i = -5; i <= 5; i++) { g.beginPath(); g.moveTo(128, veinFrom); g.quadraticCurveTo(128 + i * 14, 128, 128 + i * 27, 240 - Math.abs(i) * 16); g.stroke(); }
});
const heartMat = std({ map: flatLeafTex('#4c8a38', '#7c5a36', 20), side: T.DoubleSide, roughness: .55, emissive: 0x0a1406 });
const centellaMat = std({ map: flatLeafTex('#66a843', '#5a9638', 110), side: T.DoubleSide, roughness: .5, emissive: 0x0a1406 });
function flatLeaf(shape, size, cup) {
  const g = new T.ShapeGeometry(shape, 10);
  g.computeBoundingBox();
  const b = g.boundingBox, uv = g.attributes.uv, p = g.attributes.position;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - b.min.x) / (b.max.x - b.min.x), (p.getY(i) - b.min.y) / (b.max.y - b.min.y));
  g.rotateX(-Math.PI / 2);
  for (let i = 0; i < p.count; i++) p.setY(i, cup(p.getX(i), p.getZ(i)));
  g.scale(size, size, size);
  g.computeVertexNormals();
  return g;
}
function heartShape() {
  const s = new T.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(.25, .22, .62, .02, .5, -.3);
  s.bezierCurveTo(.4, -.62, .12, -.72, 0, -1);
  s.bezierCurveTo(-.12, -.72, -.4, -.62, -.5, -.3);
  s.bezierCurveTo(-.62, .02, -.25, .22, 0, 0);
  return s;
}
function roundShape() { // lá tròn mép khía có khe cuống
  const pts = [];
  for (let i = 0; i < 64; i++) {
    const a = TAU * i / 64;
    let r = 1 + .055 * Math.cos(16 * a);
    r *= 1 - .8 * Math.exp(-(((a - Math.PI / 2) / .16) ** 2));
    pts.push(new T.Vector2(Math.cos(a) * r, Math.sin(a) * r));
  }
  return new T.Shape(pts);
}
function leafyPlant(leafGeo, count, spread, h0, h1) {
  const leaves = [], stems = [];
  for (let i = 0; i < count; i++) {
    const a = i * 2.4 + rr(-.3, .3), d = spread * Math.sqrt((i + .5) / count), x = Math.cos(a) * d, z = Math.sin(a) * d, h = rr(h0, h1);
    leaves.push(leafGeo.clone().applyMatrix4(matrixAt(x, h, z, rr(-.35, .35), -a + Math.PI / 2 + rr(-.5, .5), rr(-.3, .3), rr(.75, 1.2))));
    stems.push(new T.CylinderGeometry(.004, .006, h, 4).applyMatrix4(matrixAt(x, h / 2, z)));
  }
  return [T.BufferGeometryUtils.mergeBufferGeometries(leaves), T.BufferGeometryUtils.mergeBufferGeometries(stems)];
}
function vc(geo, color, matrix) { // tô màu đỉnh để gộp nhiều mảnh khác màu
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.deleteAttribute('uv');
  if (matrix) g.applyMatrix4(matrix);
  const c = new T.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new T.BufferAttribute(a, 3));
  return g;
}
const vcMat = std({ vertexColors: true, roughness: .75, emissive: 0x08040c });
function lavenderGeo() {
  const list = [], bud = new T.IcosahedronGeometry(.017, 0), leaf = new T.ConeGeometry(.009, .2, 4);
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, d = .2 * Math.sqrt(i / 26), h = rr(.36, .58), tilt = d * 1.6;
    const stem = matrixAt(Math.cos(a) * d * .5, 0, Math.sin(a) * d * .5, Math.sin(a) * tilt, 0, -Math.cos(a) * tilt);
    list.push(vc(new T.CylinderGeometry(.0035, .005, h, 4), '#6f8c55', stem.clone().multiply(matrixAt(0, h / 2, 0))));
    for (let k = 0; k < 16; k++) {
      const q = k * 2.1, y = h - .13 + k * .0095, r = .016 * (1 - k / 22);
      list.push(vc(bud, ['#7b5cc0', '#8f6fd2', '#a88be0', '#65479e'][k % 4], stem.clone().multiply(matrixAt(Math.cos(q) * r, y, Math.sin(q) * r, 0, q, 0, new V3(.85, 1.35, .85)))));
    }
  }
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4, d = rr(.02, .17);
    list.push(vc(leaf, i % 2 ? '#8aa882' : '#718f68', matrixAt(Math.cos(a) * d, .08, Math.sin(a) * d, Math.sin(a) * .5, 0, -Math.cos(a) * .5)));
  }
  return T.BufferGeometryUtils.mergeBufferGeometries(list);
}
const orangeMat = std({ vertexColors: true, roughness: .45, emissive: 0x2a1200 });
// quả cam và cuống gộp một hình, tô màu theo đỉnh: mỗi quả chỉ một lần vẽ
const orangeGeo = T.BufferGeometryUtils.mergeBufferGeometries([[new T.SphereGeometry(.07, 14, 10), '#f68a0e'], [new T.CylinderGeometry(.008, .01, .03, 5).translate(0, .075, 0), '#5f8a3a']].map(([g, hex]) => {
  const c = new T.Color(hex).toArray(), n = g.attributes.position.count;
  return g.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => c[i % 3]), 3));
}));
function orange(x, y, z, parent) {
  return mesh(orangeGeo, orangeMat, x, y, z, parent);
}
function fruitBatch(n) { // cả vườn cam vẽ một lần; mỗi quả vẫn ẩn/hiện riêng khi hái và mọc lại
  const m = new T.InstancedMesh(orangeGeo, orangeMat, n), GONE = new M4().makeScale(0, 0, 0);
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  m.count = 0;
  scene.add(m);
  return (x, y, z) => {
    const i = m.count++, at = matrixAt(x, y, z);
    let seen = true;
    m.setMatrixAt(i, at);
    return { position: new V3(x, y, z), get visible() { return seen; }, set visible(v) { seen = v; m.setMatrixAt(i, v ? at : GONE); m.instanceMatrix.needsUpdate = true; } };
  };
}

const LEAVES = {};
const cardGeo = new T.PlaneGeometry(1, 1);
function canopyItems(cx, cy, cz, rx, ry, count, size, list, r = rnd) { // thẻ lá quay mặt ra ngoài tán
  const Z = new V3(0, 0, 1);
  for (let i = 0; i < count; i++) {
    const u = r() * 2 - 1, a = r() * TAU, k = .55 + .45 * Math.sqrt(r()), s = Math.sqrt(1 - u * u);
    const o = new V3(s * Math.cos(a), u, s * Math.sin(a)), p = new V3(cx + o.x * rx * k, cy + o.y * ry * k, cz + o.z * rx * k);
    const q = new Q().setFromUnitVectors(Z, o.addScalar((r() - .5) * .5).normalize()).multiply(new Q().setFromAxisAngle(Z, r() * TAU));
    const sc = size * (.75 + r() * .5), shade = .8 + .25 * (u + 1) / 2 + r() * .12;
    list.push({ m: new M4().compose(p, q, new V3(sc, sc, sc)), c: new T.Color().setRGB(shade, shade, shade * .92) });
  }
}
function trunkGeo() {
  const list = [new T.CylinderGeometry(.11, .19, 2.4, 9).applyMatrix4(matrixAt(0, 1.2, 0))];
  for (const [a, y, l] of [[0, 1.8, 1.1], [2.3, 2, .9], [4.3, 2.15, 1]])
    list.push(new T.CylinderGeometry(.04, .08, l, 7).applyMatrix4(matrixAt(Math.cos(a) * l * .3, y + l * .3, Math.sin(a) * l * .3, Math.sin(a) * .7, 0, -Math.cos(a) * .7)));
  return T.BufferGeometryUtils.mergeBufferGeometries(list);
}

function herbPlant(id) { // một khóm cỡ 0,8 m
  const g = new T.Group();
  if (id === 'aloe') {
    herbGeo.aloe = herbGeo.aloe || aloeGeo();
    mesh(herbGeo.aloe, aloeMat, 0, 0, 0, g);
  } else if (id === 'mint') {
    herbGeo.mint = herbGeo.mint || floraHerb(10, 7, '#d4ffc8');
    mesh(herbGeo.mint, floraMat(), 0, 0, 0, g).receiveShadow = false;
  } else if (id === 'mugwort') {
    herbGeo.mugwort = herbGeo.mugwort || floraHerb(11, 9, '#cfe6dc');
    mesh(herbGeo.mugwort, floraMat(), 0, 0, 0, g).receiveShadow = false;
  } else if (id === 'heartleaf' || id === 'centella') {
    if (!herbGeo[id]) herbGeo[id] = id === 'heartleaf'
      ? leafyPlant(flatLeaf(heartShape(), .13, (x, z) => .3 * x * x - .06 * z * z), 34, .34, .07, .24)
      : leafyPlant(flatLeaf(roundShape(), .062, (x, z) => .26 * (x * x + z * z)), 60, .36, .04, .15);
    mesh(herbGeo[id][0], id === 'heartleaf' ? heartMat : centellaMat, 0, 0, 0, g);
    mesh(herbGeo[id][1], stemMat, 0, 0, 0, g);
  } else if (id === 'lavender') {
    herbGeo.lavender = herbGeo.lavender || lavenderGeo();
    mesh(herbGeo.lavender, vcMat, 0, 0, 0, g);
  } else { // cây cam lùn trên nông trại
    herbGeo.camlun = herbGeo.camlun || floraTree('camlun', 5, 0);
    const bush = mesh(herbGeo.camlun, floraMat(), 0, 0, 0, g);
    bush.scale.setScalar(.26);
    bush.receiveShadow = false;
    for (let i = 0; i < 5; i++) orange(Math.cos(i * 2.5) * .28, .42 + (i % 3) * .11, Math.sin(i * 2.5) * .28, g).scale.setScalar(.75);
  }
  return g;
}

/* ---------- vườn thảo dược ---------- */
const PATCHES = [];
function woodSign(text, x, z, ry = 0) {
  const post_ = flat('#5a3f2c');
  box(.07, .62, .07, post_, x, .31, z);
  signMesh(.92, .26, [[text, 150]], { bg: '#8a6540', fg: '#fff6dc', border: '#4a3020' }, x, .66, z + .05, ry);
}
function patchPick(p) {
  const ready = p.items.filter(it => it.wait <= 0);
  if (!ready.length) return G.say(`${HERBS[p.herb].name} đang mọc lại, chờ một chút.`);
  for (const it of ready) { it.wait = REGROW_SECONDS; it.obj.visible = false; } // một lần hái cả khóm cho đỡ mỏi tay
  renderer.shadowMap.needsUpdate = true;
  G.gain(p.herb, ready.length);
}
function patch(herb, x, z, r) {
  const p = { herb, x, z, items: [] };
  PATCHES.push(p);
  interact({
    x, z, r, y: .5, herb,
    label: () => p.items.some(it => it.wait <= 0) ? `Hái ${HERBS[herb].name}` : `${HERBS[herb].name} đang mọc lại…`,
    act: () => patchPick(p),
  });
  return p;
}
function buildGarden(tex) {
  const wood = std({ map: tex.planks, color: '#8c6a4a' }), soil = std({ map: soilTex, roughness: 1 });
  const beds = [['aloe', -5, -27], ['mint', -10.5, -27], ['heartleaf', -16, -27], ['centella', -5, -33.5], ['mugwort', -10.5, -33.5], ['lavender', -16, -33.5]];
  const frames = new Map();
  for (const [herb, x, z] of beds) {
    bucket(frames, soil, new T.BoxGeometry(3.3, .1, 3.3), matrixAt(x, .05, z));
    for (const s of [-1, 1]) {
      bucket(frames, wood, new T.BoxGeometry(3.5, .2, .12), matrixAt(x, .1, z + s * 1.7));
      bucket(frames, wood, new T.BoxGeometry(.12, .2, 3.28), matrixAt(x + s * 1.69, .1, z));
    }
    solid(x - 1.75, z - 1.75, x + 1.75, z + 1.75);
    const p = patch(herb, x, z, 3);
    for (const [ox, oz] of [[-.78, -.72], [.8, -.76], [-.74, .72], [.76, .76]]) {
      const obj = herbPlant(herb);
      put(obj, x + ox, .09, z + oz, rnd() * TAU, rr(.92, 1.1));
      p.items.push({ obj, x: x + ox, z: z + oz, wait: 0 });
    }
    woodSign(HERBS[herb].name.toUpperCase(), x, z + 1.82);
  }
  addMerged(frames);
  // vườn cam
  const grove = fruitBatch(27);
  for (const [k, [x, z]] of [[-5.5, -42.5], [-11, -44], [-16.8, -42.5]].entries()) {
    const fruit = Array.from({ length: 9 }, (_, i) => {
      const a = i * TAU / 9 + rr(-.2, .2), d = rr(1.05, 1.3), y = rr(1.55, 2.3);
      return new V3(Math.cos(a) * d, y, Math.sin(a) * d);
    });
    mesh(floraTree('cam', 301 + k * 17, 0, fruit), floraMat(), x, 0, z).receiveShadow = false; // lá ôm quanh đúng chỗ có quả
    post(x, z, .28);
    const p = patch('orange', x, z, 2.4);
    for (const f of fruit) {
      const obj = grove(x + f.x, f.y, z + f.z);
      p.items.push({ obj, x: obj.position.x, z: obj.position.z, wait: 0 });
    }
    woodSign('CAM', x, z + 1.6);
  }
  ANIM.push((t, dt) => {
    for (const p of PATCHES) for (const it of p.items) {
      if (it.wait > 0 && (it.wait -= dt) <= 0) {
        it.obj.visible = true;
        renderer.shadowMap.needsUpdate = true;
      }
    }
  });
}

/* ---------- nông trại riêng ---------- */
const FARM = { plots: [], gate: null, gateBox: null, open: 0 };
const PLOT_AT = [];
for (const z of [-28.5, -33, -37.5]) for (const x of [6.5, 10.2, 13.9, 17.6]) PLOT_AT.push([x, z]);

const plotStage = p => !p.h ? -1 : p.t >= GROW_SECONDS ? 3 : p.t >= 17 ? 2 : p.t >= 6 ? 1 : 0;
function drawPlot(i) {
  const view = FARM.plots[i], p = G.s.plots[i], stage = plotStage(p);
  view.soil.material = p.w ? FARM.wet : FARM.dry;
  if (view.shown === p.h + stage) return;
  view.shown = p.h + stage;
  view.crop.clear();
  renderer.shadowMap.needsUpdate = true;
  if (stage < 0) return;
  for (const [x, z] of [[-.62, -.62], [.62, -.62], [0, 0], [-.62, .62], [.62, .62]]) {
    if (stage === 0) {
      const m = mesh(FARM.mound, FARM.dry, x, .02, z, view.crop);
      m.scale.y = .45;
    } else if (stage === 1) {
      for (const s of [-1, 1]) mesh(FARM.sprout, heartMat, x, .09, z, view.crop).rotation.set(0, s * Math.PI / 2, 0);
      cyl(.006, .008, .09, stemMat, x, .045, z, view.crop, 5);
    } else {
      const g = herbPlant(p.h);
      put(g, x, 0, z, i + x, stage === 2 ? .45 : .8, view.crop);
    }
  }
}
function plotAct(i) {
  const p = G.s.plots[i];
  if (!p.h) return G.pickSeed(i);
  if (p.t >= GROW_SECONDS) {
    const herb = p.h;
    Object.assign(p, { h: null, w: false, t: 0 });
    drawPlot(i);
    G.gain(herb, 3);
  } else if (!p.w) {
    p.w = true;
    drawPlot(i);
    splash(PLOT_AT[i][0], PLOT_AT[i][1]);
    G.sfx('water');
    G.say('Đã tưới. Cây đang lớn.');
  } else G.say(`${HERBS[p.h].name} còn ${Math.ceil(GROW_SECONDS - p.t)} giây nữa thì thu được.`);
  G.save();
}
function plotLabel(i) {
  const p = G.s.plots[i];
  if (!p.h) return 'Gieo hạt';
  if (p.t >= GROW_SECONDS) return `Thu hoạch ${HERBS[p.h].name}`;
  return p.w ? `${HERBS[p.h].name} đang lớn… ${Math.ceil(GROW_SECONDS - p.t)} giây` : `Tưới nước cho ${HERBS[p.h].name}`;
}
function ripenAll() { // ngủ một giấc: cây đã tưới thì chín
  G.s.plots.forEach((p, i) => { if (p.h && p.w) p.t = GROW_SECONDS; drawPlot(i); });
}

let drops;
function splash(x, z) {
  drops.position.set(x, 0, z);
  drops.userData.t = 1.3;
  drops.visible = true;
}

function fence(parts_, mat, x0, z0, x1, z1) {
  const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), n = Math.max(1, Math.round(len / 1.8)), ry = Math.atan2(-dz, dx);
  for (let i = 0; i <= n; i++) bucket(parts_, mat, new T.BoxGeometry(.13, 1.05, .13), matrixAt(x0 + dx * i / n, .52, z0 + dz * i / n, 0, ry, 0));
  for (const y of [.45, .85]) bucket(parts_, mat, new T.BoxGeometry(len, .09, .05), matrixAt((x0 + x1) / 2, y, (z0 + z1) / 2, 0, ry, 0));
  solid(Math.min(x0, x1) - .08, Math.min(z0, z1) - .08, Math.max(x0, x1) + .08, Math.max(z0, z1) + .08);
}

function openFarm(instant) {
  FARM.gateBox.off = true;
  FARM.open = instant ? 1 : Math.max(FARM.open, .001);
  if (instant) FARM.gate.forEach((g, i) => g.rotation.y = i ? 1.9 : -1.9);
}
/* ---------- hồ câu cá: mặt nước, bờ bùn đá, lau sậy, lá súng (buildPond trong fun.js gọi) ---------- */
function dockMat() { // ván bến dùng ảnh chụp ván gỗ cũ (buildFarm giữ sẵn ảnh)
  const map = FARM.planks.clone();
  map.repeat.set(1.6, .55);
  map.needsUpdate = true;
  return std({ map, color: '#b89a76', roughness: .82 });
}
function pondDisc() { // nhiều vòng đỉnh để tô nước đậm ở giữa, trong dần ra sát bờ
  const g = new T.RingGeometry(.001, 1, 56, 8), p = g.attributes.position, c = [], col = new T.Color();
  const deep = new T.Color('#0c2824').convertSRGBToLinear(), shallow = new T.Color('#56704a').convertSRGBToLinear();
  for (let i = 0; i < p.count; i++) {
    col.copy(deep).lerp(shallow, Math.max(0, (Math.hypot(p.getX(i), p.getY(i)) - .45) / .55) ** 1.6);
    c.push(col.r, col.g, col.b);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  return g;
}
function pondWater(ripple) {
  const m = std({ vertexColors: true, normalMap: ripple, roughness: .05, metalness: .2, envMapIntensity: 1.7 });
  m.normalScale.set(.22, .22);
  return m;
}
function pondShore(cx, cz, rx, rz) {
  const r = rand(523), stones = new Map(), pads = new Map(), heads = new Map();
  const on = (a, out = 0) => [cx + Math.cos(a) * (rx + out), cz + Math.sin(a) * (rz + out)];
  // ảnh hạt đá, dùng cho cả đá cuội lẫn bờ sỏi
  const speckle = canvasTex(256, 256, g => {
    const q = rand(31);
    g.fillStyle = '#8d877b'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5200; i++) { g.fillStyle = q() < .5 ? 'rgba(52,46,38,.3)' : 'rgba(225,220,205,.28)'; g.beginPath(); g.arc(q() * 256, q() * 256, .5 + q() * q() * 3, 0, TAU); g.fill(); }
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(86,104,46,.22)'; g.beginPath(); g.arc(q() * 256, q() * 256, 3 + q() * 13, 0, TAU); g.fill(); }
  }, true);
  // vệt bùn ẩm viền quanh mặt nước, rộng đều
  const mud = new T.RingGeometry(1, 2, 64), mp = mud.attributes.position;
  for (let i = 0; i < mp.count; i++) {
    const a = Math.atan2(mp.getY(i), mp.getX(i)), out = Math.hypot(mp.getX(i), mp.getY(i)) < 1.5 ? -.12 : .45;
    mp.setXY(i, Math.cos(a) * (rx + out), Math.sin(a) * (rz + out));
  }
  const gravel = speckle.clone();
  gravel.repeat.set(9, 3.5);
  gravel.needsUpdate = true;
  const bank = mesh(mud, std({ map: gravel, color: '#4a3820', roughness: .8 }), cx, .019, cz);
  bank.rotation.x = -Math.PI / 2; bank.castShadow = false;
  const tones = ['#9a9284', '#857864', '#666a62'].map(color => std({ color, map: speckle, roughness: .86 }));
  // đá cuội: khối đa diện bóp méo ngẫu nhiên
  const rocks = Array.from({ length: 5 }, (_, k) => {
    const g = new T.IcosahedronGeometry(.2, 2);
    g.deleteAttribute('uv'); g.deleteAttribute('normal');
    const w = T.BufferGeometryUtils.mergeVertices(g), p = w.attributes.position, uv = [], v = new V3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      v.multiplyScalar(1 + .2 * Math.sin(v.x * 23 + k) * Math.sin(v.y * 19 + k * 2) + .14 * Math.sin(v.z * 31 + k * 3) + (r() - .5) * .14);
      p.setXYZ(i, v.x, v.y, v.z);
      uv.push(v.x * 2 + v.z * .7, v.y * 2 + v.z * 1.3);
    }
    w.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    w.computeVertexNormals();
    return w;
  });
  const rock = (a, out, s, y) => {
    const [x, z] = on(a, out);
    if (Math.abs(x - cx) < 1.65 && z > cz + rz - .65) return; // chừa chỗ bến câu, đá không đâm xuyên ván
    bucket(stones, tones[(r() * 3) | 0], rocks[(r() * 5) | 0], matrixAt(x, y, z, 0, r() * TAU, (r() - .5) * .5, new V3(s * (1.1 + r() * .5), s * (.45 + r() * .3), s)));
  };
  for (let i = 0; i < 58; i++) rock((i + r() * .6) * TAU / 58, (r() - .4) * .14, .75 + r() * .55, .045);
  for (let i = 0; i < 46; i++) rock(r() * TAU, .14 + r() * .3, .18 + r() * .26, .022);
  addMerged(stones);
  // lau sậy và cỏ nến mọc ở bờ xa và hai đầu hồ
  const reed = [], shade = new T.Color();
  for (const a of [2.75, 3.15, 3.55, 4, 4.35, 5.1, 5.45, 5.85, .2]) for (let i = 0; i < 4; i++) {
    const [x, z] = on(a + (r() - .5) * .18, .16 + r() * .22), s = 1.4 + r() * .8;
    reed.push({ m: matrixAt(x, 0, z, 0, r() * TAU, 0, new V3(s, s * (1.7 + r() * .7), s)), c: shade.setRGB(.9 + r() * .3, .95 + r() * .15, .7).clone() });
  }
  instances(grassClumpGeo(41), grassMat(400), reed, false);
  const brown = flat('#5a3a22', { roughness: .9 }), stalk = flat('#6c7a34', { roughness: .9 });
  for (const a of [3.1, 4.2, 5.4]) for (let i = 0; i < 3; i++) {
    const [x, z] = on(a + (r() - .5) * .2, .2 + r() * .15), h = .65 + r() * .35;
    bucket(heads, stalk, new T.CylinderGeometry(.007, .01, h, 5), matrixAt(x, h / 2, z));
    bucket(heads, brown, new T.CylinderGeometry(.026, .026, .15, 7), matrixAt(x, h + .02, z));
  }
  addMerged(heads);
  // lá súng khuyết một góc, có gân; vài bông nở
  const padTex = canvasTex(128, 128, g => {
    g.fillStyle = '#41762f'; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(196,222,128,.4)'; g.lineWidth = 1.5;
    for (let i = 0; i < 15; i++) { const a = i * TAU / 15; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + Math.cos(a) * 62, 64 + Math.sin(a) * 62); g.stroke(); }
    const gr = g.createRadialGradient(64, 64, 8, 64, 64, 64);
    gr.addColorStop(0, 'rgba(18,48,10,.4)'); gr.addColorStop(.78, 'rgba(18,48,10,0)'); gr.addColorStop(1, 'rgba(128,138,40,.55)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  });
  const pad = std({ map: padTex, roughness: .45 }), padGeo = new T.CircleGeometry(.24, 22, .22, TAU - .44), blooms = floraBuf();
  for (const [ox, oz, s] of [[-4.6, .3, 1], [-4, -.6, .8], [-4.3, -.2, .55], [-2.8, -1.1, .9], [3.4, .7, 1.1], [4.3, -.2, .8], [4.9, .4, .9], [2.6, -1.1, .7], [3, .5, .55]]) {
    bucket(pads, pad, padGeo, matrixAt(cx + ox, .048 + s * .004, cz + oz, -Math.PI / 2, 0, r() * TAU, s));
    if (s > .85) floraTuft(blooms, r, 14, cx + ox + .05, cz + oz, 6, .1, .9, .07);
  }
  addMerged(pads, scene, false);
  mesh(floraGeo(blooms), floraMat()).receiveShadow = false;
}

function buildFarm(tex) {
  const wood = std({ map: tex.planks, color: '#b08a62' }), dark = flat('#5a3f2c'), map = new Map();
  fence(map, wood, 3.2, -24, 5.3, -24);
  fence(map, wood, 7.7, -24, 21.5, -24);
  fence(map, wood, 3.2, -24, 3.2, -47);
  fence(map, wood, 3.2, -47, 21.5, -47);
  fence(map, wood, 21.5, -24, 21.5, -47);
  addMerged(map);
  FARM.gateBox = solid(5.3, -24.12, 7.7, -23.88);
  FARM.gate = [1, -1].map(s => { // hai cánh, bản lề ở ngoài
    const pivot = new T.Group(), planks = new Map();
    put(pivot, 6.5 + s * 1.2, 0, -24);
    for (let k = 0; k < 5; k++) bucket(planks, wood, new T.BoxGeometry(.09, 1.02, .05), matrixAt(-s * (.1 + k * .25), .55, 0));
    for (const y of [.3, .85]) bucket(planks, dark, new T.BoxGeometry(1.16, .1, .08), matrixAt(-s * .59, y, 0));
    addMerged(planks, pivot);
    return pivot;
  });
  for (const x of [5.3, 7.7]) box(.22, 2.5, .22, dark, x, 1.25, -24);
  box(2.9, .16, .18, dark, 6.5, 2.42, -24);
  signMesh(2.3, .42, [['NÔNG TRẠI CỦA BẠN', 120]], {}, 6.5, 2.1, -23.9);
  openFarm(true);

  // luống đất
  FARM.planks = tex.planks;
  FARM.dry = std({ map: soilTex, color: '#e8d0b8', roughness: 1 });
  FARM.wet = std({ map: soilTex, color: '#7d665a', roughness: .65 });
  FARM.mound = new T.SphereGeometry(.12, 10, 7);
  FARM.sprout = flatLeaf(heartShape(), .11, (x, z) => .12 * z * z + .2 * x * x);
  const borders = new Map();
  PLOT_AT.forEach(([x, z], i) => {
    const soil = box(2.4, .1, 2.4, FARM.dry, x, .05, z);
    for (const s of [-1, 1]) { bucket(borders, wood, new T.BoxGeometry(2.56, .16, .09), matrixAt(x, .08, z + s * 1.24)); bucket(borders, wood, new T.BoxGeometry(.09, .16, 2.39), matrixAt(x + s * 1.24, .08, z)); }
    const crop = new T.Group();
    put(crop, x, .1, z);
    FARM.plots.push({ soil, crop, shown: '' });
    interact({ x, z, r: 2.1, y: .3, plot: i, label: () => G.s.farm ? plotLabel(i) : null, act: () => plotAct(i) });
  });
  addMerged(borders);

  // giọt nước khi tưới
  const pos = new Float32Array(150 * 3), sd = Array.from({ length: 150 }, () => [rr(-1.1, 1.1), rnd(), rr(-1.1, 1.1)]);
  const pg = new T.BufferGeometry();
  pg.setAttribute('position', new T.BufferAttribute(pos, 3));
  drops = new T.Points(pg, new T.PointsMaterial({ map: haloTex, size: .09, color: '#bfe6ff', transparent: true, depthWrite: false }));
  drops.visible = false; drops.frustumCulled = false; drops.userData.t = 0;
  scene.add(drops);
  ANIM.push((t, dt) => {
    if (drops.visible) {
      if ((drops.userData.t -= dt) <= 0) drops.visible = false;
      sd.forEach(([x, p, z], i) => pos.set([x, 1.2 * (1 - ((t * 1.8 + p) % 1)) + .1, z], i * 3));
      pg.attributes.position.needsUpdate = true;
    }
    if (FARM.open > 0 && FARM.open < 1) {
      FARM.open = Math.min(1, FARM.open + dt / 1.2);
      FARM.gate.forEach((g, i) => g.rotation.y = (i ? 1.9 : -1.9) * FARM.open);
      renderer.shadowMap.needsUpdate = true;
    }
    if (!G.s.farm) return;
    G.s.plots.forEach((p, i) => {
      if (!p.h || !p.w || p.t >= GROW_SECONDS) return;
      const before = plotStage(p);
      p.t = Math.min(GROW_SECONDS, p.t + dt);
      if (plotStage(p) !== before) { drawPlot(i); G.save(); }
    });
  });

  // nhà kho, giếng nước, bù nhìn, rơm
  const red = std({ map: tex.planks, color: '#a8503a' }), white = flat('#efe6cf'), roofMat = flat('#5c4038', { roughness: 1, side: T.DoubleSide });
  const bx = 18.2, bz = -43.8;
  box(5, 2.6, 4, red, bx, 1.3, bz);
  for (const s of [-1, 1]) {
    const slope = box(3.1, .1, 4.4, roofMat, bx + s * 1.3, 3.25, bz);
    slope.rotation.z = -s * .5;
  }
  const tri = new T.Shape([new T.Vector2(-2.5, 0), new T.Vector2(2.5, 0), new T.Vector2(0, 1.36)]);
  for (const s of [-1, 1]) {
    const g = new T.ShapeGeometry(tri), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3);
    mesh(g, std({ map: tex.planks, color: '#a8503a', side: T.DoubleSide }), bx, 2.6, bz + s * 2);
  }
  box(1.7, 2, .06, dark, bx, 1, bz + 2.02);
  for (const s of [-1, 1]) { const d = box(.09, 2.35, .04, white, bx, 1, bz + 2.07); d.rotation.z = s * .7; }
  for (const [w_, h_, y] of [[1.86, .09, 2.04], [1.86, .09, .05]]) box(w_, h_, .05, white, bx, y, bz + 2.07);
  for (const s of [-1, 1]) box(.09, 2.05, .05, white, bx + s * .9, 1.02, bz + 2.07);
  solid(bx - 2.55, bz - 2.05, bx + 2.55, bz + 2.1);

  const stone = std({ map: tex.cobble, color: '#cfc6b4' });
  mesh(new T.CylinderGeometry(.82, .88, .75, 20, 1, true), stone, 5.6, .37, -43.6);
  const rim = mesh(new T.TorusGeometry(.82, .09, 8, 24), stone, 5.6, .76, -43.6);
  rim.rotation.x = Math.PI / 2;
  const pool = mesh(new T.CircleGeometry(.8, 20), std({ color: '#35606e', roughness: .05, metalness: .3 }), 5.6, .5, -43.6);
  pool.rotation.x = -Math.PI / 2;
  for (const s of [-1, 1]) box(.12, 1.9, .12, dark, 5.6 + s * .82, .95, -43.6);
  for (const s of [-1, 1]) { const r = box(1.1, .08, 1.3, roofMat, 5.6 + s * .46, 2.05, -43.6); r.rotation.z = -s * .5; }
  cyl(.05, .05, 1.64, dark, 5.6, 1.55, -43.6).rotation.z = Math.PI / 2;
  cyl(.14, .11, .24, wood, 5.6, 1.1, -43.6);
  cyl(.008, .008, .4, flat('#b9a070'), 5.6, 1.38, -43.6);
  post(5.6, -43.6, .95);

  const straw = std({
    roughness: 1, map: canvasTex(256, 256, g => {
      const r = rand(61);
      g.fillStyle = '#c9a544'; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 1500; i++) {
        g.strokeStyle = `hsl(${40 + r() * 14},${55 + r() * 30}%,${34 + r() * 45}%)`; g.lineWidth = 1 + r() * 1.5;
        const x = r() * 256, y = r() * 256, a = (r() - .5) * .9;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 22, y + Math.sin(a) * 22); g.stroke();
      }
    }),
  });
  const bales = new Map();
  for (const [x, z, y, ry] of [[10.4, -44.6, .5, .1], [11.9, -44.9, .5, -.2], [11.1, -44.7, 1.42, .05]]) {
    const m = matrixAt(x, y, z, 0, ry, Math.PI / 2);
    bucket(bales, straw, new T.CylinderGeometry(.48, .48, 1.2, 18), m);
    for (const s of [-.3, .3]) bucket(bales, dark, new T.TorusGeometry(.485, .012, 6, 24), m.clone().multiply(matrixAt(0, s, 0, Math.PI / 2)));
  }
  addMerged(bales);
  solid(9.7, -45.4, 12.6, -44);

  const sx = 14.6, sz = -42.6;
  box(.09, 1.7, .09, dark, sx, .85, sz);
  box(1.4, .08, .08, dark, sx, 1.35, sz);
  box(.52, .6, .24, flat('#47719a'), sx, 1.18, sz);
  for (const s of [-1, 1]) { box(.42, .14, .14, flat('#47719a'), sx + s * .46, 1.35, sz); mesh(new T.ConeGeometry(.08, .2, 8), straw, sx + s * .74, 1.33, sz).rotation.z = s * Math.PI / 2; }
  mesh(new T.SphereGeometry(.19, 14, 12), flat('#e8d2a0'), sx, 1.7, sz);
  mesh(new T.ConeGeometry(.34, .26, 16), straw, sx, 1.93, sz);
  for (const s of [-1, 1]) mesh(new T.SphereGeometry(.022, 8, 6), dark, sx + s * .07, 1.73, sz + .175);
  post(sx, sz, .28);

  put(model('wooden_crate_02'), 4.4, 0, -25.6, 1.5);
  put(model('wicker_basket_01'), 4.4, .46, -25.6, .3, 1.2);
  post(4.4, -25.6, .55);
}

/* ---------- đường đi, cỏ, hoa, bụi, hàng cây ---------- */
const AVOID = [
  [-20.3, -17.3, 20.8, 17.3], // phố
  [4.2, -24, 8.8, -17], [-21.4, -23.9, 21, -21.1], // đường
  [-18, -29.3, -3, -24.7], [-18, -35.8, -3, -31.3], // luống thảo dược
  [-17.9, -41.1, -4.1, -36], // hồ câu cá
  [5, -39.2, 19.2, -26.8], [15.4, -46.2, 21, -41.5], [4.4, -44.8, 6.8, -42.4], [9.6, -45.6, 12.7, -43.8], // nông trại
];
const clearAt = (x, z, pad = 0) => !AVOID.some(([a, b, c, d]) => x > a - pad && x < c + pad && z > b - pad && z < d + pad);
function scatterPoints(n, x0, z0, x1, z1, pad, r) {
  const out = [];
  for (let tries = 0; out.length < n && tries < n * 6; tries++) {
    const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0);
    if (clearAt(x, z, pad)) out.push([x, z]);
  }
  return out;
}

/* ---------- cỏ ba chiều quanh người chơi ---------- */
// mỗi ô lưới cố định có ba khóm cỏ; chỉ dựng ô nằm quanh và phía trước camera, nên đi lại cỏ không bị "trôi"
const GRASS = TOUCH ? { cell: .7, near: 9, far: 15 } : { cell: .7, near: 12, far: 24 };
const grassOK = (x, z) => {
  if (z > 8.4 && z < 10.75 && Math.abs(x) > .9 && Math.abs(x) < 4.05) return true; // sân trước nhà mình
  // đất ngoài khu dựng sẵn: cỏ mọc khắp, đi xa mấy cũng có
  if (Math.abs(x) > 33 || z < -61 || z > 18 || (z > -17.5 && Math.abs(x) > 21.5)) return true;
  if (z > -17.5) return false;
  if (x > -17.9 && x < -4.1 && z > -41.1 && z < -36) // quanh hồ: cỏ mọc sát bờ đá, trừ mặt nước và bến câu
    return ((x + 11) / 7) ** 2 + ((z + 38.7) / 2.5) ** 2 > 1 && !(x > -12.8 && x < -9.2 && z > -37.3 && z < -35.8);
  return clearAt(x, z, .2);
};
function grassClumpGeo(seed) { // 12 lá cong thon dần, gốc sẫm ngọn sáng
  const r = rand(seed), p = [], n = [], c = [], w = [], idx = [], col = new T.Color();
  const dark = new T.Color('#2f4a17').convertSRGBToLinear(), lite = new T.Color('#8cae46').convertSRGBToLinear();
  for (let b = 0; b < 12; b++) {
    const a = r() * TAU, d = Math.sqrt(r()) * .17, dir = a + (r() - .5) * 2.2, h = .07 + r() * r() * .2, wide = .008 + r() * .008, lean = h * (.2 + r() * .6);
    const dx = Math.cos(dir), dz = Math.sin(dir), first = p.length / 3;
    for (const t of [0, .42, .75, 1]) {
      const y = h * (t - .22 * t * t) / .78, x = Math.cos(a) * d + dx * lean * t * t, z = Math.sin(a) * d + dz * lean * t * t, ww = wide * (1 - t * t);
      col.copy(dark).lerp(lite, Math.min(1, t * 1.15));
      for (const side of t < 1 ? [-1, 1] : [0]) {
        p.push(x - dz * ww * side, y, z + dx * ww * side);
        n.push(dx * .25 - dz * side * .2, .95, dz * .25 + dx * side * .2); // pháp tuyến gần thẳng đứng: cỏ ăn sáng như mặt đất
        c.push(col.r, col.g, col.b);
        w.push(t * t * .03);
      }
    }
    for (const k of [0, 2]) idx.push(first + k, first + k + 1, first + k + 2, first + k + 2, first + k + 1, first + k + 3);
    idx.push(first + 4, first + 5, first + 6);
  }
  const g = new T.BufferGeometry();
  g.setIndex(idx);
  for (const [name, arr, size] of [['position', p, 3], ['normal', n, 3], ['color', c, 3], ['sway', w, 1]]) g.setAttribute(name, new T.Float32BufferAttribute(arr, size));
  return g;
}
function grassMat(radius) { // gió lay ngọn, cỏ thấp dần về 0 ở mép vùng dựng để không bị "nảy" ra
  const m = std({ vertexColors: true, side: T.DoubleSide, roughness: .82, envMapIntensity: .55, emissive: new T.Color(.012, .022, .006) });
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = FLORA.time;
    sh.uniforms.uR = { value: radius };
    sh.vertexShader = 'uniform float uTime;\nuniform float uR;\nattribute float sway;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 wp = instanceMatrix[3].xyz;
      float ph = wp.x * .9 + wp.z * .7 + position.x * 20.0;
      float gust = .8 + .5 * sin(uTime * 1.3 + wp.x * .25 + wp.z * .18);
      transformed.x += sin(uTime * 2.1 + ph) * sway * gust;
      transformed.z += cos(uTime * 1.7 + ph) * sway * .6;
      transformed.y *= 1.0 - smoothstep(uR * .72, uR, distance(wp.xz, cameraPosition.xz));`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  return m;
}
function grassCell(i, j) { // ba khóm của một ô, tính một lần
  const r = rand((((i * 7919 + j * 104729) % 2147483000) + 2147483000) % 2147483000 + 1), out = [];
  r(); r();
  for (let k = 0; k < 3; k++) {
    const x = (i + r()) * GRASS.cell, z = (j + r()) * GRASS.cell, s = .75 + r() * .6, sy = s * (.75 + r() * .55), turn = r() * TAU, v = r();
    if (!grassOK(x, z)) continue;
    const patch = Math.sin(x * .41 + Math.sin(z * .23) * 2) * Math.sin(z * .37 + x * .11), dry = Math.max(0, patch) * .5 + v * .18, lum = .82 + r() * .36 + patch * .12;
    const y = z > 8 ? .014 : -.004; // sân nhà mình cao hơn nền cỏ ngoài
    out[k] = { m: matrixAt(x, y, z, 0, turn, 0, new V3(s, sy * (1 - dry * .3), s)), c: new T.Color(lum * (1 + dry), lum * (1 + dry * .15), lum * (1 - dry * .45)) };
  }
  return out;
}
function floraGrass() {
  const geo = grassClumpGeo(19), cache = new Map();
  const layer = (radius, max) => {
    const im = new T.InstancedMesh(geo, grassMat(radius), max);
    im.instanceMatrix.setUsage(T.DynamicDrawUsage);
    im.setColorAt(0, new T.Color(1, 1, 1));
    im.instanceColor.setUsage(T.DynamicDrawUsage);
    im.frustumCulled = false;
    im.receiveShadow = true;
    im.count = 0;
    scene.add(im);
    return im;
  };
  const area = R => Math.ceil(Math.PI * R * R / GRASS.cell ** 2);
  const inner = layer(GRASS.near, area(GRASS.near) * 2), outer = layer(GRASS.far, area(GRASS.far));
  const dir = new V3(), lastDir = new V3(), last = new V3(1e9, 0, 0);
  const push = (im, t) => { if (t && im.count < im.instanceMatrix.count) { im.setMatrixAt(im.count, t.m); im.setColorAt(im.count, t.c); im.count++; } };
  ANIM.push(() => {
    if (G.zone !== 'town') { inner.count = outer.count = 0; last.x = 1e9; return; } // trong phòng không có cỏ
    camera.getWorldDirection(dir);
    const P = camera.position;
    if (last.distanceToSquared(P) < .3 && lastDir.dot(dir) > .985) return;
    last.copy(P); lastDir.copy(dir);
    const flat = Math.hypot(dir.x, dir.z) || 1, fx = dir.x / flat, fz = dir.z / flat, c = GRASS.cell, R = GRASS.far;
    inner.count = outer.count = 0;
    if (cache.size > 30000) cache.clear(); // đi xa mãi thì không giữ cỏ cũ
    for (let i = Math.floor((P.x - R) / c); i <= (P.x + R) / c; i++) {
      for (let j = Math.floor((P.z - R) / c); j <= (P.z + R) / c; j++) {
        const dx = (i + .5) * c - P.x, dz = (j + .5) * c - P.z, d = Math.hypot(dx, dz);
        if (d > R || (d > 4 && dx * fx + dz * fz < .4 * d)) continue; // ngoài tầm hoặc sau lưng
        const key = trunkKey(i, j);
        let cell = cache.get(key);
        if (!cell) cache.set(key, (cell = grassCell(i, j)));
        push(outer, cell[0]);
        if (d < GRASS.near) { push(inner, cell[1]); push(inner, cell[2]); }
      }
    }
    for (const im of [inner, outer]) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
  });
}

/* ---------- khóm thấp: hoa dại, bụi cây, thảo dược, bồn hoa ---------- */
function floraTuft(b, r, cell, x, z, n, size, lean, y = 0, col = new T.Color(1, 1, 1)) { // vài thẻ toả ra từ một gốc
  const centre = new V3(x, y - .05, z);
  for (let k = 0; k < n; k++) {
    const a = k * TAU / n + r() * .9, d = new V3(Math.cos(a) * lean, 1, Math.sin(a) * lean).normalize();
    floraCard(b, cell, new V3(x + Math.cos(a) * size * .08, y - .008, z + Math.sin(a) * size * .08), d, size * (.78 + r() * .44), centre, col, r() * TAU, false, .012);
  }
}
function floraHerb(cell, seed, tint) { // khóm thảo dược cỡ 0,8 m
  const r = rand(seed), b = floraBuf(), col = new T.Color(tint);
  for (let i = 0; i < 7; i++) floraTuft(b, r, cell, Math.cos(i * 2.4) * .085 * Math.sqrt(i), Math.sin(i * 2.4) * .085 * Math.sqrt(i), 3, i ? .32 : .48, .55, 0, col);
  return floraGeo(b);
}
function floraShrubGeo(seed, cells) { // bụi tròn: thẻ cành lá toả từ lõi ra ngoài
  const r = rand(seed), b = floraBuf(), centre = new V3(0, .2, 0);
  for (let k = 0; k < 84; k++) {
    const a = r() * TAU, up = Math.acos(1 - r() * 1.05);
    const dir = new V3(Math.sin(up) * Math.cos(a), Math.cos(up), Math.sin(up) * Math.sin(a));
    const tone = .62 + r() * .3 + dir.y * .26; // chân bụi tối, ngọn sáng
    floraCard(b, cells[k % cells.length], new V3(dir.x * .27, .1 + dir.y * .32, dir.z * .27), dir.clone().add(new V3(0, .35, 0)).normalize(), .3 + r() * .17, centre, new T.Color(tone, tone, tone), r() * TAU, false, .01);
  }
  return floraGeo(b);
}

function buildNature(tex) {
  const paving = std({ map: tex.paving, normalMap: tex.pavingN, roughness: .92 });
  ground(4.5, -23.6, 8.5, -17, .014, paving, 2.2);
  ground(-21, -23.6, 20.5, -21.4, .016, paving, 2.2);
  const r = rand(97);

  // cỏ
  floraGrass();

  // hoa dại mọc theo cụm
  const flowers = [12, 13, 14].map((cell, k) => { // cúc vàng, vạn thọ cam, hoa hồng phấn
    const rk = rand(31 + k), b = floraBuf();
    floraTuft(b, rk, cell, 0, 0, 5, .27, .42);
    floraTuft(b, rk, 0, 0, 0, 3, .14, 1.1); // lá gốc
    return floraGeo(b);
  });
  const groups = flowers.map(() => []);
  for (const [cx, cz] of scatterPoints(56, -23, -50, 23, -18.5, .7, r)) {
    const k = Math.floor(r() * flowers.length);
    for (let i = 0; i < 3; i++) {
      const x = cx + (r() - .5) * 1.1, z = cz + (r() - .5) * 1.1;
      if (clearAt(x, z, .15)) groups[k].push({ m: matrixAt(x, 0, z, 0, r() * TAU, 0, 1 + r() * .7) });
    }
  }
  flowers.forEach((geo, k) => { if (groups[k].length) instances(geo, floraMat(), groups[k], false, false); });

  // bụi cây ven rào
  const spots = [];
  for (let z = -19; z > -49; z -= 2.3) spots.push([-23.4, z], [23.4, z + 1]);
  for (let x = -21; x < 22; x += 2.6) spots.push([x, -49.3]);
  spots.push([-1.6, -26], [-1.2, -31.5], [-1.8, -38], [1.4, -34], [1.3, -44], [-21, -30], [-21, -38]);
  const bushes = [0, 1, 2].map(() => []);
  spots.forEach(([x, z], i) => bushes[i % 3].push({ m: matrixAt(x + (r() - .5) * .6, 0, z + (r() - .5) * .6, 0, r() * TAU, 0, .7 + r() * .45) }));
  [floraShrubGeo(3, [0, 0, 1]), floraShrubGeo(4, [5, 0]), floraShrubGeo(5, [0, 14, 1])].forEach((geo, k) => instances(geo, floraMat(), bushes[k], true, false)); // bụi thứ ba có hoa
  for (const [x, z] of [[-1.6, -26], [-1.2, -31.5], [-1.8, -38], [1.4, -34], [1.3, -44]]) post(x, z, .45);

  // hàng cây bao quanh: bàng, phượng, bằng lăng, xoài, cau, tre, chuối
  const trees = [];
  const plant = (kind, x, z, s, v = Math.floor(r() * 2)) => trees.push({ kind, v, x, z, s, ry: r() * TAU }); // mỗi cây một dáng
  const mix = (kinds, i) => kinds[i % kinds.length];
  let n = 0;
  for (let z = -19; z > -53; z -= 3.4) {
    plant(mix(['bang', 'tre', 'banglang', 'phuong', 'chuoi', 'xoai'], n), -25.6 + (r() - .5), z + (r() - .5), .85 + r() * .3);
    plant(mix(['xoai', 'cau', 'chuoi', 'phuong', 'cau', 'banglang'], n++), 25.6 + (r() - .5), z + (r() - .5), .85 + r() * .3);
  }
  for (let x = -22; x < 24; x += 3.6) plant(mix(['phuong', 'xoai', 'cau', 'bang', 'banglang'], n++), x + (r() - .5), -52.4 + (r() - .5), .9 + r() * .35);
  for (const [kind, x, z] of [['chuoi', -25.1, -32.6], ['tre', -25.3, -39.8], ['chuoi', -25, -46], ['cau', -24.9, -21], ['chuoi', 25.1, -24.5], ['cau', 24.9, -37], ['tre', 24.9, -50.3], ['chuoi', -8, -50.9], ['cau', 8.5, -50.8]])
    plant(kind, x, z, .85 + r() * .3);
  for (let i = 0; i < 110; i++) {
    const a = i * 2.39996, d = 34 + r() * 40, x = Math.cos(a) * d, z = Math.sin(a) * d - 6;
    if ((Math.abs(x) < 29 && z < 0 && z > -57) || (Math.abs(x) < 25 && Math.abs(z) < 23)) continue;
    plant(mix(['xoai', 'bang', 'cau', 'banglang', 'xoai', 'tre', 'phuong'], i), x, z, 1.05 + r() * .6);
  }
  // hàng thứ hai so le và rặng cây xa che chân trời
  for (let z = -21; z > -56; z -= 4.1) for (const x of [-28.8, 28.8]) plant(mix(['xoai', 'bang', 'cau', 'xoai', 'tre'], n++), x + (r() - .5) * 1.6, z + (r() - .5) * 1.6, 1.1 + r() * .4);
  for (let x = -26; x < 28; x += 4.3) plant(mix(['xoai', 'bang', 'xoai', 'cau'], n++), x + (r() - .5) * 1.8, -56.5 + (r() - .5) * 1.8, 1.1 + r() * .45);
  for (let i = 0; i < 260; i++) {
    const a = i * 2.39996, d = 72 + r() * 30;
    plant(mix(['xoai', 'bang', 'xoai', 'cau'], i), Math.cos(a) * d, Math.sin(a) * d - 16, 1.3 + r() * .8, 0);
  }
  // không còn tường ranh giới: cây nào cũng có thân chặn người
  for (const t of trees) trunk(t.x, t.z, trunkR(t.kind, t.s));
  // vài chậu cây lớn
  // cây bóng mát ở bốn góc quảng trường (đúng chỗ bốn chậu cây lớn trước đây, vật cản giữ nguyên)
  const curb = flat('#a89c8c');
  for (const [kind, x, z, s] of [['phuong', -10.8, 8.6, .8], ['pho', -12.6, -8.8, .9], ['pho', 12.6, -8.8, .9], ['pho', 12.3, 8.8, .9]]) {
    plant(kind, x, z, s);
    cyl(.52, .56, .07, curb, x, .035, z, scene, 20);
    cyl(.44, .44, .02, FARM.dry, x, .072, z, scene, 20);
    post(x, z, .45);
  }
  wildPool(trees);
  wildStart(trees); // chạy trước rừng cây mỗi khung hình để cây vừa dời được vẽ ngay
  floraForest(trees);
  LEAVES.green = cardMat(floraAtlas().clump);


  // bồn hoa dưới cửa sổ: hoa nở khi nhà được giao hàng
  const boxes = new Map(), sprouts = floraBuf(), planterWood = std({ map: tex.planks, color: '#a4744e', roughness: .82 });
  const bb = floraBuf(), rb = rand(53);
  for (let k = 0; k < 6; k++) floraTuft(bb, rb, 12 + k % 3, -.33 + k * .132, (rb() - .5) * .12, 4, .23, .4, .02);
  const bloomGeo = floraGeo(bb);
  for (const id of ['S1', 'S2', 'W0', 'W1', 'W2', 'E1', 'E2']) {
    const h = HOUSES[id];
    h.low.forEach((spec, i) => {
      if (spec.startsWith('door')) return;
      const lx = -h.w / 2 + (i + .5) * h.mw, p = h.world(lx, .24);
      const at = (ox, y, oz = 0) => matrixAt(p.x + Math.cos(h.ry) * ox + Math.sin(h.ry) * oz, y, p.z - Math.sin(h.ry) * ox + Math.cos(h.ry) * oz, 0, h.ry, 0);
      bucket(boxes, planterWood, new T.BoxGeometry(.88, .32, .37), at(0, .17));
      bucket(boxes, planterWood, new T.BoxGeometry(.93, .045, .42), at(0, .345));
      bucket(boxes, FARM.dry, new T.BoxGeometry(.84, .03, .33), at(0, .365));
      for (const ox of [-.27, .02, .29]) floraTuft(sprouts, r, 0, p.x + Math.cos(h.ry) * ox, p.z - Math.sin(h.ry) * ox, 4, .14, .8, .37);
      post(p.x, p.z, .3);
      const bloom = new T.Group();
      put(bloom, p.x, .34, p.z, h.ry);
      mesh(bloomGeo, floraMat(), 0, 0, 0, bloom).receiveShadow = false;
      bloom.visible = false;
      h.blooms.push(bloom);
    });
  }
  addMerged(boxes);
  mesh(floraGeo(sprouts), floraMat()).receiveShadow = false;
}
