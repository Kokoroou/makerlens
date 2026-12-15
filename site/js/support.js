// Support page (/support.html, /support/vi/): the "how to give" tabs, the VietQR code drawn
// for the chosen amount, copy buttons and the thank-you note. Nothing here is sent anywhere:
// the QR is built in the page (js/vendor/qrcode.js), the thank-you is shown on the word of the
// visitor ("I've sent it"), and no choice is stored or counted.
'use strict';

// VietQR (NAPAS, EMVCo merchant-presented QR): ID + 2-digit length + value, CRC-16/CCITT-FALSE last.
function emv(id, value) {
  var v = String(value);
  return id + (v.length < 10 ? '0' : '') + v.length + v;
}
function crc16(s) {
  var crc = 0xffff;
  for (var i = 0; i < s.length; i++) {
    crc ^= s.charCodeAt(i) << 8;
    for (var b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return ('000' + crc.toString(16).toUpperCase()).slice(-4);
}
// o: { bin, account, amount (VND, whole number, optional), note (ASCII, optional),
//      mcc, name, city (optional: copied from the bank's own QR, so a code without an amount is the bank's) }
// Always a static code (01 = 11): the amount and note fill the banking app's form, and the visitor
// can still change the amount there (a dynamic code, 12, lets apps lock it as a one-time bill).
function vietqr(o) {
  var amount = o.amount ? Math.round(o.amount) : 0;
  var s = emv('00', '01') + emv('01', '11') +
    emv('38', emv('00', 'A000000727') + emv('01', emv('00', o.bin) + emv('01', o.account)) + emv('02', 'QRIBFTTA')) +
    (o.mcc ? emv('52', o.mcc) : '') + emv('53', '704') + (amount ? emv('54', amount) : '') + emv('58', 'VN') +
    (o.name ? emv('59', o.name) : '') + (o.city ? emv('60', o.city) : '') +
    (o.note ? emv('62', emv('08', o.note)) : '');
  s += '6304';
  return s + crc16(s);
}

// QR modules as one SVG path (crisp at any size, white quiet zone of 4 modules).
function qrSVG(text) {
  var q = qrcode(0, 'M');
  q.addData(text, 'Byte');
  q.make();
  var n = q.getModuleCount(), size = n + 8, d = '';
  for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + (c + 4) + ' ' + (r + 4) + 'h1v1h-1z';
  return { n: size, path: d, q: q };
}

function initSupport(doc) {
  var root = doc.querySelector('[data-give]');
  if (!root) return;
  var lang = doc.documentElement.lang || 'en';
  var fmt = new Intl.NumberFormat(lang === 'vi' ? 'vi-VN' : 'en-US', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 });

  // Tabs: the panel named by the address (#international / #vietnam) or the page's default.
  var tabs = Array.prototype.slice.call(root.querySelectorAll('[role="tab"]'));
  var list = root.querySelector('[role="tablist"]');
  function select(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      doc.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
  }
  function fromHash() {
    var id = location.hash.slice(1);
    var t = tabs.filter(function (x) { return x.getAttribute('aria-controls') === id; })[0];
    return t || tabs.filter(function (x) { return x.hasAttribute('data-default'); })[0] || tabs[0];
  }
  if (list && tabs.length) {
    list.hidden = false;
    select(fromHash());
    if (tabs.indexOf(fromHash()) >= 0 && location.hash) root.scrollIntoView({ block: 'start' });
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () {
        select(t);
        history.replaceState(null, '', '#' + t.getAttribute('aria-controls'));
      });
      t.addEventListener('keydown', function (e) {
        var k = { ArrowRight: 1, ArrowLeft: -1, Home: -i, End: tabs.length - 1 - i }[e.key];
        if (k === undefined) return;
        e.preventDefault();
        var next = tabs[(i + k + tabs.length) % tabs.length];
        select(next, true);
        history.replaceState(null, '', '#' + next.getAttribute('aria-controls'));
      });
    });
    window.addEventListener('hashchange', function () { select(fromHash()); });
  }

  // The QR code for the chosen amount.
  var box = root.querySelector('[data-qr]');
  if (box && typeof qrcode === 'function') {
    var cfg = {};
    ['bin', 'account', 'note', 'mcc', 'name', 'city'].forEach(function (k) { cfg[k] = box.getAttribute('data-' + k) || ''; });
    var svg = box.querySelector('svg'), path = svg.querySelector('path');
    var other = root.querySelector('[data-other]');
    var save = root.querySelector('[data-save]');
    var current = null;
    function amount() {
      var picked = root.querySelector('input[name="amount"]:checked');
      if (!picked) return 0;
      if (picked.value !== 'other') return +picked.value;
      var v = +String(other.value).replace(/\D/g, '');
      return v >= 1000 ? v : 0;
    }
    function draw() {
      var a = amount();
      var picked = root.querySelector('input[name="amount"]:checked');
      other.closest('[data-other-row]').hidden = !(picked && picked.value === 'other');
      current = qrSVG(vietqr({ bin: cfg.bin, account: cfg.account, amount: a, note: cfg.note, mcc: cfg.mcc, name: cfg.name, city: cfg.city }));
      svg.setAttribute('viewBox', '0 0 ' + current.n + ' ' + current.n);
      path.setAttribute('d', current.path);
    }
    root.querySelectorAll('input[name="amount"]').forEach(function (r) { r.addEventListener('change', draw); });
    other.addEventListener('input', draw);
    var card = root.querySelector('[data-card]');
    if (card) card.hidden = false;
    draw();
    // Save the card as a PNG, logos included (a phone cannot scan its own screen: the banking
    // app opens the image instead). Everything drawn comes from this page: no request is made.
    if (save) save.hidden = false;
    if (save) save.addEventListener('click', function () {
      var W = 720, pad = 48, m = current.q.getModuleCount(), cell = Math.floor((W - 2 * pad) / (m + 8));
      var qrSize = cell * (m + 8), qx = (W - qrSize) / 2;
      var bank = card.querySelector('.qr-bank'), brands = card.querySelectorAll('.qr-brands img');
      var who = card.querySelector('.qr-who'), a = amount();
      var bankH = 56, bankW = bank.naturalWidth * bankH / bank.naturalHeight, brandH = 48;
      var H = pad + bankH + 24 + qrSize + 24 + brandH + 40 + 34 + 30 + (a ? 40 : 0) + pad;
      var cv = doc.createElement('canvas'); cv.width = W; cv.height = H;
      var g = cv.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
      var y = pad;
      g.drawImage(bank, (W - bankW) / 2, y, bankW, bankH); y += bankH + 24;
      g.fillStyle = '#000';
      for (var r = 0; r < m; r++) for (var c = 0; c < m; c++) if (current.q.isDark(r, c)) g.fillRect(qx + (c + 4) * cell, y + (r + 4) * cell, cell, cell);
      y += qrSize + 24;
      var widths = Array.prototype.map.call(brands, function (i) { return i.naturalWidth * brandH / i.naturalHeight; });
      var gap = 56, x = (W - widths.reduce(function (s, w) { return s + w; }, 0) - gap * (widths.length - 1)) / 2;
      Array.prototype.forEach.call(brands, function (i, k) { g.drawImage(i, x, y, widths[k], brandH); x += widths[k] + gap; });
      y += brandH + 40;
      g.textAlign = 'center'; g.fillStyle = '#0f172a';
      g.font = '700 30px sans-serif'; g.fillText(who.querySelector('b').textContent, W / 2, y + 26); y += 34;
      g.font = '400 26px sans-serif'; g.fillText(who.querySelector('span').textContent, W / 2, y + 26); y += 30;
      if (a) { g.font = '700 28px sans-serif'; g.fillStyle = '#15803d'; g.fillText(fmt.format(a), W / 2, y + 34); }
      cv.toBlob(function (blob) {
        var link = doc.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'makerlens-vietqr.png';
        doc.body.appendChild(link); link.click(); link.remove();
        setTimeout(function () { URL.revokeObjectURL(link.href); }, 1000);
      }, 'image/png');
    });
  }

  // Copy buttons: data-copy holds the text; the status line says it was copied.
  var status = root.querySelector('[data-status]');
  root.querySelectorAll('[data-copy]').forEach(function (b) {
    b.hidden = false;
    b.addEventListener('click', function () {
      var text = b.getAttribute('data-copy');
      var done = function () { status.textContent = b.getAttribute('data-done'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () {});
    });
  });

  // "I've sent it": a thank-you, on the visitor's word. Nothing is checked, sent or stored.
  root.querySelectorAll('[data-thanks]').forEach(function (b) {
    var note = doc.getElementById(b.getAttribute('aria-controls'));
    b.hidden = false;
    b.addEventListener('click', function () {
      note.hidden = false;
      b.setAttribute('aria-expanded', 'true');
      note.focus();
    });
  });
}

if (typeof document !== 'undefined') initSupport(document);
