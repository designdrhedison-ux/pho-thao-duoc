'use strict';
// Khu vui chơi: hồ câu cá, đua xe máy, vòng quay và ba trò chơi với ảnh mỹ phẩm.

const shuffle = list => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const gameProducts = () => [...new Map(allProducts().map(p => [p.n, p])).values()]; // mỗi tên một lần
function picture(item, cls) {
  const img = el('img', '', cls);
  img.src = item.c;
  img.alt = item.n;
  img.draggable = false;
  return img;
}
function record(key, value, lower) { // trả về kỷ lục sau khi ghi
  const best = G.s.best;
  if (best[key] === undefined || (lower ? value < best[key] : value > best[key])) { best[key] = value; G.save(); }
  return best[key];
}

/* ---------- câu cá ---------- */
const POND = { x: -11, z: -38.7, rx: 6.5, rz: 2 };
const FISHES = ['Cá chép', 'Cá rô', 'Cá vàng', 'Cá lóc', 'Cá trê', 'Cá diêu hồng', 'Cá chim', 'Cá sặc'];
const FISH = { state: 'idle', t: 0, x: 0, z: 0, line: null, bob: null, ring: null, rod: null };

function fishIdle(msg) {
  FISH.state = 'idle';
  FISH.line.visible = FISH.bob.visible = FISH.ring.visible = FISH.rod.visible = false;
  if (msg) G.say(msg);
}
function useRod() {
  if (FISH.state === 'wait') return G.say('Chưa có cá cắn. Chờ phao chìm rồi hãy giật.');
  if (FISH.state === 'bite') return land();
  // phao lệch sang phải, máy quay nhìn thẳng ra hồ: thả thẳng trước mặt thì lọ của mình che mất phao
  Object.assign(FISH, { state: 'wait', t: 2 + Math.random() * 3, x: clamp(PLAYER.x + 1.3, POND.x - 4.5, POND.x + 4.5), z: POND.z + .4 });
  PLAYER.face = Math.atan2(FISH.x - PLAYER.x, FISH.z - PLAYER.z);
  PLAYER.yaw = 0;
  FISH.line.visible = FISH.bob.visible = FISH.rod.visible = true;
  G.sfx('splash');
  G.say('Đã thả câu. Đợi cá cắn nhé.', 2.5);
}
function land() {
  G.sfx('success');
  const bag = G.s.fish;
  if (Math.random() < .25) {
    const item = shuffle(gameProducts())[0];
    bag['Lọ mỹ phẩm vớt được'] = (bag['Lọ mỹ phẩm vớt được'] || 0) + 1;
    fishIdle();
    openPrize(item);
  } else {
    const name = FISHES[Math.floor(Math.random() * FISHES.length)];
    bag[name] = (bag[name] || 0) + 1;
    fishIdle(`Câu được ${name}! Trong sổ đã có ${bag[name]} con.`);
  }
  G.save();
}
function fishTick(t, dt) {
  if (FISH.state === 'idle') return;
  if (G.zone !== 'town' || Math.hypot(PLAYER.x - FISH.x, PLAYER.z - FISH.z) > 6 || PLAYER.ride) return fishIdle('Đã thu cần.');
  if ((FISH.t -= dt) <= 0) {
    if (FISH.state === 'bite') return fishIdle('Cá chạy mất rồi, thả câu lại nhé.');
    FISH.state = 'bite';
    FISH.t = 4; // ngón tay trên điện thoại cần thêm chút thời gian
    G.sfx('bite');
    G.say('Cá cắn câu! Giật cần ngay!', 2.5);
  }
  const bite = FISH.state === 'bite', y = bite ? .02 + Math.abs(Math.sin(t * 18)) * .05 : .11 + Math.sin(t * 2.6) * .02;
  FISH.bob.position.set(FISH.x, y, FISH.z);
  FISH.ring.visible = bite;
  FISH.ring.position.set(FISH.x, .06, FISH.z);
  FISH.ring.scale.setScalar(1 + (t * 3 % 1) * 2);
  const fx = Math.sin(PLAYER.face), fz = Math.cos(PLAYER.face), pts = FISH.line.geometry.attributes.position;
  pts.setXYZ(0, PLAYER.x + fx * .2, .85, PLAYER.z + fz * .2); // tay cầm
  pts.setXYZ(1, PLAYER.x + fx * .9, 1.65, PLAYER.z + fz * .9); // đầu cần
  pts.setXYZ(2, FISH.x, y + .05, FISH.z); // phao
  pts.needsUpdate = true;
  const hand = new V3().fromBufferAttribute(pts, 0), dir = new V3().fromBufferAttribute(pts, 1).sub(hand);
  FISH.rod.position.copy(hand).addScaledVector(dir, .5);
  FISH.rod.scale.y = dir.length();
  FISH.rod.quaternion.setFromUnitVectors(new V3(0, 1, 0), dir.normalize());
}
function openPrize(item) {
  gamePanel('Vớt được một lọ!', item.n);
  $('#g-body').replaceChildren(picture(item, 'prize'));
  $('#g-again').hidden = true;
}

function buildPond() {
  const { x: cx, z: cz, rx, rz } = POND, parts = new Map();
  const wood = dockMat();
  const ripple = rippleNormal();
  ripple.repeat.set(4, 2);
  const surface = mesh(pondDisc(), pondWater(ripple), cx, .04, cz);
  surface.rotation.x = -Math.PI / 2;
  surface.scale.set(rx, rz, 1);
  surface.castShadow = false;
  pondShore(cx, cz, rx, rz); // bờ đá, lau sậy, lá súng
  bucket(parts, wood, new T.BoxGeometry(3, .05, 1), matrixAt(cx, .035, cz + rz + .15)); // bến câu
  for (const s of [-1.4, 1.4]) bucket(parts, wood, new T.CylinderGeometry(.07, .07, .5, 8), matrixAt(cx + s, .2, cz + rz - .3));
  addMerged(parts);
  // chặn không cho bước xuống nước: ghép hình bầu dục từ các dải hẹp
  for (let k = 0; k < 10; k++) {
    const x0 = cx - rx + k * rx / 5, x1 = x0 + rx / 5, mid = (x0 + x1) / 2, half = rz * Math.sqrt(1 - ((mid - cx) / rx) ** 2);
    solid(x0, cz - half, x1, cz + half);
  }
  woodSign('HỒ CÂU CÁ', cx + 4.6, cz + rz + .7);

  const shade = new T.MeshBasicMaterial({ color: '#1e3a40', transparent: true, opacity: .45, depthWrite: false });
  const swimmers = Array.from({ length: 6 }, (_, i) => {
    const f = mesh(new T.CircleGeometry(.16, 10), shade, cx, .046, cz);
    f.castShadow = f.receiveShadow = false;
    return { f, r: .3 + i * .1, v: (i % 2 ? -1 : 1) * (.18 + i * .03), p: i * 1.7 };
  });
  ANIM.push((t, dt) => {
    ripple.offset.set(t * .02, t * .03);
    for (const s of swimmers) {
      const a = s.p + t * s.v;
      s.f.position.set(cx + Math.cos(a) * rx * s.r, .046, cz + Math.sin(a) * rz * s.r);
      s.f.rotation.set(-Math.PI / 2, 0, Math.atan2(-Math.cos(a) * rz, -Math.sin(a) * rx) + (s.v < 0 ? Math.PI : 0));
      s.f.scale.set(1.9, .7, 1);
    }
    fishTick(t, dt);
  });

  FISH.line = new T.Line(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(9), 3)), new T.LineBasicMaterial({ color: '#3b2b1c' }));
  FISH.line.frustumCulled = false;
  FISH.bob = mesh(new T.SphereGeometry(.14, 12, 10), flat('#d2452b'), cx, .1, cz);
  FISH.ring = mesh(new T.RingGeometry(.12, .16, 20), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .7, depthWrite: false }), cx, .06, cz);
  FISH.ring.rotation.x = -Math.PI / 2;
  FISH.ring.castShadow = FISH.ring.receiveShadow = false;
  scene.add(FISH.line);
  FISH.rod = mesh(new T.CylinderGeometry(.015, .04, 1, 8), flat('#7a4a24'), cx, 1, cz);
  fishIdle();
  const rod = interact({
    x: cx, z: cz + rz + .1, r: 2.2, y: .8, act: useRod,
    label: () => ({ idle: 'Thả câu', wait: 'Đang chờ cá cắn…', bite: 'GIẬT CẦN!' })[FISH.state],
  });
  ANIM.push(() => { // câu được dọc bờ; đang câu thì quay hướng nào cũng giật được
    const busy = FISH.state !== 'idle';
    $('#prompt').classList.toggle('bite', FISH.state === 'bite');
    rod.x = busy ? PLAYER.x : clamp(PLAYER.x, cx - 3.5, cx + 3.5);
    rod.z = busy ? PLAYER.z : cz + rz + .1;
  });
}

/* ---------- đua xe máy một vòng phố ---------- */
const RINGS = [[-7.5, -4.8], [0, -6.2], [6.5, -11], [6.5, -22.4], [-12, -22.4], [6.5, -20], [7.8, 3], [0, 6.2], [-8.5, 3]];
const RACE = {
  on: false, i: 0, t: 0, now: null, next: null,
  ring: () => ({ x: RINGS[RACE.i][0], z: RINGS[RACE.i][1], y: 2.3 }),
};
function placeRing(mesh_, i) {
  mesh_.visible = RACE.on && i < RINGS.length;
  if (!mesh_.visible) return;
  const [x, z] = RINGS[i], [px, pz] = i ? RINGS[i - 1] : [-9.6, 2];
  mesh_.position.set(x, 1.05, z);
  mesh_.rotation.y = Math.atan2(x - px, z - pz); // vòng quay mặt về phía người đang chạy tới
}
function showRings() {
  placeRing(RACE.now, RACE.i);
  placeRing(RACE.next, RACE.i + 1);
  $('#race').hidden = !RACE.on;
  document.body.classList.toggle('racing', RACE.on); // màn nhỏ: bảng đua chiếm chỗ ô nhiệm vụ
}
function stopRace(msg) {
  RACE.on = false;
  showRings();
  if (msg) G.say(msg, 5);
}
function startRace() {
  if (RACE.on) return stopRace('Đã bỏ cuộc đua.');
  navStop();
  if (!PLAYER.ride) toggleRide(true);
  Object.assign(RACE, { on: true, i: 0, t: 0 });
  showRings();
  G.say(`Đua ${RINGS.length} vòng vàng! Chạy qua từng vòng theo mũi tên.`, 4);
}
function raceTick(t, dt) {
  if (!RACE.on) return;
  if (G.zone !== 'town') return stopRace('Đã bỏ cuộc đua.');
  RACE.t += dt;
  $('#race').textContent = `Vòng ${RACE.i + 1}/${RINGS.length} · ${RACE.t.toFixed(1)} giây`;
  const [x, z] = RINGS[RACE.i];
  if (Math.hypot(PLAYER.x - x, PLAYER.z - z) > 1.6) return;
  G.sfx('pick');
  if (++RACE.i < RINGS.length) return showRings();
  const time = Math.round(RACE.t * 10) / 10, first = G.s.best.race === undefined, best = record('race', time, true);
  G.sfx('success');
  stopRace(`Về đích: ${time} giây. ${first ? 'Đã ghi kỷ lục đầu tiên.' : time <= best ? 'Kỷ lục mới!' : `Kỷ lục của bạn: ${best} giây.`}`);
}

function buildRace() {
  const gold = new T.MeshBasicMaterial({ color: '#FDBF68', toneMapped: false });
  const faint = new T.MeshBasicMaterial({ color: '#FDBF68', toneMapped: false, transparent: true, opacity: .3, depthWrite: false });
  RACE.now = mesh(new T.TorusGeometry(1, .07, 10, 40), gold, 0, 1, 0);
  RACE.next = mesh(new T.TorusGeometry(.85, .05, 8, 32), faint, 0, 1, 0);
  for (const m of [RACE.now, RACE.next]) { m.castShadow = m.receiveShadow = false; m.visible = false; }
  // cổng xuất phát
  const pole = flat('#A84222');
  for (const z of [.6, 3.4]) { cyl(.06, .06, 2.7, pole, -9.6, 1.35, z); post(-9.6, z, .08); }
  const look = [[['ĐUA XE MÁY', 140]], { bg: '#A84222', fg: '#F5ECC2', border: '#FDBF68' }];
  signMesh(2.7, .46, ...look, -9.57, 2.45, 2, Math.PI / 2);
  signMesh(2.7, .46, ...look, -9.63, 2.45, 2, -Math.PI / 2);
  interact({ x: -9.6, z: 2, r: 1.8, y: 1.3, act: startRace, label: () => RACE.on ? 'Bỏ cuộc đua' : 'Bắt đầu đua xe' });
  ANIM.push((t, dt) => {
    raceTick(t, dt);
    if (RACE.on) RACE.now.scale.setScalar(1 + Math.sin(t * 5) * .06);
  });
}

/* ---------- bảng trò chơi chung ---------- */
const GAME = { kind: null, run: 0 }; // run đổi mỗi lần mở: vòng lặp và hẹn giờ cũ tự dừng
const GAMES = {
  memory: ['Lật hình mỹ phẩm', 'Lật hai ô giống nhau. Tìm đủ 6 cặp.', memoryGame],
  catch: ['Hứng lọ rơi', K('Kéo giỏ (hoặc phím trái, phải) để hứng lọ trong 30 giây.', 'Đặt ngón tay lên khung rồi kéo giỏ sang hai bên, hứng lọ trong 30 giây.'), catchGame],
  quiz: ['Đoán tên sản phẩm', 'Nhìn ảnh, chọn đúng tên. 8 câu.', quizGame],
  wheel: ['Vòng quay sản phẩm', 'Quay xem hôm nay bạn gặp lọ nào.', wheelGame],
};
function gamePanel(title, note) {
  GAME.run++;
  $('#g-title').textContent = title;
  $('#g-note').textContent = note;
  $('#g-again').hidden = false;
  G.openPanel('game');
}
function openGame(kind) {
  const [title, note, run] = GAMES[kind];
  GAME.kind = kind;
  gamePanel(title, note);
  const body = $('#g-body');
  body.replaceChildren();
  run(body, GAME.run);
}
const live = run => G.panel === 'game' && GAME.run === run;
const note = text => { $('#g-note').textContent = text; };

function memoryGame(body, run) {
  const items = shuffle(gameProducts()).slice(0, 6), grid = el('div', '', 'memo');
  let open = [], moves = 0, left = items.length;
  for (const item of shuffle([...items, ...items])) {
    const tile = el('button', '?', 'tile');
    tile.item = item;
    tile.onclick = () => {
      if (open.length > 1 || open.includes(tile) || tile.classList.contains('done')) return;
      tile.replaceChildren(picture(item));
      open.push(tile);
      if (open.length < 2) return G.sfx('place');
      moves++;
      const [a, b] = open;
      if (a.item !== b.item) {
        setTimeout(() => { if (live(run)) { a.textContent = b.textContent = '?'; open = []; } }, 900);
        return G.sfx('miss');
      }
      a.classList.add('done'); b.classList.add('done');
      open = [];
      G.sfx('pick');
      note(item.n);
      if (--left) return;
      G.sfx('success');
      note(`Xong sau ${moves} lượt! Kỷ lục: ${record('memory', moves, true)} lượt.`);
    };
    grid.append(tile);
  }
  body.append(grid);
}

function quizGame(body, run) {
  const pool = shuffle(gameProducts()), rounds = 8;
  let n = 0, score = 0;
  const ask = () => {
    if (n === rounds) {
      G.sfx('success');
      body.replaceChildren();
      return note(`Đúng ${score}/${rounds} câu. Kỷ lục: ${record('quiz', score)}/${rounds}.`);
    }
    const item = pool[n], choices = el('div', '', 'choices');
    note(`Câu ${n + 1}/${rounds}: đây là lọ nào?`);
    let answered = false;
    for (const other of shuffle([item, ...shuffle(pool.filter(p => p !== item)).slice(0, 2)])) {
      const b = el('button', other.n, 'choice');
      b.dataset.right = other === item ? '1' : '';
      b.onclick = () => {
        if (answered) return;
        answered = true;
        n++;
        if (other === item) { score++; G.sfx('pick'); } else { G.sfx('miss'); b.classList.add('wrong'); }
        choices.querySelector('[data-right="1"]').classList.add('right');
        setTimeout(() => { if (live(run)) ask(); }, 900);
      };
      choices.append(b);
    }
    body.replaceChildren(picture(item, 'prize'), choices);
  };
  ask();
}

const CATCH = { len: 30, basket: null, x: .5 };
function catchGame(body, run) {
  const area = el('div', '', 'catch'), basket = el('div', '', 'basket'), items = gameProducts();
  area.append(basket);
  body.append(area);
  Object.assign(CATCH, { basket, x: .5 });
  const aim = e => { const r = area.getBoundingClientRect(); CATCH.x = clamp((e.clientX - r.left) / r.width, .06, .94); };
  area.onpointerdown = area.onpointermove = aim;
  let drops = [], caught = 0, left = CATCH.len, spawn = 0, last = performance.now();
  const step = now => {
    if (!live(run)) return;
    const dt = Math.min(.05, Math.max(0, now - last) / 1000), w = area.clientWidth, h = area.clientHeight;
    last = now;
    left -= dt;
    if ((spawn -= dt) <= 0 && left > 1.5) {
      spawn = .75;
      const img = picture(items[Math.floor(Math.random() * items.length)], 'drop');
      area.append(img);
      drops.push({ img, x: .08 + Math.random() * .84, y: -60, v: h * (.34 + Math.random() * .16) });
    }
    basket.style.left = CATCH.x * w + 'px';
    drops = drops.filter(d => {
      d.y += d.v * dt;
      d.img.style.transform = `translate(${d.x * w - d.img.offsetWidth / 2}px, ${d.y}px)`;
      if (d.y + 56 >= h - 34 && d.y < h - 12 && Math.abs(d.x - CATCH.x) * w < 52) { caught++; G.sfx('pick'); d.img.remove(); return false; }
      if (d.y < h) return true;
      d.img.remove();
      return false;
    });
    if (left > 0) {
      note(`Đã hứng ${caught} lọ · còn ${Math.ceil(left)} giây`);
      return requestAnimationFrame(step);
    }
    for (const d of drops) d.img.remove();
    G.sfx('success');
    note(`Hết giờ! Bạn hứng được ${caught} lọ. Kỷ lục: ${record('catch', caught)} lọ.`);
  };
  requestAnimationFrame(step);
}
addEventListener('keydown', e => {
  if (G.panel !== 'game' || GAME.kind !== 'catch') return;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') CATCH.x = clamp(CATCH.x - .09, .06, .94);
  if (e.code === 'ArrowRight' || e.code === 'KeyD') CATCH.x = clamp(CATCH.x + .09, .06, .94);
});

function drawWheel(g, size, items, redraw) {
  const c = size / 2, step = TAU / items.length;
  items.forEach((item, i) => {
    g.fillStyle = ['#F5ECC2', '#F8B6BA', '#FDC57E', '#97ACC8'][i % 4];
    g.beginPath(); g.moveTo(c, c); g.arc(c, c, c - 4, i * step - Math.PI / 2, (i + 1) * step - Math.PI / 2); g.closePath(); g.fill();
    g.strokeStyle = '#437742'; g.lineWidth = 3; g.stroke();
    withImage(item, im => {
      const h = size * .24, w = Math.min(size * .18, h * im.width / im.height);
      g.save();
      g.translate(c, c);
      g.rotate((i + .5) * step);
      g.drawImage(im, -w / 2, -c + 16, w, w * im.height / im.width);
      g.restore();
      if (redraw) redraw();
    });
  });
}
function wheelGame(body, run) {
  const items = shuffle(gameProducts()).slice(0, 8), box_ = el('div', '', 'wheel'), disc = el('canvas');
  const spin = el('button', 'Quay', 'spin');
  const row = el('div', '', 'wheelrow'); // điện thoại xoay ngang: nút Quay nằm cạnh vòng, không bị hàng nút dưới đè
  disc.width = disc.height = 320;
  drawWheel(disc.getContext('2d'), 320, items);
  box_.append(el('i', '', 'pointer'), disc);
  row.append(box_, spin);
  body.append(row);
  disc.onclick = () => spin.click(); // chạm thẳng vào vòng cũng quay
  spin.onclick = () => {
    spin.disabled = true;
    const i = Math.floor(Math.random() * items.length);
    disc.style.transform = `rotate(${360 * 5 - (i + .5) * 360 / items.length}deg)`;
    G.sfx('place');
    setTimeout(() => {
      if (!live(run)) return;
      G.sfx('success');
      note(`Hôm nay bạn gặp: ${items[i].n}`);
      body.replaceChildren(picture(items[i], 'prize'));
    }, 3200);
  };
}

/* ---------- quầy vòng quay ngoài phố ---------- */
function buildWheelStand() {
  const x = 9.2, z = 5.1, items = allProducts().slice(0, 8), wood = flat('#5a3f2c');
  let tex = null; // ảnh có thể nạp xong ngay, trước khi canvasTex trả về
  tex = canvasTex(512, 512, g => drawWheel(g, 512, items, () => { if (tex) tex.needsUpdate = true; }));
  cyl(.06, .08, 1.5, wood, x, .75, z);
  const disc = mesh(new T.CircleGeometry(.75, 40), std({ map: tex, emissiveMap: tex, emissive: 0x333333, roughness: .6 }), x - .07, 1.7, z);
  disc.rotation.order = 'YXZ';
  disc.rotation.y = -Math.PI / 2;
  cyl(.05, .05, .1, wood, x - .1, 1.7, z).rotation.z = Math.PI / 2;
  signMesh(1.3, .32, [['VÒNG QUAY', 150]], { bg: '#437742', fg: '#F5ECC2', border: '#FDBF68' }, x - .09, 2.68, z, -Math.PI / 2);
  post(x, z, .4);
  ANIM.push(t => { disc.rotation.z = t * .5; });
  interact({ x, z, r: 1.8, y: 1.4, act: () => openGame('wheel'), label: () => 'Quay vòng sản phẩm' });
}

function buildFun() {
  buildPond();
  buildRace();
  buildWheelStand();
  $('#g-again').onclick = () => openGame(GAME.kind);
}
