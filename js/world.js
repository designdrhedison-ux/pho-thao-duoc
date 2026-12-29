'use strict';
// Khu phố: nền đá, nhà ghép từ bộ mặt tiền, tiệm thảo dược, đài phun nước, đồ trang trí, đèn hội.

const W = {}; // những thứ các phần khác cần tới

function ground(x0, z0, x1, z1, y, mat, tile) {
  const g = new T.PlaneGeometry(x1 - x0, z1 - z0);
  g.rotateX(-Math.PI / 2);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / tile, uv.getY(i) * (z1 - z0) / tile);
  const m = mesh(g, mat, (x0 + x1) / 2, y, (z0 + z1) / 2);
  m.castShadow = false;
  return m;
}

/* ---------- mặt tiền nhà ---------- */
const facadeMats = {};
function facadePiece(name) {
  const node = MODELS.modular_urban_apartments_facade.getObjectByName(name);
  if (!node) throw new Error('Thiếu mảnh nhà: ' + name);
  const out = [];
  node.traverse(o => o.isMesh && out.push(o));
  return out;
}
// Mảnh nhà chụp thật chia một mặt phẳng thành hàng nghìn tam giác. Gộp mỗi mảng phẳng về đúng đường viền của nó:
// hình dáng và ảnh dán giữ nguyên, số tam giác còn vài phần trăm. Mảng nào không chắc chắn thì giữ như cũ.
const FLATTENED = new Map();
function flattened(geo) {
  if (!FLATTENED.has(geo)) FLATTENED.set(geo, coplanarMerge(geo));
  return FLATTENED.get(geo);
}
function coplanarMerge(geo) {
  const { position: pos, normal: nor, uv } = geo.attributes, index = geo.index.array, count = index.length / 3;
  if ([pos, nor, uv].some(a => !(a.array instanceof Float32Array) || a.isInterleavedBufferAttribute)) return geo;
  const ids = new Map(), weld = [];
  for (let i = 0; i < pos.count; i++) {
    const k = [pos.getX(i), pos.getY(i), pos.getZ(i), uv.getX(i), uv.getY(i)].map(v => Math.round(v * 1e4)).join();
    if (!ids.has(k)) ids.set(k, i);
    weld[i] = ids.get(k);
  }
  const P = i => new V3().fromBufferAttribute(pos, i), face = [], parent = Array.from({ length: count }, (_, t) => t);
  const find = t => { while (parent[t] !== t) t = parent[t] = parent[parent[t]]; return t; };
  const corners = t => [weld[index[t * 3]], weld[index[t * 3 + 1]], weld[index[t * 3 + 2]]];
  const edges = new Map();
  for (let t = 0; t < count; t++) { // nối các tam giác chung cạnh và cùng nằm trên một mặt phẳng
    const [a, b, c] = corners(t), n = P(b).sub(P(a)).cross(P(c).sub(P(a))).normalize();
    face[t] = { n, key: [n.x, n.y, n.z, n.dot(P(a))].map(v => Math.round(v * 1e3)).join() };
    for (const [u, v] of [[a, b], [b, c], [c, a]]) {
      const k = Math.min(u, v) + '_' + Math.max(u, v), o = edges.get(k);
      if (o === undefined) edges.set(k, t);
      else if (face[o].key === face[t].key) parent[find(t)] = find(o);
    }
  }
  const islands = new Map();
  for (let t = 0; t < count; t++) { const root = find(t); if (!islands.has(root)) islands.set(root, []); islands.get(root).push(t); }
  const out = [], remap = new Map(), arrays = { position: [], normal: [], uv: [] };
  const emit = (i, flat, key = flat ? i + ':' + flat.toArray() : i) => { // flat: thay pháp tuyến đỉnh bằng pháp tuyến mặt
    if (!remap.has(key)) {
      remap.set(key, remap.size);
      for (const name in arrays) { const a = geo.attributes[name]; for (let k = 0; k < a.itemSize; k++) arrays[name].push(a.array[i * a.itemSize + k]); }
      if (flat) arrays.normal.splice(-3, 3, flat.x, flat.y, flat.z);
    }
    return remap.get(key);
  };
  const tilted = (i, n) => n.x * nor.getX(i) + n.y * nor.getY(i) + n.z * nor.getZ(i) < .999;
  for (const tris of islands.values()) {
    const n = face[tris[0]].n, merged = tris.length > 2 && retriangulate(tris, n);
    if (merged && merged.length < tris.length * 3) out.push(...merged.map(i => emit(i, tilted(i, n) && n)));
    else for (const t of tris) out.push(emit(index[t * 3]), emit(index[t * 3 + 1]), emit(index[t * 3 + 2]));
  }
  function retriangulate(tris, n) {
    const e1 = new V3(Math.abs(n.y) < .9 ? 0 : 1, Math.abs(n.y) < .9 ? 1 : 0, 0).cross(n).normalize(), e2 = n.clone().cross(e1);
    const at = i => { const p = P(i); return new T.Vector2(p.dot(e1), p.dot(e2)); };
    const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    const directed = new Set(), used = new Set();
    let area = 0;
    for (const t of tris) {
      const [a, b, c] = corners(t);
      directed.add(a + '_' + b).add(b + '_' + c).add(c + '_' + a);
      used.add(a).add(b).add(c);
      area += cross(at(a), at(b), at(c));
    }
    // ảnh dán phải trải đều trên mặt phẳng, nếu không thì bỏ đỉnh giữa sẽ đổi hình
    const [a0, b0, c0] = corners(tris[0]), A = at(a0), B = at(b0), C = at(c0), d = cross(A, B, C);
    for (const i of used) {
      const p = at(i), wb = cross(A, p, C) / d, wc = cross(A, B, p) / d;
      for (const get of [k => uv.getX(k), k => uv.getY(k)]) if (Math.abs(get(a0) + (get(b0) - get(a0)) * wb + (get(c0) - get(a0)) * wc - get(i)) > 2e-3) return null;
    }
    const next = new Map();
    for (const k of directed) {
      const [a, b] = k.split('_').map(Number);
      if (directed.has(b + '_' + a)) continue;
      if (next.has(a)) return null; // đường viền chạm nhau tại một đỉnh
      next.set(a, b);
    }
    const loops = [];
    while (next.size) {
      const loop = [];
      let i = next.keys().next().value;
      while (next.has(i)) { loop.push(i); const j = next.get(i); next.delete(i); i = j; }
      if (i !== loop[0]) return null;
      loops.push(loop);
    }
    const size = loop => loop.reduce((sum, i, k) => { const p = at(i), q = at(loop[(k + 1) % loop.length]); return sum + p.x * q.y - q.x * p.y; }, 0);
    const outer = loops.filter(l => size(l) > 0), holes = loops.filter(l => size(l) < 0);
    if (outer.length !== 1) return null;
    const ring = [outer[0], ...holes].flat(), edge = new Set(ring);
    // đỉnh giữa (sẽ bị bỏ) phải có pháp tuyến phẳng; đỉnh viền bị làm mềm thì khi gộp được trả về pháp tuyến mặt
    for (const i of used) if (!edge.has(i) && tilted(i, n)) return null;
    const faces = T.ShapeUtils.triangulateShape(outer[0].map(at), holes.map(h => h.map(at)));
    let got = 0;
    const result = faces.flatMap(([a, b, c]) => {
      const s = cross(at(ring[a]), at(ring[b]), at(ring[c]));
      got += Math.abs(s);
      return s < 0 ? [ring[a], ring[c], ring[b]] : [ring[a], ring[b], ring[c]];
    });
    return Math.abs(got - area) < 1e-4 ? result : null;
  }
  const g = new T.BufferGeometry();
  for (const name in arrays) g.setAttribute(name, new T.BufferAttribute(new Float32Array(arrays[name]), geo.attributes[name].itemSize));
  g.setIndex(out);
  return g;
}
function plaster(tint) {
  if (!facadeMats[tint]) {
    const src = facadePiece('wall_standard_standard_01')[0].material, m = src.clone();
    m.map = null; // ảnh gốc màu nâu đều, bỏ đi để tô được màu pastel
    m.color.set(tint);
    m.roughness = .92;
    facadeMats[tint] = m;
  }
  return facadeMats[tint];
}
const trimMat = () => facadePiece('cornice_standard_standard_01')[0].material;

function interiorTexture() {
  return canvasTex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#2b2420'); gr.addColorStop(1, '#4a3b2e');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c9a77c'; // rèm hai bên
    for (const [x, dir] of [[22, 1], [234, -1]]) {
      for (let i = 0; i < 6; i++) {
        g.fillStyle = i % 2 ? '#b9976e' : '#d9bd92';
        g.fillRect(x + dir * i * 9 - (dir < 0 ? 9 : 0), 10, 9, 236);
      }
    }
    g.fillStyle = '#6d5840'; g.fillRect(90, 190, 76, 50);
    g.fillStyle = '#e8d6a8'; g.beginPath(); g.arc(128, 70, 16, 0, TAU); g.fill();
  }, true);
}

const HOUSES = {};
function building(id, o) {
  const { x, z, ry, w, n, floors, tint, ground: low, upper, depth = 6, back = true, backDoor = -1 } = o; // đi vòng ra sau được nên lưng nhà nào cũng có cửa sổ
  const mw = w / n, H = floors * 3, sx = mw / 3;
  const base = matrixAt(x, 0, z, 0, ry, 0);
  const parts = W.facade[ry] || (W.facade[ry] = new Map()); // gộp theo dãy phố (cùng hướng nhà) và chất liệu, dựng ở cuối buildHouses
  const at = (lx, ly, lz, rot = 0, scaleX = 1) => base.clone().multiply(matrixAt(lx, ly, lz, 0, rot, 0, new V3(scaleX, 1, 1)));
  const add = (name, m) => {
    for (const piece of facadePiece(name)) {
      const mat = /plaster/.test(piece.material.name) ? plaster(tint) : piece.material;
      bucket(parts, mat, flattened(piece.geometry), m);
    }
  };
  const module = (spec, m) => {
    add('wall_' + spec, m);
    if (!spec.startsWith('standard')) add(spec, m);
  };

  for (let f = 0; f < floors; f++) {
    for (let i = 0; i < n; i++) {
      const spec = f === 0 ? low[i] : upper[(i + f) % upper.length];
      const right = -w / 2 + (i + 1) * mw;
      module(spec, at(right, f * 3, 0, 0, sx));
      if (f) add('cornice_standard_standard_01', at(right, f * 3 - .1, .001, 0, sx));
      if (f === 0 && !spec.startsWith('door')) bucket(parts, trimMat(), new T.BoxGeometry(mw, .3, .14), at(right - mw / 2, .15, .05));
    }
    for (const side of [-1, 1]) add('wall_pier_standard_01', at(side * w / 2, f * 3, .002));
  }
  // mái đua quanh nhà và trụ góc
  const dn = Math.round(depth / 3), md = depth / dn;
  for (let i = 0; i < n; i++) add('crown_standard_standard_01', at(-w / 2 + (i + 1) * mw, H, 0, 0, sx));
  for (let k = 0; k < dn; k++) {
    add('crown_standard_standard_01', at(w / 2, H, -depth + md * k, Math.PI / 2, md / 3));
    add('crown_standard_standard_01', at(-w / 2, H, -md * k, -Math.PI / 2, md / 3));
  }
  for (let i = 0; i < n; i++) add('crown_standard_standard_01', at(-w / 2 + i * mw, H, -depth, Math.PI, sx));
  for (const side of [-1, 1]) add('crown_pier_pedestal_01', at(side * w / 2, H, 0));

  const wallPlane = (pw, lx, lz, rot) => {
    const g = new T.PlaneGeometry(pw, H), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * pw / 3, -uv.getY(i) * H / 3);
    bucket(parts, plaster(tint), g, at(lx, H / 2, lz, rot));
  };
  wallPlane(depth, -w / 2, -depth / 2, -Math.PI / 2);
  wallPlane(depth, w / 2, -depth / 2, Math.PI / 2);
  if (back) {
    for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++)
      module(f ? 'window_centered_small_02' : i === backDoor ? 'door_centered_small_01' : 'window_centered_small_03', at(-w / 2 + i * mw, f * 3, -depth, Math.PI, sx));
  } else wallPlane(w, 0, -depth, Math.PI);

  bucket(parts, W.roofMat, new T.PlaneGeometry(w, depth), matrixAt(x, H + .02, z, 0, ry, 0).multiply(matrixAt(0, 0, -depth / 2, -Math.PI / 2, 0, 0)));

  // phía sau cửa kính là phòng tối có rèm; bật sáng khi nhà "vui"
  const inside = std({ map: W.interiorTex, emissiveMap: W.interiorTex, emissive: 0xffb45e, emissiveIntensity: 0, roughness: 1 });
  const planes = back ? [[0, -.32, 0], [0, -depth + .32, Math.PI]] : [[0, -.32, 0]];
  mesh(T.BufferGeometryUtils.mergeBufferGeometries(planes.map(([lx, lz, rot]) => {
    const g = new T.PlaneGeometry(w - .02, H), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * n, uv.getY(i) * floors);
    return g.applyMatrix4(at(lx, H / 2, lz, rot));
  })), inside).castShadow = false;

  const cs = Math.cos(ry), sn = Math.sin(ry);
  const world = (lx, lz) => ({ x: x + lx * cs + lz * sn, z: z - lx * sn + lz * cs });
  const corners = [world(-w / 2, -depth), world(w / 2, -depth), world(-w / 2, .2), world(w / 2, .2)];
  const rect = solid(Math.min(...corners.map(c => c.x)), Math.min(...corners.map(c => c.z)),
    Math.max(...corners.map(c => c.x)), Math.max(...corners.map(c => c.z)));
  const di = low.findIndex(s => s.startsWith('door'));
  const doorX = -w / 2 + (di + .5) * mw;
  const backX = -w / 2 + (backDoor + .5) * mw;
  HOUSES[id] = { id, ry, w, n, mw, H, low, world, rect, inside, doorX, backX, depth, door: world(doorX, .75), blooms: [] };
  return HOUSES[id];
}

function buildHouses() {
  W.interiorTex = interiorTexture();
  W.facade = {};
  W.roofMat = flat('#5a4038', { roughness: 1 });
  const D1 = 'door_centered_small_01', D2 = 'door_centered_small_02', DL = 'door_centered_large_01', DW = 'door_window_small_01', DG = 'door_window_small_03';
  const S = 'window_centered_small_03', B = 'window_centered_double_03', L = 'window_centered_large_03';
  const s2 = 'window_centered_small_02', b2 = 'window_centered_double_02', l2 = 'window_centered_large_02';
  const north = (id, x, w, n, floors, tint, low, upper, backDoor) => building(id, { x, z: -11, ry: 0, w, n, floors, tint, ground: low, upper, back: true, backDoor });
  const south = (id, x, w, n, floors, tint, low, upper) => building(id, { x, z: 11, ry: Math.PI, w, n, floors, tint, ground: low, upper });
  const west = (id, z, w, n, floors, tint, low, upper) => building(id, { x: -14, z, ry: Math.PI / 2, w, n, floors, tint, ground: low, upper });
  const east = (id, z, w, n, floors, tint, low, upper) => building(id, { x: 14, z, ry: -Math.PI / 2, w, n, floors, tint, ground: low, upper });

  north('N0', -16.5, 6, 2, 2, PAL.pink, [S, D2], [s2], 1);
  north('N1', -9, 9, 3, 2, PAL.blue, [S, D1, S], [s2, b2], 1);
  north('SHOP', 0, 9, 3, 2, PAL.cream, [DG, DL, 'door_window_small_07'], [l2, b2, l2]);
  north('N2', 11.5, 6, 2, 2, PAL.peach, [D2, S], [b2], 0);
  north('N3', 17.5, 6, 2, 2, '#d98a6c', [S, D1], [s2], 0);
  south('S0', -16.5, 6, 2, 3, PAL.amber, [D2, S], [s2]);
  south('S1', -9, 9, 3, 2, PAL.pink, [B, D1, S], [s2, b2]);
  south('HOME', 0, 9, 3, 2, PAL.cream, [S, DL, S], [l2]);
  south('S2', 9, 9, 3, 2, PAL.peach, [S, DW, S], [b2, s2]);
  south('S3', 16.5, 6, 2, 3, PAL.blue, [S, D2], [s2]);
  west('W0', -8, 6, 2, 2, PAL.cream, [D1, S], [s2]);
  west('W1', -.5, 9, 3, 3, PAL.peach, [S, D2, S], [s2, b2]);
  west('W2', 7.5, 7, 2, 2, PAL.blue, [DW, S], [b2]);
  east('E0', -8, 6, 2, 2, PAL.pink, [S, D1], [s2]);
  east('E1', -.5, 9, 3, 3, PAL.cream, [S, DW, S], [b2, s2]);
  east('E2', 7.5, 7, 2, 2, PAL.amber, [S, D2], [l2]);
  Object.values(W.facade).forEach(row => addMerged(row));
}

/* ---------- chậu hoa dưới cửa sổ, khói bếp ---------- */
const smokeTex = canvasTex(128, 128, g => {
  for (let i = 0; i < 26; i++) {
    const x = rr(36, 92), y = rr(36, 92), r = rr(14, 34), gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  }
});
function chimney(house) {
  const p = house.world(house.w / 4, -2.4);
  box(.55, 1.1, .55, flat('#8a5a48'), p.x, house.H + .5, p.z);
  box(.7, .12, .7, flat('#4c3a34'), p.x, house.H + 1.08, p.z);
  const puffs = Array.from({ length: 6 }, (_, i) => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0 }));
    s.userData.phase = i / 6;
    scene.add(s);
    return s;
  });
  ANIM.push(t => {
    for (const s of puffs) {
      const k = (t * .12 + s.userData.phase) % 1;
      s.visible = house.happy === true;
      s.position.set(p.x + k * 1.1 + Math.sin(k * 9) * .12, house.H + 1.2 + k * 2.6, p.z);
      s.scale.setScalar(.35 + k * 1.3);
      s.material.opacity = .5 * Math.sin(Math.PI * k);
    }
  });
}
function cheer(id) { // nhà sáng đèn, trổ hoa, có khói
  const h = HOUSES[id];
  h.happy = true;
  h.inside.emissiveIntensity = 1.35;
  for (const b of h.blooms) b.visible = true;
  renderer.shadowMap.needsUpdate = true;
}

/* ---------- đài phun nước ---------- */
function rippleNormal() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d'), img = g.createImageData(256, 256);
  const waves = [[3, 1, 0], [-2, 4, 2], [5, -3, 4], [1, 7, 1]];
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    let dx = 0, dy = 0;
    for (const [kx, ky, p] of waves) {
      const s = Math.cos(TAU * (kx * x + ky * y) / 256 + p) / Math.hypot(kx, ky);
      dx += s * kx; dy += s * ky;
    }
    const nx = -dx * .1, ny = -dy * .1, l = Math.hypot(nx, ny, 1), i = (y * 256 + x) * 4;
    img.data[i] = (nx / l * .5 + .5) * 255; img.data[i + 1] = (ny / l * .5 + .5) * 255; img.data[i + 2] = (1 / l * .5 + .5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}
function buildFountain(tex) {
  const nor = tex.cobbleN.clone();
  nor.repeat.set(10, 2); nor.needsUpdate = true;
  const stone = std({ color: '#d8cfbd', normalMap: nor, roughness: .8 });
  const lathe = pts => mesh(new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), 48), stone);
  lathe([[2.75, 0], [2.6, .12], [2.55, .52], [2.72, .6], [2.74, .74], [2.62, .8], [2.34, .78], [2.3, .25], [0, .22]]);
  lathe([[.6, .22], [.48, .42], [.3, .55], [.24, 1.25], [.42, 1.42], [.98, 1.62], [1.06, 1.78], [.94, 1.82], [.86, 1.66], [.2, 1.62], [.16, 2.02], [.42, 2.1], [.55, 2.2], [.55, 2.3], [0, 2.3]]);
  const ripple = rippleNormal();
  ripple.repeat.set(3, 3);
  const water = std({ color: '#5d93a6', normalMap: ripple, roughness: .04, metalness: .35, transparent: true, opacity: .86, envMapIntensity: 1.5 });
  water.normalScale.set(.35, .35);
  for (const [r, y] of [[2.32, .64], [.9, 1.74]]) {
    const m = mesh(new T.CircleGeometry(r, 48), water, 0, y, 0);
    m.rotation.x = -Math.PI / 2; m.castShadow = false;
  }
  const streaks = canvasTex(256, 256, g => {
    for (let i = 0; i < 240; i++) {
      const x = rnd() * 256, y = rnd() * 256, l = rr(20, 90);
      g.fillStyle = `rgba(255,255,255,${rr(.15, .6)})`;
      g.fillRect(x, y, rr(1, 2.6), l);
      g.fillRect(x, y - 256, 2, l);
    }
  }, true);
  streaks.repeat.set(5, 1);
  const falls = mesh(new T.CylinderGeometry(1.02, 1.14, 1.12, 48, 1, true),
    new T.MeshBasicMaterial({ map: streaks, transparent: true, opacity: .5, depthWrite: false, side: T.DoubleSide }), 0, 1.2, 0);
  falls.castShadow = falls.receiveShadow = false;
  const drops = 160, pos = new Float32Array(drops * 3), seeds = Array.from({ length: drops }, () => [rnd() * TAU, rnd(), rr(1.05, 1.45)]);
  const pg = new T.BufferGeometry();
  pg.setAttribute('position', new T.BufferAttribute(pos, 3));
  const pts = new T.Points(pg, new T.PointsMaterial({ map: haloTex, size: .09, transparent: true, depthWrite: false, opacity: .8, color: '#eaf6ff' }));
  pts.frustumCulled = false;
  scene.add(pts);
  ANIM.push(t => {
    ripple.offset.set(t * .03, t * .045);
    streaks.offset.y = t * .9;
    for (let i = 0; i < drops; i++) {
      const [a, p, r] = seeds[i], k = (t * 1.6 + p) % 1;
      pos[i * 3] = Math.cos(a) * (r + k * .25);
      pos[i * 3 + 1] = .66 + Math.sin(Math.PI * k) * .22;
      pos[i * 3 + 2] = Math.sin(a) * (r + k * .25);
    }
    pg.attributes.position.needsUpdate = true;
  });
  post(0, 0, 2.76);

  // bộ đôi 5GF xuất hiện trên đỉnh đài ở đêm hội
  const pair = new T.Group();
  const cream = productMesh(W.products.order[7], .46), ampoule = productMesh(W.products.order[8], .8);
  cream.position.x = -.2; ampoule.position.x = .26;
  pair.add(cream, ampoule, halo('#ffd9a0', 2.6, 0, .4, 0, pair, .55));
  pair.position.set(0, 2.3, 0);
  pair.visible = false;
  scene.add(pair);
  W.pair = pair;
  ANIM.push(t => { pair.rotation.y = t * .35; });
}

/* ---------- tiệm thảo dược ---------- */
function buildShop(tex) {
  const wood = std({ map: tex.planks, color: '#b99470', roughness: .7 });
  const dark = flat('#4a3326');
  signMesh(5.4, .8, [['TIỆM THẢO DƯỢC', 108]], {}, 0, 3.28, -10.64);
  box(5.55, .92, .08, dark, 0, 3.28, -10.72);

  const stripes = canvasTex(512, 128, (g, w, h) => {
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? PAL.cream : PAL.green; g.fillRect(i * 32, 0, 32, h); }
  });
  const cloth = std({ map: stripes, side: T.DoubleSide, roughness: .95 });
  for (const sx of [-2.95, 2.95]) { // hai mái hiên hai bên, chừa cửa chính thoáng
    const a = mesh(new T.PlaneGeometry(2.9, 1.3), cloth, sx, 2.62, -10.36);
    a.rotation.x = -Math.PI / 2 + .42;
    const v = mesh(new T.PlaneGeometry(2.9, .2), cloth, sx, 2.25, -9.77);
    v.castShadow = false;
  }

  // kệ trưng bày sản phẩm
  let k = 0;
  const shelf = W.products.shelf, boards = new Map();
  for (const cx of [-3, 3]) {
    for (const y of [.5, 1.04, 1.58]) {
      bucket(boards, wood, new T.BoxGeometry(2.5, .05, .42), matrixAt(cx, y, -10.52));
      for (let i = 0; i < 6; i++, k++) {
        const item = shelf[k % shelf.length];
        put(productMesh(item, .36), cx - 1.03 + i * .41, y + .025, -10.5);
      }
    }
    for (const sx of [-1.25, 1.25]) bucket(boards, dark, new T.BoxGeometry(.07, 1.9, .44), matrixAt(cx + sx, .95, -10.52));
    solid(cx - 1.3, -11, cx + 1.3, -10.28);
  }
  addMerged(boards);

  // xe quầy pha chế
  put(model('CoffeeCart_01'), -2.7, 0, -8.7);
  solid(-3.75, -9.25, -1.65, -8.15);
  W.cartTop = new T.Group();
  W.cartTop.position.set(-2.55, 1.06, -8.62);
  scene.add(W.cartTop);
  W.redBox = new T.Group(); // hộp đỏ khoá kín của ngoại: đầu mối của cốt truyện
  box(.3, .16, .2, flat('#A84222', { roughness: .45 }), 0, .08, 0, W.redBox);
  box(.31, .03, .21, flat('#FDC57E', { roughness: .4 }), 0, .11, 0, W.redBox);
  box(.05, .06, .02, flat('#FDC57E', { roughness: .4 }), 0, .09, .11, W.redBox);
  W.redBox.position.set(-3.1, 1.06, -8.62);
  scene.add(W.redBox);

  // bảng đơn hàng trên giá gỗ
  const easel = new T.Group();
  for (const [lx, lz, tilt] of [[-.55, .05, .09], [.55, .05, .09], [0, -.42, -.26]]) {
    const leg = box(.06, 1.75, .06, dark, lx, .86, lz, easel);
    leg.rotation.x = -tilt;
  }
  box(1.34, 1.02, .05, wood, 0, 1.28, .06, easel);
  W.board = signMesh(1.22, .9, [['ĐƠN HÀNG', 80]], { bg: '#27362b', fg: '#fdf6df', border: null }, 0, 1.28, .092, 0, easel);
  put(easel, 2.55, 0, -8.55, -.22);
  solid(1.9, -9.05, 3.2, -8.3);

  put(model('wooden_crate_02'), 4.55, 0, -9.9, .2);
  put(model('wicker_basket_01'), 4.55, .5, -9.8, .4, 1.3);
  put(model('standing_chalkboard_01'), 9.3, 0, 2.4, -2.1);
  solid(4.2, -10.6, 4.95, -9.2);
  post(9.3, 2.4, .5);
}

/* ---------- đồ trang trí quảng trường ---------- */
function buildPlaza() {
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2, x = Math.cos(a) * 4.7, z = Math.sin(a) * 4.7;
    const face = Math.atan2(-x, -z); // quay mặt vào đài nước
    put(model('painted_wooden_bench'), x, 0, z, face);
    post(x, z, .55);
    interact({ x, z, r: 1.5, y: .7, label: () => 'Ngồi nghỉ', act: () => G.sit(x, z, face + Math.PI, 1.12) });
  }
  const iron = flat('#2b2b2e', { metalness: .6, roughness: .45 });
  W.lampGlass = std({ color: '#fff2d6', emissive: 0xffb45e, emissiveIntensity: 0, roughness: .2 });
  W.lampHalos = [];
  const lamps = new Map();
  for (const [x, z] of [[-8.5, -6.5], [8.5, -6.5], [-8.5, 6.5], [8.5, 6.5]]) {
    bucket(lamps, iron, new T.CylinderGeometry(.05, .09, 2.9, 14), matrixAt(x, 1.45, z));
    bucket(lamps, iron, new T.CylinderGeometry(.17, .2, .14, 14), matrixAt(x, .07, z));
    bucket(lamps, W.lampGlass, new T.BoxGeometry(.3, .4, .3), matrixAt(x, 3.08, z));
    bucket(lamps, iron, new T.CylinderGeometry(.02, .3, .2, 4), matrixAt(x, 3.38, z, 0, Math.PI / 4));
    for (const [ox, oz] of [[-.15, -.15], [.15, -.15], [-.15, .15], [.15, .15]]) bucket(lamps, iron, new T.BoxGeometry(.025, .42, .025), matrixAt(x + ox, 3.08, z + oz));
    W.lampHalos.push(halo('#ffc27a', 2.2, x, 3.08, z, scene, 0));
    post(x, z, .18);
  }
  addMerged(lamps);
  // bàn cà phê
  put(model('round_wooden_table_01'), 10.6, 0, 4.2, 0, .72);
  post(10.6, 4.2, .55);
  for (const [dx, dz] of [[-.85, 0], [.85, 0]]) {
    const x = 10.6 + dx, z = 4.2 + dz, face = Math.atan2(-dx, -dz);
    put(model('dining_chair_02'), x, 0, z, face);
    post(x, z, .28);
    interact({ x, z, r: 1.2, y: .8, label: () => 'Ngồi', act: () => G.sit(x, z, face + Math.PI, 1.15) });
  }
  // chậu cây cạnh cửa: chậu đất nung tiện tròn, lần lượt cau cảnh, bụi hoa, bụi lá; gộp cả phố thành ba lần vẽ
  const potMap = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#b4633f'; g.fillRect(0, 0, w, h);
    const r = rand(88);
    for (let i = 0; i < 1500; i++) { g.fillStyle = r() < .5 ? 'rgba(90,40,25,.2)' : 'rgba(255,200,170,.14)'; g.beginPath(); g.arc(r() * w, r() * h, .5 + r() * 2.2, 0, TAU); g.fill(); }
  }, true);
  const potGeo = new T.LatheGeometry([[0, 0], [.12, 0], [.14, .03], [.19, .28], [.22, .29], [.22, .35], [.19, .35], [.18, .31], [0, .31]].map(([x, y]) => new T.Vector2(x, y)), 20);
  const soilGeo = new T.CircleGeometry(.182, 18).rotateX(-Math.PI / 2);
  const clay = std({ map: potMap, roughness: .85 }), soil = flat('#4a3424', { roughness: 1 }), pots = new Map(), green = floraBuf(), rp = rand(61), white = new T.Color(1, 1, 1);
  let k = 0;
  for (const h of Object.values(HOUSES)) {
    if (h.id === 'SHOP' || h.id === 'HOME') continue;
    for (const side of [-1, 1]) {
      if (side < 0 && ORDERS.some(o => o.house === h.id)) continue; // chỗ đó đã cắm bảng tên người đặt hàng
      const { x, z } = h.world(h.doorX + side * (h.mw / 2 - .25), .45), kind = k++ % 3;
      bucket(pots, clay, potGeo, matrixAt(x, 0, z, 0, rp() * TAU, 0));
      bucket(pots, soil, soilGeo, matrixAt(x, .312, z));
      if (kind === 0) for (let j = 0; j < 13; j++) { // cau cảnh: tàu giữa vươn cao, tàu ngoài xoè cong
        const a = j * 2.4 + rp() * .4, tall = j % 3 === 0 ? .24 : 0, out = .11 - tall * .2 + rp() * .07, at = (d, y) => new V3(x + Math.cos(a) * out * d, y, z + Math.sin(a) * out * d);
        floraRibbon(green, 8, [at(0, .3), at(.7, .6 + tall * .6 + rp() * .14), at(1.8, .68 + tall + rp() * .18), at(3, .5 + tall * 1.7 + rp() * .2)], [.03, .19, .2, .03], new V3(x, .45, z), white);
      } else {
        floraTuft(green, rp, kind === 1 ? 14 : 10, x, z, 7, .36, .45, .32);
        floraTuft(green, rp, 0, x, z, 5, .26, .9, .32);
      }
    }
  }
  addMerged(pots);
  mesh(floraGeo(green), floraMat()).receiveShadow = false;
  // lối sang vườn: cổng gỗ và biển chỉ đường
  const wood = flat('#6b4a33');
  for (const x of [4.72, 8.28]) { box(.24, 3.3, .24, wood, x, 1.65, -11.1); post(x, -11.1, .14); }
  box(3.9, .22, .3, wood, 6.5, 3.25, -11.1);
  signMesh(3.2, .55, [['VƯỜN THẢO DƯỢC · NÔNG TRẠI', 72]], {}, 6.5, 2.8, -10.94);
}

/* ---------- đèn lồng đêm hội ---------- */
function buildLanterns() {
  const g = new T.Group();
  const paper = canvasTex(128, 128, (c, w, h) => {
    const gr = c.createRadialGradient(64, 64, 8, 64, 64, 90);
    gr.addColorStop(0, '#fff6d8'); gr.addColorStop(1, '#e2553a');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(120,40,20,.35)'; c.lineWidth = 3;
    for (let x = 0; x <= w; x += 16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
  });
  const mat = std({ map: paper, emissive: 0xffffff, emissiveMap: paper, emissiveIntensity: 1.1 });
  const ball = new T.SphereGeometry(.2, 14, 12);
  ball.scale(1, 1.2, 1);
  const cord = new T.LineBasicMaterial({ color: '#2a2018' });
  for (const x of [-9.5, -3.8, 3.8, 9.5]) {
    const at = k => new V3(x, 5.3 - Math.sin(Math.PI * k) * 1.1, -10.7 + 21.4 * k);
    g.add(new T.Line(new T.BufferGeometry().setFromPoints(Array.from({ length: 30 }, (_, i) => at(i / 29))), cord));
    for (let i = 1; i < 12; i++) {
      const p = at(i / 12), l = mesh(ball, mat, p.x, p.y - .28, p.z, g);
      l.castShadow = false;
      halo('#ff9a50', 1.1, p.x, p.y - .28, p.z, g, .5);
    }
  }
  g.visible = false;
  scene.add(g);
  W.lanterns = g;
  ANIM.push(t => { g.position.x = Math.sin(t * .7) * .05; });
}

/* ---------- bướm và chim ---------- */
function buildLife() {
  const wing = canvasTex(64, 64, g => {
    g.fillStyle = '#ffb02e';
    g.beginPath(); g.ellipse(32, 20, 28, 16, -.35, 0, TAU); g.ellipse(26, 45, 20, 13, .5, 0, TAU); g.fill();
    g.fillStyle = '#7a2d12';
    g.beginPath(); g.arc(44, 17, 6, 0, TAU); g.arc(30, 46, 4, 0, TAU); g.fill();
  });
  const mat = new T.MeshBasicMaterial({ map: wing, transparent: true, alphaTest: .4, side: T.DoubleSide });
  const half = new T.PlaneGeometry(.11, .11);
  half.rotateX(-Math.PI / 2); half.translate(.055, 0, 0);
  const flock = [[-17, -28], [-8, -36], [-4, -26], [9, -30], [14, -40], [6, 3], [-7, -3], [-12, -40]].map(([x, z], i) => {
    const b = new T.Group(), a = new T.Mesh(half, mat), c = new T.Mesh(half, mat);
    c.scale.x = -1;
    b.add(a, c);
    scene.add(b);
    return { b, a, c, x, z, p: i * 1.7 };
  });
  const birdGeo = new T.BufferGeometry();
  birdGeo.setAttribute('position', new T.Float32BufferAttribute([0, 0, .12, -.55, .06, -.08, 0, 0, -.06, 0, 0, .12, 0, 0, -.06, .55, .06, -.08], 3));
  const birdMat = new T.MeshBasicMaterial({ color: '#2f3238', side: T.DoubleSide, fog: false });
  const birds = Array.from({ length: 7 }, (_, i) => { const m = new T.Mesh(birdGeo, birdMat); scene.add(m); return { m, p: i * .42 }; });
  ANIM.push(t => {
    for (const { b, a, c, x, z, p } of flock) {
      const s = t * .45 + p;
      b.position.set(x + Math.sin(s) * 2.4 + Math.sin(s * 2.7) * .7, 1 + Math.sin(s * 3.1) * .45, z + Math.cos(s * 1.3) * 2.4);
      b.rotation.y = Math.atan2(Math.cos(s) * 2.4, -Math.sin(s * 1.3) * 3.1);
      const f = Math.sin(t * 17 + p) * 1.1;
      a.rotation.z = f; c.rotation.z = -f;
      b.visible = skyKey === 'day';
    }
    birds.forEach(({ m, p }, i) => {
      const s = t * .11 + p * .25;
      m.position.set(Math.cos(s) * (34 + i), 19 + Math.sin(t * .6 + p) * 1.4 + i * .3, -14 + Math.sin(s) * (30 + i));
      m.rotation.y = -s;
      m.scale.y = 1 + Math.sin(t * 6 + p * 9) * 3;
    });
  });
}

// nền cỏ: ảnh lá mục có sẵn, phủ thêm cọng cỏ non và đốm hoa li ti để nhìn gần không bị bệt
function paintLawn(tex) {
  const size = 1024, c = document.createElement('canvas'), r = rand(23);
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.drawImage(tex.image, 0, 0, size, size);
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = '#b8cc8e';
  g.fillRect(0, 0, size, size);
  g.globalCompositeOperation = 'source-over';
  g.lineCap = 'round';
  const stroke = (x, y, dx, dy, w, color) => {
    for (const ox of x < 30 ? [0, size] : x > size - 30 ? [0, -size] : [0]) for (const oy of y < 30 ? [0, size] : y > size - 30 ? [0, -size] : [0]) { // lặp ảnh không lộ đường nối
      g.strokeStyle = color;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x + ox, y + oy);
      g.quadraticCurveTo(x + ox + dx * .7, y + oy + dy * .3, x + ox + dx, y + oy + dy);
      g.stroke();
    }
  };
  for (let i = 0; i < 16000; i++) {
    const x = r() * size, y = r() * size, a = r() * TAU, l = 7 + r() * 17, tuft = i < 9000 ? 0 : 1;
    stroke(x, y, Math.cos(a) * l, Math.sin(a) * l, 1.2 + r() * 2, `hsl(${68 + r() * 36},${30 + r() * 28}%,${(tuft ? 30 : 18) + r() * 20}%)`);
  }
  for (let i = 0; i < 260; i++) stroke(r() * size, r() * size, 1, 1, 3 + r() * 2.5, i % 3 ? '#d9d28a' : '#e9e6d4');
  tex.image = c;
  tex.needsUpdate = true;
}
// đậm nhạt loang lổ theo toạ độ thế giới để mặt đất không lộ ô lặp
function varyGround(mat, amount) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uVary = { value: amount };
    sh.vertexShader = 'varying vec2 vGround;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader = 'uniform float uVary;\nvarying vec2 vGround;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      float big = sin(vGround.x * .23 + sin(vGround.y * .17) * 2.0) * sin(vGround.y * .21 + vGround.x * .07);
      float small = sin(vGround.x * .71 - vGround.y * .53) * sin(vGround.y * .83 + vGround.x * .41);
      diffuseColor.rgb *= 1.0 + uVary * (big + small * .5);
      diffuseColor.rgb *= mix(vec3(1.0), vec3(1.14, 1.03, .8), clamp(big * uVary * 4.0, 0.0, 1.0));`);
  };
  return mat;
}

function buildTown(tex) {
  paintLawn(tex.grass);
  const grass = varyGround(std({ map: tex.grass, color: '#dfe6cf', roughness: 1 }), .2);
  const cobble = varyGround(std({ map: tex.cobble, normalMap: tex.cobbleN, color: '#bfb5a6', roughness: .86 }), .09);
  W.grass = ground(-130, -140, 130, 110, -.005, grass, 2.4);
  ground(-20, -17, 20.5, 17, .008, cobble, 2.6);
  buildHouses();
  for (const id of ['S1', 'S2', 'W0', 'W1', 'W2', 'E1', 'E2']) chimney(HOUSES[id]);
  buildFountain(tex);
  buildShop(tex);
  buildPlaza();
  buildLanterns();
  buildLife();
}
