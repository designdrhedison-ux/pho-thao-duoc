'use strict';
// Nhân vật lọ mỹ phẩm, phố đông lọ đi dạo, xe máy và máy quay nhìn sau lưng.

const allProducts = () => [...W.products.order, ...W.products.shelf];
const shortName = n => n.length > 26 ? n.slice(0, 25).trim() + '…' : n;
const turnTo = (a, b, k) => a + ((((b - a + Math.PI) % TAU) + TAU) % TAU - Math.PI) * Math.min(1, k);

/* ---------- bóng ---------- */
const blobGeo = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const blobMat = new T.MeshBasicMaterial({
  transparent: true, depthWrite: false,
  map: canvasTex(64, 64, g => {
    const gr = g.createRadialGradient(32, 32, 4, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,.42)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  }),
});

// Lọ không có tay chân: đứng thẳng trên đáy lọ. meshes = false: bóng được vẽ gộp bằng InstancedMesh
function bottle(item, meshes = true) {
  const h = clamp(.68 / item.a, .7, 1.15), w = h * item.a, g = new T.Group();
  const body = productMesh(item, h);
  body.castShadow = false; // nhân vật đi lại: bóng tròn dưới chân thay bóng nắng
  g.add(body);
  const blob = meshes ? new T.Mesh(blobGeo, blobMat) : new T.Object3D();
  blob.position.y = .025;
  blob.scale.setScalar(w + .38);
  g.add(blob);
  return { g, body, blob, h, w, item, phase: 0 };
}
function pose(rig, speed, dt, mode) { // đi thì nhún và lắc nhẹ cả lọ, ngồi hay chạy xe thì đứng yên
  rig.phase += speed * dt * 2.6;
  const a = mode ? 0 : Math.min(.75, speed * .3);
  rig.body.position.y = Math.abs(Math.sin(rig.phase)) * a * .16;
  rig.body.rotation.z = Math.sin(rig.phase) * a * .1;
  rig.blob.position.y = .025 - rig.g.position.y;
}

/* ---------- xe máy ---------- */
function scooterMesh(color) {
  const parts = [];
  for (const z of [-.44, .48]) {
    parts.push(vc(new T.TorusGeometry(.15, .065, 8, 18), '#26221f', matrixAt(0, .215, z, 0, Math.PI / 2, 0)));
    parts.push(vc(new T.CylinderGeometry(.065, .065, .09, 10), '#e4dfd2', matrixAt(0, .215, z, 0, 0, Math.PI / 2)));
    parts.push(vc(new T.BoxGeometry(.17, .05, .3), color, matrixAt(0, .45, z)));
  }
  parts.push(vc(new T.BoxGeometry(.28, .08, .56), color, matrixAt(0, .29, .04)));
  parts.push(vc(new T.BoxGeometry(.3, .26, .4), color, matrixAt(0, .42, -.34)));
  parts.push(vc(new T.BoxGeometry(.22, .08, .36), '#3a2a22', matrixAt(0, .59, -.3)));
  parts.push(vc(new T.BoxGeometry(.28, .46, .07), color, matrixAt(0, .55, .43, -.2)));
  parts.push(vc(new T.CylinderGeometry(.03, .03, .42, 8), '#c9c9c9', matrixAt(0, .9, .36, -.2)));
  parts.push(vc(new T.CylinderGeometry(.022, .022, .56, 8), '#3a2a22', matrixAt(0, 1.08, .32, 0, 0, Math.PI / 2)));
  parts.push(vc(new T.SphereGeometry(.07, 12, 10), '#fff3c4', matrixAt(0, .84, .45)));
  const m = new T.Mesh(T.BufferGeometryUtils.mergeBufferGeometries(parts), vcMat);
  m.name = 'scooter';
  return m;
}
function toggleRide(on = !PLAYER.ride) {
  if (on && G.zone !== 'town') return G.say('Xe máy chỉ đi được ngoài phố.');
  if (on && PLAYER.sit) standUp();
  if (on === PLAYER.ride) return;
  PLAYER.ride = on;
  G.sfx('place');
  G.say(on ? 'Lên xe máy rồi, chạy thôi!' : 'Đã xuống xe.', 1.8);
}

/* ---------- máy quay sau lưng ---------- */
const CAM = { first: false, look: 0, d: 0 };
const camTop = () => PLAYER.sit ? PLAYER.eye + .35 : PLAYER.ride ? 1.75 : 1.15; // ngắm trên đầu nhân vật
const lookDir = () => new V3(-Math.sin(PLAYER.yaw) * Math.cos(PLAYER.pitch), Math.sin(PLAYER.pitch), -Math.cos(PLAYER.yaw) * Math.cos(PLAYER.pitch));
function camBlocked(x, y, z) {
  if (G.zone === 'town') {
    const inside = (w, x, z) => x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1;
    return CAM_WALLS.some(w => y < w.h && inside(w, x, z) && !inside(w, PLAYER.x, PLAYER.z)) // đang đứng giữa cổng thì bỏ qua cổng
      || Object.values(HOUSES).some(({ rect: r, H }) => y < H + .3 && x > r.x0 - .15 && x < r.x1 + .15 && z > r.z0 - .15 && z < r.z1 + .15);
  }
  const l = toLocal(x, z);
  if (Math.abs(l.x) > ROOM.W / 2 - .12 || Math.abs(l.z) > ROOM.D / 2 - .12 || y > ROOM.H - .12) return true;
  camPoint.set(x, y, z);
  camHead.set(PLAYER.x, camTop(), PLAYER.z);
  // đồ to chặn luôn tầm nhìn; đồ nhỏ (chai, chậu, cột mảnh) chỉ cấm máy quay nằm trong nó ('thin'), khỏi giật mỗi lần xoay ngang qua
  let thin = false;
  const big = b => {
    if (!inThing(b)) return false;
    if (b.max.x - b.min.x > .5 || b.max.z - b.min.z > .5) return true;
    thin = true;
    return false;
  };
  return (G.zone === 'home' ? PLACED.some(i => big(i.bounds)) : VISIT.rooms[VISIT.id].solids.some(big)) || (thin && 'thin');
}
// đồ trong nhà: máy quay không lại gần món nào quá 10 cm; đầu nhân vật đã sát hơn thế thì chỉ cấm lại gần thêm (đầu nằm trong khung ghế đang ngồi thì bỏ qua món đó)
const camPoint = new V3(), camHead = new V3();
const inThing = b => b.distanceToPoint(camPoint) < Math.min(.1, b.distanceToPoint(camHead));
function followCamera() {
  const p = PLAYER;
  camera.rotation.set(p.pitch, p.yaw, 0);
  if (PLACING.id) { // đang đặt đồ: nhìn bằng mắt nhân vật cho dễ canh
    CAM.first = true;
    camera.position.set(p.x, p.eye, p.z);
    return;
  }
  const want = p.ride ? 4.2 : G.zone === 'town' ? 3.4 : 2.5;
  const top = camTop(), f = lookDir();
  let d = 0;
  for (let k = .15; k <= want + 1e-6; k += .15) {
    const hit = camBlocked(p.x - f.x * k, top - f.y * k, p.z - f.z * k);
    if (hit === 'thin') continue;
    if (hit) break;
    d = k;
  }
  // thụt vào ngay để không chui vào đồ, lùi ra từ từ cho êm
  const ease = CAM.d + (d - CAM.d) * .15;
  CAM.d = ease < d && !camBlocked(p.x - f.x * ease, top - f.y * ease, p.z - f.z * ease) ? ease : d;
  CAM.first = CAM.d < .9; // lưng sát tường: giấu nhân vật để không che hết màn hình
  camera.position.set(p.x - f.x * CAM.d, Math.max(.3, top - f.y * CAM.d), p.z - f.z * CAM.d);
}

/* ---------- lưới đường cho người đi dạo ---------- */
function walkGraph() {
  const S = 1.8, nodes = new Map();
  const free = (x, z) => !townBlocked(x, z) && !townBlocked(x + .25, z) && !townBlocked(x - .25, z) && !townBlocked(x, z + .25) && !townBlocked(x, z - .25);
  for (let i = 0; i * S <= 40; i++) for (let j = 0; j * S <= 61; j++) {
    const x = -20 + i * S, z = -45 + j * S;
    if (free(x, z)) nodes.set(i + ',' + j, { x, z, i, j, next: [] });
  }
  for (const n of nodes.values()) for (const [di, dj] of [[1, 0], [0, 1]]) {
    const m = nodes.get((n.i + di) + ',' + (n.j + dj));
    if (m && [1, 2, 3, 4, 5, 6, 7, 8].every(k => free(n.x + (m.x - n.x) * k / 9, n.z + (m.z - n.z) * k / 9))) { n.next.push(m); m.next.push(n); }
  }
  const seen = new Set();
  let best = [];
  for (const n of nodes.values()) {
    if (seen.has(n)) continue;
    const part = [n];
    seen.add(n);
    for (let k = 0; k < part.length; k++) for (const m of part[k].next) if (!seen.has(m)) { seen.add(m); part.push(m); }
    if (part.length > best.length) best = part;
  }
  return best;
}

/* ---------- dân phố ---------- */
const PEOPLE = { me: null, buddy: null, npcs: [], riders: [], scooter: null, graph: [], inst: [], trail: [], last: { x: 0, z: 0 } };
const CHATTER = [
  'Chào bạn! Hôm nay phố đông vui quá.',
  'Ra hồ câu cá sau vườn đi, cá đang cắn câu.',
  'Nhà trò chơi có lật hình, hứng lọ, đoán tên và vòng quay đó.',
  'Nhà nào cũng mở cửa, bạn cứ vào chơi.',
  'Phòng tranh trưng đủ mọi chai lọ, ghé ngắm nhé.',
  'Đua xe máy một vòng phố không? Cờ đua ở phía tây quảng trường.',
  `Đường xa thì ${K('bấm', 'chạm')} Tự đi, bạn sẽ tự đến đúng chỗ.`,
  'Tôi đang đi ngắm tranh mỹ phẩm treo khắp phố.',
  'Đài phun nước chiều nay mát ghê.',
  'Vườn thảo dược thơm lắm, hái mấy lá đi.',
  'Nghe nói trên quầy tiệm có chiếc hộp đỏ khoá kín.',
  'Tiệm ngoại mở lại rồi hả? Cả phố chờ lâu lắm.',
  'Hồi xưa ngoại thắt nơ cho từng gói quà, đẹp lắm.',
  'Đi xa mà ngoại vẫn gửi lời hỏi thăm phố mình đó.',
];
// Dàn nhân vật: mỗi người một lọ riêng, tên đặt theo lọ, không ai trùng ai.
// Trừ lọ của người chơi, bạn đồng hành, bảy khách đặt hàng và Bé Sương (đang ngủ ở nhà).
let townPool = null;
const townCast = () => townPool || (townPool = allProducts().filter(p =>
  ![W.products.order[7].n, W.products.order[8].n, 'DOUBLE BARRIER CREAM MIST 100ml', ...ORDERS.map(o => o.self)].includes(p.n)));
// các phòng không có khách đặt hàng lấy 8 người đầu; phố lấy phần còn lại
const HOSTS = ['SHOP', 'N1', 'N2', 'E0', 'N0', 'N3', 'S0', 'S3'];
function buildPeople() {
  PEOPLE.me = bottle(W.products.order[7]);
  PEOPLE.buddy = bottle(W.products.order[8]);
  PEOPLE.buddy.g.scale.setScalar(.85);
  PEOPLE.scooter = scooterMesh(PAL.amber);
  scene.add(PEOPLE.me.g, PEOPLE.buddy.g, PEOPLE.scooter);

  const nodes = PEOPLE.graph = walkGraph();
  const items = townCast().slice(HOSTS.length);
  const COUNT = 24;
  const inst = (geo, mat, n) => {
    const m = new T.InstancedMesh(geo, mat, n);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.frustumCulled = false;
    scene.add(m);
    return m;
  };
  PEOPLE.inst = inst(blobGeo, blobMat, COUNT); // bóng của lọ đi bộ
  for (let i = 0; i < COUNT; i++) {
    const item = items[i];
    const rig = bottle(item, false), from = nodes[Math.floor(rnd() * nodes.length)];
    const n = { rig, name: item.v, from, to: from.next[0] || from, prev: null, t: 0, v: rr(.8, 1.4), wait: rr(0, 2), x: from.x, z: from.z, face: rr(0, TAU) };
    scene.add(rig.g);
    n.use = interact({
      x: n.x, z: n.z, r: 1.5, y: .8, low: true,
      label: () => `Trò chuyện · ${item.v}`,
      act: () => G.say(`${item.v}: “${CHATTER[(i + (n.said = (n.said || 0) + 1)) % CHATTER.length]}”`, 4.5),
    });
    PEOPLE.npcs.push(n);
  }
  for (let i = 0; i < 3; i++) { // ba lọ chạy xe quanh đài phun
    const rig = bottle(items[COUNT + i]), g = new T.Group();
    rig.g.position.y = .5; // đáy lọ đặt trên yên xe
    g.add(scooterMesh([PAL.green, PAL.pink, PAL.blue][i]), rig.g);
    scene.add(g);
    const name = items[COUNT + i].v, r = { g, rig, a: i * TAU / 3, v: 3 + i * .4 };
    r.use = interact({ x: 0, z: 0, r: 2, y: .9, low: true, label: () => `Trò chuyện · ${name}`, act: () => G.say(`${name}: “${CHATTER[(i * 5 + (r.said = (r.said || 0) + 1)) % CHATTER.length]}”`, 4.5) });
    PEOPLE.riders.push(r);
  }
  // bạn đồng hành: chỉ hiện nút khi nhìn thẳng vào bạn ấy, và không bao giờ tranh chỗ của việc khác (low: 2)
  const pal = W.products.order[8].v;
  PEOPLE.talk = interact({
    x: 0, z: 0, r: 2, y: .8, low: 2,
    label() {
      const dx = this.x - PLAYER.x, dz = this.z - PLAYER.z;
      return -(dx * Math.sin(PLAYER.yaw) + dz * Math.cos(PLAYER.yaw)) > .85 * Math.hypot(dx, dz) ? `Trò chuyện · ${pal}` : null;
    },
    act: () => G.say(`${pal}: “Mình đi cùng bạn nè. Việc bây giờ: ${questText()[1]}”`, 6),
  });
  ANIM.push(peopleTick);
}

const NEAR_ROAD = 6.6; // bán kính vòng xe chạy: ngoài ghế đá, trong cột đèn
function riderTick(t, dt) {
  for (const r of PEOPLE.riders) {
    const x = Math.cos(r.a) * NEAR_ROAD, z = Math.sin(r.a) * NEAR_ROAD;
    const dx = PLAYER.x - x, dz = PLAYER.z - z, ahead = -dx * Math.sin(r.a) + dz * Math.cos(r.a);
    const wait = G.playing && G.zone === 'town' && Math.hypot(dx, dz) < 1.8 && ahead > 0; // nhường đường
    if (!wait) r.a += r.v / NEAR_ROAD * dt;
    r.g.position.set(Math.cos(r.a) * NEAR_ROAD, 0, Math.sin(r.a) * NEAR_ROAD);
    r.g.rotation.y = -r.a; // đầu xe (+z) theo hướng chạy
    r.use.x = r.g.position.x; r.use.z = r.g.position.z;
    pose(r.rig, 0, dt, 'ride');
  }
}
// lọ chen giữa máy quay và người chơi thì tạm ẩn, không choán hết màn hình
function inTheWay(x, z) {
  const d = Math.hypot(x - camera.position.x, z - camera.position.z);
  return !CAM.first && d < Math.max(1.6, Math.hypot(PLAYER.x - camera.position.x, PLAYER.z - camera.position.z) - .5);
}
function npcTick(n, dt) {
  const dx = PLAYER.x - n.x, dz = PLAYER.z - n.z, near = G.playing && G.zone === 'town' && Math.hypot(dx, dz) < 1.6;
  let speed = 0;
  if (near) n.face = turnTo(n.face, Math.atan2(dx, dz), dt * 8);
  else if (n.chat) n.face = turnTo(n.face, Math.atan2(n.chat.x - n.x, n.chat.z - n.z), dt * 8); // đứng lại nói chuyện
  else if (n.wait > 0) n.wait -= dt;
  else {
    const tx = n.to.x - n.x, tz = n.to.z - n.z, d = Math.hypot(tx, tz), step = n.v * dt;
    if (d <= step) {
      Object.assign(n, { x: n.to.x, z: n.to.z });
      const ways = n.to.next.filter(m => m !== n.from), list = ways.length ? ways : n.to.next;
      n.from = n.to;
      n.to = list[Math.floor(Math.random() * list.length)] || n.from;
      if (Math.random() < .12) n.wait = 1 + Math.random() * 2;
    } else {
      n.x += tx / d * step; n.z += tz / d * step;
      n.face = turnTo(n.face, Math.atan2(tx, tz), dt * 7);
      speed = n.v;
    }
  }
  n.rig.g.position.set(n.x, 0, n.z);
  n.rig.g.rotation.y = n.face;
  n.rig.g.visible = !inTheWay(n.x, n.z);
  pose(n.rig, speed, dt);
  n.use.x = n.x; n.use.z = n.z;
}
function peopleTick(t, dt) {
  riderTick(t, dt);
  if (!G.playing || G.zone === 'town') {
    PEOPLE.npcs.forEach((n, i) => {
      npcTick(n, dt);
      n.rig.g.updateMatrixWorld(true);
      PEOPLE.inst.setMatrixAt(i, n.rig.blob.matrixWorld);
    });
    PEOPLE.inst.instanceMatrix.needsUpdate = true;
  }

  const { me, buddy, scooter, trail, last } = PEOPLE, p = PLAYER;
  me.g.visible = G.playing && !CAM.first;
  buddy.g.visible = G.playing && !PLACING.id && !inTheWay(buddy.g.position.x, buddy.g.position.z);
  scooter.visible = G.playing && p.ride && !CAM.first;
  if (!G.playing) return;
  const dx = p.x - last.x, dz = p.z - last.z, d = Math.hypot(dx, dz), jumped = d > 2;
  const speed = jumped || dt <= 0 ? 0 : d / dt;
  if (!jumped && d > .004 && !p.sit) p.face = turnTo(p.face, Math.atan2(dx, dz), dt * 12);
  Object.assign(last, { x: p.x, z: p.z });
  if (jumped) trail.length = 0;
  if (!trail.length || Math.hypot(trail[0].x - p.x, trail[0].z - p.z) > .12) trail.unshift({ x: p.x, z: p.z });
  if (trail.length > 10) trail.pop();

  const mode = p.sit ? 'sit' : p.ride ? 'ride' : '';
  me.g.position.set(p.x, p.sit ? .46 : p.ride ? .5 : 0, p.z);
  me.g.rotation.y = p.face;
  pose(me, speed, dt, mode);
  scooter.position.set(p.x, 0, p.z);
  scooter.rotation.y = p.face;

  // bạn đồng hành đi cạnh; chỗ bên cạnh bị vướng thì đi theo vết chân
  let bx = p.x + Math.cos(p.face) * .85 - Math.sin(p.face) * .25, bz = p.z - Math.sin(p.face) * .85 - Math.cos(p.face) * .25;
  if (blockedAt(bx, bz)) ({ x: bx, z: bz } = trail[trail.length - 1]);
  const b = buddy.g.position, gap = Math.hypot(bx - b.x, bz - b.z);
  if (jumped || gap > 5) b.set(bx, 0, bz);
  const k = Math.min(1, dt * (p.ride ? 9 : 5)), mx = (bx - b.x) * k, mz = (bz - b.z) * k;
  b.x += mx; b.z += mz; b.y = 0;
  const bs = dt > 0 ? Math.hypot(mx, mz) / dt : 0;
  buddy.g.rotation.y = turnTo(buddy.g.rotation.y, bs > .3 ? Math.atan2(mx, mz) : p.face, dt * 8);
  pose(buddy, bs, dt);
  Object.assign(PEOPLE.talk, { zone: G.zone, x: b.x, z: b.z });
  chatTick(t, dt);
}

/* ---------- các lọ tự trò chuyện với nhau ---------- */
const CHATS = [ // {a} người mở lời, {b} người đáp
  ['{b} ơi, nghe tin tiệm ngoại mở lại chưa?', 'Nghe rồi! Tôi nhớ mấy gói quà thắt nơ của ngoại quá.'],
  ['Chiếc hộp đỏ trên quầy đựng gì vậy ta?', 'Gom đủ bảy trang sổ mới biết được, {a} à.'],
  ['{b}, phòng tranh có treo chân dung bạn đó.', 'Thật hả? Lát nữa tôi ghé ngắm liền.'],
  ['Tối nay ra đài phun nước chơi không, {b}?', 'Đi chứ! Rủ thêm cả phố cho vui.'],
  ['Tiệm ngoại giao quà lại rồi, {b} biết chưa?', 'Biết chứ, phố đông vui trở lại thật đó.'],
  ['Tôi mới câu được cá ở hồ sau vườn đó.', 'Giỏi ghê! Bữa nào chỉ tôi giật cần với.'],
  ['Đua xe một vòng quảng trường không, {b}?', 'Thôi, tôi sợ rơi mất nắp lắm!'],
  ['Sổ quà của ngoại ghi đủ tên cả phố mình đó.', 'Ừ, ngoại nhớ từng người thích món gì.'],
  ['Vườn thảo dược sau tiệm thơm lắm, {b} à.', 'Để tôi ghé hái vài lá cho đơn hàng mới.'],
];
const TALKS = { list: [], wait: 1, next: 0, box: document.querySelectorAll('.bubble') };
const bubbleAt = new V3();
function talkers() { // ai đang ở cùng chỗ với người chơi
  const b = PEOPLE.buddy, me = { key: b, name: W.products.order[8].v, x: b.g.position.x, z: b.g.position.z, h: 1.05 };
  if (G.zone === 'town') return PEOPLE.npcs.map(n => ({ key: n, name: n.name, x: n.x, z: n.z, h: 1.2 })).concat(me);
  const room = G.zone === 'visit' && VISIT.rooms[VISIT.id];
  return room ? room.rigs.map(rig => { const p = rig.g.getWorldPosition(new V3()); return { key: rig, name: rig.name, x: p.x, z: p.z, h: 1.2 }; }).concat(me) : [];
}
function chatTick(t, dt) {
  const reach = 9, all = talkers(), now = new Map(all.map(s => [s.key, s]));
  for (const c of TALKS.list) c.age += dt;
  TALKS.list = TALKS.list.filter(c => {
    const a = now.get(c.a), b = now.get(c.b);
    // người chơi lại gần một lọ đi phố thì lọ đó thôi tám để quay sang nghe người chơi
    const busy = s => G.zone === 'town' && s.key !== PEOPLE.buddy && Math.hypot(PLAYER.x - s.x, PLAYER.z - s.z) < 1.6;
    const on = c.age < 7 && a && b && Math.hypot(a.x - b.x, a.z - b.z) <= reach + 1 && !busy(a) && !busy(b);
    if (on) { a.key.chat = b; b.key.chat = a; c.who = c.age < 3.5 ? [a, b] : [b, a]; }
    else { c.a.chat = c.b.chat = null; c.a.quiet = c.b.quiet = t + 6; }
    return on;
  });
  if ((TALKS.wait -= dt) <= 0 && TALKS.list.length < 1 /* một bong bóng một lúc cho đỡ rối */) {
    TALKS.wait = 1;
    const free = all.filter(s => !s.key.chat && !(s.key.quiet > t) && Math.hypot(PLAYER.x - s.x, PLAYER.z - s.z) < 14 && Math.hypot(PLAYER.x - s.x, PLAYER.z - s.z) > 1.6 || s.key === PEOPLE.buddy && !s.key.chat && !(s.key.quiet > t));
    let best = null;
    // chỉ cặp đang nằm trong khung hình: cặp sau lưng mà chiếm chỗ thì người chơi chẳng thấy bong bóng nào
    const seen = s => (bubbleAt.set(s.x, s.h, s.z).project(camera), bubbleAt.z < 1 && Math.abs(bubbleAt.x) < .9 && Math.abs(bubbleAt.y) < 1);
    free.forEach((a, i) => free.slice(i + 1).forEach(b => {
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      if (d > .3 && d <= reach && (!best || d < best.d) && seen(a) && seen(b)) best = { a, b, d };
    }));
    if (best) {
      TALKS.list.push({ a: best.a.key, b: best.b.key, age: 0, say: CHATS[TALKS.next++ % CHATS.length], who: [best.a, best.b] });
      best.a.key.chat = best.b; best.b.key.chat = best.a;
    }
  }
  // chỗ đã có chữ (bảng nhắn, nhiệm vụ, nút trên): bong bóng nào đè lên thì ẩn
  const taken = ['#say.on', '#quest', '#top-right', '#minimap'].map(q => $(q)).filter(Boolean).map(e => e.getBoundingClientRect());
  TALKS.box.forEach((el, i) => {
    const c = TALKS.list[i];
    el.hidden = true;
    if (!c || G.panel || G.fading) return;
    const [me, other] = c.who, second = c.age >= 3.5;
    bubbleAt.set(me.x, me.h, me.z).project(camera);
    if (bubbleAt.z > 1 || Math.abs(bubbleAt.x) > 1 || Math.abs(bubbleAt.y) > 1) return;
    const line = c.say[second ? 1 : 0].replace('{a}', second ? other.name : me.name).replace('{b}', second ? me.name : other.name);
    if (el.textContent !== `${me.name}: ${line}`) { el.innerHTML = '<b></b>'; el.firstChild.textContent = `${me.name}: `; el.append(line); }
    el.hidden = false;
    const half = el.offsetWidth / 2;
    const x = clamp((bubbleAt.x + 1) / 2 * innerWidth, half + 6, innerWidth - half - 6), y = Math.max((1 - bubbleAt.y) / 2 * innerHeight, el.offsetHeight + 6);
    el.style.transform = `translate(${Math.round(x - half)}px, ${Math.round(y - el.offsetHeight)}px)`;
    const hit = () => { const r = el.getBoundingClientRect(); return taken.find(o => r.left < o.right && r.right > o.left && r.top < o.bottom && r.bottom > o.top); };
    for (let k = 0, o; k < 2 && (o = hit()); k++) el.style.transform = `translate(${Math.round(x - half)}px, ${Math.ceil(o.bottom + 4)}px)`; // đè chữ khác thì tụt xuống dưới
    if (hit() || el.getBoundingClientRect().bottom > innerHeight * .7) el.hidden = true;
    else taken.push(el.getBoundingClientRect());
  });
}
