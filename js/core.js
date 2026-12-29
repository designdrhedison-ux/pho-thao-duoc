'use strict';
// Nền tảng: renderer, ánh sáng, bầu trời, tải tài nguyên, dựng lưới, va chạm, sản phẩm 3D.

const fail = msg => {
  const d = document.createElement('div');
  d.style.cssText = 'padding:3em;font:20px Cambria,serif;color:#437742';
  d.textContent = msg;
  document.body.replaceChildren(d);
  throw new Error(msg);
};
if (!window.THREE || !THREE.GLTFLoader || !THREE.RGBELoader || !THREE.BufferGeometryUtils)
  fail('Không tải được thư viện 3D. Hãy bật mạng rồi mở lại trang.');

const T = THREE, V3 = T.Vector3, Q = T.Quaternion, M4 = T.Matrix4, UP = new V3(0, 1, 0), TAU = Math.PI * 2;
T.ColorManagement.legacyMode = false; // mã màu viết theo sRGB
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TOUCH = matchMedia('(pointer: coarse)').matches; // điện thoại, máy tính bảng
const K = (pc, touch) => TOUCH ? touch : pc; // câu chữ theo cách điều khiển

// Khung chạy trên mạng có thể chặn fetch; tài nguyên đều là data: nên tự giải mã, khỏi qua mạng.
const netFetch = window.fetch.bind(window);
window.fetch = (req, opts) => {
  const url = typeof req === 'string' ? req : req.url;
  if (!url.startsWith('data:')) return netFetch(req, opts);
  const comma = url.indexOf(','), bin = atob(url.slice(comma + 1)), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return Promise.resolve(new Response(bytes, { headers: { 'Content-Type': url.slice(5, comma).split(';')[0] } }));
};

// ngẫu nhiên có hạt giống: phố luôn giống nhau mỗi lần mở
let seed = 20261228;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const rr = (a, b) => a + rnd() * (b - a);

// Sanzo Wada bộ 294 (kem, hổ phách, xanh lá, xanh lam) và bộ 246 (hồng, gạch, kem, đào)
const PAL = { cream: '#F5ECC2', amber: '#FDBF68', green: '#437742', blue: '#97ACC8', pink: '#F8B6BA', rust: '#A84222', peach: '#FDC57E' };

let renderer;
try { renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); }
catch (e) { fail('Máy hoặc trình duyệt chưa bật được đồ họa 3D (WebGL).'); }
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
renderer.setSize(innerWidth, innerHeight);
renderer.outputEncoding = T.sRGBEncoding;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // bóng chỉ vẽ lại khi cảnh đổi
document.body.prepend(renderer.domElement);
const MAXANI = Math.min(TOUCH ? 4 : 8, renderer.capabilities.getMaxAnisotropy());

const scene = new T.Scene();
const camera = new T.PerspectiveCamera(70, innerWidth / innerHeight, .08, 500);
camera.rotation.order = 'YXZ';
function fitScreen() { // màn hình dọc: mở góc nhìn để không bị hẹp như nhìn qua khe
  camera.aspect = innerWidth / innerHeight;
  camera.fov = clamp(2 * Math.atan(Math.tan(27.5 * Math.PI / 180) / camera.aspect) * 180 / Math.PI, 70, 90);
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', fitScreen);
fitScreen();

/* ---------- ánh sáng: số đèn cố định để không phải biên dịch lại shader ---------- */
const sun = new T.DirectionalLight(0xffffff, 2);
sun.castShadow = true;
const SHADOW = Math.min(TOUCH ? 2048 : 4096, renderer.capabilities.maxTextureSize);
sun.shadow.mapSize.set(SHADOW, SHADOW);
sun.shadow.bias = -.0004;
sun.shadow.normalBias = .03;
const hemi = new T.HemisphereLight(0xcfe0ff, 0x9a8a6a, .25);
const points = [0, 1, 2].map(() => new T.PointLight(0xffc27a, 0, 14, 2));
scene.add(sun, sun.target, hemi, ...points);
scene.fog = new T.FogExp2(0xcfdbe6, .0055);

const SKY = {};
let skyKey = 'day';
const halfToFloat = h => {
  const e = (h >> 10) & 31, m = h & 1023, v = e === 0 ? m * 2 ** -24 : e === 31 ? 65504 : (1 + m / 1024) * 2 ** (e - 15);
  return h & 0x8000 ? -v : v;
};
async function loadSky(key, asset) {
  const tex = await new T.RGBELoader().loadAsync(ASSETS[asset]);
  delete ASSETS[asset];
  tex.mapping = T.EquirectangularReflectionMapping;
  const { data, width, height } = tex.image;
  let best = -1, bi = 0;
  for (let i = 0; i < width * height; i++) {
    const l = halfToFloat(data[i * 4]) * .2 + halfToFloat(data[i * 4 + 1]) * .7 + halfToFloat(data[i * 4 + 2]) * .1;
    if (l > best) { best = l; bi = i; }
  }
  const u = (bi % width + .5) / width, v = 1 - (Math.floor(bi / width) + .5) / height;
  const phi = (u - .5) * TAU, lat = clamp((v - .5) * Math.PI, .55, 1.05); // nâng mặt trời để phố không tối
  const dir = new V3(Math.cos(lat) * Math.cos(phi), Math.sin(lat), Math.cos(lat) * Math.sin(phi));
  const pm = new T.PMREMGenerator(renderer);
  SKY[key] = { tex, env: pm.fromEquirectangular(tex).texture, dir };
  pm.dispose();
}
const LOOK = {
  day: { sun: 0xfff0d8, sunI: 2.1, hemiI: .3, exposure: .78, fog: 0xc9d8e6 },
  dusk: { sun: 0xff9a55, sunI: 1.5, hemiI: .5, exposure: .5, fog: 0x9a7488 },
};
const shadowZone = { x: 0, z: -16, half: 44 };
function aimSun() {
  const d = SKY[skyKey].dir, c = sun.shadow.camera, { x, z, half } = shadowZone;
  sun.target.position.set(x, 0, z);
  sun.position.copy(d).multiplyScalar(70).add(sun.target.position);
  c.left = c.bottom = -half; c.right = c.top = half; c.near = 1; c.far = 160;
  c.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate = true;
}
let duskSky;
function eveningSky() { // trời chiều tà chuyển màu: chàm trên đỉnh, hồng đào sát chân trời
  if (duskSky) return duskSky;
  duskSky = canvasTex(16, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    for (const [at, c] of [[0, '#2c3f78'], [.24, '#5a6db0'], [.37, '#b79ad0'], [.45, '#ffb3a8'], [.5, '#ffd9a0'], [.56, '#a87872']]) gr.addColorStop(at, c);
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
  duskSky.mapping = T.EquirectangularReflectionMapping;
  return duskSky;
}
function setSky(key) {
  skyKey = key;
  const s = SKY[key], k = LOOK[key];
  scene.background = key === 'dusk' ? eveningSky() : s.tex;
  scene.environment = s.env;
  sun.color.set(k.sun); sun.intensity = k.sunI; hemi.intensity = k.hemiI;
  renderer.toneMappingExposure = k.exposure;
  scene.fog.color.set(k.fog);
  aimSun();
}

/* ---------- tài nguyên ---------- */
const loadScript = name => new Promise((res, rej) => {
  const s = document.createElement('script');
  s.src = `assets/${name}.js`;
  s.onload = res;
  s.onerror = () => rej(new Error(`Không đọc được assets/${name}.js`));
  document.head.appendChild(s);
});

async function loadTex(key, { srgb = true, flip = true } = {}) {
  const t = await new T.TextureLoader().loadAsync(ASSETS[key]);
  t.encoding = srgb ? T.sRGBEncoding : T.LinearEncoding;
  t.flipY = flip;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = MAXANI;
  return t;
}

const MODELS = {};
const parseModel = name => new Promise((res, rej) => {
  new T.GLTFLoader().parse(ASSETS[name], '', g => {
    g.scene.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true;
      o.material.envMapIntensity = .9;
      o.material.vertexColors = false; // bàn trà Poly Haven kèm màu đỉnh toàn 0 nên đen kịt
      if (o.material.map) o.material.map.anisotropy = MAXANI;
      if (o.material.transparent) { o.material.depthWrite = false; o.castShadow = false; }
    });
    MODELS[name] = g.scene;
    delete ASSETS[name];
    res();
  }, rej);
});

// bản chuẩn hoá: gốc ở đáy, chính giữa
const normalised = {};
function model(name) {
  if (!normalised[name]) {
    const src = MODELS[name];
    src.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(src), c = box.getCenter(new V3()), g = new T.Group();
    src.position.set(-c.x, -box.min.y, -c.z);
    g.add(src);
    g.userData.size = box.getSize(new V3());
    normalised[name] = g;
  }
  return normalised[name].clone();
}

/* ---------- dựng hình ---------- */
const std = o => new T.MeshStandardMaterial(Object.assign({ roughness: .85, metalness: 0 }, o));
const flat = (color, o) => std(Object.assign({ color }, o));

function put(obj, x, y, z, ry = 0, s = 1, parent = scene) {
  obj.position.set(x, y, z);
  obj.rotation.y = ry;
  obj.scale.setScalar(s);
  parent.add(obj);
  return obj;
}
function mesh(geo, mat, x = 0, y = 0, z = 0, parent = scene) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
const box = (w, h, d, mat, x, y, z, parent) => mesh(new T.BoxGeometry(w, h, d), mat, x, y, z, parent);
const cyl = (r0, r1, h, mat, x, y, z, parent, seg = 14) => mesh(new T.CylinderGeometry(r0, r1, h, seg), mat, x, y, z, parent);

// gộp hình theo chất liệu để giảm số lần vẽ
function bucket(map, mat, geo, matrix) {
  const g = new T.BufferGeometry();
  for (const n of ['position', 'normal', 'uv']) g.setAttribute(n, geo.attributes[n].clone());
  g.setIndex(geo.index.clone());
  if (matrix) g.applyMatrix4(matrix);
  let b = map.get(mat);
  if (!b) map.set(mat, b = []);
  b.push(g);
}
const merged = map => [...map].map(([mat, geos]) => ({ mat, geo: T.BufferGeometryUtils.mergeBufferGeometries(geos) }));
const matrixAt = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) =>
  new M4().compose(new V3(x, y, z), new Q().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), typeof s === 'number' ? new V3(s, s, s) : s);

function addMerged(map, parent = scene, cast = true) {
  return merged(map).map(({ mat, geo }) => {
    const m = mesh(geo, mat, 0, 0, 0, parent);
    m.castShadow = cast && !mat.transparent;
    return m;
  });
}

/* ---------- chữ và hình vẽ trên canvas ---------- */
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.encoding = T.sRGBEncoding;
  t.anisotropy = MAXANI;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}
const FONT = 'Cambria, "Times New Roman", serif';
// lines: [chữ, cỡ, màu?]; tự thu nhỏ khi quá rộng
function drawSign(g, w, h, lines, { bg = PAL.cream, fg = PAL.green, border = PAL.green } = {}) {
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (border) { g.strokeStyle = border; g.lineWidth = Math.max(6, h * .03); g.strokeRect(g.lineWidth, g.lineWidth, w - 2 * g.lineWidth, h - 2 * g.lineWidth); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const total = lines.reduce((s, l) => s + l[1] * 1.3, 0);
  let y = (h - total) / 2;
  for (const [text, size, color] of lines) {
    let px = size;
    g.font = `bold ${px}px ${FONT}`;
    while (g.measureText(text).width > w * .9 && px > 8) g.font = `bold ${--px}px ${FONT}`;
    g.fillStyle = color || fg;
    g.fillText(text, w / 2, y + size * .65);
    y += size * 1.3;
  }
}
function signMesh(wm, hm, lines, opts, x, y, z, ry = 0, parent = scene) {
  const W = 1024, H = Math.round(1024 * hm / wm);
  const tex = canvasTex(W, H, (g, w, h) => drawSign(g, w, h, lines, opts));
  const m = mesh(new T.PlaneGeometry(wm, hm), std({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .12, roughness: .7 }), x, y, z, parent);
  m.rotation.y = ry;
  m.castShadow = false;
  m.userData.redraw = (l, o = opts) => { drawSign(tex.image.getContext('2d'), W, H, l, o); tex.needsUpdate = true; };
  return m;
}
const haloTex = canvasTex(128, 128, g => {
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
function halo(color, size, x, y, z, parent = scene, opacity = .8) {
  const s = new T.Sprite(new T.SpriteMaterial({ map: haloTex, color, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending }));
  s.position.set(x, y, z); s.scale.setScalar(size);
  parent.add(s);
  return s;
}

/* ---------- sản phẩm 3D: tiện tròn theo đường viền, ảnh chiếu thẳng từ trước ---------- */
/* item.p do shapes.py đo từ ảnh gốc: vòng thân (tiết diện siêu elip: tròn, bầu dẹt, vuông bo, đuôi tuýp ép),
   ruột bên trong nắp trong suốt và vòi bơm một bên. item.t là ảnh trải theo chiều dài cung, kèm ảnh chiếu thẳng cho ruột và vòi. */
const productTex = new Map();
const productGeo = new Map();
let clearShellMat = null;
function clearShell() { // nắp nhựa trong: rìa phản chiếu rõ hơn giữa
  if (!clearShellMat) {
    clearShellMat = std({ color: 0xffffff, transparent: true, opacity: .16, roughness: .04, depthWrite: false, envMapIntensity: 1.6 });
    clearShellMat.onBeforeCompile = s => {
      s.fragmentShader = s.fragmentShader.replace('#include <output_fragment>',
        'diffuseColor.a += .55 * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0);\n#include <output_fragment>');
    };
  }
  return clearShellMat;
}
function productMaterial(item) { // [nhãn, kim loại, nhựa trong]
  if (!productTex.has(item.n)) {
    const tex = new T.TextureLoader().load(item.t);
    tex.encoding = T.sRGBEncoding;
    tex.anisotropy = MAXANI;
    const label = std({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: .55, roughness: .28, envMapIntensity: .25 });
    label.color.setRGB(.24, .24, .24);
    const metal = std({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: .32, metalness: .65, roughness: .22 });
    metal.color.setRGB(.55, .55, .55);
    label.toneMapped = metal.toneMapped = false; // giữ đúng màu nhãn
    productTex.set(item.n, [label, metal, clearShell()]);
  }
  return productTex.get(item.n);
}
function arcHalf(a, b, n) { // nửa trước tiết diện |x/a|^n + |z/b|^n = 1, chia theo chiều dài cung như arc() trong shapes.py
  const M = 64, L = [0], X = [], Z = [];
  for (let i = 0; i <= M; i++) {
    const t = Math.PI * i / M, c = Math.cos(t), s = Math.sin(t);
    X.push(-a * Math.sign(c) * Math.abs(c) ** (2 / n));
    Z.push(b * Math.abs(s) ** (2 / n));
    if (i) L.push(L[i - 1] + Math.hypot(X[i] - X[i - 1], Z[i] - Z[i - 1]));
  }
  return (k, K) => { // điểm thứ k/K
    const d = L[M] * k / K;
    let i = 1;
    while (i < M && L[i] < d) i++;
    const f = L[i] > L[i - 1] ? (d - L[i - 1]) / (L[i] - L[i - 1]) : 0;
    return [X[i - 1] + (X[i] - X[i - 1]) * f, Z[i - 1] + (Z[i] - Z[i - 1]) * f];
  };
}
function productGeometry(p, h) {
  // đơn vị trong p: theo chiều cao chai, y tính từ đỉnh
  const pos = [], uv = [], seams = [], tris = [[], [], []]; // tam giác theo chất liệu
  const vert = (x, y, z, u, v) => { pos.push(x * h, (1 - y) * h, z * h); uv.push(u, v); return pos.length / 3 - 1; };
  const quads = (list, up, low) => { // up, low: hai vòng đỉnh cạnh nhau, đi từ trái sang phải
    for (let k = 0; k + 1 < up.length; k++) list.push(up[k], low[k], low[k + 1], up[k], low[k + 1], up[k + 1]);
  };
  const fan = (list, center, loop, flip) => loop.forEach((q, j) => {
    const r = loop[(j + 1) % loop.length];
    flip ? list.push(center, r, q) : list.push(center, q, r);
  });

  // thân: nửa trước và nửa sau
  const K = p.k, R = p.b, [u0, u1] = p.u, mid = (u0 + u1) / 2;
  const arcs = R.map(([, , a, b, n]) => arcHalf(a, b, n));
  const rows = R.map(([y, cx], i) => [1, -1].map(d => { // d = -1: mặt sau, nhìn từ sau vẫn đọc được chữ
    const row = [];
    for (let k = 0; k <= K; k++) {
      const [x, z] = arcs[i](k, K);
      row.push(vert(cx + d * x, y, d * z, u0 + (u1 - u0) * k / K, 1 - y));
    }
    return row;
  }));
  rows.forEach(([f, b]) => seams.push([f[0], b[K]], [f[K], b[0]]));
  for (let i = 0; i + 1 < R.length; i++) {
    if ([0, 1, 2, 3].every(j => R[i][j] === R[i + 1][j])) continue; // vòng lặp ở cạnh gấp
    for (const half of [0, 1]) quads(tris[R[i][5]], rows[i][half], rows[i + 1][half]);
  }
  const lid = (i, up) => { // đậy đáy và nắp
    const [y, cx, a, , , m, lu = mid] = R[i], v = 1 - (up ? y + .004 : y - .004); // lu: cột ảnh có màu chung của hàng
    if (a < .003) return;
    const loop = [];
    for (const d of [1, -1]) for (let k = 0; k < K; k++) {
      const [x, z] = arcs[i](k, K);
      loop.push(vert(cx + d * x, y, d * z, lu, v));
    }
    fan(tris[m], vert(cx, y, 0, lu, v), loop, !up);
  };
  lid(0, true);
  lid(R.length - 1, false);
  for (let i = 0; i + 1 < R.length; i++) if (R[i][5] === 2 && R[i + 1][5] !== 2) lid(i + 1, true); // vai chai dưới nắp trong

  // ruột trong nắp và vòi bơm: ảnh chiếu thẳng từ trước
  const [q0, x0, sx] = p.q || [0, 0, 0], pu = x => q0 + (x - x0) * sx;
  for (const [cx, m, prof, lu = pu(cx)] of p.i) {
    const at = (y, r, th, d) => vert(cx + r * Math.sin(th), y, r * Math.cos(th), pu(cx + d * r * Math.sin(th)), 1 - y);
    for (let s = 0; s + 1 < prof.length; s++) {
      const [up, low] = [prof[s], prof[s + 1]].map(([y, r]) => [1, -1].map(d => {
        const row = [];
        for (let j = 0; j <= 8; j++) row.push(at(y, r, Math.PI * (j / 8 - d / 2), d));
        return row;
      }));
      for (const half of [0, 1]) quads(tris[m], up[half], low[half]);
      for (const [f, b] of [up, low]) seams.push([f[0], b[8]], [f[8], b[0]]);
    }
    const [y, r] = prof[0], top = [];
    for (let j = 0; j < 16; j++) {
      const th = Math.PI * j / 8;
      top.push(vert(cx + r * Math.sin(th), y, r * Math.cos(th), lu, 1 - y - .006));
    }
    fan(tris[m], vert(cx, y, 0, lu, 1 - y - .006), top, false);
  }
  for (const [m, cols] of p.s) {
    const loops = cols.map(([x, yc, ry, rz]) => {
      const loop = [];
      for (let j = 0; j < 10; j++) {
        const y = yc - ry * Math.cos(Math.PI * j / 5);
        loop.push(vert(x, y, rz * Math.sin(Math.PI * j / 5), pu(x), 1 - y));
      }
      return loop;
    });
    for (let i = 0; i + 1 < loops.length; i++) for (let j = 0; j < 10; j++) {
      const a = loops[i][j], b = loops[i][(j + 1) % 10], c = loops[i + 1][j], d = loops[i + 1][(j + 1) % 10];
      tris[m].push(a, b, d, a, d, c);
    }
    for (const [i, flip] of [[0, true], [cols.length - 1, false]]) {
      const [x, yc, ry, rz] = cols[i], loop = [];
      for (let j = 0; j < 10; j++) {
        const y = yc - ry * Math.cos(Math.PI * j / 5);
        loop.push(vert(x, y, rz * Math.sin(Math.PI * j / 5), pu(x), 1 - y));
      }
      fan(tris[m], vert(x, yc, 0, pu(x), 1 - yc), loop, flip);
    }
  }

  const g = new T.BufferGeometry(), index = [];
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  tris.forEach((t, m) => { if (t.length) { g.addGroup(index.length, t.length, m); index.push(...t); } });
  g.setIndex(index);
  g.computeVertexNormals();
  const nor = g.attributes.normal, a = new V3(), b = new V3();
  for (const [i, j] of seams) { // hai nửa dùng chung pháp tuyến ở đường nối nên không thấy gờ
    a.fromBufferAttribute(nor, i).add(b.fromBufferAttribute(nor, j)).normalize();
    nor.setXYZ(i, a.x, a.y, a.z);
    nor.setXYZ(j, a.x, a.y, a.z);
  }
  return g;
}
function productMesh(item, h) {
  const key = item.n + '|' + h.toFixed(3); // cùng chai cùng cỡ thì dùng chung hình
  if (!productGeo.has(key)) productGeo.set(key, productGeometry(item.p, h));
  const m = new T.Mesh(productGeo.get(key), productMaterial(item));
  m.castShadow = true;
  m.name = item.n;
  return m;
}

/* ---------- va chạm, tương tác, hoạt ảnh dùng chung ---------- */
const RADIUS = .32;
const COL = { boxes: [], circles: [] };
const CAM_WALLS = []; // vật mỏng mà cao: máy quay không lùi ra sau chúng, không thì che hết màn hình
const solid = (x0, z0, x1, z1) => { const b = { x0, z0, x1, z1, off: false }; COL.boxes.push(b); return b; };
const post = (x, z, r) => { const c = { x, z, r }; COL.circles.push(c); return c; };
const hitsBoxes = (list, x, z) => list.some(b => !b.off && x > b.x0 - RADIUS && x < b.x1 + RADIUS && z > b.z0 - RADIUS && z < b.z1 + RADIUS);
// thân cây ngoài trời: nhiều và trải vô tận nên chia ô 8 m, chỉ dò mấy ô quanh mình
const TRUNKS = new Map(), trunkKey = (i, j) => (i + 4096) * 8192 + j + 4096;
function trunk(x, z, r) {
  const k = trunkKey(Math.floor(x / 8), Math.floor(z / 8));
  if (!TRUNKS.has(k)) TRUNKS.set(k, []);
  TRUNKS.get(k).push({ x, z, r });
}
const hitsRound = (list, x, z) => list.some(c => (x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + RADIUS) ** 2);
function hitsTrunk(x, z) {
  const i = Math.floor(x / 8), j = Math.floor(z / 8);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const list = TRUNKS.get(trunkKey(i + a, j + b));
    if (list && hitsRound(list, x, z)) return true;
  }
  return false;
}
const townBlocked = (x, z) => hitsBoxes(COL.boxes, x, z) || hitsRound(COL.circles, x, z) || hitsTrunk(x, z);

const USE = []; // {zone, x, z, y, r, label(), act()}
const interact = o => { USE.push(Object.assign({ zone: 'town', y: 1.2, r: 1.8 }, o)); return USE[USE.length - 1]; };
const ANIM = []; // fn(t, dt)
