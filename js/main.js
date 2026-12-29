'use strict';
// Tải tài nguyên, điều khiển, va chạm, âm thanh, vòng lặp chính.

const PLAYER = { x: 0, z: 6.5, yaw: 0, pitch: -.22, eye: 1.62, sit: null, step: 0, face: Math.PI, ride: false };
const canvas = renderer.domElement;
const keys = new Set();
const stick = { f: 0, r: 0, run: false }; // cần đi trên màn cảm ứng
let TIME_SCALE = 1; // máy chơi thử tăng tốc để chờ cây lớn

/* ---------- âm thanh tự tổng hợp ---------- */
let ac = null, master, waterGain, noiseBuf, muted = false, chirp = 2;
function audioStart() {
  if (ac) return ac.resume();
  try { ac = new AudioContext(); } catch (e) { return; }
  master = ac.createGain();
  master.gain.value = muted ? 0 : .6;
  master.connect(ac.destination);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource(), f = ac.createBiquadFilter();
  src.buffer = noiseBuf; src.loop = true;
  f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = .5;
  waterGain = ac.createGain();
  waterGain.gain.value = 0;
  src.connect(f).connect(waterGain).connect(master);
  src.start();
}
function tone(freq, dur, vol = .15, at = 0, type = 'sine', to = freq) {
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.015, dur / 3));
  g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + .02);
}
function puff(dur, freq, vol) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime;
  s.buffer = noiseBuf;
  f.type = 'lowpass'; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(f).connect(g).connect(master);
  s.start(t, Math.random(), dur + .02);
}
const SOUNDS = {
  pick: () => { tone(660, .12, .2); tone(990, .16, .16, .07); },
  success: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .28, .17, i * .09, 'triangle')),
  buy: () => [880, 1175, 1568, 2093].forEach((f, i) => tone(f, .22, .15, i * .07)),
  water: () => { puff(.9, 2600, .22); puff(.5, 900, .15); },
  place: () => puff(.12, 700, .4),
  door: () => { puff(.18, 500, .45); tone(180, .2, .1, 0, 'triangle', 110); },
  miss: () => tone(220, .2, .16, 0, 'triangle', 150),
  step: () => puff(.07, 520 + Math.random() * 250, .16),
  motor: () => tone(82 + Math.random() * 9, .16, .05, 0, 'sawtooth', 74),
  splash: () => puff(.35, 1400, .3),
  bite: () => [880, 880, 1320].forEach((f, i) => tone(f, .09, .18, i * .1, 'square')),
};
G.sfx = name => { if (ac && !muted) SOUNDS[name](); };
function ambience(dt) {
  if (!ac || muted) return;
  const d = Math.hypot(PLAYER.x, PLAYER.z);
  waterGain.gain.value = G.zone === 'town' ? clamp(1 - d / 15, 0, 1) ** 2 * .16 : 0;
  if ((chirp -= dt) > 0) return;
  if (skyKey === 'day') {
    chirp = 1.5 + Math.random() * 4;
    const base = 2600 + Math.random() * 1500, vol = G.zone !== 'town' ? .012 : .045;
    for (let i = 0; i < 2 + Math.random() * 3; i++) tone(base, .09, vol, i * .13, 'sine', base * (1.15 + Math.random() * .3));
  } else {
    chirp = .9;
    for (let i = 0; i < 4; i++) tone(4300, .03, G.zone !== 'town' ? .006 : .02, i * .05);
  }
}
function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : .6;
  $('#mute').textContent = (muted ? 'Bật tiếng' : 'Tắt tiếng') + K(' (M)', '');
  $('#p-mute').textContent = muted ? 'Bật tiếng' : 'Tắt tiếng';
  G.say(muted ? 'Đã tắt tiếng.' : 'Đã bật tiếng.', 1.5);
}

/* ---------- người chơi ---------- */
const blockedAt = (x, z) => G.zone === 'town' ? townBlocked(x, z) : G.zone === 'home' ? homeBlocked(x, z) : visitBlocked(x, z);
function unstick() { // lỡ kẹt trong đồ vật: nhích ra chỗ trống gần nhất
  for (let r = .1; r < 4; r += .1)
    for (let a = 0; a < TAU; a += TAU / 24) {
      const x = PLAYER.x + Math.cos(a) * r, z = PLAYER.z + Math.sin(a) * r;
      if (!blockedAt(x, z)) return Object.assign(PLAYER, { x, z });
    }
}
G.teleport = (x, z, yaw) => {
  navStop();
  Object.assign(PLAYER, { x, z, yaw, pitch: -.22, eye: 1.62, sit: null, face: yaw + Math.PI, ride: PLAYER.ride && G.zone === 'town' });
};
G.sit = (x, z, yaw, eye) => {
  cancelPlacing();
  navStop();
  PLAYER.sit = { x: PLAYER.x, z: PLAYER.z };
  Object.assign(PLAYER, { x, z, yaw, pitch: -.18, eye, face: yaw + Math.PI, ride: false });
  G.say(K('Đang ngồi ngắm cảnh. Bấm E hoặc phím đi để đứng dậy.', 'Đang ngồi ngắm cảnh. Chạm Đứng dậy hoặc đẩy cần để đi tiếp.'));
};
function standUp() {
  Object.assign(PLAYER, { x: PLAYER.sit.x, z: PLAYER.sit.z, eye: 1.62, sit: null });
}
G.fade = fn => {
  if (G.fading) return;
  G.fading = true;
  keys.clear();
  navStop(); // đổi chỗ thì đường đang đi không còn đúng
  $('#fade').classList.add('on');
  setTimeout(() => {
    try { fn(); }
    finally {
      $('#fade').classList.remove('on');
      setTimeout(() => G.fading = false, 260);
    }
  }, 260);
};
G.setTime = time => {
  G.s.time = time;
  setSky(time);
  const dusk = time === 'dusk';
  W.lampGlass.emissiveIntensity = dusk ? 2.2 : 0;
  W.lampHalos.forEach(h => h.material.opacity = dusk ? .75 : 0);
  points[1].position.set(0, 2.7, -9.2);
  points[2].position.set(0, 3, 7.4);
  points[1].intensity = dusk ? 1.1 : 0;
  points[2].intensity = dusk ? .8 : 0;
  $('#clock').textContent = dusk ? 'Chiều tà' : 'Ban ngày';
};

/* ---------- cửa sổ bảng ---------- */
G.openPanel = id => {
  if (G.panel && G.panel !== id) $('#' + G.panel).hidden = true;
  G.panel = id;
  $('#' + id).hidden = false;
  keys.clear();
  if (id === 'finale') {
    $('#fin-cream').src = W.products.order[7].c;
    $('#fin-ampoule').src = W.products.order[8].c;
  }
};
G.closePanel = () => {
  if (!G.panel) return;
  $('#' + G.panel).hidden = true;
  if (G.panel === 'brew') BREW.on = false;
  G.panel = null;
};

/* ---------- tương tác ---------- */
function currentUse() {
  if (PLAYER.sit) return null;
  const fx = -Math.sin(PLAYER.yaw), fz = -Math.cos(PLAYER.yaw);
  let best = null, score = 1e9;
  for (const u of USE) {
    if (u.zone !== G.zone) continue;
    const dx = u.x - PLAYER.x, dz = u.z - PLAYER.z, d = Math.hypot(dx, dz);
    if (d > u.r) continue;
    const facing = d < .05 ? 1 : (dx * fx + dz * fz) / d;
    if (facing < .2 && d > .8) continue;
    const s = d - facing * 1.2 + (u.low || 0) * 100; // trò chuyện chỉ hiện khi không có việc nào khác trong tầm
    if (s >= score) continue;
    const label = u.label();
    if (label) { best = { u, label }; score = s; }
  }
  return best;
}
function use() {
  if (G.fading) return;
  navStop();
  if (PLACING.id) return confirmPlacing();
  if (PLAYER.sit) return standUp();
  const c = currentUse();
  if (c) c.u.act();
}
function promptText() {
  if (G.panel || G.fading) return '';
  if (PLACING.id) return K('E hoặc bấm chuột: đặt · R: xoay · X: thôi', ''); // cảm ứng có nút riêng
  if (PLAYER.sit) return K('E · ', '') + 'Đứng dậy';
  const c = currentUse();
  if (c) return K('E · ', '') + c.label;
  if (G.zone === 'home') { const item = aimedItem(); if (item) return K('X · ', '') + 'Cất ' + CATALOG[item.data.id].name; }
  return '';
}

/* ---------- bàn phím, chuột ---------- */
const MOVES = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'];
function panelKey(code) {
  if (G.panel === 'brew' && (code === 'KeyE' || code === 'Space')) return pressBrew();
  if (G.panel === 'seeds' && /^Digit[1-7]$/.test(code)) return sow(Object.keys(HERBS)[+code.slice(5) - 1]);
  if (code === 'Escape' || (G.panel === 'journal' && code === 'KeyJ') || (G.panel === 'catalog' && code === 'KeyB') || (G.panel === 'page' && (code === 'KeyE' || code === 'Enter'))) G.closePanel();
}
addEventListener('keydown', e => {
  if (!G.playing) return;
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  if (e.code === 'KeyM' && !e.repeat) return toggleMute();
  if (G.panel) { if (!e.repeat) panelKey(e.code); return; }
  if (MOVES.includes(e.code)) return keys.add(e.code);
  if (e.repeat || G.fading) return;
  if (e.code === 'KeyE') use();
  else if (e.code === 'KeyJ') openJournal();
  else if (e.code === 'KeyB') G.zone === 'home' ? openCatalog() : G.say('Chỉ bày đồ được khi đang ở trong nhà của bạn.');
  else if (e.code === 'KeyR') rotatePlacing();
  else if (e.code === 'KeyV') toggleRide();
  else if (e.code === 'KeyG') toggleAuto();
  else if (e.code === 'KeyT') openPlaces();
  else if (e.code === 'KeyX') PLACING.id ? cancelPlacing() : G.zone === 'home' && removeAimed();
  else if (e.code === 'Escape') PLACING.id ? cancelPlacing() : G.openPanel('pause');
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
document.addEventListener('visibilitychange', () => {
  if (ac) document.hidden ? ac.suspend() : ac.resume(); // ra ngoài thì im, không để tiếng nước kêu nền
  if (document.hidden && G.playing && !G.panel) G.openPanel('pause');
});
// điện thoại (nhất là iPhone) chỉ cho bật lại tiếng lúc nhấc ngón tay, không phải lúc chạm xuống
addEventListener('pointerup', () => { if (ac && ac.state !== 'running' && !document.hidden) ac.resume(); }, true);

function look(dx, dy) {
  if (Math.abs(dx) > 300 || Math.abs(dy) > 300) return; // trình duyệt thỉnh thoảng báo nhảy vọt
  CAM.look = performance.now();
  PLAYER.yaw -= dx * .0023;
  const up = PLACING.id ? 1.45 : .6, down = PLACING.id ? -1.45 : -1;
  PLAYER.pitch = clamp(PLAYER.pitch - dy * .0023, down, up);
}
// Chuột luôn hiện (không khoá): giữ rồi kéo để nhìn, bấm một cái để đi tới chỗ đó
let drag = null;
canvas.addEventListener('mousedown', e => {
  if (TOUCH || e.button !== 0) return;
  drag = { x: e.clientX, y: e.clientY, moved: 0 };
  canvas.style.cursor = 'grabbing';
});
addEventListener('mousemove', e => {
  if (!G.playing || G.panel) return;
  if (drag && e.buttons & 1) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    Object.assign(drag, { x: e.clientX, y: e.clientY, moved: drag.moved + Math.abs(dx) + Math.abs(dy) });
    look(-dx * 1.7, -dy * 1.7); // kéo cảnh như cầm tay xoay
  }
});
addEventListener('mouseup', e => {
  if (drag && drag.moved < 6 && G.playing && !G.panel && !G.fading) PLACING.id ? confirmPlacing() : clickWalk(e.clientX, e.clientY);
  drag = null;
  canvas.style.cursor = '';
});
$('#prompt').addEventListener('click', () => { // bấm chuột vào dòng chữ dưới màn hình thay cho phím E, X
  if (TOUCH || G.fading) return;
  if (PLAYER.sit || currentUse()) use();
  else if (G.zone === 'home') removeAimed();
});

function move(dt) {
  if (G.fading) return;
  const down = (...k) => k.some(c => keys.has(c));
  const f = down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown') || stick.f, r = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft') || stick.r;
  const push = Math.hypot(f, r);
  if (PLAYER.sit) { if (push > .5) standUp(); return; }
  if (push < .12) return navTick(dt); // ngón tay đặt yên thì đứng yên, hoặc đang tự đi
  navStop();
  const run = stick.run || down('ShiftLeft', 'ShiftRight'), dist = (PLAYER.ride ? (run ? 9 : 7) : run ? 6 : 3.2) * dt / Math.max(1, push);
  // đẩy cần sang ngang thì cảnh tự xoay theo, khỏi phải vuốt tay kia
  if (Math.abs(stick.r) > .35 && performance.now() - CAM.look > 900) PLAYER.yaw -= stick.r * .8 * dt;
  const s = Math.sin(PLAYER.yaw), c = Math.cos(PLAYER.yaw);
  walkBy((-s * f + c * r) * dist, (-c * f - s * r) * dist);
  footsteps(dt, run);
}
function walkBy(mx, mz) { // chia bước nhỏ để đi nhanh không xuyên hàng rào
  if (blockedAt(PLAYER.x, PLAYER.z)) unstick();
  const n = Math.ceil(Math.hypot(mx, mz) / .2) || 1;
  for (let i = 0; i < n; i++) {
    if (!blockedAt(PLAYER.x + mx / n, PLAYER.z)) PLAYER.x += mx / n;
    if (!blockedAt(PLAYER.x, PLAYER.z + mz / n)) PLAYER.z += mz / n;
  }
}
function footsteps(dt, run) {
  if ((PLAYER.step -= dt) > 0) return;
  PLAYER.step = PLAYER.ride ? .14 : run ? .3 : .48;
  G.sfx(PLAYER.ride ? 'motor' : 'step');
}

/* ---------- vòng lặp ---------- */
const clock = new T.Clock();
let time = 0, saveClock = 5, perf = { t: 0, n: 0, done: false };
function tuneQuality(raw) { // máy yếu: hạ độ nét một lần
  if (perf.done || !G.playing || document.hidden) return;
  if ((perf.t += raw) < 1) return; // bỏ giây đầu đang biên dịch shader
  perf.n++;
  if (perf.t < 5) return;
  perf.done = true;
  if (perf.n / (perf.t - 1) >= 35) return;
  renderer.setPixelRatio(1);
  renderer.setSize(innerWidth, innerHeight);
  sun.shadow.mapSize.set(SHADOW / 2, SHADOW / 2);
  if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  renderer.shadowMap.needsUpdate = true;
}
function frame() {
  requestAnimationFrame(frame);
  const raw = clock.getDelta(), dt = Math.min(raw, .05) * TIME_SCALE, paused = G.panel === 'pause';
  if (!paused) time += dt;
  if (G.playing) {
    if (!G.panel) move(Math.min(dt, .1));
    followCamera();
    $('#dot').hidden = G.zone !== 'home'; // chỉ cần điểm ngắm khi bày, cất đồ
  } else { // màn hình đầu: máy quay lượn quanh quảng trường
    camera.position.set(Math.sin(time * .07) * 8.5, 3.6, Math.cos(time * .07) * 8.5);
    camera.lookAt(0, 1.6, 0);
  }
  if (!paused) for (const fn of ANIM) fn(time, dt);
  if (G.playing) {
    brewTick(Math.min(raw, .05));
    updateGuide(PLAYER.x, PLAYER.z, PLAYER.yaw, time, dt);
    if (TOUCH) touchTick();
    const text = promptText(), el = $('#prompt');
    if (el.textContent !== text) el.textContent = text;
    el.hidden = !text;
    if (!paused) ambience(dt);
    if ((saveClock -= raw) <= 0) { saveClock = 5; G.save(); }
    tuneQuality(raw);
  }
  marker.visible = G.playing;
  renderer.render(scene, camera);
}

/* ---------- tải và khởi động ---------- */
async function leafMasks() { // lá trong mô hình gốc cần mặt nạ trong suốt riêng
  for (const key of ASSET_FILES.filter(f => f.startsWith('alpha_'))) {
    const slug = key.slice(6), mask = await loadTex(key, { srgb: false, flip: false });
    MODELS[slug].traverse(o => {
      if (!o.isMesh || (o.material.name !== slug && o.material.name !== slug + '_leaves')) return;
      Object.assign(o.material, { alphaMap: mask, alphaTest: .45, transparent: false, depthWrite: true, side: T.DoubleSide, needsUpdate: true });
      o.castShadow = true;
    });
  }
}
function start(state) {
  G.s = state || newState();
  G.playing = true;
  $('#title').hidden = true;
  $('#hud').hidden = false;
  applyState();
  G.teleport(0, 4.6, 0); // cách cổng nhà đủ xa để máy quay lùi hết cỡ
  audioStart();
  G.save();
  const tip = K('Bấm chuột xuống đất để đi tới đó, giữ chuột kéo để nhìn quanh.', 'Chạm “Tự đi” hoặc “Đi đến” cho nhanh.');
  G.say(`${state ? 'Chào mừng bạn trở lại phố.' : 'Chào mừng đến phố! Cứ theo chấm vàng là tới việc cần làm.'} ${tip}`, 7);
}
function menu() {
  const saved = readSave(), cont = $('#btn-continue'), fresh = $('#btn-new');
  cont.hidden = !saved;
  fresh.classList.toggle('ghost', !!saved); // chưa có lưu thì đây là nút chính
  cont.onclick = () => start(saved);
  let sure = !saved;
  fresh.onclick = () => {
    if (sure) return start(null);
    sure = true;
    fresh.textContent = K('Bấm', 'Chạm') + ' lần nữa: xoá lưu cũ và chơi mới';
  };
  $('#load').hidden = true;
  $('#title').hidden = false;
}

document.querySelectorAll('.close').forEach(b => b.onclick = () => G.closePanel());
$('#t-places').onclick = openPlaces;
$('#mute').onclick = $('#p-mute').onclick = toggleMute;
$('#to-title').onclick = () => { G.save(); location.reload(); };

(async () => {
  const bar = $('#bar i'), note = $('#load p');
  let done = 0;
  const total = ASSET_FILES.length * 2 + 4;
  const step = text => { bar.style.width = Math.min(100, ++done / total * 100) + '%'; note.textContent = text; };
  try {
    for (const name of ASSET_FILES) { await loadScript(name); step('Đang mở kho tài nguyên…'); }
    await loadSky('day', 'sky_day');
    step('Đang dựng bầu trời…');
    await loadSky('dusk', 'sky_dusk');
    step('Đang lát đường…');
    const tex = {
      grass: await loadTex('tex_leafy_grass_Diffuse'),
      cobble: await loadTex('tex_cobblestone_floor_08_Diffuse'),
      cobbleN: await loadTex('tex_cobblestone_floor_08_nor_gl', { srgb: false }),
      planks: await loadTex('tex_old_planks_02_Diffuse'),
      paving: await loadTex('tex_rectangular_paving_Diffuse'),
      pavingN: await loadTex('tex_rectangular_paving_nor_gl', { srgb: false }),
    };
    for (const name of ASSET_FILES.filter(f => !/^(alpha_|tex_|sky_|products)/.test(f))) { await parseModel(name); step('Đang bày đồ ra phố…'); }
    await leafMasks();
    W.products = ASSETS.products;
    step('Đang xây phố, trồng vườn…');
    await new Promise(r => setTimeout(r, 30)); // cho thanh tiến độ kịp vẽ
    setSky('day');
    buildTown(tex);
    buildGarden(tex);
    buildFarm(tex);
    buildNature(tex);
    buildHome(tex);
    buildQuest();
    buildIndoor();
    buildFun();
    buildPeople();
    G.setTime('day');
    menu();
    frame();
  } catch (e) {
    console.error(e);
    fail('Không mở được game: ' + e.message);
  }
})();
