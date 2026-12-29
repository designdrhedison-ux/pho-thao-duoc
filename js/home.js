'use strict';
// Căn nhà riêng: sân có cổng sắt, phòng ở bên trong, bày đồ đạc.

const ROOM = { x: 200, z: 0, W: 10, D: 8, H: 3.2, ang: 0, group: null };
const toWorld = (lx, lz) => { const c = Math.cos(ROOM.ang), s = Math.sin(ROOM.ang); return { x: ROOM.x + lx * c + lz * s, z: ROOM.z - lx * s + lz * c }; };
const toLocal = (x, z) => { const c = Math.cos(ROOM.ang), s = Math.sin(ROOM.ang), dx = x - ROOM.x, dz = z - ROOM.z; return { x: dx * c - dz * s, z: dx * s + dz * c }; };

/* ---------- sân trước và cổng sắt ---------- */
const YARD = { gate: null, boxes: [], open: 0, };

function openGate(instant) {
  YARD.boxes[0].off = true;
  YARD.boxes[1].off = YARD.boxes[2].off = false;
  YARD.open = instant ? 1 : Math.max(YARD.open, .001);
  if (instant) swingGate(1);
}
const swingGate = k => { YARD.gate[0].rotation.y = 1.7 * k; YARD.gate[1].rotation.y = -1.7 * k; };
function buildYard(tex) {
  const iron = flat('#2f3b34', { metalness: .65, roughness: .42 }), stone = std({ map: tex.cobble, color: '#e4dccb' });
  const map = new Map();
  const run = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / .14), ry = Math.atan2(-(z1 - z0), x1 - x0);
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n;
      bucket(map, iron, new T.CylinderGeometry(.013, .013, 1.45, 6), matrixAt(x, .73, z));
      bucket(map, iron, new T.ConeGeometry(.028, .09, 6), matrixAt(x, 1.5, z));
    }
    for (const y of [.18, 1.32]) bucket(map, iron, new T.BoxGeometry(len, .045, .035), matrixAt((x0 + x1) / 2, y, (z0 + z1) / 2, 0, ry, 0));
    solid(Math.min(x0, x1) - .05, Math.min(z0, z1) - .05, Math.max(x0, x1) + .05, Math.max(z0, z1) + .05);
  };
  run(-4.2, 8.2, -1.35, 8.2);
  run(1.35, 8.2, 4.2, 8.2);
  run(-4.2, 8.2, -4.2, 10.82);
  run(4.2, 8.2, 4.2, 10.82);
  addMerged(map);
  for (const s of [-1, 1]) {
    box(.26, 2.7, .26, stone, s * 1.22, 1.35, 8.2);
    box(.36, .12, .36, stone, s * 1.22, 2.76, 8.2);
    post(s * 1.22, 8.2, .12);
  }
  box(2.5, .1, .14, iron, 0, 2.62, 8.2);
  for (const s of [-1, 1]) CAM_WALLS.push({ x0: s * 1.22 - .2, z0: 8.05, x1: s * 1.22 + .2, z1: 8.35, h: 2.9 }); // chỉ hai trụ: máy quay nhìn xuyên song cổng, không bị đẩy sát người

  // cổng sắt chụp từ cổng thật, hai cánh bản lề ở ngoài
  const src = MODELS.large_iron_gate, part = k => src.children.find(c => c.name.includes(k));
  const scale = .75;
  YARD.gate = [['_right_door', 1.43], ['_left_door', -1.43]].map(([key, hx]) => {
    const pivot = new T.Group();
    put(pivot, hx * scale, 0, 8.2, 0, scale);
    for (const k of key === '_right_door' ? [key, '_bolt'] : [key]) {
      const m = part(k).clone();
      m.position.set(-hx, 0, 0);
      pivot.add(m);
    }
    return pivot;
  });
  YARD.boxes = [solid(-1.1, 8.12, 1.1, 8.28), solid(1.05, 8.2, 1.25, 9.3), solid(-1.25, 8.2, -1.05, 9.3)];
  YARD.boxes[1].off = YARD.boxes[2].off = true;

  signMesh(1.7, .34, [['NHÀ CỦA BẠN', 120]], {}, 0, 2.4, 8.12, Math.PI);
  openGate(true);
  interact({ x: 0, z: 10.7, r: 1.4, y: 1.2, label: () => G.s.house ? 'Vào nhà' : null, act: () => G.fade(enterHome) });

  // sân cỏ, lối lát đá, bồn hoa, ghế ngồi
  const grass = std({ map: tex.grass, color: '#c8d8a8', roughness: 1 });
  ground(-4.15, 8.3, -.8, 10.85, .014, grass, 2.4);
  ground(.8, 8.3, 4.15, 10.85, .014, grass, 2.4);
  ground(-.8, 8.2, .8, 10.9, .018, std({ map: tex.paving, normalMap: tex.pavingN, roughness: .9 }), 1.6);
  for (const x of [-3, 3]) {
    put(model('planter_box_01'), x, 0, 10.72);
    const bloom = new T.Group();
    put(bloom, x, .34, 10.72);
    for (let k = 0; k < 6; k++)
      sprig(k % 2 ? 'periwinkle_plant' : 'flower_ursinia', k % 2 ? '_05_' : '_d_', -.32 + k * .128, rr(-.06, .06), rr(.9, 1.25), rr(0, TAU), null, bloom);
    solid(x - .48, 10.5, x + .48, 10.95);
  }
  for (const x of [-1.35, 1.35]) { put(model('potted_plant_04'), x, 0, 10.55, rr(0, TAU), 2.2); post(x, 10.55, .2); }
  put(model('painted_wooden_bench'), -3.4, 0, 9.35, Math.PI / 2);
  solid(-3.68, 8.75, -3.12, 9.95);
  interact({ x: -3.4, z: 9.35, r: 1.5, y: .6, label: () => G.s.house ? 'Ngồi nghỉ' : null, act: () => G.sit(-3.4, 9.35, -Math.PI / 2, 1.15) });
  for (const [x, z] of [[2.2, 9], [2.9, 9.6], [3.5, 8.9], [-1.9, 8.9], [2.4, 10.1]])
    sprig('periwinkle_plant', '_06_', x, z, rr(1.4, 2), rr(0, TAU), null, scene);

  ANIM.push((t, dt) => {
    if (YARD.open > 0 && YARD.open < 1) {
      YARD.open = Math.min(1, YARD.open + dt / 1.6);
      swingGate(YARD.open * YARD.open * (3 - 2 * YARD.open));
      renderer.shadowMap.needsUpdate = true;
    }
  });
}

/* ---------- phòng trong nhà ---------- */
const WINDOWS_BACK = [[-3.2, -1.2], [1.2, 3.2]], WINDOW_SIDE = [-1.1, 1.1], SILL = .9, LINTEL = 2.4;

/* ---------- nội thất: vật liệu vẽ bằng canvas, không tải gì ---------- */
const ntR = rand(7);
const NT_CACHE = new Map();
const ntMat = (key, make) => { let v = NT_CACHE.get(key); if (!v) NT_CACHE.set(key, v = make()); return v; };
const ntCanvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
function ntTexOf(c, tile, linear) { // ảnh lặp cho uv tính bằng mét; tile = số mét của một ô ảnh
  const t = new T.CanvasTexture(c);
  if (!linear) t.encoding = T.sRGBEncoding;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = MAXANI;
  t.repeat.set(1 / tile, 1 / tile);
  return t;
}
function ntNormal(c, k) { // ảnh độ cao xám thành bản đồ pháp tuyến
  const w = c.width, h = c.height, src = c.getContext('2d').getImageData(0, 0, w, h).data;
  return ntCanvas(w, h, g => {
    const img = g.createImageData(w, h), d = img.data, H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const nx = (H(x - 1, y) - H(x + 1, y)) * k, ny = (H(x, y + 1) - H(x, y - 1)) * k, l = Math.hypot(nx, ny, 1), i = (y * w + x) * 4;
      d[i] = (nx / l * .5 + .5) * 255; d[i + 1] = (ny / l * .5 + .5) * 255; d[i + 2] = (1 / l * .5 + .5) * 255; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
}
function ntSpeck(g, w, h, n, a, s = 2) { for (let i = 0; i < n; i++) { g.fillStyle = ntR() < .5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`; g.fillRect(ntR() * w, ntR() * h, s, s); } }
function ntBlob(g, W, x, y, r, rgb, a) { // đốm mờ, lặp liền mạch qua mép ảnh
  for (const dx of [-W, 0, W]) for (const dy of [-W, 0, W]) {
    if (x + dx + r < 0 || x + dx - r > W || y + dy + r < 0 || y + dy - r > W) continue;
    const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
    gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr; g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
  }
}
const ntPlaster = () => ntMat('plaster', () => {
  const W = 512;
  const col = ntCanvas(W, W, g => {
    g.fillStyle = '#f6f6f6'; g.fillRect(0, 0, W, W);
    for (let i = 0; i < 70; i++) ntBlob(g, W, ntR() * W, ntR() * W, 30 + ntR() * 70, ntR() < .5 ? '0,0,0' : '255,255,255', ntR() < .5 ? .008 : .02);
    ntSpeck(g, W, W, 9000, .018);
  });
  const hgt = ntCanvas(W, W, g => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, W, W);
    for (let i = 0; i < 2200; i++) ntBlob(g, W, ntR() * W, ntR() * W, 3 + ntR() * 8, ntR() < .5 ? '0,0,0' : '255,255,255', .2);
    ntSpeck(g, W, W, 26000, .08);
  });
  return { map: ntTexOf(col, 1.7), normalMap: ntTexOf(ntNormal(hgt, .9), 1.7, true) };
});
// sàn gỗ xương cá: thanh 9 x 45 cm, ô ảnh 90 cm lặp liền mạch
const ntOak = () => ntMat('oak', () => {
  const W = 512, c = W / 10, k = 5, mod = n => ((n % 10) + 10) % 10;
  const hsh = (i, j) => { const v = Math.sin(mod(i) * 12.9898 + mod(j) * 78.233) * 43758.5453; return v - Math.floor(v); };
  const planks = [];
  for (let j = -k; j < 3 * k; j++) for (let i = -k; i < 3 * k; i++) {
    const d = mod(i - j);
    if (d === 0) planks.push([i * c, j * c, k * c, c, i, j]);
    else if (d === 9) planks.push([i * c, j * c, c, k * c, i, j]);
  }
  const col = ntCanvas(W, W, g => {
    for (const [x, y, w, h, i, j] of planks) {
      const t = hsh(i, j);
      g.fillStyle = `hsl(${27 + t * 7},${36 + hsh(j, i) * 14}%,${36 + t * 14}%)`;
      g.fillRect(x, y, w, h);
      const horiz = w > h;
      for (let s = 0; s < 16; s++) { // vân gỗ chạy dọc thanh
        const at = 3 + hsh(i + s, j + 2 * s) * (c - 6), wob = hsh(s, i + j) * 4;
        g.strokeStyle = t > .5 ? `rgba(70,35,10,${.06 + hsh(s, j) * .14})` : `rgba(255,222,175,${.05 + hsh(s, i) * .1})`;
        g.lineWidth = .8 + hsh(i + s, j) * 1.8;
        g.beginPath();
        for (let q = 0; q <= 8; q++) {
          const u = q / 8 * (horiz ? w : h), v = at + Math.sin(q * .9 + s) * wob * .5;
          q ? g.lineTo(horiz ? x + u : x + v, horiz ? y + v : y + u) : g.moveTo(horiz ? x : x + v, horiz ? y + v : y);
        }
        g.stroke();
      }
      g.strokeStyle = 'rgba(35,18,6,.6)'; g.lineWidth = 1.6; g.strokeRect(x + .8, y + .8, w - 1.6, h - 1.6);
    }
    ntSpeck(g, W, W, 9000, .045);
  });
  const hgt = ntCanvas(W, W, g => {
    for (const [x, y, w, h, i, j] of planks) {
      const v = 150 + hsh(i + 3, j) * 40;
      g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, w, h);
      g.strokeStyle = '#3c3c3c'; g.lineWidth = 3; g.strokeRect(x, y, w, h);
    }
    ntSpeck(g, W, W, 14000, .1);
  });
  return { map: ntTexOf(col, .9), normalMap: ntTexOf(ntNormal(hgt, 1.6), .9, true), rough: .42 };
});
const ntTile = () => ntMat('tile', () => { // gạch terrazzo 60 cm
  const W = 512, col = ntCanvas(W, W, g => {
    g.fillStyle = '#e7e2d6'; g.fillRect(0, 0, W, W);
    const chips = ['#b9ad97', '#d8c9ae', '#9a9183', '#c98f7a', '#8fa58a', '#f4efe4'];
    for (let i = 0; i < 2600; i++) {
      const x = ntR() * W, y = ntR() * W, r = 1.5 + ntR() * 4;
      g.fillStyle = chips[Math.floor(ntR() * chips.length)];
      g.beginPath(); g.moveTo(x + r, y); g.lineTo(x - r * .3, y + r * .8); g.lineTo(x - r * .7, y - r * .5); g.fill();
    }
    g.fillStyle = '#c3bcab';
    for (const u of [0, W / 2]) { g.fillRect(u, 0, 3, W); g.fillRect(0, u, W, 3); }
  });
  const hgt = ntCanvas(W, W, g => { g.fillStyle = '#b0b0b0'; g.fillRect(0, 0, W, W); g.fillStyle = '#404040'; for (const u of [0, W / 2]) { g.fillRect(u, 0, 3, W); g.fillRect(0, u, W, 3); } ntSpeck(g, W, W, 6000, .05); });
  return { map: ntTexOf(col, 1.2), normalMap: ntTexOf(ntNormal(hgt, 1.5), 1.2, true), rough: .28 };
});
const ntTerra = () => ntMat('terra', () => { // gạch nung 20 cm
  const W = 512, n = 5, s = W / n, col = ntCanvas(W, W, g => {
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      g.fillStyle = `hsl(${14 + ntR() * 9},${46 + ntR() * 14}%,${44 + ntR() * 12}%)`; g.fillRect(i * s, j * s, s, s);
      for (let k = 0; k < 6; k++) ntBlob(g, W, i * s + ntR() * s, j * s + ntR() * s, 10 + ntR() * 30, ntR() < .5 ? '60,20,0' : '255,220,190', .16);
    }
    ntSpeck(g, W, W, 9000, .09);
    g.fillStyle = '#c4ae96';
    for (let i = 0; i < n; i++) { g.fillRect(i * s, 0, 5, W); g.fillRect(0, i * s, W, 5); }
  });
  const hgt = ntCanvas(W, W, g => { g.fillStyle = '#a0a0a0'; g.fillRect(0, 0, W, W); ntSpeck(g, W, W, 14000, .16, 3); g.fillStyle = '#303030'; for (let i = 0; i < n; i++) { g.fillRect(i * s, 0, 5, W); g.fillRect(0, i * s, W, 5); } });
  return { map: ntTexOf(col, 1), normalMap: ntTexOf(ntNormal(hgt, 1.8), 1, true), rough: .75 };
});
const ntTatami = () => ntMat('tatami', () => { // chiếu 90 x 180 cm, viền vải hai cạnh dài, trải xen ngang dọc (ô ảnh 3,6 m)
  const W = 1024, U = W / 4, B = 9, mats = [];
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++)
    mats.push((i + j) % 2 ? [i * 2 * U, j * 2 * U + k * U, 2 * U, U] : [i * 2 * U + k * U, j * 2 * U, U, 2 * U]);
  const paint = color => ntCanvas(W, W, g => {
    for (const [x, y, w, h] of mats) {
      const long = w > h, n = long ? w : h;
      g.fillStyle = color ? `hsl(${46 + ntR() * 7},${30 + ntR() * 9}%,${58 + ntR() * 7}%)` : '#808080'; g.fillRect(x, y, w, h);
      for (let t = 0; t < n; t += 4) { // sợi cói chạy ngang lá chiếu
        g.fillStyle = color ? `rgba(${ntR() < .5 ? '110,92,34' : '255,246,206'},${.1 + ntR() * .18})` : '#b6b6b6';
        g.fillRect(long ? x + t : x, long ? y : y + t, long ? 2 : w, long ? h : 2);
      }
      for (const far of [0, 1]) { // viền vải (heri) có hoa văn chấm vàng
        const bx = long ? x : x + far * (w - B), by = long ? y + far * (h - B) : y;
        g.fillStyle = color ? '#2f4a37' : '#989898'; g.fillRect(bx, by, long ? w : B, long ? B : h);
        if (color) { g.fillStyle = 'rgba(214,190,124,.55)'; for (let t = 6; t < n; t += 13) g.fillRect(long ? x + t : bx + 3, long ? by + 3 : y + t, 3, 3); }
      }
      g.fillStyle = color ? 'rgba(40,30,10,.35)' : '#606060'; g.fillRect(x, y, long ? 2 : w, long ? h : 2);
    }
    if (color) ntSpeck(g, W, W, 26000, .06);
  });
  return { map: ntTexOf(paint(true), 3.6), normalMap: ntTexOf(ntNormal(paint(false), .8), 3.6, true), rough: .8 };
});

const ntCarpet = (bg, motif) => ntMat('carpet' + bg + motif, () => {
  const W = 512, col = ntCanvas(W, W, g => {
    g.fillStyle = bg; g.fillRect(0, 0, W, W);
    g.strokeStyle = motif; g.fillStyle = motif; g.lineWidth = 5;
    for (let x = 0; x <= W; x += 128) for (let y = 0; y <= W; y += 128) {
      g.beginPath(); g.moveTo(x, y - 26); g.lineTo(x + 26, y); g.lineTo(x, y + 26); g.lineTo(x - 26, y); g.closePath(); g.stroke();
      g.beginPath(); g.arc(x + 64, y + 64, 9, 0, TAU); g.fill();
    }
    ntSpeck(g, W, W, 26000, .11);
  });
  const hgt = ntCanvas(W, W, g => { g.fillStyle = '#808080'; g.fillRect(0, 0, W, W); ntSpeck(g, W, W, 40000, .3); });
  return { map: ntTexOf(col, 1.2), normalMap: ntTexOf(ntNormal(hgt, .9), 1.2, true), rough: 1 };
});
// giấy dán tường: sọc hoặc hoa dây
const ntPaper = (kind, color) => ntMat('paper' + kind + color, () => ntTexOf(ntCanvas(256, 256, g => {
  g.fillStyle = color; g.fillRect(0, 0, 256, 256);
  if (kind === 'stripe') {
    for (let x = 0; x < 256; x += 64) { g.fillStyle = 'rgba(255,255,255,.42)'; g.fillRect(x + 6, 0, 24, 256); g.fillStyle = 'rgba(168,66,34,.16)'; g.fillRect(x + 40, 0, 3, 256); g.fillRect(x + 48, 0, 3, 256); }
  } else {
    g.fillStyle = 'rgba(255,255,255,.3)'; g.strokeStyle = 'rgba(90,70,30,.14)'; g.lineWidth = 2;
    for (const [x, y] of [[0, 0], [256, 0], [0, 256], [256, 256], [128, 128]]) {
      for (let a = 0; a < 4; a++) { g.save(); g.translate(x, y); g.rotate(a * Math.PI / 2); g.beginPath(); g.moveTo(0, 8); g.bezierCurveTo(26, 16, 30, 46, 0, 58); g.bezierCurveTo(-30, 46, -26, 16, 0, 8); g.fill(); g.stroke(); g.restore(); }
      g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill();
    }
  }
  ntSpeck(g, 256, 256, 2500, .04);
}), kind === 'stripe' ? .55 : .62));

const ntWall = (color, paper) => ntMat('wall' + color + paper, () => {
  const p = ntPlaster();
  return std({ map: paper ? ntPaper(paper, color) : p.map, color: paper ? '#ffffff' : color, normalMap: p.normalMap, roughness: .9, envMapIntensity: .35, emissive: color, emissiveIntensity: .09 });
});
let ntPlanks = null; // ảnh ván thật (Poly Haven) đã có sẵn trong game
const ntWood = (tint, rough = .55) => ntMat('wood' + tint + rough, () => {
  if (!ntPlanks.userData.meter) { const t = ntPlanks.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / 2.6, 1 / 2.6); ntPlanks.userData.meter = t; }
  return std({ map: ntPlanks.userData.meter, color: tint, roughness: rough, envMapIntensity: .35 });
});
const ntFloor = (kind, tint = '#ffffff') => ntMat('floor' + kind + tint, () => {
  if (kind === 'plank') return ntWood(tint, .48);
  const f = kind === 'oak' ? ntOak() : kind === 'tile' ? ntTile() : kind === 'terra' ? ntTerra() : kind === 'tatami' ? ntTatami()
    : kind === 'carpetGame' ? ntCarpet('#2c3150', '#fdbf68') : ntCarpet('#b9a78c', '#e9dfc4');
  return std({ map: f.map, normalMap: f.normalMap, color: tint, roughness: f.rough, envMapIntensity: .35 });
});
const ntCloth = color => ntMat('cloth' + color, () => std({ color, roughness: .93, side: T.DoubleSide, envMapIntensity: .3 }));
const ntPaint = (color, rough = .6, extra) => ntMat('paint' + color + rough + (extra ? JSON.stringify(extra) : ''), () => std(Object.assign({ color, roughness: rough, envMapIntensity: .35 }, extra)));

// hộp có uv tính bằng mét theo mặt, để vân và hạt không bị kéo giãn
function ntBox(w, h, d, x = 0, y = 0, z = 0) {
  const g = new T.BoxGeometry(w, h, d).translate(x, y, z), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(n.getX(i)) > .5) uv.setXY(i, p.getZ(i), p.getY(i));
    else if (Math.abs(n.getY(i)) > .5) uv.setXY(i, p.getX(i), p.getZ(i));
    else uv.setXY(i, p.getX(i), p.getY(i));
  }
  return g;
}

/* ---------- bóng tối góc tường và bóng đổ mềm dưới đồ ---------- */
const ntRound = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.fill(); };
const ntShade = (key, opacity) => ntMat(key, () => new T.MeshBasicMaterial({
  map: ntMat('softTex', () => canvasTex(128, 128, g => { g.fillStyle = 'rgba(0,0,0,.055)'; for (let k = 0; k < 22; k++) ntRound(g, 2 + k * 2, 2 + k * 2, 124 - k * 4, 124 - k * 4, Math.max(2, 34 - k)); })),
  transparent: true, opacity, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
}));
const ntContact = () => ntShade('contact', .95), ntFrameShade = () => ntShade('frameShade', .7);
const ntFlat = (w, d) => new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
const ntIndexed = g => { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); return g; }; // bucket() cần chỉ số
function ntUnder(group, bb) { // bóng tiếp xúc dưới đồ đặt sàn
  const s = bb.getSize(new V3()), c = bb.getCenter(new V3()), m = mesh(ntFlat(s.x + .18, s.z + .18), ntContact(), c.x, .014, c.z, group);
  m.castShadow = m.receiveShadow = false;
}
function ntBehind(group, bb) { // bóng mờ sau khung tranh, kệ treo tường
  const s = bb.getSize(new V3()), c = bb.getCenter(new V3()), m = mesh(new T.PlaneGeometry(s.x + .14, s.y + .14), ntFrameShade(), c.x, c.y - .035, .0008, group);
  m.castShadow = m.receiveShadow = false;
}
function ntAO(room) {
  const { W: w, D: dp, H } = ROOM, parts = new Map();
  const mat = new T.MeshBasicMaterial({
    map: canvasTex(8, 64, g => { const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.55, 'rgba(0,0,0,.09)'); gr.addColorStop(1, 'rgba(0,0,0,.36)'); g.fillStyle = gr; g.fillRect(0, 0, 8, 64); }),
    transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  const q = (len, s, x, y, z, rx, ry, rz = 0) => bucket(parts, mat, new T.PlaneGeometry(len, s), matrixAt(x, y, z, rx, ry, rz));
  for (const [ry, cx, cz, len] of [[0, 0, -dp / 2, w], [Math.PI, 0, dp / 2, w], [Math.PI / 2, -w / 2, 0, dp], [-Math.PI / 2, w / 2, 0, dp]]) {
    const nx = Math.sin(ry), nz = Math.cos(ry), ax = Math.cos(ry), az = -Math.sin(ry); // n: hướng vào phòng, a: dọc tường
    q(len, .5, cx + nx * .25, .003, cz + nz * .25, -Math.PI / 2, ry + Math.PI); // sàn sát chân tường
    q(len, .45, cx + nx * .004, .36, cz + nz * .004, 0, ry); // chân tường
    q(len, .42, cx + nx * .004, H - .35, cz + nz * .004, 0, ry, Math.PI); // dưới phào trần
    q(len, .5, cx + nx * .25, H - .003, cz + nz * .25, Math.PI / 2, ry); // mép trần
    for (const s of [-1, 1]) q(H, .4, cx + ax * s * (len / 2 - .2) + nx * .006, H / 2, cz + az * s * (len / 2 - .2) + nz * .006, 0, ry, s * Math.PI / 2); // góc đứng
  }
  addMerged(parts, room, false);
}

/* ---------- ngoài cửa sổ: phong cảnh xa, hàng rào, bồn hoa ---------- */
function ntOutside(room) {
  const tex = canvasTex(2048, 384, (g, w, h) => {
    const Y = m => h - (m + 1) * 32; // mét sang điểm ảnh, đáy ở -1 m
    const ridge = (base, amp, color, ph) => { g.fillStyle = color; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, Y(base + amp * (.6 * Math.sin(x * .0071 + ph) + .4 * Math.sin(x * .0233 + ph * 2.7)) + ntR() * .05)); g.lineTo(w, h); g.fill(); };
    ridge(4.3, 1.1, '#a9bfd4', 1.3);
    ridge(3.5, .9, '#93acb4', 2.9);
    ridge(2.7, .6, '#86a183', 4.1);
    const haze = g.createLinearGradient(0, Y(5), 0, Y(2)); haze.addColorStop(0, 'rgba(235,240,245,0)'); haze.addColorStop(1, 'rgba(235,240,245,.35)');
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = haze; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
    const clump = (n, lo, hi, r0, r1, colors) => { for (let i = 0; i < n; i++) { const x = ntR() * w, m = lo + ntR() * (hi - lo) + .35 * Math.sin(x * .017); g.fillStyle = colors[i % colors.length]; g.beginPath(); g.arc(x, Y(m), r0 + ntR() * r1, 0, TAU); g.fill(); } };
    clump(1100, 1.1, 2.3, 4, 10, ['#6f8c62', '#7f9c6c', '#8ba877', '#66825a']);
    for (let i = 0; i < 13; i++) { // nhà mái ngói đỏ
      const x = (i + .15 + ntR() * .5) * w / 13, bw = 54 + ntR() * 50, top = 1.75 + ntR() * .55;
      g.fillStyle = ['#f5ecc2', '#fbf6e2', '#f6d9c8'][i % 3]; g.fillRect(x, Y(top), bw, Y(.5) - Y(top));
      g.fillStyle = i % 3 ? '#a84222' : '#8c4a30'; g.beginPath(); g.moveTo(x - 7, Y(top)); g.lineTo(x + bw / 2, Y(top + .75)); g.lineTo(x + bw + 7, Y(top)); g.fill();
      g.fillStyle = '#5b6b72'; for (let k = 10; k < bw - 16; k += 22) g.fillRect(x + k, Y(top - .2), 9, 11);
    }
    clump(620, .55, 1.25, 4, 11, ['#4d6e3e', '#5f8449', '#739a53', '#87a85c']);
    const gr = g.createLinearGradient(0, Y(.7), 0, h); gr.addColorStop(0, '#93ae62'); gr.addColorStop(1, '#6f8c46'); g.fillStyle = gr; g.fillRect(0, Y(.6), w, h - Y(.6));
    for (let i = 0; i < 5200; i++) { const x = ntR() * w, y = Y(.6) + ntR() * (h - Y(.6)); g.fillStyle = ['#a9c277', '#5f7d3c', '#b9cc88', '#54703a'][i % 4]; g.fillRect(x, y, 2, 3); }
    for (let i = 0; i < 700; i++) { g.fillStyle = ['#f8b6ba', '#fdbf68', '#fbf6e2', '#e98a7a'][i % 4]; g.fillRect(ntR() * w, Y(.45) + ntR() * 30, 3, 3); }
  });
  const sky = mesh(new T.CylinderGeometry(22, 22, 12, 56, 1, true, .7, 3.3), new T.MeshBasicMaterial({ map: tex, transparent: true, side: T.BackSide, fog: false, toneMapped: false, depthWrite: false }), 0, 5, 0, room);
  sky.castShadow = sky.receiveShadow = false;
  sky.renderOrder = -1; // vẽ trước kính
  ROOM.backdrop = sky;

  const parts = new Map(), white = ntPaint('#f7f4ea', .7), { W: w, D: dp } = ROOM;
  const picket = (x, z, ry) => { bucket(parts, white, ntBox(.07, .78, .025, 0, .39, 0), matrixAt(x, 0, z, 0, ry, 0)); bucket(parts, white, new T.ConeGeometry(.05, .08, 4).rotateY(Math.PI / 4).scale(1, 1, .36), matrixAt(x, .82, z, 0, ry, 0)); };
  const fz = -dp / 2 - 3.6, fx = w / 2 + 3.6;
  for (let x = -7; x <= fx; x += .17) picket(x, fz, 0);
  for (let z = fz; z <= 5.5; z += .17) picket(fx, z, Math.PI / 2);
  for (const y of [.25, .6]) { bucket(parts, white, ntBox(fx + 7, .05, .02, (fx - 7) / 2, y, fz - .02)); bucket(parts, white, ntBox(.02, .05, 5.5 - fz, fx + .02, y, (5.5 + fz) / 2)); }
  // bồn hoa treo ngoài bậu cửa
  const boxes = [...WINDOWS_BACK.map(([a, b]) => [(a + b) / 2, -dp / 2 - .33, 0, b - a]), [w / 2 + .33, (WINDOW_SIDE[0] + WINDOW_SIDE[1]) / 2, Math.PI / 2, WINDOW_SIDE[1] - WINDOW_SIDE[0]]];
  for (const [x, z, ry, len] of boxes) bucket(parts, ntWood('#a9714a'), ntBox(len - .1, .18, .2), matrixAt(x, SILL - .19, z, 0, ry, 0));
  addMerged(parts, room);
  const flowers = new Map();
  [['flower_ursinia', '_d_', .95], ['periwinkle_plant', '_06_', 1.5]].forEach(([name, key, s], p) => {
    for (const [x, z, ry, len] of boxes) for (let i = p; i < 5; i += 2) {
      const u = -len / 2 + .22 + i * (len - .44) / 4, m = matrixAt(x + u * Math.cos(ry), SILL - .13, z - u * Math.sin(ry), 0, ntR() * TAU, 0, s);
      for (const part of variantParts(name, key)) bucket(flowers, part.mat, ntIndexed(part.geo), m);
    }
  });
  addMerged(flowers, room, false);
}
function ntDusk() { if (ROOM.backdrop) ROOM.backdrop.material.color.set(skyKey === 'dusk' ? '#c99a86' : '#ffffff'); }

/* ---------- ánh sáng trong nhà: mượn hai đèn phố làm đèn hắt ---------- */
function ntFill() {
  const d = skyKey === 'dusk';
  [[1, -2.8, -1.6, d ? .7 : .3], [2, 2.8, 1.4, d ? .55 : .22]].forEach(([n, x, z, i]) => { const p = toWorld(x, z); points[n].position.set(p.x, 2.5, p.z); points[n].intensity = i; });
}
function ntStreetLights() { // trả đèn về chỗ cũ ngoài phố (khớp G.setTime)
  const d = skyKey === 'dusk';
  points[1].position.set(0, 2.7, -9.2); points[1].intensity = d ? 1.1 : 0;
  points[2].position.set(0, 3, 7.4); points[2].intensity = d ? .8 : 0;
}

/* ---------- kiểu tường, sàn, rèm của từng phòng ---------- */
const NT_HOME = { wall: '#f6eecb', accent: '#f3c3bd', floor: 'oak', curtain: '#c1603c' };
function ntApply(f) {
  const S = ROOM.shell;
  S.main.material = ntWall(f.wall, f.paper);
  S.accent.material = ntWall(f.accent || f.wall, f.accent ? f.accentPaper : f.paper);
  S.floor.material = ntFloor(f.floor, f.tint);
  S.curtain.material = S.curtainSide.material = ntCloth(f.curtain);
  S.side.visible = !f.openSide;
  ntDusk();
}

// đất trong chậu cây lớn của bản gốc nặng 54 nghìn tam giác: thay bằng mặt đất nhẹ
function ntSlimPlant() {
  const src = MODELS.potted_plant_02;
  src.updateMatrixWorld(true);
  const soil = std({ roughness: 1, map: canvasTex(128, 128, g => { g.fillStyle = '#3f2c1e'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 1400; i++) { g.fillStyle = ['#2a1b10', '#5a4230', '#6d533c', '#33231a'][i % 4]; g.fillRect(ntR() * 128, ntR() * 128, 2 + ntR() * 3, 2 + ntR() * 3); } }) });
  src.traverse(o => {
    if (!o.isMesh || !o.name.includes('_dirt')) return;
    const bb = new T.Box3().setFromObject(o), c = bb.getCenter(new V3()), r = (bb.max.x - bb.min.x) / 2;
    const geo = new T.CircleGeometry(r, 28), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, (1 - Math.hypot(p.getX(i), p.getY(i)) / r) * .016 + (ntR() - .5) * .006);
    geo.rotateX(-Math.PI / 2).translate(c.x, bb.max.y - .03, c.z);
    geo.computeVertexNormals();
    o.geometry = geo.applyMatrix4(o.matrixWorld.clone().invert());
    o.material = soil;
  });
}

function buildRoom(tex) {
  const d = SKY.day.dir; // xoay phòng cho tường cửa sổ quay về phía mặt trời
  ROOM.ang = Math.round(Math.atan2(-d.x, -d.z) / (Math.PI / 2)) * (Math.PI / 2);
  const room = ROOM.group = new T.Group();
  put(room, ROOM.x, 0, ROOM.z, ROOM.ang);
  const { W: w, D: dp, H } = ROOM;
  ntPlanks = tex.planks;
  const white = ntPaint('#fbf8ee', .55), wood = ntWood('#9a7350', .6), brass = ntPaint('#d9b45a', .28, { metalness: .9, envMapIntensity: 1 });
  const plain = ntPaint('#f6eecb', .92), blush = ntPaint('#f3c3bd', .92); // vật liệu thật đắp khi vào phòng (ntApply)

  const floorGeo = new T.PlaneGeometry(w, dp), fp = floorGeo.attributes.position, uv = floorGeo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, fp.getX(i), fp.getY(i)); // uv tính bằng mét
  floorGeo.rotateX(-Math.PI / 2);
  const S = ROOM.shell = { floor: mesh(floorGeo, plain, 0, 0, 0, room) };
  S.floor.castShadow = false;
  mesh(ntBox(w + .4, .16, dp + .4, 0, H + .08, 0), ntPaint('#fbf8ee', .9, { emissive: '#eef1f8', emissiveIntensity: .46 }), 0, 0, 0, room);

  // bốn bức tường: chừa ô cửa sổ để nắng lọt vào
  const main = new Map(), accent = new Map();
  const wall = (len, holes, place) => {
    let u = -len / 2;
    const seg = (a, b, y0, y1) => place((a + b) / 2, (y0 + y1) / 2, b - a, y1 - y0);
    for (const [a, b] of holes) {
      seg(u, a, 0, H); seg(a, b, 0, SILL); seg(a, b, LINTEL, H);
      u = b;
    }
    seg(u, len / 2, 0, H);
  };
  wall(w + .4, WINDOWS_BACK, (u, y, sw, sh) => bucket(main, plain, ntBox(sw, sh, .2, u, y, -dp / 2 - .1)));
  wall(w + .4, [], (u, y, sw, sh) => bucket(main, plain, ntBox(sw, sh, .2, u, y, dp / 2 + .1)));
  wall(dp, [], (u, y, sw, sh) => bucket(accent, blush, ntBox(.2, sh, sw, -w / 2 - .1, y, u)));
  wall(dp, [WINDOW_SIDE], (u, y, sw, sh) => bucket(main, plain, ntBox(.2, sh, sw, w / 2 + .1, y, u)));
  [S.main] = addMerged(main, room);
  [S.accent] = addMerged(accent, room);

  const glass = new T.MeshStandardMaterial({ color: '#dceeff', transparent: true, opacity: .07, roughness: .03, envMapIntensity: 1.4, depthWrite: false });
  const trim = new Map(), panes = new Map();
  const windowAt = (a, b, place) => { // khung, đố giữa, kính, rèm; place(nhóm, vật liệu, u, y, rộng, cao, dày, lùi)
    const mid = (a + b) / 2, wide = b - a, high = LINTEL - SILL, cy = (SILL + LINTEL) / 2;
    for (const y of [SILL, LINTEL]) place(trim, white, mid, y, wide + .14, .09, .26, 0);
    for (const u of [a, b]) place(trim, white, u, cy, .08, high, .24, 0);
    place(trim, white, mid, cy, .05, high, .07, 0);
    place(trim, white, mid, cy + .25, wide, .05, .07, 0);
    for (const s of [-1, 1]) place(trim, white, mid + s * wide / 4, cy + .5, .022, .5, .05, 0);
    place(trim, white, mid, cy - .32, wide, .022, .05, 0);
    place(trim, white, mid, SILL - .025, wide + .3, .04, .34, .03);
    place(trim, white, mid, SILL - .1, wide + .16, .1, .25, .01);
    place(trim, brass, mid - .05, cy - .1, .022, .12, .09, .02);
    place(panes, glass, mid, cy, wide, high, .004, -.04);
  };
  for (const [a, b] of WINDOWS_BACK) windowAt(a, b, (m, mat, u, y, sw, sh, th, off) => bucket(m, mat, ntBox(sw, sh, th, u, y, -dp / 2 - .08 + off)));
  windowAt(...WINDOW_SIDE, (m, mat, u, y, sw, sh, th, off) => bucket(m, mat, ntBox(th, sh, sw, w / 2 + .08 - off, y, u)));
  for (const pane of addMerged(panes, room, false)) pane.receiveShadow = false;

  // rèm buộc gọn hai bên, treo sát trước bậu cửa
  const drape = side => {
    const g = new T.PlaneGeometry(.46, 2.46, 36, 20), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i) + 1.27, tie = Math.exp(-(((y - 1.02) / .3) ** 2));
      p.setX(i, side * .23 + (x - side * .23) * (1 - .5 * tie));
      p.setZ(i, (.028 - .012 * tie) * Math.sin(x * 55) + .004 * Math.sin(y * 9 + x * 20));
    }
    g.computeVertexNormals();
    return g;
  };
  const cloth = new Map(), red = ntCloth(NT_HOME.curtain), rod = (len, x, z, ry, map = trim) => {
    bucket(map, brass, new T.CylinderGeometry(.015, .015, len, 8).rotateZ(Math.PI / 2), matrixAt(x, 2.53, z, 0, ry, 0));
    for (const s of [-1, 1]) bucket(map, brass, new T.SphereGeometry(.033, 10, 8), matrixAt(x + s * len / 2 * Math.cos(ry), 2.53, z - s * len / 2 * Math.sin(ry), 0, 0, 0));
  };
  const side = new T.Group(), sideTrim = new Map(), sideCloth = new Map(); // rèm cửa sổ bên: tiệm thảo dược có kệ nên cất đi
  room.add(side);
  for (const [a, b] of WINDOWS_BACK) for (const [u, s] of [[a - .14, -1], [b + .14, 1]]) {
    bucket(cloth, red, drape(s), matrixAt(u, 1.27, -dp / 2 + .155, 0, 0, 0));
    bucket(trim, brass, ntBox(.25, .035, .085, u + s * .115, 1.02, -dp / 2 + .155));
  }
  for (const [u, s] of [[WINDOW_SIDE[0] - .14, -1], [WINDOW_SIDE[1] + .14, 1]]) {
    bucket(sideCloth, red, drape(s), matrixAt(w / 2 - .155, 1.27, u, 0, -Math.PI / 2, 0));
    bucket(sideTrim, brass, ntBox(.085, .035, .25, w / 2 - .155, 1.02, u + s * .115));
  }
  rod(6.9, 0, -dp / 2 + .155, 0);
  rod(2.9, w / 2 - .155, 0, Math.PI / 2, sideTrim);
  [S.curtain] = addMerged(cloth, room, false);
  [S.curtainSide] = addMerged(sideCloth, side, false);
  addMerged(sideTrim, side, false);
  S.side = side;

  // len chân tường, cửa ra vào (thêm phào trần, hoa văn giữa trần)
  for (const s of [-1, 1]) {
    for (const [h, t, y] of [[.12, .03, .06], [.018, .042, .129]]) {
      bucket(trim, white, ntBox(t, h, dp - 2 * t, s * (w / 2 - t / 2), y, 0));
      if (s < 0) bucket(trim, white, ntBox(w, h, t, 0, y, -dp / 2 + t / 2));
      else for (const k of [-1, 1]) bucket(trim, white, ntBox(w / 2 - .67, h, t, k * (w / 2 + .67) / 2, y, dp / 2 - t / 2));
    }
    for (const [h, t, y] of [[.075, .075, H - .0375], [.028, .12, H - .089]]) {
      bucket(trim, white, ntBox(w, h, t, 0, y, s * (dp / 2 - t / 2)));
      bucket(trim, white, ntBox(t, h, dp - 2 * t, s * (w / 2 - t / 2), y, 0));
    }
  }
  bucket(trim, white, new T.CylinderGeometry(.32, .36, .028, 36), matrixAt(0, H - .014, 0, 0, 0, 0));
  bucket(trim, white, new T.TorusGeometry(.24, .016, 8, 36).rotateX(Math.PI / 2), matrixAt(0, H - .03, 0, 0, 0, 0));

  // cửa: khuôn, cánh bốn ô nổi, tay gạt
  const dz = dp / 2, dark = ntWood('#7c5a3e', .55), light = ntWood('#a47a55', .55), leaf = new Map();
  for (const s of [-1, 1]) bucket(trim, white, ntBox(.11, 2.29, .07, s * .615, 1.145, dz - .02));
  bucket(trim, white, ntBox(1.45, .11, .085, 0, 2.34, dz - .027));
  bucket(leaf, wood, ntBox(1.1, 2.26, .07, 0, 1.13, dz - .025));
  for (const px of [-.245, .245]) for (const [py, ph] of [[.62, .76], [1.6, .92]]) {
    for (const s of [-1, 1]) {
      bucket(leaf, dark, ntBox(.035, ph, .018, px + s * .185, py, dz - .066));
      bucket(leaf, dark, ntBox(.335, .035, .018, px, py + s * (ph / 2 - .0175), dz - .066));
    }
    bucket(leaf, light, ntBox(.26, ph - .15, .012, px, py, dz - .064));
  }
  bucket(leaf, brass, new T.CylinderGeometry(.034, .034, .012, 16).rotateX(Math.PI / 2), matrixAt(-.49, 1.05, dz - .064, 0, 0, 0));
  bucket(leaf, brass, new T.CylinderGeometry(.011, .011, .05, 8).rotateX(Math.PI / 2), matrixAt(-.49, 1.05, dz - .09, 0, 0, 0));
  bucket(leaf, brass, ntBox(.13, .022, .022, -.435, 1.05, dz - .11));
  for (const y of [.3, 1.95]) bucket(leaf, brass, ntBox(.03, .1, .02, .545, y, dz - .064));
  addMerged(leaf, room);
  for (const m of addMerged(trim, room)) m.castShadow = false;

  // ngoài cửa sổ: sân cỏ và cây
  const lawn = new T.PlaneGeometry(60, 60), luv = lawn.attributes.uv;
  for (let i = 0; i < luv.count; i++) luv.setXY(i, luv.getX(i) * 25, luv.getY(i) * 25);
  lawn.rotateX(-Math.PI / 2);
  mesh(lawn, std({ map: tex.grass, color: '#9fbf7a', roughness: 1 }), 0, -.03, 0, room).castShadow = false;
  const leaves = [], trunks = [];
  for (const [lx, lz, s] of [[-7, -13, 1.2], [-1, -16, 1.4], [6, -12, 1.1], [12, -16, 1.3], [-14, -9, 1], [14, -4, 1.2], [13, 5, 1], [17, -9, 1.4]]) {
    const p = toWorld(lx, lz);
    trunks.push({ m: matrixAt(p.x, 0, p.z, 0, rr(0, TAU), 0, s) });
    canopyItems(p.x, 3.1 * s, p.z, 1.55 * s, 1.35 * s, 120, .8 * s, leaves);
  }
  instances(cardGeo, LEAVES.green, leaves);
  instances(trunkGeo(), std({ map: barkTex, roughness: 1 }), trunks);
  for (const [lx, lz, s] of [[-4.5, -6.5, .8], [-2, -7.5, 1], [2.5, -6.8, .9], [5.5, -7.5, 1], [8, -2.5, .9], [8.5, 2, 1], [-7, -6, .9]]) {
    const p = toWorld(lx, lz);
    sprig('shrub_02', '_a', p.x, p.z, s, rr(0, TAU), null, scene);
  }
  ntOutside(room);
  ntAO(room);

  const out = toWorld(0, dp / 2 - .15);
  interact({ zone: 'home', x: out.x, z: out.z, r: 1.6, y: 1.2, label: () => 'Ra ngoài', act: () => G.fade(leaveHome) });
  room.visible = false; // chỉ vẽ khi đang ở trong nhà
}

function enterHome() {
  G.zone = 'home';
  Object.assign(shadowZone, { x: ROOM.x, z: ROOM.z, half: 9 });
  aimSun();
  const p = toWorld(0, ROOM.D / 2 - 1.6); // đủ xa cửa để máy quay sau lưng còn chỗ
  G.teleport(p.x, p.z, ROOM.ang);
  ntApply(NT_HOME);
  homeLights();
  G.sfx('door');
}
function leaveHome() {
  cancelPlacing();
  G.zone = 'town';
  Object.assign(shadowZone, { x: 0, z: -16, half: 44 });
  aimSun();
  G.teleport(0, 9.9, 0);
  homeLights();
  G.sfx('door');
}
function homeLights() {
  const light = points[0], lamp = PLACED.find(p => CATALOG[p.data.id].mount === 'ceiling');
  ROOM.group.visible = G.zone !== 'town'; // ngoài phố khỏi vẽ phòng
  if (G.zone !== 'home') { light.intensity = 0; if (G.zone === 'town') ntStreetLights(); return; }
  const c = lamp ? lamp.group.getWorldPosition(new V3()) : new V3(ROOM.x, 0, ROOM.z);
  light.position.set(c.x, 2.15, c.z);
  light.intensity = (skyKey === 'dusk' ? 1.5 : .55) * (lamp ? 1 : .5);
  ntFill();
  ntDusk();
}
function sleep() {
  G.fade(() => {
    G.setTime(G.s.time === 'day' ? 'dusk' : 'day');
    ripenAll();
    homeLights();
    G.sfx('success');
    G.say(G.s.time === 'day' ? 'Ngủ một giấc ngon. Trời sáng rồi, cây đã tưới đều chín.' : 'Chợp mắt một lát, trời đã xế chiều. Cây đã tưới đều chín.', 6);
    G.save();
  });
}

/* ---------- đồ đạc ---------- */
const indoorCache = new Map();
function indoor(group) { // đồ trong nhà phản chiếu trời ít hơn đồ ngoài phố
  group.traverse(o => {
    if (!o.isMesh || !o.material.isMeshStandardMaterial || o.material.toneMapped === false) return;
    if (!indoorCache.has(o.material)) {
      const m = o.material.clone();
      m.envMapIntensity = .42;
      indoorCache.set(o.material, m);
    }
    o.material = indoorCache.get(o.material);
  });
  return group;
}
const fromModel = (name, s = 1) => () => {
  const g = new T.Group(), c = model(name);
  c.scale.setScalar(s);
  g.add(c);
  return indoor(g);
};
const images = new Map();
function withImage(item, fn) {
  let im = images.get(item.n);
  if (!im) { im = new Image(); im.src = item.c; images.set(item.n, im); }
  if (im.complete && im.naturalWidth) fn(im);
  else im.addEventListener('load', () => fn(im), { once: true });
}
function paintProducts(tex, items, x0, y0, w, h) { // nền kem, ảnh sản phẩm giữ đúng tỉ lệ
  const g = tex.image.getContext('2d');
  g.fillStyle = '#fbf6e2'; g.fillRect(x0, y0, w, h);
  items.forEach((item, i) => withImage(item, im => {
    const slot = w / items.length, k = Math.min(slot * .9 / im.width, h * .92 / im.height);
    g.drawImage(im, x0 + slot * i + (slot - im.width * k) / 2, y0 + (h - im.height * k) / 2, im.width * k, im.height * k);
    tex.needsUpdate = true;
  }));
  tex.needsUpdate = true;
}
const photoCache = new Map();
const framedPhoto = item => () => {
  if (!photoCache.has(item.n)) {
    const tex = canvasTex(384, 528, g => { g.fillStyle = '#fbf6e2'; g.fillRect(0, 0, 384, 528); });
    paintProducts(tex, [item], 0, 0, 384, 528);
    photoCache.set(item.n, std({ map: tex, emissiveMap: tex, emissive: 0x2c2c2c, roughness: .35, envMapIntensity: .2 }));
  }
  const g = new T.Group();
  box(.56, .74, .03, std({ color: '#6b4a32', roughness: .5, envMapIntensity: .35 }), 0, 0, .016, g);
  mesh(new T.PlaneGeometry(.48, .66), photoCache.get(item.n), 0, 0, .033, g);
  return g;
};
let duoMat;
function duoPhoto() { // khung tranh thật, ảnh đôi 5GF
  const g = new T.Group(), frame = MODELS.hanging_picture_frame_02.clone(true);
  if (!duoMat) {
    const tex = canvasTex(512, 512, c => { c.fillStyle = '#fbf6e2'; c.fillRect(0, 0, 512, 512); });
    tex.flipY = false;
    paintProducts(tex, [W.products.order[7], W.products.order[8]], 0, 114, 512, 296);
    duoMat = std({ map: tex, emissiveMap: tex, emissive: 0x2c2c2c, roughness: .35, envMapIntensity: .2 });
  }
  frame.traverse(o => {
    if (!o.isMesh) return;
    if (o.material.name.includes('_artwork')) o.material = duoMat;
    else if (o.material.name.includes('_glass')) o.visible = false;
  });
  frame.scale.setScalar(1.5);
  g.add(frame);
  return indoor(g);
}
function brighter(make, k, tint) { // gỗ mun trong nhà nhìn đen kịt: nâng sáng cho thấy vân (tint: ngả ấm)
  const cache = new Map();
  return () => {
    const g = make();
    g.traverse(o => {
      if (!o.isMesh) return;
      if (!cache.has(o.material)) {
        const m = o.material.clone();
        m.color.multiplyScalar(k);
        if (tint) m.color.multiply(new T.Color(tint));
        cache.set(o.material, m);
      }
      o.material = cache.get(o.material);
    });
    return g;
  };
}
let ntBookGeo, ntBookMat;
function ntBooks() { // sách xếp trên các đợt kệ gỗ (đợt ở y .11/.39/.67/.96/1.28/1.66, lòng rộng ±.61)
  if (!ntBookGeo) {
    const r = rand(11), list = [], tint = new T.Color();
    const SPINES = ['#7a2f26', '#2f4a6d', '#3d5a3a', '#8a6a3d', '#5b3a55', '#a84222', '#437742', '#c9a66b', '#d8c9a3', '#4a4441', '#97acc8', '#f8b6ba'];
    const add = (w, h, d, x, y, z, color, rz = 0) => {
      const g = new T.BoxGeometry(w, h, d);
      g.deleteAttribute('uv');
      tint.set(color).convertSRGBToLinear();
      const c = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < c.length; i += 3) tint.toArray(c, i);
      g.setAttribute('color', new T.BufferAttribute(c, 3));
      list.push(g.rotateZ(rz).translate(x, y, z));
    };
    const book = (x, y, w, h, d, color, rz) => {
      const z = .2 - d / 2 - r() * .02;
      add(w, h, d, x, y + h / 2, z, color, rz);
      if (!rz && r() < .7) for (const k of [.16, .8]) add(w * 1.02, .009, .002, x, y + h * k, z + d / 2 + .001, '#d9b45a'); // chỉ vàng ở gáy
    };
    [[.11, .24], [.39, .24], [.67, .25], [.96, .28], [1.28, .34], [1.66, .36]].forEach(([y, max], level) => {
      let x = -.57, run = 4 + r() * 8;
      while (x < .55) {
        if (run-- < 0) { // hết một dãy: chồng sách nằm, bình gốm hoặc khoảng trống
          run = 5 + r() * 9;
          const kind = r();
          if (kind < .35 && x < .36) {
            let top = y;
            for (let k = 0; k < 2 + (r() * 2 | 0); k++) { const t = .025 + r() * .02, wide = .15 - k * .012 - r() * .02; add(wide, t, .17, x + .09, top + t / 2, .09, SPINES[r() * SPINES.length | 0]); top += t; }
            x += .2;
          } else if (kind < .55 && x < .42) {
            const color = ['#f5ecc2', '#97acc8', '#fdc57e'][level % 3];
            add(.075, .1, .075, x + .06, y + .05, .08, color); add(.03, .05, .03, x + .06, y + .125, .08, color);
            x += .14;
          } else x += .07 + r() * .08;
          continue;
        }
        const w = .024 + r() * .032, h = max * (.68 + r() * .32), d = .15 + r() * .05;
        if (x + w > .58) break;
        book(x + w / 2, y, w, h, d, SPINES[r() * SPINES.length | 0]);
        x += w + .002;
      }
    });
    ntBookGeo = T.BufferGeometryUtils.mergeBufferGeometries(list);
    ntBookMat = std({ vertexColors: true, roughness: .72, envMapIntensity: .35 });
  }
  const m = new T.Mesh(ntBookGeo, ntBookMat);
  m.castShadow = m.receiveShadow = true;
  return m;
}
function productShelf() {
  const g = new T.Group(), wood = std({ color: '#8a6540', roughness: .6, envMapIntensity: .35 });
  box(1, .045, .22, wood, 0, -.2, .11, g);
  for (const s of [-.4, .4]) box(.04, .12, .18, wood, s, -.28, .09, g);
  [7, 8, 5].forEach((k, i) => {
    const item = W.products.order[k], p = productMesh(item, i === 1 ? .4 : .26);
    p.position.set((i - 1) * .3, -.177, .11);
    g.add(p);
  });
  return g;
}
let rugMat;
function rug() {
  if (!rugMat) rugMat = std({
    roughness: 1, envMapIntensity: .3, map: canvasTex(640, 480, g => {
      const band = (i, c) => { g.fillStyle = c; g.fillRect(i, i, 640 - 2 * i, 480 - 2 * i); };
      band(0, '#f5ecc2'); band(14, '#437742'); band(44, '#f5ecc2'); band(56, '#a84222'); band(70, '#fdc57e');
      g.strokeStyle = '#a84222'; g.lineWidth = 6;
      for (let x = 100; x < 600; x += 74) for (let y = 104; y < 420; y += 68) { g.beginPath(); g.moveTo(x, y - 22); g.lineTo(x + 24, y); g.lineTo(x, y + 22); g.lineTo(x - 24, y); g.closePath(); g.stroke(); }
      for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},.07)`; g.fillRect(Math.random() * 640, Math.random() * 480, 2, 2); }
    }),
  });
  const g = new T.Group(), m = mesh(new T.PlaneGeometry(3.2, 2.4), rugMat, 0, .012, 0, g);
  m.rotation.x = -Math.PI / 2;
  m.castShadow = false;
  return g;
}

const CATALOG = {};
function buildCatalog() {
  const add = (id, name, mount, make, sit) => { CATALOG[id] = { id, name, mount, make, sit }; };
  const P = W.products.order;
  add('bed', 'Giường ban ngày', 'floor', fromModel('vintage_day_bed'), 'bed');
  add('nightstand', 'Tủ đầu giường', 'floor', brighter(fromModel('ClassicNightstand_01'), 2.2));
  add('sofa', 'Ghế sofa', 'floor', brighter(fromModel('sofa_03'), 2), 'sit');
  add('lounge', 'Ghế bành', 'floor', brighter(fromModel('mid_century_lounge_chair'), 1.45), 'sit');
  add('coffee', 'Bàn trà', 'floor', fromModel('CoffeeTable_01'));
  add('round', 'Bàn tròn', 'floor', brighter(fromModel('round_wooden_table_01', .8), 1.5, '#ffe2c4'));
  add('chair', 'Ghế ăn', 'floor', brighter(fromModel('dining_chair_02'), 1.7, '#ffe6cc'), 'sit');
  add('bench', 'Ghế băng gỗ', 'floor', fromModel('painted_wooden_bench'), 'sit');
  const shelfModel = brighter(fromModel('wooden_bookshelf_worn'), 1.3, '#f0cfa8');
  add('bookshelf', 'Kệ sách', 'floor', () => { const g = shelfModel(); g.add(ntBooks()); return g; });
  add('cabinet', 'Tủ ngăn dài', 'floor', brighter(fromModel('modern_wooden_cabinet'), 1.4));
  add('clock', 'Đồng hồ quả lắc', 'floor', fromModel('vintage_grandfather_clock_01'));
  add('plant', 'Chậu cây lớn', 'floor', fromModel('potted_plant_02'));
  add('plant2', 'Chậu cây nhỏ', 'floor', fromModel('potted_plant_04', 2.2));
  add('money', 'Cây kim ngân', 'floor', () => {
    const g = new T.Group(), tree = new T.Group();
    for (const key of ['_bark_c', '_leaves_c']) variantParts('pachira_aquatica_01', key).forEach(p => mesh(p.geo, p.mat, 0, 0, 0, tree));
    tree.position.y = .3;
    g.add(tree);
    cyl(.26, .19, .34, flat('#b5603c'), 0, .17, 0, g);
    return indoor(g);
  });
  add('basket', 'Giỏ mây', 'floor', fromModel('wicker_basket_01', 1.3));
  add('crate', 'Thùng gỗ', 'floor', fromModel('wooden_crate_02'));
  add('rug', 'Thảm', 'rug', rug);
  add('lamp', 'Đèn trần', 'ceiling', fromModel('modern_ceiling_lamp_01'));
  add('duo', 'Tranh đôi 5GF Ceramide Barrier Cream & Ampoule', 'wall', duoPhoto);
  add('p_cream', 'Tranh ' + P[7].n, 'wall', framedPhoto(P[7]));
  add('p_ampoule', 'Tranh ' + P[8].n, 'wall', framedPhoto(P[8]));
  add('p_aloe', 'Tranh ' + P[0].n, 'wall', framedPhoto(P[0]));
  add('p_centella', 'Tranh ' + P[5].n, 'wall', framedPhoto(P[5]));
  add('p_lavender', 'Tranh ' + P[6].n, 'wall', framedPhoto(P[6]));
  add('shelf', 'Kệ mỹ phẩm treo tường', 'wall', productShelf);
}
function sizeOf(def) { // kích thước thật của món đồ khi chưa xoay
  if (!def.size) {
    const bb = new T.Box3().setFromObject(def.make()), s = bb.getSize(new V3());
    def.size = { w: s.x, h: s.y, d: s.z, top: bb.max.y, bottom: bb.min.y };
  }
  return def.size;
}
function defaultFurniture() {
  const q = Math.PI / 2, back = -ROOM.D / 2 + .002, left = -ROOM.W / 2 + .002;
  return [
    ['bed', -4.5, 0, -2, q], ['nightstand', -4.72, 0, -3.45, q], ['rug', 1.3, 0, -.2, 0], ['sofa', 1.3, 0, 1.25, Math.PI],
    ['coffee', 1.3, 0, -.45, 0], ['bookshelf', 4.66, 0, 2.5, -q], ['plant', 4.45, 0, -3.4, 0], ['lamp', 0, ROOM.H - .95, 0, 0],
    ['p_cream', -.55, 1.65, back, 0], ['p_ampoule', .55, 1.65, back, 0], ['duo', left, 1.75, -2, q],
  ].map(([id, x, y, z, r]) => ({ id, x, y, z, r }));
}

const PLACED = [];
function footprint(id, x, z, r) {
  const s = sizeOf(CATALOG[id]), c = Math.abs(Math.cos(r)), n = Math.abs(Math.sin(r));
  const ex = c * s.w / 2 + n * s.d / 2, ez = n * s.w / 2 + c * s.d / 2;
  return { x0: x - ex, x1: x + ex, z0: z - ez, z1: z + ez };
}
const overlap = (a, b, gap = .02) => a.x0 < b.x1 - gap && a.x1 > b.x0 + gap && a.z0 < b.z1 - gap && a.z1 > b.z0 + gap;

function spawnItem(data) {
  const def = CATALOG[data.id];
  if (!def) return;
  const group = def.make(), local = new T.Box3().setFromObject(group); // khung bao khi chưa xoay, để đặt bóng
  group.position.set(data.x, data.y, data.z);
  group.rotation.y = data.r;
  ROOM.group.add(group);
  ROOM.group.updateMatrixWorld(true);
  const item = { data, group, bounds: new T.Box3().setFromObject(group) };
  if (def.mount === 'floor') ntUnder(group, local);
  else if (def.mount === 'wall') ntBehind(group, local);
  PLACED.push(item);
  if (def.sit) {
    const p = toWorld(data.x, data.z), ang = ROOM.ang + data.r;
    item.use = interact({
      zone: 'home', x: p.x, z: p.z, r: def.sit === 'bed' ? 1.9 : 1.6, y: .6,
      label: () => PLACING.id ? null : def.sit === 'bed' ? 'Ngủ một giấc' : 'Ngồi',
      act: () => def.sit === 'bed' ? sleep() : G.sit(p.x, p.z, ang + Math.PI, 1.15),
    });
  }
}
function removeItem(item) {
  ROOM.group.remove(item.group);
  PLACED.splice(PLACED.indexOf(item), 1);
  if (item.use) USE.splice(USE.indexOf(item.use), 1);
}
function loadFurniture() {
  [...PLACED].forEach(removeItem);
  (G.s.furn || []).forEach(spawnItem);
  renderer.shadowMap.needsUpdate = true;
}
function storeFurniture() {
  G.s.furn = PLACED.map(p => p.data);
  renderer.shadowMap.needsUpdate = true;
  homeLights();
  G.save();
}

function homeBlocked(x, z) {
  const p = toLocal(x, z);
  if (Math.abs(p.x) > ROOM.W / 2 - RADIUS || Math.abs(p.z) > ROOM.D / 2 - RADIUS) return true;
  return PLACED.some(({ data }) => {
    if (CATALOG[data.id].mount !== 'floor') return false;
    const b = footprint(data.id, data.x, data.z, data.r);
    return p.x > b.x0 - RADIUS && p.x < b.x1 + RADIUS && p.z > b.z0 - RADIUS && p.z < b.z1 + RADIUS;
  });
}

/* ---------- đặt đồ ---------- */
const PLACING = { id: null, ghost: null, r: 0, data: null, ok: false };
const ghostOk = new T.MeshBasicMaterial({ color: '#4cd964', transparent: true, opacity: .45, depthWrite: false });
const ghostBad = new T.MeshBasicMaterial({ color: '#ff4d3d', transparent: true, opacity: .45, depthWrite: false });

function startPlacing(id) {
  cancelPlacing();
  if (PLACED.length >= 60) return G.say(`Phòng đã đầy đồ. Hãy cất bớt (nhìn vào món đồ, bấm ${K('X', 'Cất')}).`);
  PLACING.id = id;
  PLACING.r = 0;
  PLACING.ghost = CATALOG[id].make();
  PLACING.ghost.traverse(o => { if (o.isMesh) { o.material = ghostOk; o.castShadow = o.receiveShadow = false; } });
  ROOM.group.add(PLACING.ghost);
  updateGhost();
  G.say(CATALOG[id].mount === 'wall'
    ? K('Nhìn lên tường, bấm chuột hoặc E để treo. X để thôi.', 'Nhìn lên tường rồi chạm Đặt. Chạm Thôi để bỏ.')
    : K('Nhìn vào chỗ muốn đặt, bấm chuột hoặc E để đặt. R xoay, X để thôi.', 'Nhìn vào chỗ muốn đặt rồi chạm Đặt. Xoay để quay món đồ.'), 5);
}
function cancelPlacing() {
  if (PLACING.ghost) { ROOM.group.remove(PLACING.ghost); $('#say').classList.remove('on'); }
  PLACING.id = PLACING.ghost = PLACING.data = null;
}
const rotatePlacing = () => { PLACING.r = (PLACING.r + Math.PI / 4) % TAU; };

function aimRay() { // tia nhìn trong hệ toạ độ phòng
  const dir = lookDir(), o = toLocal(PLAYER.x, PLAYER.z);
  const c = Math.cos(ROOM.ang), s = Math.sin(ROOM.ang);
  return { o: new V3(o.x, camTop(), o.z), d: new V3(dir.x * c - dir.z * s, dir.y, dir.x * s + dir.z * c) };
}
function aimPoint(mount, y) {
  const { o, d } = aimRay(), hw = ROOM.W / 2, hd = ROOM.D / 2;
  if (mount === 'wall') {
    let best = null;
    for (const [axis, at, r] of [['z', -hd, 0], ['z', hd, Math.PI], ['x', -hw, Math.PI / 2], ['x', hw, -Math.PI / 2]]) {
      const t = (at - o[axis]) / d[axis];
      if (!(t > 0) || (best && t > best.t)) continue;
      const p = o.clone().addScaledVector(d, t);
      if (Math.abs(p.x) <= hw + .001 && Math.abs(p.z) <= hd + .001) best = { t, p, r, axis, at };
    }
    if (!best) return null;
    best.p[best.axis] = best.at - Math.sign(best.at) * .002;
    return { x: best.p.x, y: clamp(best.p.y, .5, ROOM.H - .4), z: best.p.z, r: best.r };
  }
  const plane = mount === 'ceiling' ? ROOM.H : 0;
  let t = (plane - o.y) / d.y;
  if (!(t > 0 && t < 6)) t = 2.4;
  return { x: clamp(o.x + d.x * t, -hw, hw), y, z: clamp(o.z + d.z * t, -hd, hd) };
}
function wallClear(id, q) { // không che cửa sổ, cửa ra vào, đồ khác trên tường
  const s = sizeOf(CATALOG[id]), y0 = q.y + s.bottom, y1 = q.y + s.top;
  const alongX = Math.abs(Math.sin(q.r)) < .5, u = alongX ? q.x : q.z, lim = (alongX ? ROOM.W : ROOM.D) / 2;
  if (u - s.w / 2 < -lim + .02 || u + s.w / 2 > lim - .02 || y1 > ROOM.H - .02) return false;
  const hits = (a, b, lo, hi) => u + s.w / 2 > a && u - s.w / 2 < b && y1 > lo && y0 < hi;
  if (alongX && q.z < 0 && WINDOWS_BACK.some(([a, b]) => hits(a - .35, b + .35, SILL - .06, 2.56))) return false;
  if (!alongX && q.x > 0 && hits(WINDOW_SIDE[0] - .35, WINDOW_SIDE[1] + .35, SILL - .06, 2.56)) return false;
  if (alongX && q.z > 0 && hits(-.72, .72, 0, 2.4)) return false;
  const me = alongX
    ? { x0: u - s.w / 2, x1: u + s.w / 2, z0: q.z - .25, z1: q.z + .25 }
    : { x0: q.x - .25, x1: q.x + .25, z0: u - s.w / 2, z1: u + s.w / 2 };
  return !PLACED.some(({ data }) => {
    const def = CATALOG[data.id], o = sizeOf(def);
    if (def.mount === 'floor') return o.top > y0 && overlap(me, footprint(data.id, data.x, data.z, data.r));
    if (def.mount !== 'wall' || Math.abs(Math.sin(data.r - q.r)) > .1 || Math.cos(data.r - q.r) < 0) return false;
    const v = alongX ? data.x : data.z;
    return Math.abs(v - u) < (o.w + s.w) / 2 && data.y + o.top > y0 && data.y + o.bottom < y1;
  });
}
function placementOk(id, q) {
  const def = CATALOG[id];
  if (def.mount === 'wall') return wallClear(id, q);
  const me = footprint(id, q.x, q.z, q.r);
  if (me.x0 < -ROOM.W / 2 - .01 || me.x1 > ROOM.W / 2 + .01 || me.z0 < -ROOM.D / 2 - .01 || me.z1 > ROOM.D / 2 + .01) return false;
  if (def.mount === 'floor') {
    if (overlap(me, { x0: -.9, x1: .9, z0: ROOM.D / 2 - 1.3, z1: ROOM.D / 2 })) return false; // chừa lối cửa
    const p = toLocal(PLAYER.x, PLAYER.z);
    if (p.x > me.x0 - RADIUS && p.x < me.x1 + RADIUS && p.z > me.z0 - RADIUS && p.z < me.z1 + RADIUS) return false;
  }
  return !PLACED.some(({ data, bounds }) => {
    const other = CATALOG[data.id];
    if (other.mount === def.mount) return overlap(me, footprint(data.id, data.x, data.z, data.r));
    if (def.mount === 'floor' && other.mount === 'wall') // đồ cao không che tranh đã treo
      return sizeOf(def).h > bounds.min.y && overlap(me, footprint(data.id, data.x, data.z, data.r), 0);
    return false;
  });
}
function updateGhost() {
  if (!PLACING.id) return;
  const def = CATALOG[PLACING.id], s = sizeOf(def);
  const q = aimPoint(def.mount, def.mount === 'ceiling' ? ROOM.H - s.top : 0);
  if (!q) { PLACING.ok = false; PLACING.ghost.visible = false; return; }
  if (def.mount !== 'wall') { // đẩy vào sát tường cho vừa phòng
    q.r = PLACING.r;
    const b = footprint(PLACING.id, 0, 0, q.r);
    q.x = clamp(q.x, -ROOM.W / 2 - b.x0, ROOM.W / 2 - b.x1);
    q.z = clamp(q.z, -ROOM.D / 2 - b.z0, ROOM.D / 2 - b.z1);
  }
  PLACING.ghost.visible = true;
  PLACING.ghost.position.set(q.x, q.y, q.z);
  PLACING.ghost.rotation.y = q.r;
  PLACING.data = { id: PLACING.id, x: q.x, y: q.y, z: q.z, r: q.r };
  PLACING.ok = placementOk(PLACING.id, q);
  PLACING.ghost.traverse(o => o.isMesh && (o.material = PLACING.ok ? ghostOk : ghostBad));
}
function confirmPlacing() {
  if (!PLACING.id) return;
  updateGhost();
  if (!PLACING.ok) return G.say('Chỗ này chưa đặt được.');
  const data = PLACING.data;
  cancelPlacing();
  spawnItem(data);
  storeFurniture();
  G.sfx('place');
}
function aimedItem() {
  const origin = new V3(PLAYER.x, camTop(), PLAYER.z), ray = new T.Ray(origin, lookDir()); // tia qua chấm giữa màn hình
  let best = null, dist = Math.hypot(ROOM.W, ROOM.D); // đặt được xa đến đâu thì cất được xa đến đó
  for (const item of PLACED) {
    if (CATALOG[item.data.id].mount === 'rug') continue;
    const hit = ray.intersectBox(item.bounds, new V3());
    if (hit && hit.distanceTo(origin) < dist) { best = item; dist = hit.distanceTo(origin); }
  }
  if (!best) { // thảm chỉ chọn khi không nhìn vào món nào khác
    for (const item of PLACED) if (CATALOG[item.data.id].mount === 'rug') {
      const hit = ray.intersectBox(item.bounds, new V3());
      if (hit && hit.distanceTo(origin) < dist) { best = item; dist = hit.distanceTo(origin); }
    }
  }
  return best;
}
function removeAimed() {
  const item = aimedItem();
  if (!item) return;
  removeItem(item);
  storeFurniture();
  G.sfx('place');
  G.say(`Đã cất ${CATALOG[item.data.id].name}.`);
}

/* ---------- danh mục đồ (phím B) ---------- */
function thumbnails() {
  const S = 150, stage = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .02, 50);
  stage.background = new T.Color('#efe6c2');
  stage.environment = SKY.day.env;
  const light = new T.DirectionalLight(0xfff2dc, 1.4);
  light.position.set(2, 3, 4);
  stage.add(light, new T.HemisphereLight(0xffffff, 0xb09a78, .5));
  const pr = renderer.getPixelRatio(), canvas = renderer.domElement;
  renderer.setScissorTest(true);
  for (const def of Object.values(CATALOG)) {
    const g = def.make(), bb = new T.Box3().setFromObject(g), c = bb.getCenter(new V3()), r = bb.getSize(new V3()).length() / 2;
    stage.add(g);
    const view = def.mount === 'wall' ? new V3(.25, .1, 1) : def.mount === 'rug' ? new V3(0, 1, .6) : new V3(.7, .5, 1);
    cam.position.copy(c).addScaledVector(view.normalize(), r * 3.4);
    cam.lookAt(c);
    renderer.setViewport(0, 0, S, S);
    renderer.setScissor(0, 0, S, S);
    renderer.render(stage, cam);
    def.thumb.getContext('2d').drawImage(canvas, 0, canvas.height - S * pr, S * pr, S * pr, 0, 0, def.thumb.width, def.thumb.height);
    stage.remove(g);
  }
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, innerWidth, innerHeight);
}
function openCatalog() {
  if (!$('#cat-grid').children.length) {
    const grid = $('#cat-grid');
    for (const def of Object.values(CATALOG)) {
      const b = document.createElement('button'), c = document.createElement('canvas'), t = document.createElement('span');
      c.width = c.height = 150;
      t.textContent = def.name;
      b.append(c, t);
      b.onclick = () => { G.closePanel(); startPlacing(def.id); };
      b.dataset.id = def.id;
      grid.append(b);
      def.thumb = c;
    }
  }
  cancelPlacing();
  G.openPanel('catalog');
  thumbnails(); // vẽ lại mỗi lần mở: ảnh sản phẩm đã kịp tải
}

function buildHome(tex) {
  ntSlimPlant();
  buildCatalog();
  buildRoom(tex);
  buildYard(tex);
  ANIM.push(() => updateGhost());
}
