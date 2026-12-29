'use strict';
// Máy chơi thử: tự đi bằng phím W, bấm E thật, làm hết mọi chức năng trong game.
// Chạy:  $env:NODE_PATH = npm root -g ; node test.js [thư-mục-lưu-ảnh]
const { chromium } = require('playwright');
const path = require('path'), url = require('url');
const SHOTS = process.argv[2];
const PAGE = url.pathToFileURL(path.join(__dirname, 'index.html')).href;

let passes = 0, fails = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.log('  FAIL:', msg); } return cond; };
const section = name => console.log('== ' + name);

// chạy trong trang: tìm đường trên lưới va chạm thật của game
function installBot() {
  const STEP = .2, blocked = (x, z) => blockedAt(x, z);
  const facing = (x, z, u) => Math.atan2(-(u.x - x), -(u.z - z));
  function picks(x, z, u) { // đứng tại (x,z) nhìn vào u thì game có chọn đúng u không
    const keep = Object.assign({}, PLAYER);
    Object.assign(PLAYER, { x, z, yaw: facing(x, z, u), sit: null });
    const c = currentUse();
    Object.assign(PLAYER, keep);
    return c && c.u === u;
  }
  function search(goal) {
    const x0 = PLAYER.x, z0 = PLAYER.z, key = (i, j) => i + ',' + j;
    const queue = [[0, 0]], from = new Map([['0,0', null]]);
    let far = 0;
    for (let n = 0; n < queue.length; n++) {
      const [i, j] = queue[n], x = x0 + i * STEP, z = z0 + j * STEP;
      far = Math.max(far, Math.hypot(G.zone === 'town' ? x : x - ROOM.x, z));
      if (goal && goal(x, z)) {
        const way = [];
        for (let c = [i, j]; c; c = from.get(key(...c))) way.push([x0 + c[0] * STEP, z0 + c[1] * STEP]);
        return { way: way.reverse(), cells: queue.length, far };
      }
      for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
        const k = key(a, b), nx = x0 + a * STEP, nz = z0 + b * STEP;
        if (from.has(k) || (G.zone === 'town' ? Math.abs(nx) > 60 || Math.abs(nz) > 70 : Math.hypot(nx - ROOM.x, nz) > 30)) continue;
        if (blocked(nx, nz) || blocked((x + nx) / 2, (z + nz) / 2)) continue;
        from.set(k, [i, j]);
        queue.push([a, b]);
      }
    }
    return { way: null, cells: queue.length, far };
  }
  window.bot = {
    find(x, z) { // nhiều điểm trùng chỗ (cửa giao hàng và cửa vào nhà): lấy điểm đang có nhãn
      const hit = USE.map((u, i) => [u, i]).filter(([u]) => u.zone === G.zone && Math.hypot(u.x - x, u.z - z) < .06);
      return (hit.find(([u]) => u.label()) || hit[0] || [null, -1])[1];
    },
    path(i) {
      const u = USE[i];
      return search((x, z) => Math.hypot(u.x - x, u.z - z) <= u.r - .35 && picks(x, z, u)).way;
    },
    flood: () => search(null),
    follow(way) { // đang giữ phím W: chỉ xoay người theo đường
      return new Promise(res => {
        let k = 0, last = performance.now(), best = 1e9;
        let prev = performance.now();
        const tick = () => {
          const now = performance.now(); // máy chậm thì bớt tăng tốc: mỗi bước không dài hơn người chơi thật (dt .05)
          TIME_SCALE = Math.max(1, Math.min(2.5, 50 / Math.max(1, Math.min(now - prev, 50))));
          prev = now;
          while (k < way.length - 1 && Math.hypot(way[k][0] - PLAYER.x, way[k][1] - PLAYER.z) < .22) k++;
          const dx = way[k][0] - PLAYER.x, dz = way[k][1] - PLAYER.z, d = Math.hypot(dx, dz);
          if (k === way.length - 1 && d < .2) return res('ok');
          const rest = (way.length - k) * STEP + d;
          if (rest < best - .15) { best = rest; last = performance.now(); }
          if (performance.now() - last > 4000) return res(`kẹt tại ${PLAYER.x.toFixed(2)},${PLAYER.z.toFixed(2)} (phím W: ${keys.has('KeyW')}, bảng: ${G.panel})`);
          PLAYER.yaw = Math.atan2(-dx, -dz);
          PLAYER.pitch = 0;
          requestAnimationFrame(tick);
        };
        tick();
      });
    },
    face(i) { const u = USE[i]; PLAYER.yaw = facing(PLAYER.x, PLAYER.z, u); PLAYER.pitch = -.15; },
    look(x, z, yaw, pitch) { Object.assign(PLAYER, { x, z, yaw, pitch }); },
    frames: n => new Promise(res => { const f = () => --n <= 0 ? res() : requestAnimationFrame(f); requestAnimationFrame(f); }),
    fps: () => new Promise(res => { let n = 0; const t = performance.now(); const f = () => { n++; performance.now() - t < 3000 ? requestAnimationFrame(f) : res(n / 3); }; requestAnimationFrame(f); }),
  };
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const page = await context.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 300)); });
  page.on('pageerror', e => errors.push((e.stack || e.message).slice(0, 600)));
  page.on('crash', () => console.log('  TRANG BỊ SẬP (crash)'));

  const ev = (fn, arg) => page.evaluate(fn, arg);
  const frames = (n = 3) => ev(n => bot.frames(n), n);
  const press = async key => { await page.keyboard.press(key); await frames(); };
  const idle = () => page.waitForFunction(() => !G.fading);
  const shot = async name => { if (SHOTS) { await frames(5); await page.screenshot({ path: path.join(SHOTS, name + '.png') }); } };
  const view = (x, z, yaw, pitch = 0) => ev(a => bot.look(...a), [x, z, yaw, pitch]);
  const prompt = () => ev(() => $('#prompt').hidden ? '' : $('#prompt').textContent);

  async function load() {
    await page.goto(PAGE);
    await page.waitForSelector('#title:not([hidden])', { timeout: 120000 });
    await ev(installBot);
  }
  // đi bộ tới điểm tương tác ở (x,z) rồi quay mặt vào nó
  async function goto(x, z, what) {
    if (!ok(await ev(() => !G.panel), `còn bảng đang mở trước khi đi tới ${what}`)) await ev(() => G.closePanel());
    const i = await ev(a => bot.find(...a), [x, z]);
    if (!ok(i >= 0, `không có điểm tương tác ${what}`)) return false;
    const way = await ev(i => bot.path(i), i);
    if (!ok(way, `không đi tới được ${what}`)) return false;
    await ev(() => TIME_SCALE = 2.5);
    await page.keyboard.down('w');
    const res = await ev(w => bot.follow(w), way);
    await page.keyboard.up('w');
    await ev(() => TIME_SCALE = 1);
    if (!ok(res === 'ok', `đi tới ${what}: ${res}`)) return false;
    await ev(i => bot.face(i), i);
    await frames();
    return true;
  }
  const act = async (x, z, what, expect) => {
    if (!await goto(x, z, what)) return;
    const text = await prompt();
    ok(expect.test(text), `${what}: dòng gợi ý là "${text}", chờ ${expect}`);
    await press('e');
    await idle();
    await frames();
  };
  const reachable = async (x, z) => ev(a => { const i = bot.find(...a); return i >= 0 && !!bot.path(i); }, [x, z]);
  async function stress(label) { // đi lung tung: không bao giờ được lọt vào vật cản
    await ev(() => TIME_SCALE = 3);
    let bad = null;
    await page.keyboard.down('w');
    await page.keyboard.down('Shift');
    for (let n = 0; n < 60 && !bad; n++) {
      await ev(y => PLAYER.yaw = y, n * 2.399);
      await frames(14);
      bad = await ev(() => blockedAt(PLAYER.x, PLAYER.z) || Math.hypot(G.zone === 'town' ? PLAYER.x : PLAYER.x - ROOM.x, PLAYER.z) > 60 ? [PLAYER.x, PLAYER.z] : null);
    }
    await page.keyboard.up('Shift');
    await page.keyboard.up('w');
    await ev(() => TIME_SCALE = 1);
    ok(!bad, `${label}: lọt vào vật cản hoặc ra ngoài bản đồ tại ${bad}`);
  }

  section('Tải game và màn hình đầu');
  await load();
  await shot('01-man-hinh-dau');
  await page.click('#btn-new');
  await frames(20);
  ok(await ev(() => G.playing && !$('#hud').hidden && $('#title').hidden), 'bấm Chơi mới không vào game');
  await shot('02-vua-vao-pho');

  section('Đi, chạy, nhìn chuột, va chạm');
  let before = await ev(() => [PLAYER.x, PLAYER.z]);
  await page.keyboard.down('w'); await page.waitForTimeout(600); await page.keyboard.up('w');
  let after = await ev(() => [PLAYER.x, PLAYER.z]);
  ok(before[1] - after[1] > 1 && Math.abs(before[0] - after[0]) < .1, `giữ W không đi thẳng: ${before} → ${after}`);
  for (const [key, axis, sign] of [['s', 1, 1], ['a', 0, -1], ['d', 0, 1], ['ArrowUp', 1, -1]]) {
    before = await ev(() => [PLAYER.x, PLAYER.z]);
    await page.keyboard.down(key); await page.waitForTimeout(300); await page.keyboard.up(key);
    after = await ev(() => [PLAYER.x, PLAYER.z]);
    ok((after[axis] - before[axis]) * sign > .3, `phím ${key} không đi đúng hướng`);
  }
  // bấm chuột vào cảnh: con trỏ vẫn hiện (không khoá), nhân vật tự đi tới chỗ bấm
  await view(0, 6.5, 0); await frames(60);
  await page.mouse.click(900, 640); await frames(10);
  ok(await ev(() => !document.pointerLockElement && NAV.auto), 'bấm xuống đất mà chuột bị khoá hoặc không tự đi');
  await page.waitForFunction(() => !NAV.auto, null, { timeout: 20000 }).catch(() => {});
  ok(await ev(() => !NAV.auto && Math.hypot(PLAYER.x, PLAYER.z - 6.5) > .5), 'bấm xuống đất mà không đi tới');
  // đi bằng chuột tới bảng đơn rồi bấm dòng chữ để làm việc
  await view(2.55, -6, 0); await frames(60); // đợi máy quay theo kịp rồi mới tính chỗ bấm
  const board = await ev(() => {
    camera.updateMatrixWorld();
    const p = new T.Vector3(2.55, 1.1, -8.55).project(camera);
    return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight };
  });
  await page.mouse.click(board.x, board.y);
  await page.waitForFunction(() => !NAV.auto && /Đọc đơn hàng/.test($('#prompt').textContent), null, { timeout: 20000 }).catch(() => {});
  ok(await ev(() => /Đọc đơn hàng/.test($('#prompt').textContent)), 'bấm vào bảng đơn mà không đi tới đó');
  ok(await ev(() => getComputedStyle($('#prompt')).pointerEvents === 'auto'), 'dòng chữ việc không bấm chuột được');
  await view(0, 6.5, 0); await frames(10);
  await press('Escape');
  ok(await ev(() => G.panel === 'pause'), 'bấm Esc mà không tạm dừng');
  await press('Escape');
  let yaw0 = await ev(() => PLAYER.yaw);
  await page.mouse.move(700, 400); await page.mouse.down(); await page.mouse.move(850, 420, { steps: 5 }); await page.mouse.up();
  await frames();
  ok(Math.abs(await ev(() => PLAYER.yaw) - yaw0) > .1, 'kéo chuột không xoay được tầm nhìn');
  await view(0, 6, 0);
  await page.keyboard.down('w'); await page.waitForTimeout(2500); await page.keyboard.up('w');
  ok(await ev(() => Math.hypot(PLAYER.x, PLAYER.z) > 2.9), 'đi xuyên vào đài phun nước');
  await view(0, 6.5, 0);
  await stress('khu phố');
  await ev(() => G.teleport(0, 6.5, 0));
  const flood = await ev(() => bot.flood());
  ok(flood.far > 80, `bản đồ không giới hạn mà chỉ đi xa được ${flood.far.toFixed(0)} m`);
  console.log(`  vùng đi được: ${flood.cells} ô, xa nhất ${flood.far.toFixed(1)} m`);
  ok(await reachable(0, 10.7), 'ván mới mà không vào được nhà');
  ok(await ev(() => PLOT_AT.every(([x, z]) => !!bot.path(bot.find(x, z)))), 'ván mới mà không tới được luống đất');

  section('Bảy đơn hàng: đọc, hái, pha, giao');
  const orders = await ev(() => ORDERS.map((o, i) => ({ herb: o.herb, house: o.house, who: o.who, door: HOUSES[o.house].door, product: W.products.order[i].n })));
  async function runOrder(k, o) {
    await act(2.55, -8.55, `bảng đơn (${o.who})`, /Đọc đơn hàng mới/);
    ok(await ev(() => G.s.stage === 'gather' || G.s.stage === 'brew'), `đơn ${k}: đọc xong không sang bước hái`);
    ok((await ev(() => $('#say').textContent)).includes(o.product), `đơn ${k}: lời dặn thiếu tên sản phẩm ${o.product}`);
    for (let tries = 0; tries < 12 && await ev(() => G.s.stage === 'gather'); tries++) {
      const patch = await ev(h => PATCHES.filter(p => p.herb === h).map(p => ({ x: p.x, z: p.z, ready: p.items.filter(i => i.wait <= 0).length })).sort((a, b) => b.ready - a.ready)[0], o.herb);
      if (!await goto(patch.x, patch.z, `bụi ${o.herb}`)) break;
      const ready = await ev(a => PATCHES.find(p => p.x === a.x && p.z === a.z).items.filter(i => i.wait <= 0).length, patch);
      if (!ready) { await ev(() => TIME_SCALE = 20); await page.waitForTimeout(1800); await ev(() => TIME_SCALE = 1); continue; }
      const had = await ev(h => G.s.inv[h], o.herb);
      await press('e');
      ok(await ev(h => G.s.inv[h], o.herb) === had + ready, `hái ${o.herb}: một lần bấm phải được cả ${ready} lá`);
    }
    ok(await ev(() => G.s.stage === 'brew'), `đơn ${k}: hái đủ mà không sang bước pha`);
    if (k === 0) await shot('03-vuon-thao-duoc');
    await act(-2.55, -8.62, 'quầy pha', /Pha /);
    ok(await ev(() => G.panel === 'brew' && BREW.on), `đơn ${k}: không mở bảng pha`);
    if (k === 0) {
      await page.waitForFunction(() => BREW.x < BREW.lo - .03 || BREW.x > BREW.hi + .03, null, { polling: 'raf' });
      await press('e');
      ok(await ev(() => BREW.hits === 0 && BREW.on), 'bấm trượt vùng xanh mà vẫn được tính');
      await shot('04-pha-nuoc');
      await press('Escape');
      ok(await ev(() => !G.panel && !BREW.on && G.s.stage === 'brew'), 'Esc không đóng được bảng pha');
      await act(-2.55, -8.62, 'quầy pha (lần hai)', /Pha /);
    }
    for (let n = 0; n < 3; n++) {
      await page.waitForFunction(() => BREW.x > BREW.lo + .06 && BREW.x < BREW.hi - .1 && BREW.dir > 0 || BREW.x < BREW.hi - .06 && BREW.x > BREW.lo + .1 && BREW.dir < 0, null, { polling: 'raf' });
      await page.keyboard.press('e');
    }
    await frames();
    ok(await ev(() => !G.panel && G.s.stage === 'deliver'), `đơn ${k}: pha đủ ba lần mà không sang bước giao`);
    const served = await ev(() => G.s.served);
    await act(o.door.x, o.door.z, `cửa nhà ${o.who}`, new RegExp(`Giao quà cho ${o.who}`));
    ok(await ev(a => G.s.served === a[0] + 1 && HOUSES[a[1]].happy, [served, o.house]), `đơn ${k}: giao không thành công`);
    if (k < 7) { // cốt truyện: giao xong phải hiện đúng trang sổ
      ok(await ev(i => G.panel === 'page' && $('#pg-text').textContent === ORDERS[i].page && $('#pg-title').textContent.endsWith(`${i + 1}/7`), k), `đơn ${k}: giao xong không hiện trang sổ`);
      if (k === 0) { await shot('05-trang-so'); await press('e'); } else await page.click('#page .close');
      await frames();
      ok(await ev(() => !G.panel), `đơn ${k}: không đóng được trang sổ`);
    } else ok(await ev(() => !G.panel), 'đơn tự do mà vẫn hiện trang sổ');
    if (k === 0) await shot('05-giao-qua');
  }
  for (let k = 0; k < orders.length; k++) await runOrder(k, orders[k]);
  console.log('  đã giao', await ev(() => G.s.served), 'đơn');

  section('Đêm hội và kết thúc');
  ok(await ev(() => G.s.stage === 'festival' && G.s.time === 'dusk' && W.lanterns.visible), 'giao đủ bảy đơn mà chưa mở đêm hội');
  await view(0, 7.4, 0, .1);
  await shot('06-dem-hoi');
  ok(await ev(async () => { // lọ đi ngang đứng sát mặt cũng không được giành nút
    const n = PEOPLE.npcs[0], was = { x: n.x, z: n.z, wait: n.wait };
    Object.assign(n, { x: 0, z: 3.6, wait: 30 });
    G.teleport(0, 4, 0);
    await bot.frames(3);
    const text = $('#prompt').textContent;
    Object.assign(n, was);
    return /Mở hộp đỏ/.test(text);
  }), 'lọ đứng sát mặt giành mất nút đặt bộ đôi');
  ok(await ev(() => W.redBox.visible), 'chưa mở hộp mà hộp đỏ đã biến mất');
  await act(0, 0, 'đài phun nước', /Mở hộp đỏ/);
  ok(await ev(() => W.pair.visible && G.s.done && G.s.free && !W.redBox.visible), 'mở hộp đỏ không thành công');
  await view(0, 5.2, 0, .05);
  await page.waitForFunction(() => G.panel === 'finale', null, { timeout: 10000 }).catch(() => {});
  ok(await ev(() => G.panel === 'finale' && $('#fin-cream').complete && $('#fin-cream').naturalWidth > 0 && $('#fin-ampoule').naturalWidth > 0), 'bảng kết thúc không hiện đủ ảnh');
  await shot('07-ket-thuc');
  await page.click('#finale .close');
  await frames();
  ok(await ev(() => !G.panel), 'không đóng được bảng kết thúc');
  await shot('08-bo-doi-tren-dai-phun');
  const free = await ev(() => ({ k: G.s.freeOrder, herb: cur().herb, house: cur().house, who: cur().who, door: HOUSES[cur().house].door, product: productName() }));
  await runOrder(9, free);

  section('Sổ tay, tạm dừng, tắt tiếng');
  await press('j');
  ok(await ev(() => ORDERS.every((o, i) => $('#j-body').textContent.includes(`Trang ${i + 1}. ${o.page}`)) && $('#j-body').textContent.includes($('#fin-letter').textContent)), 'sổ tay thiếu trang sổ hoặc lá thư');
  ok(await ev(() => G.panel === 'journal' && [...document.querySelectorAll('#j-body img')].length === 7 && [...document.querySelectorAll('#j-body img')].every(i => i.naturalWidth > 0)), 'sổ tay thiếu ảnh sản phẩm');
  await shot('09-so-tay');
  await press('j');
  ok(await ev(() => !G.panel), 'phím J không đóng sổ tay');
  await press('Escape');
  ok(await ev(() => G.panel === 'pause'), 'Esc không mở bảng tạm dừng');
  await page.click('#pause .close');
  await frames();
  ok(await ev(() => !G.panel), 'nút Chơi tiếp không đóng bảng tạm dừng');
  await press('m');
  ok(await ev(() => muted), 'phím M không tắt tiếng');
  await press('m');
  ok(await ev(() => !muted && ac && ac.state === 'running'), 'âm thanh không chạy sau khi bật lại');

  section('Nhà của bạn: vào ở, bày đồ');
  await view(0, 5.5, Math.PI);
  await shot('10-nha');
  ok(await ev(() => G.s.house && PLACED.length > 5), 'nhà chưa mở sẵn hoặc nhà trống');
  await act(0, 10.7, 'cửa nhà', /Vào nhà/);
  ok(await ev(() => G.zone === 'home' && !homeBlocked(PLAYER.x, PLAYER.z)), 'không vào được nhà');
  await shot('11-trong-nha');
  // trong nhà: bấm chuột xuống sàn cũng đi
  await frames(60);
  const p0 = await ev(() => ({ x: PLAYER.x, z: PLAYER.z }));
  await page.mouse.click(683, 600);
  await page.waitForFunction(() => !NAV.auto, null, { timeout: 20000 }).catch(() => {});
  ok(await ev(p => G.zone === 'home' && !G.panel && !homeBlocked(PLAYER.x, PLAYER.z) && Math.hypot(PLAYER.x - p.x, PLAYER.z - p.z) > .3, p0), 'trong nhà bấm xuống sàn mà không đi');
  const homeUses = await ev(() => USE.filter(u => u.zone === 'home').map(u => ({ x: u.x, z: u.z, label: u.label() })));
  for (const u of homeUses) ok(await reachable(u.x, u.z), `trong nhà không tới được "${u.label}" (${u.x.toFixed(1)}, ${u.z.toFixed(1)})`);
  await stress('trong nhà');
  await ev(() => { const p = toWorld(0, 1); Object.assign(PLAYER, { x: p.x, z: p.z }); });
  await press('b');
  await frames(5);
  ok(await ev(() => G.panel === 'catalog'), 'phím B không mở danh mục');
  const blank = await ev(() => [...document.querySelectorAll('#cat-grid button')].filter(b => {
    const c = b.querySelector('canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, seen = new Set();
    for (let i = 0; i < d.length; i += 44) seen.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4));
    return seen.size < 6;
  }).map(b => b.dataset.id));
  ok(!blank.length, `ảnh xem trước bị trống: ${blank}`);
  await shot('12-danh-muc');
  await press('b');
  // thử đặt từng món rồi cất đi
  const aim = () => ev(async () => {
    const def = CATALOG[PLACING.id], pitches = def.mount === 'wall' ? [0, .15, -.1, .3] : def.mount === 'ceiling' ? [.6, .9, 1.2] : [-.6, -.8, -.45, -1.05];
    for (const [lx, lz] of [[0, 1], [0, 0], [-2, 1], [2, 1], [-1.5, -1], [1.5, -1], [0, -1.5], [3, 2], [-3, 2]]) {
      const p = toWorld(lx, lz);
      if (homeBlocked(p.x, p.z)) continue;
      for (const pitch of pitches) for (let k = 0; k < 16; k++) {
        bot.look(p.x, p.z, k * Math.PI / 8, pitch);
        await bot.frames(2);
        if (PLACING.ok) return true;
      }
    }
    return false;
  });
  const ids = await ev(() => Object.keys(CATALOG));
  async function place(id) {
    await press('b');
    await page.click(`#cat-grid button[data-id="${id}"]`);
    await frames();
    if (!ok(await ev(id => PLACING.id === id, id), `chọn ${id} mà không vào chế độ đặt`)) return false;
    if (!ok(await aim(), `không tìm được chỗ đặt ${id}`)) { await press('x'); return false; }
    const n = await ev(() => PLACED.length);
    await press('e');
    return ok(await ev(() => PLACED.length) === n + 1 && await ev(() => !PLACING.id), `đặt ${id} không thành công`);
  }
  for (const id of ids) {
    const n = await ev(() => PLACED.length);
    if (!await place(id)) continue;
    const aimed = await ev(() => { const item = aimedItem(); return item && item.data.id; });
    ok(!!aimed, `đặt ${id} xong không ngắm lại được để cất`);
    await press('x');
    ok(await ev(() => PLACED.length) === n, `cất ${id} không thành công`);
  }
  console.log('  đã thử đặt và cất', ids.length, 'món');
  await press('b');
  await page.click('#cat-grid button[data-id="chair"]');
  await frames();
  const r0 = await ev(() => PLACING.r);
  await press('r');
  ok(await ev(r => PLACING.r !== r, r0), 'phím R không xoay đồ');
  await press('x');
  ok(await ev(() => !PLACING.id), 'phím X không huỷ đặt đồ');
  for (const id of ['duo', 'p_cream', 'p_ampoule']) await place(id);
  await ev(() => { const p = toWorld(0, 2.5); bot.look(p.x, p.z, ROOM.ang, -.12); });
  await shot('13-bay-do');
  await ev(() => { const p = toWorld(3.5, 3); bot.look(p.x, p.z, ROOM.ang + .85, -.2); });
  await shot('14-goc-phong');

  section('Ngủ, ngồi, ra ngoài');
  const sitters = await ev(() => USE.filter(u => u.zone === 'home' && /Ngủ|Ngồi/.test(u.label() || '')).map(u => ({ x: u.x, z: u.z, label: u.label() })));
  ok(sitters.some(u => u.label.startsWith('Ngủ')) && sitters.some(u => u.label === 'Ngồi'), 'nhà thiếu giường hoặc ghế dùng được');
  const bed = sitters.find(u => u.label.startsWith('Ngủ')), seat = sitters.find(u => u.label === 'Ngồi');
  if (bed) {
    const t0 = await ev(() => G.s.time);
    await act(bed.x, bed.z, 'giường', /Ngủ một giấc/);
    ok(await ev(t => G.s.time !== t, t0), 'ngủ xong không đổi buổi');
  }
  if (seat) {
    await act(seat.x, seat.z, 'ghế', /Ngồi/);
    ok(await ev(() => !!PLAYER.sit), 'không ngồi được');
    await shot('15-ngoi');
    await press('e');
    ok(await ev(() => !PLAYER.sit && !homeBlocked(PLAYER.x, PLAYER.z)), 'đứng dậy bị kẹt');
  }
  const exit = homeUses.find(u => u.label === 'Ra ngoài');
  await act(exit.x, exit.z, 'cửa ra', /Ra ngoài/);
  ok(await ev(() => G.zone === 'town' && !townBlocked(PLAYER.x, PLAYER.z)), 'ra ngoài bị kẹt');
  await act(-3.4, 9.35, 'ghế trước nhà', /Ngồi nghỉ/);
  ok(await ev(() => !!PLAYER.sit), 'không ngồi được ghế trước nhà');
  await press('e');

  section('Nông trại');
  ok(await ev(() => G.s.farm), 'nông trại chưa mở sẵn');
  const plots = await ev(() => PLOT_AT.map(([x, z]) => ({ x, z })));
  const herbs = await ev(() => Object.keys(HERBS));
  for (let i = 0; i < plots.length; i++) {
    await act(plots[i].x, plots[i].z, `luống ${i + 1}`, /Gieo/);
    if (!ok(await ev(() => G.panel === 'seeds'), `luống ${i + 1}: không mở bảng hạt giống`)) continue;
    if (i === 0) { await shot('16-chon-hat'); await page.click('.seed[data-herb="aloe"]'); await frames(); }
    else await press(String(i % 7 + 1));
    ok(await ev(a => !G.panel && G.s.plots[a[0]].h === a[1], [i, i ? herbs[i % 7] : 'aloe']), `luống ${i + 1}: gieo không được`);
    await press('e');
    ok(await ev(i => G.s.plots[i].w, i), `luống ${i + 1}: tưới không được`);
  }
  await view(6.5, -26, -.75, -.3);
  await shot('17-nong-trai-moi-gieo');
  await ev(() => TIME_SCALE = 20);
  await page.waitForFunction(() => G.s.plots.every(p => p.t >= GROW_SECONDS), null, { timeout: 30000 }).catch(() => {});
  await ev(() => TIME_SCALE = 1);
  ok(await ev(() => G.s.plots.every(p => p.t >= GROW_SECONDS)), 'cây không lớn đủ');
  await view(6.5, -26, -.75, -.3);
  await shot('18-nong-trai-chin');
  for (let i = 0; i < plots.length; i++) {
    const herb = await ev(i => G.s.plots[i].h, i), had = await ev(h => G.s.inv[h], herb);
    await act(plots[i].x, plots[i].z, `thu hoạch luống ${i + 1}`, /Thu hoạch/);
    ok(await ev(a => G.s.inv[a[0]] === a[1] + 3 && !G.s.plots[a[2]].h, [herb, had, i]), `luống ${i + 1}: thu hoạch sai`);
  }
  // gieo lại vài luống để kiểm tra lưu
  for (const i of [0, 5]) { await act(plots[i].x, plots[i].z, 'gieo lại', /Gieo/); await press('3'); await press('e'); }

  section('Tốc độ khung hình');
  const spots = [['quảng trường', 0, 9, 0], ['vườn', 0, -20, .6], ['nông trại', 6.5, -26, -.7], ['dãy nhà', -9, 2, 1.2]];
  for (const [name, x, z, yaw] of spots) {
    await view(x, z, yaw, -.08);
    const fps = await ev(() => bot.fps());
    console.log(`  ${name}: ${fps.toFixed(0)} khung/giây`);
    ok(fps >= 30, `${name} chạy chậm: ${fps.toFixed(0)} khung/giây`);
  }
  for (const [name, x, z, yaw, pitch] of [['19-canh-pho', 9, 8, .75, 0], ['20-tiem', 0, -3.5, 0, .05], ['21-vuon', -3, -22.5, .7, -.18], ['22-day-nha-tay', -7, 3, 1.57, .12]]) {
    await view(x, z, yaw, pitch);
    await shot(name);
  }
  await ev(() => G.setTime('dusk'));
  await view(9, 8, .75, .05);
  await shot('23-chieu-ta');

  section('Tranh mỹ phẩm và lọ đi lại');
  ok(await ev(() => POSTERS.length >= 12 && ART.mat.map.image.width === 2048), 'thiếu tranh ngoài phố');
  ok(await ev(() => PEOPLE.npcs.length >= 20 && PEOPLE.riders.length === 3), 'thiếu lọ đi bộ hoặc chạy xe');
  ok(await ev(() => [PEOPLE.me, PEOPLE.buddy, ...PEOPLE.npcs.map(n => n.rig), ...PEOPLE.riders.map(r => r.rig)].every(r => r.g.children.length === 2 && !r.arms && !r.legs)), 'lọ còn tay chân');
  const graph = await ev(() => {
    const nodes = PEOPLE.graph, seen = new Set([nodes[0]]), queue = [nodes[0]], bad = [];
    for (let i = 0; i < queue.length; i++) for (const m of queue[i].next) if (!seen.has(m)) { seen.add(m); queue.push(m); }
    for (const a of nodes) for (const b of a.next) {
      const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .15) || 1;
      for (let k = 0; k <= n; k++) {
        const x = a.x + (b.x - a.x) * k / n, z = a.z + (b.z - a.z) * k / n;
        if (townBlocked(x, z)) { bad.push(`${x.toFixed(1)}/${z.toFixed(1)}`); break; }
      }
    }
    return { total: nodes.length, joined: seen.size, bads: bad.length, bad: [...new Set(bad)].slice(0, 12) };
  });
  ok(graph.joined === graph.total, `lưới đi dạo bị đứt: nối ${graph.joined}/${graph.total}`);
  ok(!graph.bads, `lọ đi xuyên vật cản ở ${graph.bads} đoạn: ${graph.bad}`);
  const at0 = await ev(() => PEOPLE.npcs.map(n => [n.x, n.z]));
  await ev(() => TIME_SCALE = 3); await page.waitForTimeout(3000); await ev(() => TIME_SCALE = 1);
  const moved = await ev(a => PEOPLE.npcs.filter((n, i) => Math.hypot(n.x - a[i][0], n.z - a[i][1]) > .5).length, at0);
  ok(moved >= 18, `chỉ ${moved} lọ chịu đi`);
  const chat = await ev(async () => {
    for (const n of PEOPLE.npcs) {
      n.wait = 30;
      Object.assign(PLAYER, { x: n.x, z: n.z + .8, yaw: 0, sit: null });
      await bot.frames(3);
      if (/Trò chuyện/.test($('#prompt').textContent)) return true;
    }
    return false;
  });
  ok(chat, 'đứng cạnh lọ mà không trò chuyện được');
  await press('e');
  ok(await ev(() => /: “.+”/.test($('#say').textContent)), 'bấm E không nghe lọ nói gì');
  await view(0, 4, 0, -.1);
  await frames(30); // máy quay lùi ra từ từ, chờ đủ
  ok(await ev(() => !CAM.first && PEOPLE.me.g.visible && Math.hypot(camera.position.x - PLAYER.x, camera.position.z - PLAYER.z) > 2), 'không thấy nhân vật từ sau lưng');
  await shot('25-sau-lung');

  section('Cửa nào cũng mở được');
  const rooms = await ev(() => Object.entries(ROOMS).map(([id, r]) => ({ id, name: r.name, x: r.door.x, z: r.door.z })));
  await ev(() => G.teleport(0, 6.5, 0));
  for (const r of rooms) {
    await act(r.x, r.z, `cửa ${r.name}`, new RegExp(`Vào ${r.name}`));
    if (!ok(await ev(id => G.zone === 'visit' && VISIT.id === id && !blockedAt(PLAYER.x, PLAYER.z), r.id), `không vào được ${r.name}`)) continue;
    const spots = await ev(() => USE.filter(u => u.zone === 'visit' && u.label()).map(u => ({ x: u.x, z: u.z, label: u.label() })));
    ok(spots.length >= 5, `${r.name} trống, chỉ có ${spots.length} chỗ bấm`);
    const lost = await ev(() => USE.map((u, i) => [u, i]).filter(([u, i]) => u.zone === 'visit' && u.label() && !bot.path(i)).map(([u]) => u.label()));
    ok(!lost.length, `${r.name}: ${lost.length} chỗ không bấm tới được: ${lost.slice(0, 6).join(', ')}`);
    ok(await ev(() => bot.flood().far) < 14, `${r.name}: có chỗ lọt qua tường`);
    const talk = spots.find(s => /^Trò chuyện/.test(s.label));
    if (talk) {
      await act(talk.x, talk.z, `người trong ${r.name}`, /Trò chuyện/);
      ok(await ev(() => /: “.+”/.test($('#say').textContent)), `${r.name}: hỏi chuyện không trả lời`);
    }
    await shot(`26-${r.id}`);
    if (r.id === 'SHOP' || r.id === 'E2') await stress(`trong ${r.name}`);
    const out = spots.find(s => s.label === 'Ra ngoài');
    await act(out.x, out.z, `cửa ra ${r.name}`, /Ra ngoài/);
    ok(await ev(() => G.zone === 'town' && !townBlocked(PLAYER.x, PLAYER.z)), `${r.name}: ra ngoài bị kẹt`);
  }
  console.log('  đã vào', rooms.length, 'nơi');

  section('Câu cá');
  const bite = async () => {
    await ev(() => TIME_SCALE = 4);
    await page.waitForFunction(() => FISH.state === 'bite', null, { polling: 'raf', timeout: 30000 }).catch(() => {});
    await ev(() => TIME_SCALE = 1);
  };
  const reel = async roll => { // ép kết quả giật cần để thử cả hai nhánh
    await ev(v => { window.realRandom = Math.random; Math.random = () => v; }, roll);
    await press('e');
    await ev(() => Math.random = window.realRandom);
  };
  const catches = () => ev(() => Object.values(G.s.fish).reduce((a, b) => a + b, 0));
  await ev(() => G.teleport(-11, -36, 0)); // dải bờ giữa luống ngải cứu và mép nước
  await frames();
  await act(-11, -36.6, 'hồ câu cá', /Thả câu/);
  ok(await ev(() => FISH.state === 'wait' && FISH.bob.visible), 'bấm E không thả câu');
  ok(/Đang chờ/.test(await prompt()), 'đang chờ cá mà dòng gợi ý sai');
  await press('e');
  ok(await ev(() => FISH.state === 'wait'), 'giật sớm mà mất lượt câu');
  await shot('27-tha-cau');
  await bite();
  let had = await catches();
  await reel(.6);
  ok(await catches() === had + 1 && await ev(() => FISH.state === 'idle' && !G.panel), 'giật đúng lúc mà không được cá');
  await press('e');
  await bite();
  had = await catches();
  await reel(.1);
  ok(await catches() === had + 1 && await ev(() => G.panel === 'game' && $('#g-again').hidden), 'vớt được lọ mà không hiện bảng');
  await page.waitForFunction(() => $('#g-body img') && $('#g-body img').naturalWidth > 0, null, { timeout: 5000 }).catch(() => ok(false, 'ảnh lọ vớt được không hiện'));
  await shot('28-vot-duoc-lo');
  await page.click('#game .close');
  await frames();
  await press('e');
  await bite();
  await ev(() => TIME_SCALE = 4);
  await page.waitForFunction(() => FISH.state === 'idle', null, { timeout: 15000 }).catch(() => {});
  await ev(() => TIME_SCALE = 1);
  ok(await ev(() => FISH.state === 'idle' && /chạy mất/.test($('#say').textContent)), 'để cá cắn quá lâu mà không mất');
  await press('e');
  await ev(() => G.teleport(0, 6.5, 0));
  await frames(5);
  ok(await ev(() => FISH.state === 'idle' && !FISH.line.visible && !FISH.bob.visible), 'bỏ đi mà cần câu vẫn treo');
  await press('j');
  ok(await ev(() => /Đã câu:/.test($('#j-body').textContent)), 'sổ tay không ghi cá đã câu');
  await press('j');
  await ev(() => G.teleport(-13.2, -36.3, 0));
  await frames(5);
  ok(/Thả câu/.test(await prompt()), 'đứng sát bờ, lệch một bên thì không thả câu được');
  await press('e');
  await ev(() => PLAYER.yaw = Math.PI);
  await frames();
  ok(/Đang chờ/.test(await prompt()), 'đang câu mà quay người đi là mất nút giật cần');
  await view(-11, -36, 0);
  await page.keyboard.down('w'); await page.waitForTimeout(1200); await page.keyboard.up('w');
  ok(await ev(() => PLAYER.z > POND.z + POND.rz), 'đi được xuống hồ');

  section('Đua xe máy');
  await ev(() => G.teleport(-7.8, 2, Math.PI / 2));
  await act(-9.6, 2, 'cổng đua', /Bắt đầu đua/);
  ok(await ev(() => RACE.on && PLAYER.ride && !$('#race').hidden && RACE.now.visible), 'không bắt đầu được cuộc đua');
  for (let k = 0; k < 9 && await ev(() => RACE.on); k++) {
    const i = await ev(() => RACE.i);
    const way = await ev(() => {
      const t = RACE.ring(), p = findPath(PLAYER.x, PLAYER.z, t.x, t.z);
      if (!p) return null;
      const out = [];
      for (let j = 1; j < p.length; j++) {
        const a = p[j - 1], b = p[j], n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .2) || 1;
        for (let s = 1; s <= n; s++) out.push([a.x + (b.x - a.x) * s / n, a.z + (b.z - a.z) * s / n]);
      }
      return out;
    });
    if (!ok(way, `không có đường tới vòng ${i + 1}`)) break;
    await page.keyboard.down('w');
    const res = await ev(w => bot.follow(w, 1, .45), way);
    await page.keyboard.up('w');
    if (k === 1) await shot('29-dang-dua');
    if (!ok(await ev(i => !RACE.on || RACE.i > i, i), `vòng ${i + 1} chạy tới mà không tính (${res})`)) break;
  }
  ok(await ev(() => !RACE.on && G.s.best.race > 0 && $('#race').hidden && !RACE.now.visible), 'chạy hết vòng mà không về đích');
  console.log('  thời gian đua', await ev(() => G.s.best.race), 'giây');
  await ev(() => G.teleport(-7.8, 2, Math.PI / 2));
  await act(-9.6, 2, 'cổng đua (lần hai)', /Bắt đầu đua/);
  await view(-8.4, 2, Math.PI / 2);
  await frames();
  ok(/Bỏ cuộc/.test(await prompt()), 'đang đua mà cổng không cho bỏ cuộc');
  await press('e');
  ok(await ev(() => !RACE.on && $('#race').hidden && !RACE.now.visible), 'không bỏ cuộc được');
  await press('v');
  ok(await ev(() => !PLAYER.ride), 'phím V không xuống xe');
  await press('v');
  ok(await ev(() => PLAYER.ride), 'phím V không lên xe');
  await press('v');

  section('Nhà trò chơi và vòng quay');
  const arcade = rooms.find(r => r.id === 'N2');
  await ev(a => G.teleport(a.x, a.z, 0), arcade);
  await act(arcade.x, arcade.z, 'cửa Nhà trò chơi', /Vào Nhà trò chơi/);
  const machine = async title => {
    const s = await ev(t => { const u = USE.find(u => u.zone === 'visit' && u.label() === `Chơi ${t}`); return u && { x: u.x, z: u.z }; }, title);
    if (ok(s, `không có máy ${title}`)) await act(s.x, s.z, `máy ${title}`, new RegExp(`Chơi ${title}`));
  };
  await machine('LẬT HÌNH');
  ok(await ev(() => G.panel === 'game' && GAME.kind === 'memory' && document.querySelectorAll('.tile').length === 12), 'lật hình không mở');
  const pairs = await ev(() => {
    const seen = new Map();
    document.querySelectorAll('.tile').forEach((t, i) => seen.set(t.item.n, [...(seen.get(t.item.n) || []), i]));
    return [...seen.values()];
  });
  ok(pairs.length === 6 && pairs.every(p => p.length === 2), 'bàn lật hình không đủ 6 cặp');
  const tile = i => page.locator('.tile').nth(i).click();
  await tile(pairs[0][0]); await tile(pairs[1][0]);
  await shot('30-lat-hinh');
  await page.waitForTimeout(1200);
  ok(await ev(() => [...document.querySelectorAll('.tile')].every(t => t.textContent === '?')), 'lật sai mà không úp lại');
  for (const [a, b] of pairs) { await tile(a); await tile(b); }
  ok(await ev(() => document.querySelectorAll('.tile.done').length === 12 && G.s.best.memory === 7 && /Xong sau 7/.test($('#g-note').textContent)), 'lật đủ 6 cặp mà không báo xong');
  await page.click('#g-again');
  ok(await ev(() => document.querySelectorAll('.tile:not(.done)').length === 12), 'Chơi lại không ra bàn mới');
  await press('Escape');
  ok(await ev(() => !G.panel), 'Esc không đóng trò chơi');
  await machine('ĐOÁN TÊN');
  for (let i = 0; i < 8; i++) {
    await page.waitForFunction(i => $('#g-note').textContent.startsWith(`Câu ${i + 1}/8`), i, { timeout: 8000 });
    await page.waitForFunction(() => $('#g-body img').naturalWidth > 0, null, { timeout: 5000 }).catch(() => ok(false, 'câu đố thiếu ảnh'));
    ok(await ev(() => document.querySelectorAll('.choice').length === 3 && new Set([...document.querySelectorAll('.choice')].map(b => b.textContent)).size === 3), 'câu đố không đủ ba tên khác nhau');
    if (i === 0) await shot('31-doan-ten');
    await page.click('.choice[data-right="1"]');
  }
  await page.waitForFunction(() => /Đúng 8\/8/.test($('#g-note').textContent), null, { timeout: 8000 }).catch(() => {});
  ok(await ev(() => G.s.best.quiz === 8 && /Đúng 8\/8/.test($('#g-note').textContent)), 'đoán đúng cả 8 mà điểm sai');
  await page.click('#game .close');
  await frames();
  await machine('HỨNG LỌ');
  await page.waitForSelector('.catch .drop', { timeout: 8000 });
  const area = await page.locator('.catch').boundingBox();
  await page.mouse.move(area.x + area.width * .2, area.y + area.height - 40);
  await frames();
  ok(await ev(() => Math.abs(CATCH.x - .2) < .05), 'rê chuột không kéo được giỏ');
  await press('ArrowRight');
  ok(await ev(() => Math.abs(CATCH.x - .29) < .05), 'phím phải không kéo được giỏ');
  await shot('32-hung-lo');
  await ev(() => new Promise(res => { // máy tự đỡ lọ thấp nhất cho tới hết giờ
    const step = () => {
      if (/Hết giờ/.test($('#g-note').textContent) || !$('.catch')) return res();
      const low = [...document.querySelectorAll('.drop')].map(d => {
        const m = new DOMMatrix(getComputedStyle(d).transform);
        return { x: m.m41 + d.offsetWidth / 2, y: m.m42 };
      }).filter(p => p.y < $('.catch').clientHeight - 45).sort((a, b) => b.y - a.y)[0];
      if (low) CATCH.x = Math.max(.06, Math.min(.94, low.x / $('.catch').clientWidth));
      requestAnimationFrame(step);
    };
    step();
  }));
  const caught = await ev(() => G.s.best.catch);
  ok(caught >= 20, `hứng được có ${caught} lọ`);
  await page.click('#g-again');
  await page.waitForSelector('.catch .drop', { timeout: 8000 });
  await page.click('#game .close');
  const still = () => ev(() => [...document.querySelectorAll('.drop')].map(d => d.style.transform).join());
  const frozen = await still();
  await page.waitForTimeout(500);
  ok(await still() === frozen, 'đóng bảng mà trò hứng lọ vẫn chạy');
  await machine('VÒNG QUAY');
  await page.click('.spin');
  ok(await ev(() => $('.spin').disabled), 'bấm Quay mà nút vẫn bấm được');
  await page.waitForFunction(() => /Hôm nay bạn gặp/.test($('#g-note').textContent), null, { timeout: 10000 }).catch(() => {});
  ok(await ev(() => /Hôm nay bạn gặp/.test($('#g-note').textContent) && $('#g-body img.prize').naturalWidth > 0), 'quay xong không ra sản phẩm');
  await page.click('#game .close');
  await frames();
  const back_ = await ev(() => { const u = USE.find(u => u.zone === 'visit' && u.label() === 'Ra ngoài'); return { x: u.x, z: u.z }; });
  await act(back_.x, back_.z, 'cửa ra Nhà trò chơi', /Ra ngoài/);
  await act(9.2, 5.1, 'quầy vòng quay ngoài phố', /Quay vòng/);
  ok(await ev(() => G.panel === 'game' && GAME.kind === 'wheel' && $('.wheel canvas').width === 320), 'quầy ngoài phố không mở vòng quay');
  await shot('33-vong-quay');
  await page.click('#game .close');
  await frames();

  section('Đi đến (phím T)');
  const places = await ev(() => PLACES().map(p => ({ name: p[0], to: p[1] })));
  for (let i = 0; i < places.length; i++) {
    await ev(() => G.teleport(0, 4, 0));
    await press('t');
    if (!ok(await ev(n => G.panel === 'places' && document.querySelectorAll('#place-list button').length === n, places.length), 'phím T không mở danh sách nơi đến')) break;
    if (i === 0) await shot('34-di-den');
    await page.locator('#place-list button').nth(i).click();
    await idle();
    await frames(5);
    const st = await ev(() => ({ zone: G.zone, stuck: blockedAt(PLAYER.x, PLAYER.z), x: PLAYER.x, z: PLAYER.z, text: $('#prompt').hidden ? '' : $('#prompt').textContent }));
    ok(st.zone === 'town' && !st.stuck && !await ev(() => G.panel), `đi đến ${places[i].name} bị kẹt`);
    if (places[i].to) ok(Math.hypot(st.x - places[i].to.x, st.z - places[i].to.z) < 1, `đi đến ${places[i].name} lạc chỗ`);
    console.log(`  ${places[i].name}: ${st.text || '(không có gợi ý)'}`);
  }
  await ev(a => G.teleport(a.x, a.z, 0), arcade);
  await frames();
  await press('e');
  await idle();
  await press('t');
  await page.locator('#place-list button').nth(2).click();
  await idle();
  ok(await ev(() => G.zone === 'town' && !townBlocked(PLAYER.x, PLAYER.z)), 'đang trong nhà mà không đi đến nơi khác được');

  section('Tự đi (phím G)');
  const noway = await ev(() => USE.filter(u => u.zone === 'town').map(u => [u, findPath(0, 4, u.x, u.z)])
    .filter(([u, p]) => !p || Math.hypot(p[p.length - 1].x - u.x, p[p.length - 1].z - u.z) > u.r)
    .map(([u]) => `${u.x.toFixed(1)}/${u.z.toFixed(1)}`));
  ok(!noway.length, `không chỉ được đường tới: ${noway.slice(0, 8)}`);
  for (const [x, z] of [[0, 6.5], [-11, -35.5], [6.5, -30], [9, 8], [-8, 2], [-12, -22.4]]) {
    await ev(a => G.teleport(a[0], a[1], 0), [x, z]);
    await frames();
    await press('g');
    if (!ok(await ev(() => NAV.auto), `tự đi không chạy từ ${x},${z}`)) continue;
    await ev(() => TIME_SCALE = 3);
    await page.waitForFunction(() => !NAV.auto, null, { timeout: 45000 }).catch(() => {});
    await ev(() => TIME_SCALE = 1);
    await frames();
    const left = await ev(() => { const t = questTarget(PLAYER.x, PLAYER.z); return Math.hypot(t.x - PLAYER.x, t.z - PLAYER.z); });
    ok(!await ev(() => NAV.auto) && left < 2.6, `tự đi từ ${x},${z} dừng cách đích ${left.toFixed(1)} m`);
    ok(await prompt() !== '', `tự đi từ ${x},${z} tới nơi mà không có gì để bấm`);
  }
  await ev(() => G.teleport(0, 4, 0));
  await press('g');
  await page.keyboard.down('s'); await page.waitForTimeout(300); await page.keyboard.up('s');
  ok(await ev(() => !NAV.auto), 'tự tay đi mà vẫn tự đi');
  await press('g');
  await press('g');
  ok(await ev(() => !NAV.auto), 'bấm G lần hai không dừng');

  section('Lưu và mở lại');
  await ev(() => G.save());
  const saved = await ev(() => ({ fish: JSON.stringify(G.s.fish), best: JSON.stringify(G.s.best), served: G.s.served, done: G.s.done, house: G.s.house, farm: G.s.farm, furn: JSON.stringify(G.s.furn), inv: JSON.stringify(G.s.inv), plots: G.s.plots.map(p => p.h + ':' + p.w).join(), time: G.s.time }));
  await load();
  ok(await ev(() => !$('#btn-continue').hidden), 'mở lại không có nút Chơi tiếp');
  await page.click('#btn-continue');
  await frames(20);
  const back = await ev(() => ({ fish: JSON.stringify(G.s.fish), best: JSON.stringify(G.s.best), served: G.s.served, done: G.s.done, house: G.s.house, farm: G.s.farm, furn: JSON.stringify(G.s.furn), inv: JSON.stringify(G.s.inv), plots: G.s.plots.map(p => p.h + ':' + p.w).join(), time: G.s.time }));
  for (const k in saved) ok(saved[k] === back[k], `mở lại bị sai "${k}": ${saved[k]} / ${back[k]}`);
  ok(await ev(() => PLACED.length === G.s.furn.length && W.pair.visible && Object.values(HOUSES).filter(h => h.happy).length === 7), 'mở lại thiếu đồ đạc, bộ đôi hoặc đèn nhà');
  ok(await reachable(0, 10.7), 'mở lại: cổng nhà bị đóng');
  ok(await ev(() => !!bot.path(bot.find(...PLOT_AT[0]))), 'mở lại: cổng nông trại bị đóng');
  await load();
  await page.click('#btn-new');
  ok(await ev(() => !G.playing && /xoá lưu cũ/.test($('#btn-new').textContent)), 'Chơi mới không hỏi lại trước khi xoá lưu');
  await page.click('#btn-new');
  await frames(10);
  ok(await ev(() => G.playing && G.s.served === 0 && G.s.house && G.s.farm && !Object.keys(G.s.fish).length), 'Chơi mới lần hai không bắt đầu lại');

  section('Lưu hỏng và cửa sổ nhỏ');
  await ev(() => { G.playing = false; localStorage.setItem(SAVE_KEY, '{"v":1,"plots":"hỏng","furn":7,"stage":"xx","order":99,"fish":5,"best":"x"}'); });
  await load();
  await page.click('#btn-continue');
  await frames(10);
  ok(await ev(() => G.playing), 'tệp lưu hỏng làm game không vào được');
  await ev(() => { G.playing = false; localStorage.setItem(SAVE_KEY, 'không phải json'); });
  await load();
  ok(await ev(() => $('#btn-continue').hidden), 'lưu rác mà vẫn hiện Chơi tiếp');
  await page.setViewportSize({ width: 800, height: 600 });
  await page.click('#btn-new');
  await frames(20);
  await shot('24-cua-so-nho');

  ok(!errors.length, 'có lỗi trong bảng điều khiển:\n    ' + [...new Set(errors)].slice(0, 15).join('\n    '));
  console.log(`\n${passes} mục đạt, ${fails} mục hỏng.`);
  await browser.close();
  process.exitCode = fails ? 1 : 0;
})().catch(e => { console.error(e); process.exit(2); });
