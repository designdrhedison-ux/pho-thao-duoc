'use strict';
// Cảm ứng: kéo nửa phải để đi, vuốt nửa trái để nhìn, nút bấm thay phím.
document.body.classList.toggle('touch', TOUCH);
$('#title details').open = !TOUCH; // điện thoại: cốt truyện và bảng phím gấp lại cho thoáng màn đầu

const pad = $('#pad'), knob = $('#pad i'), REACH = 52;
let walk = null, turn = null; // ngón đang giữ cần đi, ngón đang xoay cảnh

function dropWalk() {
  walk = null;
  Object.assign(stick, { f: 0, r: 0, run: false });
  pad.removeAttribute('style');
  knob.removeAttribute('style');
}
canvas.addEventListener('pointerdown', e => {
  if (!TOUCH || !G.playing || G.panel) return;
  audioStart(); // điện thoại tự ngắt tiếng khi chuyển ứng dụng, chạm lại là kêu
  if (!walk && e.clientX >= innerWidth / 2) {
    walk = { id: e.pointerId, x: e.clientX, y: e.clientY };
    pad.style.left = walk.x + 'px';
    pad.style.top = walk.y + 'px';
  } else if (!turn) turn = { id: e.pointerId, x: e.clientX, y: e.clientY };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', e => {
  if (walk && e.pointerId === walk.id) {
    let x = (e.clientX - walk.x) / REACH, y = (e.clientY - walk.y) / REACH;
    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    Object.assign(stick, { f: -y, r: x, run: m > 1.5 });
    knob.style.transform = `translate(${x * REACH}px, ${y * REACH}px)`;
  } else if (turn && e.pointerId === turn.id) {
    if (G.playing && !G.panel) look((e.clientX - turn.x) * 2.4, (e.clientY - turn.y) * 2.4);
    Object.assign(turn, { x: e.clientX, y: e.clientY });
  }
});
function lift(e) {
  if (walk && e.pointerId === walk.id) dropWalk();
  if (turn && e.pointerId === turn.id) turn = null;
}
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, lift);
// rời ứng dụng giữa chừng (vuốt về màn hình chính, có cuộc gọi) thì có máy không báo nhấc ngón: nhả hết
document.addEventListener('visibilitychange', () => { if (document.hidden) { dropWalk(); turn = null; } });

// giữ lâu trên ảnh hay nút không được bật bảng "tải ảnh", "sao chép" của máy
addEventListener('contextmenu', e => { if (TOUCH) e.preventDefault(); });

// chặn cú bấm giả rơi xuống bảng vừa mở hoặc nút nằm dưới bảng vừa đóng
const noGhost = e => { if (e.cancelable) e.preventDefault(); };
// pointerup nhận cả ngón thứ hai (đang giữ cần đi vẫn bấm được), còn click thì không
const own = new WeakSet(); // nút đã được lo riêng, bộ bắt chung bên dưới bỏ qua
function tap(sel, fn) {
  own.add($(sel));
  $(sel).addEventListener('pointerup', () => { if (TOUCH && !G.fading) fn(); });
  $(sel).addEventListener('touchend', noGhost);
}

// Các nút còn lại (bảng, màn đầu) cũng bấm theo pointerup: ngay sau một cú vuốt nhanh, hoặc bằng ngón thứ hai,
// trình duyệt không phát "click" nên nút trơ ra.
const presses = new Map(); // ngón (pointerId) đang ấn nút nào
let panned = false, glide = 0; // danh sách vừa bị vuốt và còn đang trôi thì cú chạm chỉ là để dừng nó
addEventListener('scroll', () => { if (panned) glide = performance.now(); }, true);
addEventListener('pointercancel', e => { panned = true; presses.delete(e.pointerId); }, true);
addEventListener('pointerdown', e => {
  const stopping = performance.now() - glide < 120, b = e.target.closest('button,summary');
  panned = false;
  if (TOUCH && e.pointerType === 'touch' && b && !own.has(b)) presses.set(e.pointerId, { b, x: e.clientX, y: e.clientY, stopping });
}, true);
addEventListener('pointerup', e => {
  const p = presses.get(e.pointerId);
  if (!p) return;
  presses.delete(e.pointerId);
  e.target.addEventListener('touchend', noGhost, { once: true }); // chặn "click" thật đến sau, kẻo bấm hai lần
  if (!p.stopping && p.b.getClientRects().length && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 15) p.b.click();
}, true);
tap('#prompt', () => {
  if (PLAYER.sit || currentUse()) use();
  else if (G.zone === 'home') removeAimed();
});
tap('#t-journal', openJournal);
tap('#t-places', openPlaces);
tap('#t-ride', () => toggleRide());
tap('#t-auto', toggleAuto);
tap('#t-pause', () => G.openPanel('pause'));
tap('#t-home', openCatalog);
tap('#t-rotate', rotatePlacing);
tap('#t-cancel', () => PLACING.id ? cancelPlacing() : removeAimed());
tap('#t-place', confirmPlacing);
own.add($('#t-brew'));
$('#t-brew').addEventListener('pointerdown', pressBrew); // canh vạch: tính ngay lúc chạm
$('#t-brew').addEventListener('touchend', noGhost);

function touchTick() {
  const free = !G.panel && !G.fading, placing = free && !!PLACING.id;
  $('#t-home').hidden = !free || placing || G.zone !== 'home';
  // đứng sát giường, ghế thì nút chính là Ngủ, Ngồi: cất món đang nhắm bằng nút phụ
  const store = free && !placing && G.zone === 'home' && !!currentUse() && !!aimedItem();
  $('#t-place').hidden = !placing;
  $('#t-cancel').hidden = !placing && !store;
  $('#t-cancel').textContent = store ? 'Cất đồ' : 'Thôi';
  $('#t-rotate').hidden = !placing || CATALOG[PLACING.id].mount === 'wall';
  $('#t-ride').hidden = !free || G.zone !== 'town';
  $('#t-ride').textContent = PLAYER.ride ? 'Xuống xe' : 'Xe máy';
  $('#t-auto').hidden = !free || placing;
}
