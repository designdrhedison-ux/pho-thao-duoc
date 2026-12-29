'use strict';
// Máy chơi thử trên điện thoại giả lập: chỉ dùng ngón tay (kéo, vuốt, chạm), chơi hết mọi chức năng.
// Chạy:  python phone.py ; $env:NODE_PATH = npm root -g ; node test-phone.js [thư-mục-lưu-ảnh]
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const SHOTS = process.argv[2];
const ROOT = path.join(__dirname, 'ban-dien-thoai');

// chạy như trên link riêng: trong khung cách ly, chặn mọi fetch ra ngoài (kể cả data:)
const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net/npm/; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; connect-src 'self'; frame-src 'self'";
const server = http.createServer((req, res) => {
  const name = req.url === '/' ? null : path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  res.setHeader('Content-Security-Policy', CSP);
  if (!name) return res.end('<!DOCTYPE html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;border:0;width:100%;height:100%;display:block}</style><iframe sandbox="allow-scripts allow-same-origin" src="index.html"></iframe>');
  res.setHeader('Content-Type', name.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'text/html; charset=utf-8');
  fs.createReadStream(name).on('error', () => { res.statusCode = 404; res.end(); }).pipe(res);
});

let passes = 0, fails = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.log('  FAIL:', msg); } return cond; };
const section = name => console.log('== ' + name);

// đường đi lấy từ lưới va chạm thật; cần ảo giữ đẩy tới, máy chỉ xoay người
function installBot() {
  const STEP = .2, blocked = (x, z) => blockedAt(x, z);
  const facing = (x, z, u) => Math.atan2(-(u.x - x), -(u.z - z));
  function picks(x, z, u) {
    const keep = Object.assign({}, PLAYER);
    Object.assign(PLAYER, { x, z, yaw: facing(x, z, u), sit: null });
    const c = currentUse();
    Object.assign(PLAYER, keep);
    return c && c.u === u;
  }
  window.bot = {
    find: (x, z) => { // cửa nhà hàng xóm có hai điểm trùng chỗ (giao quà, vào nhà): lấy điểm đang hiện
      const at = u => u.zone === G.zone && Math.hypot(u.x - x, u.z - z) < .06, i = USE.findIndex(u => at(u) && u.label());
      return i >= 0 ? i : USE.findIndex(at);
    },
    path(i) {
      const u = USE[i], x0 = PLAYER.x, z0 = PLAYER.z, key = (a, b) => a + ',' + b;
      const queue = [[0, 0]], from = new Map([['0,0', null]]);
      for (let n = 0; n < queue.length; n++) {
        const [a, b] = queue[n], x = x0 + a * STEP, z = z0 + b * STEP;
        if (Math.hypot(u.x - x, u.z - z) <= u.r - .35 && picks(x, z, u)) {
          const way = [];
          for (let c = [a, b]; c; c = from.get(key(...c))) way.push([x0 + c[0] * STEP, z0 + c[1] * STEP]);
          return way.reverse();
        }
        for (const [p, q] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) {
          const k = key(p, q), nx = x0 + p * STEP, nz = z0 + q * STEP;
          if (from.has(k) || (G.zone === 'town' && (Math.abs(nx) > 60 || Math.abs(nz) > 70))) continue;
          if (blocked(nx, nz) || blocked((x + nx) / 2, (z + nz) / 2)) continue;
          from.set(k, [a, b]);
          queue.push([p, q]);
        }
      }
      return null;
    },
    follow(way, reach = .22) {
      return new Promise(res => {
        let k = 0, last = performance.now(), best = 1e9;
        let prev = performance.now();
        const tick = () => {
          const now = performance.now(); // máy chậm thì bớt tăng tốc: mỗi bước không dài hơn người chơi thật (dt .05)
          TIME_SCALE = Math.max(1, Math.min(2.5, 50 / Math.max(1, Math.min(now - prev, 50))));
          prev = now;
          while (k < way.length - 1 && Math.hypot(way[k][0] - PLAYER.x, way[k][1] - PLAYER.z) < reach) k++;
          const dx = way[k][0] - PLAYER.x, dz = way[k][1] - PLAYER.z, d = Math.hypot(dx, dz);
          if (k === way.length - 1 && d < Math.max(.2, reach)) { Object.assign(stick, { f: 0, r: 0 }); return res('ok'); } // dừng đúng chỗ, không trôi thêm lúc chờ nhấc tay
          const rest = (way.length - k) * STEP + d;
          if (rest < best - .15) { best = rest; last = performance.now(); }
          if (performance.now() - last > 4000) return res(`kẹt tại ${PLAYER.x.toFixed(2)},${PLAYER.z.toFixed(2)} (cần: ${stick.f.toFixed(2)}, bảng: ${G.panel})`);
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
  };
}

(async () => {
  await new Promise(res => server.listen(0, '127.0.0.1', res));
  const ORIGIN = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const errors = [];
  page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !/allow-scripts and allow-same-origin/.test(m.text())) errors.push(m.text().slice(0, 300)); }); // cảnh báo của khung thử
  page.on('pageerror', e => errors.push((e.stack || e.message).slice(0, 600)));
  const cdp = await context.newCDPSession(page);

  let game; // khung chứa game
  const ev = (fn, arg) => game.evaluate(fn, arg);
  const frames = (n = 3) => ev(n => bot.frames(n), n);
  const idle = () => game.waitForFunction(() => !G.fading);
  const shot = async name => { if (SHOTS) { await frames(5); await page.screenshot({ path: path.join(SHOTS, name + '.png') }); } };
  const prompt = () => ev(() => $('#prompt').hidden ? '' : $('#prompt').textContent);

  // các ngón tay đang chạm màn hình
  const fingers = new Map();
  const send = type => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...fingers].map(([id, p]) => ({ id, x: p.x, y: p.y })) });
  const down = async (id, x, y) => { fingers.set(id, { x, y }); await send('touchStart'); await frames(2); };
  const slide = async (id, x, y, steps = 4) => {
    const from = fingers.get(id);
    for (let k = 1; k <= steps; k++) { fingers.set(id, { x: from.x + (x - from.x) * k / steps, y: from.y + (y - from.y) * k / steps }); await send('touchMove'); }
    await frames(2);
  };
  const up = async id => {
    const p = fingers.get(id);
    fingers.delete(id);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: fingers.size ? [{ id, x: p.x, y: p.y }] : [] }); // chỉ nhả đúng ngón này
    await frames(2);
    return p;
  };
  // chạm vào một nút: nút phải hiện, nằm trong màn hình và không bị cái khác đè
  async function tap(sel, what = sel) {
    const spot = await ev(sel => {
      const el = document.querySelector(sel);
      if (!el || !el.offsetParent && getComputedStyle(el).position !== 'fixed') return { why: 'đang ẩn' };
      const was = el.getBoundingClientRect().y;
      el.scrollIntoView({ block: 'nearest' });
      const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
      if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) return { why: `lòi ra ngoài màn hình ${JSON.stringify(r)}` };
      const top = document.elementFromPoint(x, y);
      if (top !== el && !el.contains(top)) return { why: `bị ${top.id || top.className || top.tagName} đè` };
      return { x, y, h: r.height, w: r.width, moved: r.y !== was };
    }, sel);
    if (!ok(!spot.why, `${what}: ${spot.why}`)) {
      console.log('   ', await ev(() => JSON.stringify({ panel: G.panel, fading: G.fading, use: currentUse() && currentUse().label, x: PLAYER.x, z: PLAYER.z, yaw: PLAYER.yaw, say: $('#say').textContent })));
      return false;
    }
    ok(spot.h >= 43.5 && spot.w >= 43.5, `${what}: nút quá nhỏ cho ngón tay (${spot.w | 0}x${spot.h | 0})`);
    if (spot.moved) await game.waitForTimeout(180); // người thật cuộn xong mới chạm; chạm ngay lúc đang cuộn thì game hiểu là chạm để dừng
    await page.touchscreen.tap(spot.x, spot.y);
    await frames();
    return true;
  }

  async function load() {
    await page.goto(ORIGIN);
    game = await (await page.waitForSelector('iframe')).contentFrame();
    await game.waitForSelector('#title:not([hidden])', { timeout: 180000 });
    await ev(installBot);
  }
  async function goto(x, z, what) {
    const open = await ev(() => G.panel && `${G.panel}: ${$('#' + G.panel).innerText.replace(/\s+/g, ' ').slice(0, 80)}`);
    if (!ok(!open, `còn bảng đang mở (${open}) trước khi đi tới ${what}`)) await ev(() => G.closePanel());
    const i = await ev(a => bot.find(...a), [x, z]);
    if (!ok(i >= 0, `không có điểm tương tác ${what}`)) return false;
    const way = await ev(i => bot.path(i), i);
    if (!ok(way, `không đi tới được ${what}`)) return false;
    if (way.length > 1) { // đang đứng đúng chỗ rồi thì khỏi đẩy cần
      await ev(() => TIME_SCALE = 2.5);
      const vw = page.viewportSize();
      await down(1, vw.width * .8, vw.height * .65);
      await slide(1, vw.width * .8, vw.height * .65 - 52);
      const res = await ev(w => bot.follow(w), way);
      await up(1);
      await ev(() => TIME_SCALE = 1);
      if (!ok(res === 'ok', `đi tới ${what}: ${res}`)) return false;
    }
    await ev(i => bot.face(i), i);
    await frames();
    return true;
  }
  const act = async (x, z, what, expect) => {
    if (!await goto(x, z, what)) return;
    const text = await prompt();
    ok(expect.test(text), `${what}: nút hiện "${text}", chờ ${expect}`);
    ok(!/(^|\s)(E|X|B|R|J) ·|bấm E|phím/.test(text), `${what}: nút còn nhắc phím máy tính: "${text}"`);
    await tap('#prompt', `nút làm việc (${what})`);
    await idle();
    await frames();
  };

  section('Tải bản điện thoại trong khung cách ly');
  await load();
  ok(await ev(() => TOUCH && document.body.classList.contains('touch')), 'không nhận ra màn cảm ứng');
  ok(await ev(() => document.querySelector('#title .keys.tc').offsetParent && !document.querySelector('#title .keys.pc').offsetParent), 'màn đầu còn hướng dẫn bàn phím');
  await shot('p01-man-hinh-dau');
  await tap('#btn-new', 'nút Chơi mới');
  await frames(20);
  ok(await ev(() => G.playing && !$('#hud').hidden), 'chạm Chơi mới không vào game');
  await shot('p02-vua-vao-pho');
  ok(await ev(() => G.s.house && G.s.farm), 'chơi mới mà chưa có sẵn nhà và nông trại');
  const cut = await ev(() => {
    const g = document.createElement('canvas').getContext('2d');
    return allProducts().map(p => p.n).filter(n => { const f = fitRows(g, n, ART.W - 30); return f.rows.join(' ') !== n || f.rows.length > 3; });
  });
  ok(!cut.length, `tên sản phẩm trên tranh bị cắt chữ: ${cut.slice(0, 3)}`);

  section('Cần đi, vuốt nhìn, hai ngón');
  const pos = () => ev(() => [PLAYER.x, PLAYER.z, PLAYER.yaw, PLAYER.pitch]);
  let a = await pos();
  await down(1, 674, 260); await frames(10);
  let b = await pos();
  ok(Math.hypot(b[0] - a[0], b[1] - a[1]) < .01, 'đặt ngón tay yên mà nhân vật tự đi');
  await slide(1, 674, 208);
  await game.waitForTimeout(500);
  b = await pos();
  ok(a[1] - b[1] > .8 && Math.abs(a[0] - b[0]) < .2, `đẩy cần lên không đi thẳng: ${a} → ${b}`);
  ok(await ev(() => !stick.run), 'đẩy vừa mà đã chạy');
  await slide(1, 674, 120);
  ok(await ev(() => stick.run), 'kéo mạnh ra ngoài mà không chạy');
  ok(await ev(() => $('#pad').getBoundingClientRect().x > innerWidth / 2), 'cần đi không nằm bên phải');
  await up(1);
  a = await pos(); await game.waitForTimeout(300); b = await pos();
  ok(await ev(() => !stick.f && !stick.r && !stick.run) && Math.hypot(b[0] - a[0], b[1] - a[1]) < .01, 'nhấc ngón tay mà vẫn đi');
  await down(2, 244, 200); await slide(2, 144, 170); await up(2);
  b = await pos();
  ok(Math.abs(b[2] - a[2]) > .2 && Math.abs(b[3] - a[3]) > .03, 'vuốt bên trái không xoay được tầm nhìn');
  await ev(() => G.teleport(0, 6.5, 0));
  await down(1, 674, 260); await slide(1, 674, 208);
  a = await pos();
  await down(2, 244, 200); await slide(2, 204, 200);
  await game.waitForTimeout(300);
  b = await pos();
  ok(Math.hypot(b[0] - a[0], b[1] - a[1]) > .3 && Math.abs(b[2] - a[2]) > .05, 'hai ngón cùng lúc (đi + nhìn) không chạy');
  await up(2);
  // ngón thứ hai bấm Sổ tay trong khi ngón thứ nhất đang giữ cần
  const jb = await ev(() => { const r = $('#t-journal').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await down(3, ...jb); await up(3);
  ok(await ev(() => G.panel === 'journal'), 'đang giữ cần đi thì không bấm được nút khác');
  ok(await ev(() => stick.f > .5), 'bấm nút bằng ngón thứ hai làm nhả cần');
  await up(1);
  ok(await ev(() => !stick.f && !stick.r), 'mở bảng rồi nhấc tay mà cần còn kẹt');
  ok(await ev(() => G.panel === 'journal'), 'cú chạm mở sổ tay bị đóng ngay');
  ok(await ev(() => [...document.querySelectorAll('#j-body img')].every(i => i.naturalWidth > 0)), 'sổ tay thiếu ảnh');
  await shot('p03-so-tay');
  await tap('#journal .close', 'nút đóng sổ tay');
  ok(await ev(() => !G.panel), 'không đóng được sổ tay');
  await tap('#t-pause', 'nút Dừng');
  ok(await ev(() => G.panel === 'pause'), 'chạm Dừng không mở bảng tạm dừng');
  await shot('p04-tam-dung');
  await tap('#pause .close', 'nút Chơi tiếp');
  ok(await ev(() => !G.panel), 'chạm Chơi tiếp không đóng');
  ok(await ev(() => ['#money', '#clock', '#mute'].every(s => !$(s).offsetParent)), 'màn hình điện thoại còn chip thừa');
  await tap('#t-pause', 'nút Dừng');
  await tap('#p-mute', 'nút tắt tiếng trong bảng tạm dừng');
  ok(await ev(() => muted && $('#p-mute').textContent === 'Bật tiếng'), 'chạm tắt tiếng không tắt');
  await tap('#p-mute', 'nút bật tiếng');
  ok(await ev(() => !muted && ac && ac.state === 'running'), 'bật lại tiếng không kêu');
  await tap('#pause .close', 'nút Chơi tiếp');

  section('Bảy đơn hàng và đơn tự do');
  await ev(() => G.teleport(0, 6.5, 0));
  const orders = await ev(() => ORDERS.map(o => ({ herb: o.herb, house: o.house, who: o.who, door: HOUSES[o.house].door })));
  async function runOrder(k, o) {
    await act(2.55, -8.55, `bảng đơn (${o.who})`, /Đọc đơn hàng mới/);
    for (let tries = 0; tries < 12 && await ev(() => G.s.stage === 'gather'); tries++) {
      const patch = await ev(h => PATCHES.filter(p => p.herb === h).map(p => ({ x: p.x, z: p.z, ready: p.items.filter(i => i.wait <= 0).length })).sort((a, b) => b.ready - a.ready)[0], o.herb);
      if (!await goto(patch.x, patch.z, `bụi ${o.herb}`)) break;
      if (!patch.ready) { await ev(() => TIME_SCALE = 20); await game.waitForTimeout(1800); await ev(() => TIME_SCALE = 1); continue; }
      const had = await ev(h => G.s.inv[h], o.herb);
      const ready = await ev(a => PATCHES.find(p => p.x === a.x && p.z === a.z).items.filter(i => i.wait <= 0).length, patch);
      await tap('#prompt', 'nút hái');
      ok(await ev(h => G.s.inv[h], o.herb) === had + ready, `hái ${o.herb}: một lần chạm phải được cả ${ready} lá`);
    }
    ok(await ev(() => G.s.stage === 'brew'), `đơn ${k}: không sang bước pha`);
    await act(-2.55, -8.62, 'quầy pha', /Pha /);
    ok(await ev(() => G.panel === 'brew' && BREW.on), `đơn ${k}: không mở bảng pha`);
    if (k === 0) await shot('p05-pha-nuoc');
    const bb = await ev(() => { const r = $('#t-brew').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    for (let n = 0; n < 3; n++) {
      await game.waitForFunction(() => BREW.x > BREW.lo + .06 && BREW.x < BREW.hi - .1 && BREW.dir > 0 || BREW.x < BREW.hi - .06 && BREW.x > BREW.lo + .1 && BREW.dir < 0, null, { polling: 'raf' });
      await page.touchscreen.tap(...bb);
    }
    await frames();
    ok(await ev(() => !G.panel && G.s.stage === 'deliver'), `đơn ${k}: chạm Pha đủ ba lần mà chưa xong`);
    const served = await ev(() => G.s.served);
    await act(o.door.x, o.door.z, `cửa nhà ${o.who}`, new RegExp(`Giao quà cho ${o.who}`));
    ok(await ev(n => G.s.served === n + 1, served), `đơn ${k}: giao không thành công`);
    if (k < 7) {
      ok(await ev(i => G.panel === 'page' && $('#pg-text').textContent === ORDERS[i].page, k), `đơn ${k}: giao xong không hiện trang sổ`);
      if (k === 0 || k === 6) await shot(`p05-trang-so-${k}`);
      await tap('#page .close', 'nút Cất vào sổ');
      ok(await ev(() => !G.panel), `đơn ${k}: chạm Cất vào sổ không đóng`);
    } else ok(await ev(() => !G.panel), 'đơn tự do mà vẫn hiện trang sổ');
  }
  for (let k = 0; k < orders.length; k++) await runOrder(k, orders[k]);
  ok(await ev(() => G.s.stage === 'festival'), 'giao đủ bảy đơn mà chưa mở đêm hội');
  await act(0, 0, 'đài phun nước', /Mở hộp đỏ/);
  await tap('#t-journal', 'mở sổ tay ngay sau khi đặt bộ đôi');
  await game.waitForTimeout(3200);
  await tap('#journal .close', 'đóng sổ tay');
  await game.waitForFunction(() => G.panel === 'finale', null, { timeout: 10000 }).catch(() => {});
  ok(await ev(() => G.panel === 'finale'), 'không hiện bảng kết thúc');
  await shot('p06-ket-thuc');
  await tap('#finale .close', 'nút đóng bảng kết thúc');
  await runOrder(9, await ev(() => ({ herb: cur().herb, house: cur().house, who: cur().who, door: HOUSES[cur().house].door })));

  section('Nhà: bày đồ, cất đồ, ngủ, ngồi');
  await act(0, 10.7, 'cửa nhà', /Vào nhà/);
  ok(await ev(() => G.zone === 'home'), 'không vào được nhà');
  await frames(5);
  await shot('p07-trong-nha');
  await ev(() => { const p = toWorld(0, 1); Object.assign(PLAYER, { x: p.x, z: p.z }); });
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
  for (const id of ids) {
    if (!await tap('#t-home', 'nút Bày đồ')) break;
    if (id === ids[0]) await shot('p08-danh-muc');
    if (!await tap(`#cat-grid button[data-id="${id}"]`, `món ${id}`)) { await tap('#catalog .close'); continue; }
    ok(await ev(id => PLACING.id === id && !G.panel, id), `chọn ${id} mà không vào chế độ đặt`);
    if (!ok(await aim(), `không tìm được chỗ đặt ${id}`)) { await tap('#t-cancel'); continue; }
    const n = await ev(() => PLACED.length);
    if (id === ids[0]) await shot('p09-dang-dat');
    await tap('#t-place', `nút Đặt (${id})`);
    ok(await ev(() => PLACED.length) === n + 1 && await ev(() => !PLACING.id), `đặt ${id} không thành công`);
    const direct = /Cất /.test(await prompt()); // trúng giường, ghế thì nút chính là Ngủ, Ngồi
    if (!direct) ok(await ev(() => !$('#t-cancel').hidden && $('#t-cancel').textContent === 'Cất đồ'), `đặt ${id} xong không hiện nút Cất`);
    await tap(direct ? '#prompt' : '#t-cancel', `nút Cất (${id})`);
    ok(await ev(() => PLACED.length) === n, `cất ${id} không thành công`);
  }
  console.log('  đã thử đặt và cất', ids.length, 'món');
  await tap('#t-home', 'nút Bày đồ');
  await tap('#cat-grid button[data-id="chair"]', 'món ghế');
  await aim();
  const r0 = await ev(() => PLACING.r);
  await tap('#t-rotate', 'nút Xoay');
  ok(await ev(r => PLACING.r !== r, r0), 'nút Xoay không xoay đồ');
  await tap('#t-cancel', 'nút Thôi');
  ok(await ev(() => !PLACING.id), 'nút Thôi không huỷ');
  const homeUses = await ev(() => USE.filter(u => u.zone === 'home').map(u => ({ x: u.x, z: u.z, label: u.label() })));
  const bed = homeUses.find(u => u.label && u.label.startsWith('Ngủ')), seat = homeUses.find(u => u.label === 'Ngồi');
  const t0 = await ev(() => G.s.time);
  await act(bed.x, bed.z, 'giường', /Ngủ một giấc/);
  ok(await ev(t => G.s.time !== t, t0), 'ngủ xong không đổi buổi');
  await act(seat.x, seat.z, 'ghế', /Ngồi/);
  ok(await ev(() => !!PLAYER.sit) && await prompt() === 'Đứng dậy', 'không ngồi được hoặc thiếu nút Đứng dậy');
  await tap('#prompt', 'nút Đứng dậy');
  ok(await ev(() => !PLAYER.sit), 'chạm Đứng dậy không đứng');
  const exit = homeUses.find(u => u.label === 'Ra ngoài');
  await act(exit.x, exit.z, 'cửa ra', /Ra ngoài/);
  ok(await ev(() => G.zone === 'town'), 'không ra ngoài được');

  section('Nông trại');
  const plots = await ev(() => PLOT_AT.map(([x, z]) => ({ x, z })));
  const herbs = await ev(() => Object.keys(HERBS));
  for (let i = 0; i < plots.length; i++) {
    await act(plots[i].x, plots[i].z, `luống ${i + 1}`, /Gieo/);
    if (!ok(await ev(() => G.panel === 'seeds'), `luống ${i + 1}: không mở bảng hạt giống`)) continue;
    if (i === 0) await shot('p10-chon-hat');
    await tap(`.seed[data-herb="${herbs[i % 7]}"]`, `hạt ${herbs[i % 7]}`);
    ok(await ev(a => !G.panel && G.s.plots[a[0]].h === a[1], [i, herbs[i % 7]]), `luống ${i + 1}: gieo không được`);
    await tap('#prompt', 'nút tưới');
    ok(await ev(i => G.s.plots[i].w, i), `luống ${i + 1}: tưới không được`);
  }
  await ev(() => TIME_SCALE = 20);
  await game.waitForFunction(() => G.s.plots.every(p => p.t >= GROW_SECONDS), null, { timeout: 30000 }).catch(() => {});
  await ev(() => TIME_SCALE = 1);
  for (let i = 0; i < plots.length; i++) {
    const herb = await ev(i => G.s.plots[i].h, i), had = await ev(h => G.s.inv[h], herb);
    await act(plots[i].x, plots[i].z, `thu hoạch luống ${i + 1}`, /Thu hoạch/);
    ok(await ev(a => G.s.inv[a[0]] === a[1] + 3, [herb, had]), `luống ${i + 1}: thu hoạch sai`);
  }
  await shot('p11-nong-trai');

  const layout = () => ev(() => {
    const boxes = ['#quest', '#top-right', '#race', '#minimap', '#prompt', '#acts button', '#pad'].flatMap(s => [...document.querySelectorAll(s)])
      .filter(e => e.offsetParent && !e.hidden).map(e => ({ n: e.id || e.textContent, r: e.getBoundingClientRect() }));
    const bad = [];
    for (let i = 0; i < boxes.length; i++) {
      const p = boxes[i].r;
      if (p.left < -1 || p.top < -1 || p.right > innerWidth + 1 || p.bottom > innerHeight + 1) bad.push(boxes[i].n + ' lòi ra ngoài');
      for (let j = i + 1; j < boxes.length; j++) {
        const q = boxes[j].r;
        if (p.left < q.right - 2 && q.left < p.right - 2 && p.top < q.bottom - 2 && q.top < p.bottom - 2) bad.push(`${boxes[i].n} đè ${boxes[j].n}`);
      }
    }
    return bad;
  });

  section('Nút Đi đến, Xe máy, Tự đi');
  await ev(() => G.teleport(0, 6.5, 0));
  await frames(5);
  let badNow = await layout();
  ok(!badNow.length, `ngoài phố: ${badNow}`);
  const places = await ev(() => PLACES().map(p => p[0]));
  for (let i = 0; i < places.length; i++) {
    await ev(() => G.teleport(0, 4, 0));
    if (!await tap('#t-places', 'nút Đi đến')) break;
    if (i === 0) await shot('p17-di-den');
    if (!await tap(`#place-list button:nth-child(${i + 1})`, `nơi ${places[i]}`)) { await tap('#places .close'); continue; }
    await idle();
    await frames(5);
    ok(await ev(() => !G.panel && G.zone === 'town' && !townBlocked(PLAYER.x, PLAYER.z)), `đi đến ${places[i]} bị kẹt`);
    if (places[i] !== 'Đài phun nước') ok(await prompt() !== '', `đi đến ${places[i]} mà chưa có nút để chạm`);
  }
  // rời ứng dụng khi đang giữ cần: phải tạm dừng và nhả cần
  await ev(() => G.teleport(0, 6.5, 0));
  await down(1, 674, 260); await slide(1, 674, 208);
  await ev(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  ok(await ev(() => G.panel === 'pause' && !stick.f && !stick.r), 'rời ứng dụng mà cần đi còn giữ hoặc không tạm dừng');
  await ev(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); G.closePanel(); });
  await up(1);
  await ev(() => G.teleport(0, 6.5, 0)); // ở (0, 4) đài phun chắn ngay trước đầu xe, chỉ còn chừng 0,8 m
  await tap('#t-ride', 'nút Xe máy');
  ok(await ev(() => PLAYER.ride && $('#t-ride').textContent === 'Xuống xe'), 'chạm Xe máy không lên xe');
  const from = await ev(() => [PLAYER.x, PLAYER.z]);
  await down(1, 674, 260); await slide(1, 674, 208); await game.waitForTimeout(300); await up(1);
  ok(await ev(a => Math.hypot(PLAYER.x - a[0], PLAYER.z - a[1]) > .8, from), 'đẩy cần mà xe không chạy');
  await shot('p18-xe-may');
  await tap('#t-ride', 'nút Xuống xe');
  ok(await ev(() => !PLAYER.ride), 'chạm Xuống xe không xuống');
  await ev(() => G.teleport(0, 6.5, 0));
  await tap('#t-auto', 'nút Tự đi');
  ok(await ev(() => NAV.auto), 'chạm Tự đi không đi');
  await ev(() => TIME_SCALE = 3);
  await game.waitForFunction(() => !NAV.auto, null, { timeout: 45000 }).catch(() => {});
  await ev(() => TIME_SCALE = 1);
  await frames();
  ok(await ev(() => { const t = questTarget(PLAYER.x, PLAYER.z); return !NAV.auto && Math.hypot(t.x - PLAYER.x, t.z - PLAYER.z) < 2.6; }), 'tự đi không tới đích');
  ok(await prompt() !== '', 'tự đi tới nơi mà không có nút để chạm');

  section('Cửa nào cũng mở được (chạm)');
  const rooms = await ev(() => Object.entries(ROOMS).map(([id, r]) => ({ id, name: r.name, x: r.door.x, z: r.door.z })));
  for (const r of rooms) {
    await ev(a => G.teleport(a.x, a.z, 0), r);
    await act(r.x, r.z, `cửa ${r.name}`, new RegExp(`Vào ${r.name}`));
    if (!ok(await ev(id => G.zone === 'visit' && VISIT.id === id && !blockedAt(PLAYER.x, PLAYER.z), r.id), `không vào được ${r.name}`)) continue;
    if (r.id === 'N1') await shot('p19-phong-tranh');
    const out = await ev(() => { const u = USE.find(u => u.zone === 'visit' && u.label() === 'Ra ngoài'); return { x: u.x, z: u.z }; });
    await act(out.x, out.z, `cửa ra ${r.name}`, /Ra ngoài/);
    ok(await ev(() => G.zone === 'town' && !townBlocked(PLAYER.x, PLAYER.z)), `${r.name}: ra ngoài bị kẹt`);
  }
  console.log('  đã vào', rooms.length, 'nơi');

  section('Câu cá bằng chạm');
  const catches = () => ev(() => Object.values(G.s.fish).reduce((a, b) => a + b, 0));
  await ev(() => G.teleport(-11, -36, 0)); // dải bờ giữa luống ngải cứu và mép nước
  ok(await ev(() => !townBlocked(PLAYER.x, PLAYER.z)), 'chỗ đứng câu trong bài thử nằm trong vật cản');
  await frames(); // chỗ thả câu bám theo người dọc bờ: chờ một khung hình rồi mới tìm
  await act(-11, -36.6, 'hồ câu cá', /Thả câu/);
  ok(await ev(() => FISH.state === 'wait'), 'chạm Thả câu không thả');
  await frames(20);
  ok(await ev(() => {
    const x = v => v.clone().project(camera).x;
    return FISH.rod.visible && Math.abs(x(FISH.bob.position) - x(new V3(PLAYER.x, .1, PLAYER.z))) > .08;
  }), 'phao khuất sau lưng nhân vật hoặc không thấy cần câu');
  for (const roll of [.6, .1]) {
    if (await ev(() => FISH.state === 'idle')) await tap('#prompt', 'thả câu lại');
    await ev(() => TIME_SCALE = 4);
    await game.waitForFunction(() => FISH.state === 'bite', null, { polling: 'raf', timeout: 30000 }).catch(() => {});
    await ev(() => TIME_SCALE = 1);
    const had = await catches();
    await ev(v => { window.realRandom = Math.random; Math.random = () => v; }, roll);
    await tap('#prompt', 'nút giật cần');
    await ev(() => Math.random = window.realRandom);
    ok(await catches() === had + 1, `giật cần (${roll}) mà không được gì`);
  }
  ok(await ev(() => G.panel === 'game'), 'vớt được lọ mà không hiện bảng');
  await shot('p20-vot-duoc-lo');
  await tap('#game .close', 'đóng bảng vớt lọ');

  section('Đua xe bằng cần');
  await ev(() => G.teleport(-7.8, 2, Math.PI / 2));
  await act(-9.6, 2, 'cổng đua', /Bắt đầu đua/);
  ok(await ev(() => RACE.on && PLAYER.ride), 'chạm không bắt đầu được cuộc đua');
  badNow = await layout();
  ok(!badNow.length, `đang đua: ${badNow}`);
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
    await down(1, 674, 260); await slide(1, 674, 208);
    const res = await ev(w => bot.follow(w, .45), way);
    await up(1);
    if (k === 1) await shot('p21-dang-dua');
    if (!ok(await ev(i => !RACE.on || RACE.i > i, i), `vòng ${i + 1} chạy tới mà không tính (${res})`)) break;
  }
  ok(await ev(() => !RACE.on && G.s.best.race > 0), 'chạy hết vòng mà không về đích');
  await ev(() => toggleRide(false));

  section('Trò chơi bằng chạm');
  const arcade = rooms.find(r => r.id === 'N2');
  await ev(a => G.teleport(a.x, a.z, 0), arcade);
  await act(arcade.x, arcade.z, 'cửa Nhà trò chơi', /Vào Nhà trò chơi/);
  const machine = async title => {
    const s = await ev(t => { const u = USE.find(u => u.zone === 'visit' && u.label() === `Chơi ${t}`); return u && { x: u.x, z: u.z }; }, title);
    if (ok(s, `không có máy ${title}`)) await act(s.x, s.z, `máy ${title}`, new RegExp(`Chơi ${title}`));
  };
  await machine('LẬT HÌNH');
  const pairs = await ev(() => {
    const seen = new Map();
    document.querySelectorAll('.tile').forEach((t, i) => seen.set(t.item.n, [...(seen.get(t.item.n) || []), i + 1]));
    return [...seen.values()];
  });
  for (const pair of pairs) for (const i of pair) await tap(`.tile:nth-child(${i})`, `ô hình ${i}`);
  ok(await ev(() => document.querySelectorAll('.tile.done').length === 12), 'chạm đủ 6 cặp mà không xong');
  await shot('p22-lat-hinh');
  await tap('#game .close', 'đóng lật hình');
  await machine('ĐOÁN TÊN');
  for (let i = 0; i < 8; i++) {
    await game.waitForFunction(i => $('#g-note').textContent.startsWith(`Câu ${i + 1}/8`), i, { timeout: 8000 });
    await game.waitForFunction(() => $('#g-body img').naturalWidth > 0, null, { timeout: 5000 }).catch(() => ok(false, 'câu đố thiếu ảnh'));
    if (i === 0) await shot('p23-doan-ten');
    await tap('.choice[data-right="1"]', `đáp án câu ${i + 1}`);
  }
  await game.waitForFunction(() => /Đúng 8\/8/.test($('#g-note').textContent), null, { timeout: 8000 }).catch(() => ok(false, 'đoán đủ 8 câu mà không ra điểm'));
  await tap('#game .close', 'đóng đoán tên');
  await machine('HỨNG LỌ');
  await game.waitForSelector('.catch .drop', { timeout: 8000 });
  const area = await ev(() => { const r = $('.catch').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  await down(1, area.x + area.w * .2, area.y + area.h - 30);
  ok(await ev(() => Math.abs(CATCH.x - .2) < .05), 'chạm không đặt được giỏ');
  await slide(1, area.x + area.w * .8, area.y + area.h - 60, 6);
  ok(await ev(() => Math.abs(CATCH.x - .8) < .05), 'kéo ngón tay mà giỏ không theo');
  await up(1);
  await shot('p24-hung-lo');
  await tap('#game .close', 'đóng hứng lọ'); // ngay sau cú vuốt nhanh
  ok(await ev(() => !G.panel), 'vuốt giỏ xong chạm Đóng không ăn');
  await machine('HỨNG LỌ');
  await game.waitForSelector('.catch .drop', { timeout: 8000 });
  const shut = await ev(() => { const r = $('#game .close').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await down(1, area.x + area.w * .2, area.y + area.h - 30); // một ngón còn giữ giỏ
  await down(2, shut.x, shut.y);
  await up(2);
  await frames(5);
  ok(await ev(() => !G.panel), 'đang giữ giỏ, ngón thứ hai bấm Đóng không ăn');
  await up(1);
  await machine('VÒNG QUAY');
  await tap('.spin', 'nút Quay');
  await game.waitForFunction(() => /Hôm nay bạn gặp/.test($('#g-note').textContent), null, { timeout: 10000 }).catch(() => ok(false, 'quay xong không ra sản phẩm'));
  await shot('p25-vong-quay');
  await tap('#game .close', 'đóng vòng quay');
  const exitArcade = await ev(() => { const u = USE.find(u => u.zone === 'visit' && u.label() === 'Ra ngoài'); return { x: u.x, z: u.z }; });
  await act(exitArcade.x, exitArcade.z, 'cửa ra Nhà trò chơi', /Ra ngoài/);

  section('Thu nhỏ bảng nhiệm vụ');
  const questH = () => ev(() => $('#quest').getBoundingClientRect().height);
  const fullH = await questH();
  await tap('#q-min', 'nút thu nhỏ nhiệm vụ');
  ok(await questH() < fullH && await ev(() => !$('#q-text').offsetHeight && $('#q-dist').offsetHeight > 0), 'bấm thu nhỏ mà bảng nhiệm vụ không gọn lại');
  await tap('#q-min', 'nút mở nhiệm vụ');
  ok(await questH() === fullH, 'bấm mở lại mà bảng nhiệm vụ không như cũ');

  section('Ngang thấp 667x300: không nút nào bị đè, lọ trò chuyện');
  await page.setViewportSize({ width: 667, height: 300 });
  await frames(10);
  for (const open of ['openGame("memory")', 'openGame("quiz")', 'openGame("wheel")', 'openPlaces()', 'G.openPanel("seeds")', 'G.openPanel("pause")']) {
    await ev(c => { G.closePanel(); eval(c); }, open);
    await game.waitForTimeout(700);
    const covered = await ev(() => [...document.getElementById(G.panel).querySelectorAll('button')].filter(b => b.getClientRects().length).filter(b => {
      const r = b.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.bottom - 4);
      return !(t === b || b.contains(t));
    }).map(b => b.id || b.textContent.trim().slice(0, 14) || b.className));
    ok(!covered.length, `${open}: nút bị đè: ${covered.slice(0, 4)}`);
  }
  await ev(() => { G.closePanel(); G.teleport(0, 6.5, 0); TIME_SCALE = 4; });
  ok(await ev(() => G.zone === 'town'), 'đoạn kiểm trò chuyện phải đứng ngoài phố');
  await game.waitForFunction(() => [...document.querySelectorAll('.bubble')].some(e => !e.hidden), null, { timeout: 60000 }).catch(() => ok(false, 'không thấy lọ nào trò chuyện'));
  ok(await ev(() => {
    const q = $('#quest').getBoundingClientRect();
    return [...document.querySelectorAll('.bubble')].filter(e => !e.hidden).every(e => { const r = e.getBoundingClientRect(); return r.right <= q.left || r.left >= q.right || r.top >= q.bottom || r.bottom <= q.top; });
  }), 'bong bóng thoại đè bảng nhiệm vụ');
  await ev(() => TIME_SCALE = 1);

  section('Bản đồ không giới hạn');
  // đẩy cần đi bộ thật qua chỗ trước đây có tường ranh giới
  const lane = await ev(() => {
    for (let z = -22; z > -48; z -= .5) {
      let x = -22;
      while (x > -34 && !townBlocked(x, z)) x -= .1;
      if (x <= -34) return z;
    }
    return null;
  });
  if (ok(lane !== null, 'không còn lối nào đi sang phía tây nông trại')) {
    await ev(z => { G.teleport(-22, z, Math.PI / 2); TIME_SCALE = 4; }, lane);
    await frames(5);
    const vw = page.viewportSize();
    await down(1, vw.width * .8, vw.height * .65);
    await slide(1, vw.width * .8, vw.height * .65 - 52);
    await game.waitForFunction(() => PLAYER.x < -30, null, { timeout: 60000 }).catch(() => {});
    await up(1);
    await ev(() => TIME_SCALE = 1);
    ok(await ev(() => PLAYER.x < -30), `đẩy cần mà vẫn bị chặn ở ranh cũ (x=${await ev(() => PLAYER.x.toFixed(1))})`);
  }
  for (const [x, z] of [[-60, 0], [0, 60], [80, -16], [0, -120], [300, -250], [-2000, 3000]]) {
    await ev(a => G.teleport(a[0], a[1], 0), [x, z]);
    await frames(6);
    const at = await ev(() => {
      const near = WILD.pool.flat().filter(t => Math.hypot(t.x - PLAYER.x, t.z - PLAYER.z) < 40);
      return {
        moved: Math.hypot(PLAYER.x, PLAYER.z), near: near.length, solid: near.every(t => townBlocked(t.x, t.z)),
        grass: Math.max(Math.abs(W.grass.position.x - PLAYER.x), Math.abs(W.grass.position.z - PLAYER.z)),
        room: ROOM.group.visible, shade: shadowZone.half,
      };
    });
    ok(at.moved > 55, `(${x},${z}): bị kéo về phố`);
    if (Math.hypot(x, z + 16) > 150) ok(at.near > 5, `(${x},${z}): ngoài đồng trống trơn, chỉ có ${at.near} cây`);
    ok(at.solid, `(${x},${z}): cây đi xuyên qua được`);
    ok(at.grass <= 25, `(${x},${z}): nền cỏ không đi theo (lệch ${at.grass.toFixed(0)} m)`);
    ok(!at.room, `(${x},${z}): phòng trong nhà lộ ra ngoài trời`);
    if (Math.abs(x) > 30 || z > 24 || z < -58) ok(at.shade === 30, `(${x},${z}): bóng đổ không đi theo`);
  }
  await shot('p26-ngoai-dong');
  await tap('#t-auto', 'ở xa: nút Tự đi');
  await game.waitForFunction(() => !G.fading && NAV.auto, null, { timeout: 30000 }).catch(() => {});
  ok(await ev(() => NAV.auto && Math.hypot(PLAYER.x, PLAYER.z + 16) < 40), 'ở xa bấm Tự đi mà không được đưa về');
  if (await ev(() => NAV.auto)) await tap('#t-auto', 'nút Dừng đi');
  await frames(6);
  ok(await ev(() => shadowZone.half === 44 && shadowZone.x === 0 && shadowZone.z === -16), 'về phố mà bóng đổ không trở lại');

  section('Cầm dọc điện thoại');
  await page.setViewportSize({ width: 390, height: 844 });
  await ev(() => G.teleport(0, 6.5, 0));
  await frames(20);
  await ev(() => bot.look(2.55, -7.6, 0, -.1));
  await frames(5);
  let bad = await layout();
  ok(!bad.length, `dọc: ${bad}`);
  await shot('p12-doc');
  await down(1, 290, 650); await slide(1, 290, 598); await game.waitForTimeout(200); await up(1);
  await tap('#t-journal', 'dọc: nút Sổ tay');
  await shot('p13-doc-so-tay');
  await tap('#journal .close', 'dọc: đóng sổ tay');
  await tap('#t-pause', 'dọc: nút Dừng');
  await tap('#pause .close', 'dọc: Chơi tiếp');
  await ev(() => { G.teleport(0, 6.5, 0); G.zone === 'town' && bot.look(0, 9.4, Math.PI, 0); });
  await act(0, 10.7, 'dọc: cửa nhà', /Vào nhà/);
  await frames(5);
  bad = await layout();
  ok(!bad.length, `dọc trong nhà: ${bad}`);
  await tap('#t-home', 'dọc: nút Bày đồ');
  await shot('p14-doc-danh-muc');
  await tap('#cat-grid button[data-id="chair"]', 'dọc: món ghế');
  await aim();
  bad = await layout();
  ok(!bad.length, `dọc đang đặt đồ: ${bad}`);
  await shot('p15-doc-dat-do');
  await tap('#t-cancel', 'dọc: nút Thôi');

  section('Màn hình nhỏ 667x375 và lưu tiến trình');
  await page.setViewportSize({ width: 667, height: 375 });
  await frames(10);
  bad = await layout();
  ok(!bad.length, `667x375: ${bad}`);
  await shot('p16-man-nho');
  const saved = await ev(() => ({ served: G.s.served, fish: JSON.stringify(G.s.fish), best: JSON.stringify(G.s.best) }));
  await tap('#t-pause', 'nút Dừng');
  await Promise.all([game.waitForNavigation({ timeout: 120000 }).catch(() => {}), tap('#to-title', 'nút về màn đầu')]).catch(() => {});
  await page.waitForTimeout(500);
  game = await (await page.waitForSelector('iframe')).contentFrame();
  await game.waitForSelector('#title:not([hidden])', { timeout: 180000 });
  await ev(installBot);
  await tap('#btn-continue', 'nút Chơi tiếp đã lưu');
  await frames(20);
  ok(await ev(s => G.s.served === s.served && JSON.stringify(G.s.fish) === s.fish && JSON.stringify(G.s.best) === s.best, saved), 'mở lại mà mất tiến trình');

  ok(!errors.length, `lỗi trên bảng điều khiển: ${errors.slice(0, 4).join(' | ')}`);
  console.log(`\n${passes} mục đạt, ${fails} mục hỏng`);
  await browser.close();
  server.close();
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
