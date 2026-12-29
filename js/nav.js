'use strict';
// Cho dễ chơi: chấm chỉ đường trên mặt đất, nút Tự đi và bảng Đi đến (tới ngay).

const NAV = { S: .5, X0: -23, Z0: -48, W: 93, H: 133, grid: null, route: null, goal: null, auto: false, i: 0, clock: 0, mark: null, tries: 0, dots: null };
const navReset = () => { NAV.grid = NAV.route = null; };
const cellX = k => NAV.X0 + (k % NAV.W) * NAV.S, cellZ = k => NAV.Z0 + Math.floor(k / NAV.W) * NAV.S;
function cellFree(k) {
  return (NAV.grid[k] || (NAV.grid[k] = townBlocked(cellX(k), cellZ(k)) ? 2 : 1)) === 1;
}
function nearestFree(x, z) {
  const i = Math.round((x - NAV.X0) / NAV.S), j = Math.round((z - NAV.Z0) / NAV.S);
  let best = -1, dist = 1e9;
  for (let r = 0; r < 14 && best < 0; r++)
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
      if (Math.max(Math.abs(a), Math.abs(b)) !== r || i + a < 0 || i + a >= NAV.W || j + b < 0 || j + b >= NAV.H) continue;
      const k = (j + b) * NAV.W + i + a;
      if (!cellFree(k)) continue;
      const d = Math.hypot(cellX(k) - x, cellZ(k) - z);
      if (d < dist) { dist = d; best = k; }
    }
  return best;
}
function lineFree(a, b) {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .12) || 1;
  for (let k = 0; k <= n; k++) if (townBlocked(a.x + (b.x - a.x) * k / n, a.z + (b.z - a.z) * k / n)) return false;
  return true;
}
// A* trên lưới ô nửa mét, rồi kéo thẳng những đoạn đi thẳng được
function findPath(ax, az, bx, bz) {
  if (!NAV.grid) NAV.grid = new Uint8Array(NAV.W * NAV.H);
  const start = nearestFree(ax, az), goal = nearestFree(bx, bz);
  if (start < 0 || goal < 0) return null;
  const { W, H } = NAV, cost = new Float32Array(W * H).fill(1e9), from = new Int32Array(W * H).fill(-1), shut = new Uint8Array(W * H);
  const heap = [], score = new Float32Array(W * H);
  const swap = (a, b) => { const t = heap[a]; heap[a] = heap[b]; heap[b] = t; };
  const push = k => {
    let c = heap.push(k) - 1;
    for (; c && score[heap[(c - 1) >> 1]] > score[heap[c]]; c = (c - 1) >> 1) swap(c, (c - 1) >> 1);
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (!heap.length) return top;
    heap[0] = last;
    for (let c = 0; ;) {
      let m = c;
      for (const n of [c * 2 + 1, c * 2 + 2]) if (n < heap.length && score[heap[n]] < score[heap[m]]) m = n;
      if (m === c) return top;
      swap(m, c);
      c = m;
    }
  };
  const est = k => Math.hypot(k % W - goal % W, Math.floor(k / W) - Math.floor(goal / W));
  cost[start] = 0; score[start] = est(start); push(start);
  while (heap.length) {
    const k = pop();
    if (k === goal) break;
    if (shut[k]) continue;
    shut[k] = 1;
    const i = k % W, j = Math.floor(k / W);
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      if ((!di && !dj) || i + di < 0 || i + di >= W || j + dj < 0 || j + dj >= H) continue;
      const m = (j + dj) * W + i + di;
      if (shut[m] || !cellFree(m) || (di && dj && !(cellFree(j * W + i + di) && cellFree((j + dj) * W + i)))) continue;
      const c = cost[k] + (di && dj ? 1.414 : 1);
      if (c >= cost[m]) continue;
      cost[m] = c; from[m] = k; score[m] = c + est(m); push(m);
    }
  }
  if (goal !== start && from[goal] < 0) return null;
  const cells = [];
  for (let k = goal; k >= 0; k = from[k]) { cells.unshift({ x: cellX(k), z: cellZ(k) }); if (k === start) break; }
  const path = [{ x: ax, z: az }];
  for (let i = 0; i < cells.length;) {
    const here = path[path.length - 1];
    let j = cells.length - 1;
    while (j > i && !lineFree(here, cells[j])) j--;
    path.push(cells[j]);
    i = j + 1;
  }
  return path;
}
function alongRoute(route, far) { // điểm cách đầu đường một đoạn
  for (let k = 1; k < route.length; k++) {
    const a = route[k - 1], b = route[k], d = Math.hypot(b.x - a.x, b.z - a.z);
    if (far <= d) return { x: a.x + (b.x - a.x) * far / d, z: a.z + (b.z - a.z) * far / d };
    far -= d;
  }
  return null;
}

/* ---------- tự đi ---------- */
function navStop() {
  if (!NAV.auto) return;
  NAV.auto = false;
  const b = $('#t-auto');
  b.firstChild.textContent = 'Tự đi';
}
function toggleAuto() {
  if (NAV.auto) return navStop();
  if (RACE.on) return G.say('Đang đua, bạn tự lái nhé.');
  if (G.zone !== 'town') { // đang trong nhà thì ra ngoài trước rồi đi
    return G.fade(() => { leaveRoom(); toggleAuto(); });
  }
  if (PLAYER.sit) standUp();
  if (G.s.stage === 'read' && Math.hypot(PLAYER.x - 2.55, PLAYER.z + 8.55) < 1.9) return G.say('Bạn đang ở ngay bảng đơn hàng rồi.');
  // đi xa quá khỏi phố thì lưới đường không với tới: đưa về đầu vườn rồi đi tiếp
  if (Math.abs(PLAYER.x) > 24.5 || PLAYER.z < -51 || PLAYER.z > 19) return G.fade(() => {
    G.teleport(6.5, -20, 0); G.say('Bạn đi xa quá, mình đưa bạn về đầu vườn rồi đi tiếp nhé.'); toggleAuto();
  });
  const t = questTarget(PLAYER.x, PLAYER.z), route = findPath(PLAYER.x, PLAYER.z, t.x, t.z);
  if (!route) return G.say('Chưa tìm được đường từ đây, bạn đi ra chỗ thoáng hơn nhé.');
  Object.assign(NAV, { auto: true, goal: t, route, i: 1, clock: 0, mark: { x: PLAYER.x, z: PLAYER.z }, tries: 0 });
  $('#t-auto').firstChild.textContent = 'Dừng đi';
}
function navArrive() {
  const t = NAV.goal;
  navStop();
  if (Math.hypot(PLAYER.x - t.x, PLAYER.z - t.z) > .3) { // đứng ngay trên đích thì giữ hướng đang nhìn
    PLAYER.yaw = Math.atan2(PLAYER.x - t.x, PLAYER.z - t.z);
    PLAYER.face = PLAYER.yaw + Math.PI;
  }
  G.sfx('pick');
}
// bấm chuột vào việc, người hay mặt đất thì tự đi tới đó
function clickWalk(cx, cy) {
  if (RACE.on) return;
  const ray = new T.Raycaster();
  ray.setFromCamera(new T.Vector2(cx / innerWidth * 2 - 1, 1 - cy / innerHeight * 2), camera);
  let target = null, walkTo = null, best = 1e9;
  const me = ray.ray.origin.distanceTo(new V3(PLAYER.x, 1.1, PLAYER.z)) - 1; // thứ nằm giữa máy quay và mình thì không tính
  for (const u of USE) { // việc hay người nằm ngay dưới con trỏ (cửa, bảng, cây) thì đi tới đúng chỗ đó
    if (u.zone !== G.zone || !u.label()) continue;
    const p = new V3(u.x, 1.1, u.z), d = ray.ray.origin.distanceTo(p), off = ray.ray.distanceToPoint(p);
    // chỗ sát con trỏ nhất thắng, kẻo người đứng cạnh bảng giành mất cú bấm vào bảng
    if (d > me && d < 40 && off < 1.1 && off + d * .02 < best) { target = { x: u.x, z: u.z }; best = off + d * .02; }
  }
  if (target) { // đứng lại trước vật, về phía mình đang đứng, đừng vòng ra sau lưng nó
    const dx = PLAYER.x - target.x, dz = PLAYER.z - target.z, far = Math.hypot(dx, dz) || 1, k = Math.min(.9, far) / far;
    walkTo = { x: target.x + dx * k, z: target.z + dz * k };
  } else {
    const hit = ray.ray.intersectPlane(new T.Plane(new V3(0, 1, 0), 0), new V3());
    if (!hit || hit.distanceTo(ray.ray.origin) > 40) return; // bấm lên trời
    target = walkTo = { x: hit.x, z: hit.z };
  }
  if (PLAYER.sit) standUp();
  const route = G.zone === 'town' && findPath(PLAYER.x, PLAYER.z, walkTo.x, walkTo.z) || [{ x: PLAYER.x, z: PLAYER.z }, walkTo];
  Object.assign(NAV, { auto: true, goal: target, route, i: 1, clock: 0, mark: { x: PLAYER.x, z: PLAYER.z }, tries: 0 });
  $('#t-auto').firstChild.textContent = 'Dừng đi';
}
function navTick(dt) {
  if (!NAV.auto) return;
  const p = NAV.route[NAV.i];
  if (!p) return navArrive();
  const dx = p.x - PLAYER.x, dz = p.z - PLAYER.z, d = Math.hypot(dx, dz);
  if (d < .15) { NAV.i++; return; }
  const step = Math.min((PLAYER.ride ? 8 : 5) * dt, d);
  walkBy(dx / d * step, dz / d * step);
  PLAYER.face = Math.atan2(dx, dz);
  if (d > .6 && performance.now() - CAM.look > 900) PLAYER.yaw = turnTo(PLAYER.yaw, Math.atan2(-dx, -dz), dt * 3);
  footsteps(dt, true);
  if ((NAV.clock += dt) < 1.2) return;
  NAV.clock = 0;
  if (Math.hypot(PLAYER.x - NAV.mark.x, PLAYER.z - NAV.mark.z) < .4) { // kẹt: tìm đường lại, vẫn kẹt thì thôi
    if (++NAV.tries > 2) { navStop(); return G.say('Đường bị vướng, bạn tự đi nốt đoạn này nhé.'); }
    unstick();
    const route = G.zone === 'town' && findPath(PLAYER.x, PLAYER.z, NAV.goal.x, NAV.goal.z);
    if (route) Object.assign(NAV, { route, i: 1 });
  }
  NAV.mark = { x: PLAYER.x, z: PLAYER.z };
}

/* ---------- chấm chỉ đường ---------- */
let guideClock = 0;
// trả về điểm để mũi tên chỉ tới (đi vòng theo đường, không chỉ xuyên tường)
function guidePoint(px, pz, t, dt) {
  if (!NAV.dots) {
    NAV.dots = new T.InstancedMesh(new T.CircleGeometry(.1, 12).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: PAL.amber, transparent: true, opacity: .9, depthWrite: false }), 60);
    NAV.dots.frustumCulled = false;
    scene.add(NAV.dots);
  }
  const show = G.zone === 'town';
  NAV.dots.visible = show;
  if (!show) return t;
  if ((guideClock -= dt) <= 0 || !NAV.line) {
    guideClock = .45;
    NAV.line = findPath(px, pz, t.x, t.z) || [{ x: px, z: pz }, t];
    let n = 0;
    for (; n < 60; n++) {
      const q = alongRoute(NAV.line, 1 + n * .9);
      if (!q) break;
      NAV.dots.setMatrixAt(n, matrixAt(q.x, .045, q.z));
    }
    NAV.dots.count = n;
    NAV.dots.instanceMatrix.needsUpdate = true;
  }
  return alongRoute(NAV.line, 2.5) || t;
}

/* ---------- đi đến đâu cũng được ---------- */
const PLACES = () => [
  ['Chỗ làm nhiệm vụ', null],
  // đến nơi là nút làm việc hiện sẵn (vào cửa, hái, gieo), khỏi phải nhích thêm
  ['Tiệm thảo dược', { x: 0, z: -9.3, yaw: 0 }],
  ['Đài phun nước', { x: 0, z: 5.6, yaw: 0 }],
  ['Vườn thảo dược', { x: -4, z: -24.6, yaw: .4 }],
  ['Nông trại của bạn', { x: 6.5, z: -26.9, yaw: 0 }],
  ['Nhà của bạn', { x: 0, z: 9.6, yaw: Math.PI }],
  ['Hồ câu cá', { x: -11, z: -36.2, yaw: 0 }],
  ['Nhà trò chơi', { ...HOUSES.N2.door, yaw: 0 }],
  ['Phòng tranh', { ...HOUSES.N1.door, yaw: 0 }],
  ['Đua xe máy', { x: -9.6, z: 2, yaw: Math.PI / 2 }],
];
function travel(to) {
  G.closePanel();
  if (RACE.on) stopRace('Đã bỏ cuộc đua.');
  G.fade(() => {
    if (G.zone !== 'town') leaveRoom();
    let spot = to;
    if (!spot) {
      const t = questTarget(PLAYER.x, PLAYER.z), path = findPath(PLAYER.x, PLAYER.z, t.x, t.z), end = path ? path[path.length - 1] : t;
      spot = { x: end.x, z: end.z, yaw: Math.atan2(end.x - t.x, end.z - t.z) };
    }
    G.teleport(spot.x, spot.z, spot.yaw);
    if (blockedAt(PLAYER.x, PLAYER.z)) unstick();
  });
}
function openPlaces() {
  const list = $('#place-list');
  list.textContent = '';
  for (const [name, to] of PLACES()) {
    const b = document.createElement('button');
    b.textContent = name;
    b.onclick = () => travel(to);
    list.append(b);
  }
  G.openPanel('places');
}
