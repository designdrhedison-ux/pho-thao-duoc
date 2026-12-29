'use strict';
// Trạng thái, đơn hàng, pha nước, sổ tay, gieo hạt, chỉ đường, lưu game.

const SAVE_KEY = '5gf-town-v1', NEED = 3;
// thứ tự khớp W.products.order[0..6]; lời thoại chỉ nói chuyện quà, không nói công dụng sản phẩm
// cốt truyện: ngoại để lại tiệm và chiếc hộp đỏ; mỗi món quà giao xong khách trả một trang sổ (page), đủ bảy trang thì mở hộp
const ORDERS = [
  { herb: 'aloe', who: 'Bà Nha Đam', self: 'ALOE VERA GEL 1000ml', me: 'Bà', house: 'S1', drink: 'ly nha đam đá', ask: 'Cháu về giữ tiệm cho ngoại đó hả? Bà đặt một chai {p} gửi cho con dâu ở xa, năm nào ngoại cháu cũng gói giùm bà. Cho bà thêm ly nha đam đá nữa, nha đam hái ở vườn sau tiệm ấy.', thanks: 'Đúng cái nơ ngoại cháu hay thắt. Ngoại gửi bà một trang sổ, giờ trả cháu.', page: 'Chiếc hộp đỏ trên quầy, con đừng cạy. Chìa khoá ngoại gửi người cuối cùng.', hello: 'Cháu đi làm về đấy à? Vào uống nước đã.' },
  { herb: 'mint', who: 'Cô Dâm Bụt', self: 'HIBISCUS ENERGY DROP TONER 150ml', me: 'Cô', house: 'S2', drink: 'ấm trà bạc hà', ask: 'Cô đặt {p} cho chú nhà, chú chạy xe đường dài hoài. Pha thêm cho cô ấm trà bạc hà, chiều nay chú về.', thanks: 'Chú mà thấy chắc cười cả buổi. Đây, trang ngoại để lại chỗ cô.', page: 'Đôi lọ trong hộp đỏ ngoại không bán. Ai trả bao nhiêu cũng không.', hello: 'Hôm nào rảnh sang cô uống trà.' },
  { herb: 'orange', who: 'Chú Quý Ông', self: 'DEAR HOMME FOR MAN ALL IN ONE 200ml', me: 'Chú', house: 'W0', drink: 'bình cam vắt', ask: 'Mai là tròn mười năm cô chú cưới nhau đó cháu. Chú lấy {p} làm quà cho cô nhà, kèm bình cam vắt, cam trong vườn đang chín đấy.', thanks: 'Gói đẹp quá. Còn trang này chú cất trong ví từ hồi khai trương.', page: 'Ngoại mở tiệm với đúng một kệ mỹ phẩm và một cái ấm trà.', hello: 'Cam đợt này ngọt ra phết, cháu nhỉ.' },
  { herb: 'heartleaf', who: 'Chị Diếp Cá', self: 'HEARTLEAF SPOT CLEAR CREAM', me: 'Chị', house: 'W1', drink: 'bình nước diếp cá', ask: 'Chị đặt {p}. Hồi trước ngoại em toàn để dành cho chị đấy. Em pha giúp chị bình nước diếp cá, nhà chị quen uống rồi.', thanks: 'Bé Sương đang ngủ, chị cảm ơn em khẽ thôi nhé. Trang này ngoại dặn đưa cho người biết hỏi thăm.', page: 'Khách ghé vì mua kem. Khách ở lại vì được hỏi thăm một câu.', hello: 'Bé Sương ngủ dậy là đòi ra đài phun chơi đó em.' },
  { herb: 'mugwort', who: 'Anh Ngải Cứu', self: 'Real Mugwort Heating Clay Pack', me: 'Anh', house: 'E1', drink: 'ấm trà ngải cứu', ask: 'Anh đặt {p} tặng mẹ. Mẹ anh với ngoại em chơi với nhau từ hồi con gái đấy. Kèm giúp anh ấm trà ngải cứu, mẹ anh thích mùi này.', thanks: 'Mẹ anh vui lắm, bảo em giống ngoại hồi trẻ. Bà gửi em trang này.', page: 'Hôm khai trương chỉ có bảy người ghé. Ngoại nhớ từng người thích mùi gì.', hello: 'Mẹ anh cứ nhắc ngoại em hoài.' },
  { herb: 'centella', who: 'Chị Rau Má', self: 'Centella Exosome Calming Cream 100ml', me: 'Chị', house: 'E2', drink: 'ly rau má', ask: 'Chị đặt {p}. Chị sắp đi làm xa, muốn mang theo một món của tiệm ngoại. Trời này cho chị thêm ly rau má mát nhé em.', thanks: 'Đúng ly chị đang thèm. Đi đâu chị cũng nhớ tiệm. Trang này em giữ lấy.', page: 'Đôi lọ đỏ dành cho người chịu đem quà đến tận cửa, kể cả trời nắng.', hello: 'Nắng đẹp nhỉ, đi dạo với chị không?' },
  { herb: 'lavender', who: 'Bác Thời Gian', self: 'TIME CONTROL LIFTING EYE SERUM 50ml', me: 'Bác', house: 'W2', drink: 'ấm trà oải hương', ask: 'Bác đặt {p} tặng bác gái. Bốn chục năm nay tối nào hai bác cũng ra hiên ngắm phố. Pha cho bác ít trà oải hương nhé.', thanks: 'Đủ bảy người rồi đó cháu. Chìa khoá hộp đỏ đây, ra đài phun nước mà mở.', page: 'Món thứ tám ngoại gói sẵn rồi. Mở hộp ra là biết tên người nhận.', hello: 'Ngồi đây ngắm phố là nhất.' },
];
const STAGES = ['read', 'gather', 'brew', 'deliver', 'festival'];

const newState = () => ({
  v: 1, order: 0, stage: 'read', free: false, freeOrder: 0, served: 0, done: false,
  time: 'day', house: true, farm: true, furn: null, // nhà và nông trại mở sẵn
  fish: {}, best: {},
  inv: Object.fromEntries(Object.keys(HERBS).map(h => [h, 0])),
  plots: Array.from({ length: 12 }, () => ({ h: null, w: false, t: 0 })),
});

const G = { s: newState(), zone: 'town', playing: false, panel: null, fading: false };
const curIndex = () => G.s.free ? G.s.freeOrder : Math.min(G.s.order, ORDERS.length - 1);
const cur = () => ORDERS[curIndex()];
const productName = () => W.products.order[curIndex()].n;
const herbName = id => HERBS[id].name.toLowerCase();

/* ---------- lưu ---------- */
function readSave() {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!raw || raw.v !== 1) return null;
    const s = Object.assign(newState(), raw);
    s.inv = Object.assign(newState().inv, raw.inv);
    const okPlot = p => p && (p.h === null || HERBS[p.h]) && Number.isFinite(p.t);
    if (!Array.isArray(s.plots) || s.plots.length !== 12 || !s.plots.every(okPlot)) s.plots = newState().plots;
    if (!Array.isArray(s.furn)) s.furn = null;
    s.house = s.farm = true; // bản lưu cũ cũng được mở khóa hết
    for (const k of ['fish', 'best']) if (!s[k] || typeof s[k] !== 'object') s[k] = {};
    if (!STAGES.includes(s.stage)) s.stage = 'read';
    s.order = clamp(s.order | 0, 0, ORDERS.length);
    s.freeOrder = clamp(s.freeOrder | 0, 0, ORDERS.length - 1);
    if (s.time !== 'dusk') s.time = 'day';
    if (s.order >= ORDERS.length && !s.done) s.stage = 'festival';
    return s;
  } catch (e) { return null; }
}
G.save = () => {
  if (!G.playing) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(G.s)); } catch (e) { /* trình duyệt chặn lưu: vẫn chơi được */ }
};

let sayTimer;
G.say = (text, sec = 3.5) => {
  const el = $('#say');
  el.textContent = text;
  el.classList.add('on');
  clearTimeout(sayTimer);
  sayTimer = setTimeout(() => el.classList.remove('on'), sec * 1000);
};

/* ---------- bảng nhiệm vụ ---------- */
function questText() {
  const s = G.s, o = cur();
  if (s.stage === 'festival') return ['Đêm hội', 'Đủ bảy trang rồi. Mang hộp đỏ ra đài phun nước giữa phố để mở.'];
  const head = s.free ? `Đơn dạo phố · ${o.who}` : `Đơn ${s.order + 1}/${ORDERS.length} · ${o.who}`;
  return [head, {
    read: 'Đến bảng đơn hàng trước tiệm thảo dược.',
    gather: `Hái ${herbName(o.herb)} (${Math.min(s.inv[o.herb], NEED)}/${NEED}) ở vườn sau tiệm.`,
    brew: `Về quầy trước tiệm, pha ${o.drink}.`,
    deliver: `Giao ${productName()} và ${o.drink} đến cửa nhà ${o.who}.`,
  }[s.stage]];
}
const cartCache = {};
function refresh() {
  const s = G.s, o = cur(), [title, text] = questText();
  $('#q-title').textContent = title;
  $('#q-text').textContent = text;
  const opts = { bg: '#27362b', fg: '#fdf6df', border: null };
  if (s.stage === 'festival') W.board.userData.redraw([['ĐÊM HỘI', 130, PAL.amber], ['Ra đài phun nước', 80]], opts);
  else if (s.stage === 'read') W.board.userData.redraw([['ĐƠN HÀNG', 120, PAL.amber], ['Có đơn mới', 100], [K('Bấm E để đọc', 'Lại gần để đọc'), 70]], opts);
  else W.board.userData.redraw([['ĐƠN HÀNG', 100, PAL.amber], [o.who, 100], [productName(), 64], [`${HERBS[o.herb].name} × ${NEED}`, 80, PAL.pink]], opts);
  W.redBox.visible = !s.done; // mở rồi thì hộp không còn trên quầy
  W.cartTop.clear();
  if (s.stage === 'brew') { // sản phẩm đặt sẵn trên quầy chờ gói
    const k = curIndex();
    if (!cartCache[k]) cartCache[k] = productMesh(W.products.order[k], .34);
    W.cartTop.add(cartCache[k]);
  }
  renderer.shadowMap.needsUpdate = true;
}

G.gain = (herb, n) => {
  const s = G.s;
  s.inv[herb] += n;
  let msg = `+${n} ${herbName(herb)} · trong giỏ có ${s.inv[herb]}`;
  G.sfx('pick');
  if (s.stage === 'gather' && cur().herb === herb && s.inv[herb] >= NEED) {
    s.stage = 'brew';
    msg = `Đủ ${herbName(herb)} rồi! Mang về quầy trước tiệm để pha ${cur().drink}.`;
  }
  G.say(msg);
  refresh();
  G.save();
};

/* ---------- đơn hàng ---------- */
function readOrder() {
  const s = G.s, o = cur();
  if (s.stage === 'festival') return G.say('Đủ bảy trang rồi. Mang hộp đỏ ra đài phun nước giữa phố.', 5);
  if (s.stage === 'read') {
    s.stage = s.inv[o.herb] >= NEED ? 'brew' : 'gather';
    G.sfx('success');
    refresh();
    G.save();
  }
  const ask = s.free ? `${o.me} đặt thêm {p}, kèm ${o.drink} nhé.` : o.ask; // hết chuyện rồi thì đặt ngắn gọn
  G.say(`${o.who} dặn: “${ask.replace('{p}', productName())}”`, 12);
}
function useCounter() {
  const s = G.s, o = cur();
  if (s.stage === 'brew') return startBrew();
  G.say(s.stage === 'gather' ? `Chưa đủ ${herbName(o.herb)}: cần ${NEED}, đang có ${s.inv[o.herb]}.`
    : s.stage === 'deliver' ? 'Quà đã gói xong, đem đi giao thôi.'
      : s.done ? 'Đọc bảng đơn hàng trước rồi mới pha.' : 'Chiếc hộp đỏ của ngoại còn khoá. Đọc bảng đơn hàng trước đã.');
}

/* ---------- pha nước: canh đúng vùng xanh ba lần ---------- */
const BREW = { on: false, x: 0, dir: 1, lo: .4, hi: .62, hits: 0 };
function newZone() {
  BREW.lo = .06 + Math.random() * .48;
  BREW.hi = BREW.lo + .4;
  const z = $('#brew-zone');
  z.style.left = BREW.lo * 100 + '%';
  z.style.width = (BREW.hi - BREW.lo) * 100 + '%';
}
function brewStatus(note) { $('#brew-note').textContent = `${note} (${BREW.hits}/3)`; }
function startBrew() {
  Object.assign(BREW, { on: true, x: 0, dir: 1, hits: 0 });
  $('#brew-title').textContent = `Pha ${cur().drink}`;
  newZone();
  brewStatus(K('Bấm E khi vạch nằm trong vùng xanh', 'Chạm Pha khi vạch nằm trong vùng xanh'));
  G.openPanel('brew');
}
function pressBrew() {
  if (!BREW.on) return;
  if (BREW.x < BREW.lo || BREW.x > BREW.hi) { G.sfx('miss'); return brewStatus('Hụt một chút, thử lại nhé'); }
  BREW.hits++;
  G.sfx('pick');
  if (BREW.hits < 3) { newZone(); return brewStatus(K('Chuẩn! Bấm tiếp', 'Chuẩn! Chạm tiếp')); }
  const o = cur();
  BREW.on = false;
  G.closePanel();
  G.s.inv[o.herb] = Math.max(0, G.s.inv[o.herb] - NEED);
  G.s.stage = 'deliver';
  G.sfx('success');
  G.say(`Pha xong ${o.drink}. Gói cùng ${productName()}, đem đến nhà ${o.who}.`, 6);
  refresh();
  G.save();
}
function brewTick(dt) {
  if (!BREW.on) return;
  BREW.x += BREW.dir * dt * .45;
  if (BREW.x > 1) { BREW.x = 1; BREW.dir = -1; }
  if (BREW.x < 0) { BREW.x = 0; BREW.dir = 1; }
  $('#brew-mark').style.left = BREW.x * 100 + '%';
}

function deliver() {
  const s = G.s, o = cur(), story = !s.free; // chỉ đơn trong cốt truyện mới có trang sổ
  let tail = '';
  cheer(o.house);
  s.served++;
  s.stage = 'read';
  G.sfx('success');
  if (s.free) s.freeOrder = (s.freeOrder + 1 + Math.floor(Math.random() * (ORDERS.length - 1))) % ORDERS.length;
  else if (++s.order >= ORDERS.length) {
    s.stage = 'festival';
    G.setTime('dusk');
    W.lanterns.visible = true;
    tail = ' Cả phố mở đêm hội!';
  }
  G.say(`${o.who}: “${story ? o.thanks : `Đúng món ${o.me.toLowerCase()} đặt rồi, cảm ơn nhé!`}”${tail}`, 8);
  refresh();
  G.save();
  if (story) showPage(o, s.order);
}
function showPage(o, n) {
  $('#pg-title').textContent = `Trang sổ của ngoại · ${n}/${ORDERS.length}`;
  $('#pg-thanks').textContent = `${o.who}: “${o.thanks}”`;
  $('#pg-text').textContent = o.page;
  G.openPanel('page');
}
function placePair() {
  W.pair.visible = true;
  Object.assign(G.s, { done: true, free: true, stage: 'read', freeOrder: Math.floor(Math.random() * ORDERS.length) });
  G.sfx('success');
  G.say('Hộp đỏ mở ra: 5GF Ceramide Barrier Cream và 5GF Ceramide Barrier Ampoule đứng giữa đài phun. Cả phố reo lên!', 6);
  refresh();
  G.save();
  const showFinale = () => { if (G.panel) setTimeout(showFinale, 400); else if (G.playing) G.openPanel('finale'); }; // đang mở bảng khác thì chờ đóng
  setTimeout(showFinale, 2600);
}

/* ---------- sổ tay (J) và gieo hạt ---------- */
function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}
const dot = id => { const d = el('i', '', 'dot'); d.style.background = HERBS[id].color; return d; };
function openJournal() {
  const s = G.s, body = $('#j-body'), found = s.done ? ORDERS.length : s.order;
  body.replaceChildren(el('h3', 'Sổ của ngoại'));
  ORDERS.forEach((o, i) => body.append(i < found
    ? el('p', `Trang ${i + 1}. ${o.page}`, 'page')
    : el('p', `Trang ${i + 1} còn thiếu: giao quà cho ${o.who} để nhận.`, 'page blank')));
  if (s.done) body.append(el('p', $('#fin-letter').textContent, 'page'));
  body.append(el('h3', 'Giỏ thảo mộc'));
  const bag = el('div', '', 'bag');
  for (const id of Object.keys(HERBS)) {
    const row = el('span');
    row.append(dot(id), `${HERBS[id].name}: ${s.inv[id]}`);
    bag.append(row);
  }
  body.append(bag, el('h3', 'Khách trong phố'));
  ORDERS.forEach((o, i) => {
    const row = el('div', '', 'order'), img = el('img');
    img.src = W.products.order[i].c;
    img.alt = W.products.order[i].n;
    const state = s.done || i < s.order ? 'Đã giao ✓' : !s.free && i === s.order && s.stage !== 'read' ? 'Đang làm' : 'Chưa giao';
    row.append(img, el('span', `${o.who} · ${W.products.order[i].n}`), el('b', state));
    body.append(row);
  });
  body.append(el('p', `Đã giao ${s.served} đơn`));
  const fish = Object.entries(s.fish);
  if (fish.length) body.append(el('p', `Đã câu: ${fish.map(([name, n]) => `${name} ×${n}`).join(' · ')}`));
  G.openPanel('journal');
}

let seedPlot = 0;
G.pickSeed = i => { seedPlot = i; G.openPanel('seeds'); };
function sow(herb) {
  Object.assign(G.s.plots[seedPlot], { h: herb, w: false, t: 0 });
  drawPlot(seedPlot);
  G.closePanel();
  G.sfx('place');
  G.say(`Đã gieo ${herbName(herb)}. ${K('Bấm E lần nữa', 'Chạm nút lần nữa')} để tưới.`);
  G.save();
}

/* ---------- chỉ đường: dấu vàng, mũi tên, bản đồ nhỏ ---------- */
const marker = new T.Group();
function sourcesOf(herb) {
  const list = PATCHES.filter(p => p.herb === herb && p.items.some(it => it.wait <= 0)).map(p => ({ x: p.x, z: p.z }));
  if (G.s.farm) G.s.plots.forEach((p, i) => { if (p.h === herb && p.t >= GROW_SECONDS) list.push({ x: PLOT_AT[i][0], z: PLOT_AT[i][1] }); });
  return list.length ? list : PATCHES.filter(p => p.herb === herb);
}
function questTarget(px, pz) {
  const s = G.s, o = cur();
  if (G.zone !== 'town') { const p = toWorld(0, ROOM.D / 2 - .15); return { x: p.x, z: p.z, y: 2.7 }; }
  if (s.stage === 'read') return { x: 2.55, z: -8.55, y: 2.45 };
  if (s.stage === 'brew') return { x: -2.7, z: -8.7, y: 2.45 };
  if (s.stage === 'deliver') { const d = HOUSES[o.house].door; return { x: d.x, z: d.z, y: 2.95 }; }
  if (s.stage === 'festival') return { x: 0, z: 0, y: 3.9 };
  const best = sourcesOf(o.herb).sort((a, b) => (a.x - px) ** 2 + (a.z - pz) ** 2 - (b.x - px) ** 2 - (b.z - pz) ** 2)[0];
  return { x: best.x, z: best.z, y: o.herb === 'orange' ? 3.9 : 1.5 };
}
function drawMap(px, pz, yaw, t) {
  const g = $('#minimap').getContext('2d'), S = 180, k = 3.2;
  const X = x => S / 2 + (x - px) * k, Y = z => S / 2 + (z - pz) * k;
  const rect = (x0, z0, x1, z1, c) => { g.fillStyle = c; g.fillRect(X(x0), Y(z0), (x1 - x0) * k, (z1 - z0) * k); };
  g.fillStyle = G.zone !== 'town' ? '#3d352c' : '#8aa566';
  g.fillRect(0, 0, S, S);
  if (G.zone !== 'town') {
    const corner = (lx, lz) => { const p = toWorld(lx, lz); return [X(p.x), Y(p.z)]; };
    g.fillStyle = '#d9b88f';
    g.beginPath();
    for (const [i, [a, b]] of [[-1, -1], [1, -1], [1, 1], [-1, 1]].entries()) g[i ? 'lineTo' : 'moveTo'](...corner(a * ROOM.W / 2, b * ROOM.D / 2));
    g.fill();
  } else {
    rect(-20, -17, 20.5, 17, '#d9cba8');
    rect(4.5, -24, 8.5, -11, '#c4b08c');
    rect(3.2, -47, 21.5, -24, '#a98a5c');
    for (const b of COL.boxes) if (!b.off) rect(b.x0, b.z0, b.x1, b.z1, '#6b5442');
    g.fillStyle = '#97ACC8';
    g.beginPath(); g.arc(X(0), Y(0), 2.7 * k, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(X(POND.x), Y(POND.z), POND.rx * k, POND.rz * k, 0, 0, TAU); g.fill();
    for (const p of PATCHES) { g.fillStyle = HERBS[p.herb].color; g.beginPath(); g.arc(X(p.x), Y(p.z), 4, 0, TAU); g.fill(); }
  }
  const tx = clamp(X(t.x), 8, S - 8), ty = clamp(Y(t.z), 8, S - 8);
  g.fillStyle = PAL.amber; g.strokeStyle = '#5a2b12'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(tx, ty - 7); g.lineTo(tx + 6, ty); g.lineTo(tx, ty + 7); g.lineTo(tx - 6, ty); g.closePath(); g.fill(); g.stroke();
  g.save();
  g.translate(S / 2, S / 2);
  g.rotate(-yaw);
  g.fillStyle = '#A84222'; g.strokeStyle = '#fff'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(0, -8); g.lineTo(5.5, 6); g.lineTo(0, 3); g.lineTo(-5.5, 6); g.closePath(); g.fill(); g.stroke();
  g.restore();
}

let mapClock = 0;
function updateGuide(px, pz, yaw, time, dt) {
  const t = RACE.on ? RACE.ring() : questTarget(px, pz), via = guidePoint(px, pz, t, dt); // chỉ theo đường đi thật, không xuyên tường
  marker.position.set(t.x, t.y + Math.sin(time * 3) * .1, t.z);
  marker.children[0].rotation.y = time * 2;
  const dx = via.x - px, dz = via.z - pz, fwd = -dx * Math.sin(yaw) - dz * Math.cos(yaw), right = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  $('#q-arrow').style.transform = `rotate(${Math.atan2(right, fwd)}rad)`;
  $('#q-dist').textContent = `${G.zone !== 'town' ? 'Cửa ra · ' : ''}${Math.round(Math.hypot(t.x - px, t.z - pz))} m`;
  if ((mapClock -= dt) <= 0) { mapClock = .1; drawMap(px, pz, yaw, t); }
}

/* ---------- dựng điểm tương tác ---------- */
function buildQuest() {
  interact({ x: 2.55, z: -8.55, r: 1.9, y: 1.3, label: () => G.s.stage === 'read' ? 'Đọc đơn hàng mới' : 'Xem bảng đơn hàng', act: readOrder });
  interact({ x: -2.55, z: -8.62, r: 1.9, y: 1.1, label: () => G.s.stage === 'brew' ? `Pha ${cur().drink}` : 'Xem quầy pha nước', act: useCounter });
  interact({ x: 0, z: 0, r: 4.3, y: 2, label: () => G.s.stage === 'festival' ? 'Mở hộp đỏ trên đài phun' : null, act: placePair });

  const stick = flat('#5a3f2c');
  for (const o of ORDERS) {
    const h = HOUSES[o.house], d = h.door;
    const mine = () => G.s.stage === 'deliver' && cur() === o;
    interact({
      x: d.x, z: d.z, r: 1.8, y: 1.4,
      label: () => mine() ? `Giao quà cho ${o.who}` : null, // lúc khác cửa này là cửa vào nhà
      act: deliver,
    });
    const at = h.world(h.doorX - 1.15, .6), face = h.world(h.doorX - 1.15, .64);
    box(.06, 1, .06, stick, at.x, .5, at.z);
    signMesh(.8, .28, [[o.who, 150]], { bg: '#8a6540', fg: '#fff6dc', border: '#4a3020' }, face.x, 1.08, face.z, h.ry);
  }

  const gem = new T.Mesh(new T.OctahedronGeometry(.17), new T.MeshBasicMaterial({ color: PAL.amber, depthTest: false, depthWrite: false, transparent: true, toneMapped: false }));
  gem.scale.y = 1.5;
  gem.renderOrder = 11;
  marker.add(gem);
  const glow = halo('#ffd27a', .9, 0, 0, 0, marker, .7);
  glow.material.depthTest = false;
  glow.renderOrder = 10;
  scene.add(marker);

  for (const id of Object.keys(HERBS)) {
    const b = el('button', '', 'seed');
    b.append(dot(id), HERBS[id].name);
    b.dataset.herb = id;
    b.onclick = () => sow(id);
    $('#seed-list').append(b);
  }
}

/* ---------- áp trạng thái đã lưu lên thế giới ---------- */
function applyState() {
  const s = G.s;
  for (let i = 0; i < (s.done ? ORDERS.length : s.order); i++) cheer(ORDERS[i].house);
  if (s.house) {
    if (!s.furn) s.furn = defaultFurniture();
    openGate(true);
    loadFurniture();
  }
  if (s.farm) openFarm(true);
  s.plots.forEach((p, i) => drawPlot(i));
  W.lanterns.visible = s.done || s.stage === 'festival';
  W.pair.visible = s.done;
  G.setTime(s.time);
  navReset(); // cổng vừa mở: đường đi tính lại
  refresh();
}

/* ---------- thu nhỏ bảng nhiệm vụ: chỉ còn tên đơn và khoảng cách ---------- */
function questMini(on) {
  const b = $('#q-min');
  $('#quest').classList.toggle('mini', on);
  b.textContent = on ? '+' : '−';
  b.setAttribute('aria-expanded', !on);
  b.setAttribute('aria-label', on ? 'Mở bảng nhiệm vụ' : 'Thu nhỏ bảng nhiệm vụ');
}
$('#q-min').onclick = () => {
  const on = !$('#quest').classList.contains('mini');
  questMini(on);
  localStorage.setItem('5gf-quest-mini', on ? '1' : ''); // lần sau mở lại vẫn giữ
  $('#q-min').blur(); // máy tính: phím cách không bấm lại nút
};
questMini(!!localStorage.getItem('5gf-quest-mini'));
