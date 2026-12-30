/* ตัวเกม: เดสก์ท็อปจำลอง บทสนทนา เสียง และการคิดคะแนน */
(function () {
  const $ = s => document.querySelector(s);
  let CASES = [];
  const APP = { chat: 'ข้อความ', mail: 'อีเมล', call: 'โทรศัพท์' };
  const PICK = { chat: 'เลือกแชททางซ้ายเพื่อเปิดอ่าน', mail: 'เลือกอีเมลทางซ้ายเพื่อเปิดอ่าน', call: 'ดูสายล่าสุดและเบอร์ที่จดไว้ได้ทางซ้าย' };
  const ICON = {
    chat: '<path d="M4 5h16v11H10l-5 4v-4H4z"/>',
    mail: '<path d="M3 6h18v12H3zM3 7l9 7 9-7"/>',
    call: '<path d="M6 3l4 1 1 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 1 1 4c-1 2-3 3-5 2.700C9 19.500 4.500 15 3.300 8 3 6 4 4 6 3z"/>',
    in: '<path d="M18 6L7 17M7 9v8h8"/>',
    out: '<path d="M6 18L17 7M9 7h8v8"/>',
    miss: '<path d="M4 7l8 8 8-8M4 7v5M4 7h5"/>',
    report: '<path d="M5 20V11M12 20V4M19 20v-6"/>'
  };
  const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const baht = n => n.toLocaleString('th-TH') + ' บาท';
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const shuffle = window.shuffle;

  let results = [], sound = true;

  /* ---------- เสียง ---------- */
  let ac = null, ringTimer = 0;
  function tone(freqs, at, dur, vol = 0.06, type = 'sine') {
    if (!sound || !ac) return;
    freqs.forEach(f => {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
      o.type = type; o.frequency.value = f; o.connect(g); g.connect(ac.destination);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.015);
      g.gain.setValueAtTime(vol, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.start(t); o.stop(t + dur + 0.02);
    });
  }
  const sfx = {
    login() { [392, 523, 659].forEach((f, i) => tone([f], i * 0.12, 0.4, 0.05)); },
    notify() { tone([880], 0, 0.16); tone([1175], 0.13, 0.3); },
    pop() { tone([620], 0, 0.09, 0.04); },
    good() { tone([523], 0, 0.18, 0.05); tone([784], 0.14, 0.35, 0.05); },
    bad() { tone([233], 0, 0.25, 0.07, 'triangle'); tone([185], 0.2, 0.45, 0.07, 'triangle'); },
    hang() { [0, 0.3, 0.6].forEach(t => tone([425], t, 0.2, 0.04)); },
    ring() { stopRing(); const r = () => { for (let i = 0; i < 6; i++) { tone([659], i * 0.14, 0.09, 0.05); tone([784], i * 0.14 + 0.07, 0.09, 0.05); } }; r(); ringTimer = setInterval(r, 2200); }
  };
  function stopRing() { clearInterval(ringTimer); ringTimer = 0; }

  const voice = new Audio(); voice.preload = 'auto';
  let stopVoice = () => {};
  // เล่นไฟล์เสียง ถ้าเล่นไม่ได้ใช้เสียงไทยของเบราว์เซอร์ ถ้าไม่มีอีกก็รอตามความยาวข้อความ
  function speak(file, text) {
    stopVoice();
    return new Promise(res => {
      let over = false, timer = 0;
      const end = () => { if (over) return; over = true; clearTimeout(timer); voice.onended = voice.onerror = null; voice.pause(); if (window.speechSynthesis) speechSynthesis.cancel(); res(); };
      stopVoice = end;
      const fallback = () => {
        if (over) return;
        const v = window.speechSynthesis && speechSynthesis.getVoices().find(v => /^th/i.test(v.lang));
        timer = setTimeout(end, v && sound ? 30000 : 1500 + text.length * 45);
        if (v && sound) { const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = 'th-TH'; u.onend = u.onerror = end; speechSynthesis.speak(u); }
      };
      voice.onended = end; voice.onerror = fallback; voice.muted = !sound; voice.src = file;
      const p = voice.play(); if (p) p.catch(() => { if (!over && !voice.error) fallback(); });
    });
  }

  /* ---------- เดสก์ท็อป ---------- */
  function clock() {
    const d = new Date();
    document.querySelectorAll('.js-time').forEach(e => e.textContent = hhmm(d));
    document.querySelectorAll('.js-date').forEach(e => e.textContent = d.toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long' }));
  }
  function setupDesktop() {
    const c = $('#wall'); c.width = 1920; c.height = 1080; drawWallpaper(c.getContext('2d'), 1920, 1080);
    clock(); setInterval(clock, 10000);
    ['chat', 'mail', 'call'].forEach(k => {
      const s = el('button', 'app'); s.dataset.app = k; s.title = APP[k]; s.innerHTML = icon(k) + '<em></em>'; s.onclick = () => openApp(k); $('#apps').append(s);
      const h = el('button', 'home-app'); h.dataset.app = k; h.innerHTML = `<span class="hi">${icon(k)}<em></em></span>`; h.append(el('span', 'hl', APP[k])); h.onclick = () => openApp(k); $('#home').append(h);
    });
    $('#btn-back').onclick = () => { if (line) show(line.c.channel, line.c); else if (reportEl) showReport(); };
    $('#btn-notes').onclick = () => $('#notes').classList.toggle('open');
    $('#notes').onclick = () => $('#notes').classList.remove('open');
    $('#btn-sound').onclick = e => {
      sound = !sound; voice.muted = !sound; if (!sound && window.speechSynthesis) speechSynthesis.cancel();
      e.target.textContent = 'เสียง: ' + (sound ? 'เปิด' : 'ปิด'); e.target.setAttribute('aria-pressed', sound);
    };
    $('#login').onclick = () => {
      try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (e) { /* ไม่มีเสียงก็เล่นได้ */ }
      sfx.login(); $('#lock').classList.add('gone'); $('#desktop').hidden = false;
      setTimeout(() => { $('#lock').hidden = true; }, 500); startGame();
    };
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && view && !ringing) return view.item ? show(view.app) : goHome();
      if (!/^[1-4]$/.test(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
      const b = document.querySelectorAll('.dock .choice')[+e.key - 1]; if (b) b.click();
    });
  }

  function showNotes() {
    $('#notes').innerHTML = '';
    shuffle([...new Set(CASES.map(c => c.note).filter(Boolean))]).forEach(k => { const n = PLAYER_NOTES[k], d = el('div', 'note'); d.append(el('b', '', n.h), el('p', '', n.t)); $('#notes').append(d); });
  }

  /* ---------- เหตุการณ์ทยอยเข้ามา ผู้เล่นเลือกเปิดเอง ----------
   * เรื่องหนึ่งเรื่อง (c): at = เวลาที่เข้ามา, missed = สายที่ไม่ได้รับ, st = บทสนทนาที่เปิดแล้ว, res = ผลหลังเฉลย
   */
  let queue = [], view = null, line = null, ringing = null, reportEl = null, tab = 'recent', timer = 0, toastTimer = 0;
  const hhmm = d => d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
  const waiting = () => CASES.filter(c => c.at && !c.res);
  const busy = () => !!(line || ringing || (view && (view.app === 'report' || (view.item && !view.item.old))));

  function startGame() {
    CASES.forEach(c => { if (c.st) c.st.dead = true; });
    stopVoice(); stopRing(); clearTimeout(toastTimer); $('#toast').hidden = true;
    CASES = drawRound(); queue = CASES.slice(); results = []; line = ringing = reportEl = null; tab = 'recent';
    showNotes(); goHome();
  }

  function schedule(ms = 1300) { clearTimeout(timer); timer = setTimeout(deliver, ms); }
  // ให้มีเรื่องรออยู่ไม่เกินสองเรื่อง และไม่แทรกระหว่างที่ผู้เล่นกำลังคุย
  function deliver() {
    if (busy()) return;
    if (results.length === CASES.length) { if (!reportEl) showReport(); return; }
    const open = waiting().filter(c => !c.missed || c.st);
    if (queue.length && open.length < 2) {
      const c = queue.shift();
      if (c.channel === 'call') return incoming(c, false);
      c.at = hhmm(new Date()); notify(c); refresh(); return schedule(1800);
    }
    // เหลือแต่สายที่ไม่ได้รับ เขาจะโทรมาอีกครั้ง เกมจึงไม่ค้าง
    if (!queue.length && !open.length) { const c = waiting()[0]; if (c) incoming(c, true); }
  }

  function notify(c) {
    const t = $('#toast'); t.className = 'toast k-' + c.channel; t.innerHTML = '';
    const b = el('button', 'toast-b');
    b.innerHTML = `<span class="ic">${icon(c.channel)}</span>`;
    const m = el('span', 'tx');
    m.append(el('small', '', APP[c.channel]), el('b', '', c.from), el('span', '', preview(c))); b.append(m, el('span', 'open', 'เปิดอ่าน'));
    b.onclick = () => show(c.channel, c);
    t.append(b); t.hidden = false; sfx.notify();
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { if (!ringing) t.hidden = true; }, 8000);
  }

  function incoming(c, again) {
    ringing = c; clearTimeout(toastTimer);
    const t = $('#toast'); t.className = 'ringing'; t.innerHTML = '';
    const p = el('div', 'pulse'); p.innerHTML = icon('call');
    t.append(p, el('small', '', again ? 'โทรเข้ามาอีกครั้ง ลองรับดู' : 'สายเรียกเข้า'), el('b', '', c.from), el('span', '', c.sub));
    const row = el('div', 'row'), yes = el('button', 'btn ok', 'รับสาย');
    const stop = () => { stopRing(); ringing = null; t.hidden = true; c.at = hhmm(new Date()); };
    yes.onclick = () => { stop(); c.missed = false; show('call', c, true); };
    if (!again) {
      const no = el('button', 'btn no', 'ไม่รับ');
      no.onclick = () => { stop(); c.missed = true; refresh(); schedule(2200); };
      row.append(no);
    }
    row.append(yes); t.append(row); t.hidden = false; sfx.ring();
  }

  /* ---------- หน้าต่างแอป: รายการอยู่ซ้าย บทสนทนาอยู่ขวา ---------- */
  function preview(c) {
    if (c.old) return c.channel === 'mail' ? c.subject : c.history[c.history.length - 1].t;
    return c.channel === 'mail' ? c.subject : (c.st && c.st.last) || c.nodes[c.start].msgs[0].t;
  }
  const items = k => CASES.filter(c => c.channel === k && c.at).reverse()
    .concat(OLD_ITEMS.filter(o => o.channel === k && !CASES.some(c => c.id === o.unless)).map(o => { o.old = true; return o; }));

  function openApp(k) {
    // กดแอปขณะมีสายค้างอยู่ พากลับไปที่สายก่อน
    if (k === 'call' && line && !(view && view.item === line.c)) return show('call', line.c);
    show(k);
  }
  function goHome() { view = null; render(); schedule(); }

  function show(app, item, live) {
    view = { app, item: item || null };
    if (!ringing) { clearTimeout(toastTimer); $('#toast').hidden = true; }
    const fresh = item && !item.old && !item.st && (app !== 'call' || live);
    if (fresh) begin(item);
    render();
    if (fresh) go(item.st, item.start);
    schedule();
  }

  function render() {
    const w = $('#win'); w.innerHTML = '';
    const it = view && view.item, st = it && it.st;
    $('#desktop').classList.toggle('wide', !!view && (view.app === 'report' || !!(it && it.res)));
    w.hidden = !view;
    if (view) {
      const rep = view.app === 'report';
      w.className = 'k-' + view.app + (it ? ' has-item' : '') + (it && it.res ? ' revealed' : '');
      const bar = el('header', 'bar'); bar.innerHTML = icon(view.app); bar.append(el('span', 'bt', rep ? 'ผลของคุณ' : APP[view.app]));
      if (it) { const b = el('button', 'bb back', 'กลับไปที่รายการ'); b.onclick = () => show(view.app); bar.append(b); }
      const x = el('button', 'bb x', 'ปิด'); x.setAttribute('aria-label', 'ปิดหน้าต่าง'); x.onclick = goHome; bar.append(x);
      w.append(bar);
      if (rep) w.append(reportEl);
      else {
        const p = el('div', 'panes'), side = el('div', 'side'); side.id = 'side';
        p.append(side, st ? st.body : it ? (it.old ? oldBody(it) : missedBody(it)) : el('div', 'body none', PICK[view.app])); w.append(p);
        if (st) { st.log.scrollTop = it.res || (it.channel === 'mail' && !st.picks.length) ? 0 : 1e6; }
      }
    }
    refresh();
  }

  // วาดเฉพาะรายการ ป้ายตัวเลข และแถบงาน ไม่แตะบทสนทนาที่เปิดอยู่
  function refresh() {
    ['chat', 'mail', 'call'].forEach(k => {
      const n = waiting().filter(c => c.channel === k).length;
      document.querySelectorAll(`[data-app=${k}]`).forEach(b => {
        b.querySelector('em').textContent = n || ''; b.classList.toggle('badge', n > 0); b.classList.toggle('on', !!view && view.app === k);
        b.setAttribute('aria-label', APP[k] + (n ? ` มี ${n} เรื่องรออยู่` : ''));
      });
    });
    const done = results.length;
    $('#prog').style.setProperty('--p', done / CASES.length); $('#prog-t').textContent = done === CASES.length ? 'ครบแล้ว' : `ผ่านแล้ว ${done} จาก ${CASES.length}`;
    const away = line && !(view && view.item === line.c), rep = !line && reportEl && !(view && view.app === 'report');
    $('#btn-back').hidden = !away && !rep; $('#btn-back').textContent = away ? 'กำลังคุยสาย กลับไปที่สาย' : 'กลับไปดูผล';
    $('.progress').hidden = !!(away || rep);
    const n = waiting().length;
    $('#idle').textContent = view || reportEl ? '' : n ? `มี ${n} เรื่องรอคุณอยู่ กดไอคอนเพื่อเปิดดู` : done === CASES.length ? '' : 'รอสักครู่ เดี๋ยวจะมีคนติดต่อมา';

    const side = $('#side'); if (!side) return;
    const key = document.activeElement && document.activeElement.dataset.k; side.innerHTML = '';
    if (view.app === 'call') {
      const tb = el('div', 'tabs');
      [['recent', 'สายล่าสุด'], ['book', 'เบอร์ที่จดไว้']].forEach(([k, t]) => { const b = el('button', tab === k ? 'on' : '', t); b.dataset.k = 'tab-' + k; b.setAttribute('aria-pressed', tab === k); b.onclick = () => { tab = k; refresh(); }; tb.append(b); });
      side.append(tb);
    }
    const ul = el('ul', 'rows'); side.append(ul);
    if (view.app === 'call' && tab === 'book') {
      side.insertBefore(el('p', 'tip', 'ใช้เทียบกับเบอร์ที่โทรเข้ามา'), ul);
      CONTACTS.forEach(c => { const li = el('li', 'rowx'), x = el('span', 'rx'); x.append(el('b', '', c.from), el('span', 'num', c.no)); li.append(avatar(c), x); ul.append(li); });
    } else items(view.app).forEach((c, i) => ul.append(row(c, i)));
    if (key) { const b = side.querySelector(`[data-k="${key}"]`); if (b) b.focus({ preventScroll: true }); }
  }

  function row(c) {
    const isNew = !c.old && !c.res && !c.st, li = el('li'), b = el('button', 'rowx' + (isNew ? ' new' : '') + (view.item === c ? ' sel' : ''));
    b.dataset.k = (c.id || c.from + c.when);
    const x = el('span', 'rx'), top = el('span', 'rt'); top.append(el('b', '', c.from), el('small', '', c.old ? c.when : c.at));
    const sub = el('span', 'rp' + (c.missed ? ' miss' : ''), c.channel === 'call' ? (c.missed ? 'สายที่ไม่ได้รับ' : c.old ? `${c.sub} · ${c.dur}` : line && line.c === c ? 'กำลังคุยสาย' : 'สายเข้า') : preview(c));
    x.append(top, sub);
    if (c.channel === 'mail') x.append(el('span', 'rs', c.mail.paras[1].t));
    if (c.res) x.append(el('span', 'tag ' + (c.scam ? 'bad' : 'good'), c.scam ? 'มิจฉาชีพ' : 'ของจริง'));
    else if (c.st && !(line && line.c === c)) x.append(el('span', 'tag mid', c.st.typing ? 'กำลังพิมพ์' : 'รอคุณตอบ'));
    let lead = avatar(c);
    if (c.channel === 'call') { const d = c.missed ? 'miss' : c.old ? 'out' : 'in'; lead = el('span', 'dir ' + d); lead.innerHTML = icon(d); }
    b.append(lead, x); if (isNew) b.append(el('i', 'dot'));
    b.onclick = () => show(c.channel, c); li.append(b); return li;
  }

  function oldBody(c) {
    const b = el('div', 'body'), m = el('div', 'main'), log = el('div', 'log');
    if (c.channel === 'chat') { m.append(head(c)); c.history.forEach(h => log.append(h.day ? el('div', 'day', h.day) : bubble(h.t, h.me, 0))); }
    else if (c.channel === 'mail') log.append(mailView(c));
    else return numberBody(c, [c.sub, c.when, c.dur].join(' · '));
    m.append(log, el('p', 'oldnote', 'ของเก่าในเครื่อง อ่านได้อย่างเดียว ใช้เทียบกับเรื่องใหม่ได้')); b.append(m); return b;
  }
  function numberBody(c, text, btn) {
    const b = el('div', 'body number'), d = el('div', 'nb'), a = el('span', 'av big-av'); a.innerHTML = icon('call'); a.style.background = c.color || '#5b5f6b';
    d.append(a, el('b', 'num', c.from), el('span', '', text)); if (btn) d.append(btn); b.append(d); return b;
  }
  function missedBody(c) {
    const b = el('button', 'btn ok', 'โทรกลับ'); b.disabled = !!line; b.onclick = () => { c.missed = false; c.back = true; show('call', c, true); };
    return numberBody(c, `สายที่ไม่ได้รับ ${c.at} · ${c.sub}`, b);
  }

  function begin(c) {
    const st = c.st = { c, risk: 0, loss: 0, picks: [], dead: false };
    if (c.channel === 'call') line = st;
    const body = el('div', 'body'), main = el('div', 'main');
    st.log = el('div', 'log'); st.log.setAttribute('aria-live', 'polite'); st.dock = el('div', 'dock');
    if (c.channel === 'chat') main.append(head(c));
    if (c.channel === 'call') main.append(callHead(st));
    main.append(st.log, st.dock); body.append(main); st.body = body;
    if (c.channel === 'mail') st.log.append(mailView(c));
    if (c.back) st.log.append(el('div', 'day', 'คุณโทรกลับไปที่เบอร์นี้'));
    (c.history || []).forEach(h => st.log.append(h.day ? el('div', 'day', h.day) : bubble(h.t, h.me, 0)));
  }

  function avatar(c) { const a = el('span', 'av', c.channel === 'call' ? '?' : c.from[0].match(/[เแโใไ]/) ? c.from[1] : c.from[0]); a.style.background = c.color; return a; }
  function head(c) {
    const h = el('div', 'who'), t = el('div'); t.append(el('b', '', c.from), el('small', '', c.sub)); h.append(avatar(c), t); return h;
  }
  function callHead(st) {
    const c = st.c;
    const h = el('div', 'callhead'), t = el('div', 'ct');
    const num = el('b', '', c.from); mark(num, c.fromFlag); st.speaker = el('small', '', c.sub);
    t.append(num, st.speaker);
    const wave = el('div', 'wave'); for (let i = 0; i < 9; i++) wave.append(el('i')); st.wave = wave;
    const tm = el('time', '', '0:00'), t0 = Date.now();
    const iv = setInterval(() => { if (st.dead || st.ended) return clearInterval(iv); const s = (Date.now() - t0) / 1000 | 0; tm.textContent = (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); }, 500);
    h.append(avatar(c), t, wave, tm); return h;
  }
  function mark(node, f) { if (f) node.dataset.f = f; return node; }
  function bubble(t, me, f) { const r = el('div', 'msg' + (me ? ' me' : '')); r.append(mark(el('p', '', t), f)); return r; }

  // ภาพ QR ตัวอย่าง วาดสุ่มจากสูตรตายตัว สแกนไม่ได้จริง
  const QR = (() => {
    const N = 25; let p = '', s = 7;
    const eye = (x, y) => [[0, 0], [N - 7, 0], [0, N - 7]].some(([a, b]) => x >= a - 1 && x < a + 8 && y >= b - 1 && y < b + 8);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { s = (s * 1103 + 12345) % 65536; if (!eye(x, y) && s % 97 < 47 && !(y > 9 && y < 15 && x > 4 && x < 20)) p += `M${x} ${y}h1v1h-1z`; }
    [[0, 0], [N - 7, 0], [0, N - 7]].forEach(([a, b]) => { p += `M${a} ${b}h7v7h-7zM${a + 1} ${b + 1}v5h5v-5zM${a + 2} ${b + 2}h3v3h-3z`; });
    return `<svg class="qrs" viewBox="-2 -2 29 29" role="img" aria-label="ภาพ QR Code"><path d="${p}"/><text x="12.5" y="13.8" text-anchor="middle">ภาพตัวอย่าง</text></svg>`;
  })();
  function mailView(c) {
    const m = el('article', 'mail'); m.append(el('h2', '', c.subject));
    const f = el('button', 'from'), t = el('span', 'ft'), addr = mark(el('span', 'addr', c.address), c.fromFlag);
    t.append(el('b', '', c.from), addr, el('span', 'hint', 'ดูที่อยู่ผู้ส่ง')); f.append(avatar(c), t);
    f.onclick = () => f.classList.toggle('open'); f.setAttribute('aria-label', 'ดูที่อยู่ผู้ส่งของ ' + c.from); m.append(f);
    c.mail.paras.forEach(p => m.append(mark(el('p', '', p.t), p.f)));
    if (c.mail.qr) { const q = el('figure', 'qr'); q.innerHTML = QR; q.append(el('figcaption', '', c.mail.qr)); m.append(q); }
    if (!c.mail.link) { m.append(el('footer', '', c.mail.foot)); return m; }
    const l = c.mail.link, box = el('div', 'linkbox'), a = el('button', 'fake', l.t), u = el('span', 'url');
    u.append(el('small', '', 'ปลายทางจริงของลิงก์'), mark(el('code', '', l.url), l.f));
    a.onclick = () => { box.classList.toggle('open'); u.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }; box.append(a, el('span', 'hint', 'ชี้หรือแตะที่ลิงก์ เพื่อดูว่าจะพาไปที่ไหน'), u); m.append(box, el('footer', '', c.mail.foot));
    return m;
  }

  function webView(d) {
    const b = el('div', 'web'), u = el('div', 'webbar'); u.append(el('code', '', d.url)); b.append(u);
    const p = el('div', 'page'); p.append(el('b', '', d.title), mark(el('p', '', d.text), d.f));
    // เป็นภาพช่องกรอกเท่านั้น พิมพ์ไม่ได้ จึงไม่มีทางรับข้อมูลจริงของผู้เล่น
    d.fields.forEach(x => p.append(el('span', 'field', x)));
    b.append(p); return b;
  }

  const scrollEnd = st => st.log.scrollTo({ top: st.log.scrollHeight, behavior: 'smooth' });
  const seen = st => !!view && view.item === st.c;
  // เปิดเรื่องอื่นอยู่ ให้รู้ว่ามีข้อความตอบกลับมา
  const popIf = st => { if (seen(st)) sfx.pop(); };

  async function go(st, id) {
    const c = st.c, n = c.nodes[id]; st.dock.innerHTML = ''; st.typing = c.channel === 'chat'; refresh();
    if (n.web) { st.log.append(webView(n.web)); scrollEnd(st); await wait(500); }
    for (const m of n.msgs) {
      if (st.dead) return;
      if (m.sys) { await wait(500); st.log.append(mark(el('div', 'sys', m.t || m.sys), m.f)); scrollEnd(st); popIf(st); continue; }
      if (c.channel === 'chat') {
        const d = el('div', 'msg typing'); d.innerHTML = '<p><i></i><i></i><i></i></p>'; st.log.append(d); scrollEnd(st);
        await wait(650 + Math.min(1100, m.t.length * 14)); d.remove(); if (st.dead) return;
        st.log.append(bubble(m.t, 0, m.f)); st.last = m.t; popIf(st); scrollEnd(st); await wait(250);
      } else {
        const v = c.voices[m.by]; st.speaker.textContent = v.name;
        const r = bubble(m.t, 0, m.f); r.prepend(el('small', '', v.name)); st.log.append(r); scrollEnd(st);
        const file = `audio/${c.id}-${id}.mp3`;
        const skip = el('button', 'btn ghost', 'ข้ามเสียง ไปตอบเลย'); skip.onclick = () => stopVoice(); st.dock.append(skip);
        st.wave.classList.add('on'); await speak(file, m.t); st.wave.classList.remove('on');
        if (st.dead) return; st.dock.innerHTML = ''; st.replay = { file, t: m.t };
      }
    }
    if (st.dead) return;
    st.typing = false; choices(st, n); refresh();
  }

  function choices(st, n) {
    const d = st.dock; d.innerHTML = '';
    const top = el('div', 'dt'); top.append(el('span', '', { call: 'คุณจะพูดหรือทำอะไร', chat: 'คุณจะตอบหรือทำอะไร', mail: 'คุณจะทำอย่างไรกับอีเมลนี้' }[st.c.channel]));
    if (st.c.channel === 'call') {
      const r = el('button', 'link', 'ฟังอีกครั้ง');
      r.onclick = async () => { st.wave.classList.add('on'); await speak(st.replay.file, st.replay.t); st.wave.classList.remove('on'); }; top.append(r);
    }
    d.append(top);
    shuffle(n.choices).forEach(ch => {
      const b = el('button', 'choice', ch.act || ch.say); // ไม่ติดป้ายแยกคำพูดกับการกระทำ เพราะจะบอกใบ้คำตอบ
      b.onclick = () => pick(st, ch); d.append(b);
    });
    // อีเมลเพิ่งเปิด ให้เห็นหัวเรื่องและผู้ส่งก่อน
    if (st.c.channel !== 'mail' || st.picks.length) scrollEnd(st);
  }

  async function pick(st, ch) {
    if (st.c.channel === 'call') stopVoice();
    if (ch.say) st.last = 'คุณ: ' + ch.say;
    st.risk = Math.max(st.risk, ch.risk); st.loss += ch.loss || 0; st.picks.push(ch.act || ch.say);
    st.log.append(ch.act ? el('div', 'sys mine', 'คุณเลือก: ' + ch.act) : bubble(ch.say, 1, 0));
    st.dock.innerHTML = ''; scrollEnd(st); sfx.pop();
    const hang = st.c.channel === 'call' && (ch.to === 'end' || /^วางสาย/.test(ch.act || ''));
    if (hang) { sfx.hang(); if (ch.to === 'end') st.ended = true; }
    if (ch.to === 'end' && line === st) { st.ended = true; line = null; refresh(); }
    await wait(hang ? 1000 : 600); if (st.dead) return;
    ch.to === 'end' ? verdict(st) : go(st, ch.to);
  }

  function verdict(st) {
    const d = st.dock; d.innerHTML = ''; d.classList.add('ask');
    d.append(el('h3', '', 'คุณคิดว่าเรื่องนี้เป็นของจริงหรือหลอก'));
    const row = el('div', 'vr');
    [['scam', 'มิจฉาชีพ'], ['safe', 'ของจริง'], ['unsure', 'ไม่แน่ใจ']].forEach(([k, t]) => { const b = el('button', 'choice v-' + k); b.append(el('span', '', t)); b.onclick = () => reveal(st, k); row.append(b); });
    d.append(row); scrollEnd(st);
  }

  /* ---------- เฉลยรายข้อ ---------- */
  function reveal(st, v) {
    const c = st.c; st.ended = true;
    const right = v === (c.scam ? 'scam' : 'safe');
    // ความเสี่ยงของข้อนี้ = ค่าที่สูงกว่า ระหว่างสิ่งที่ทำ กับการมองไม่ออก
    const risk = c.scam ? Math.max(st.risk, right ? 0 : v === 'unsure' ? 25 : 50) : 0;
    c.res = { c, v, right, risk, loss: c.scam ? st.loss : 0 }; results.push(c.res);
    let title, tone;
    if (c.scam) {
      if (st.loss) { title = 'คุณโดนหลอกในเรื่องนี้'; tone = 'bad'; }
      else if (st.risk >= 60) { title = 'ยังไม่เสียเงิน แต่ข้อมูลของคุณหลุดไปแล้ว'; tone = 'bad'; }
      else if (st.risk >= 50) { title = 'เกือบพลาด เพราะเชื่อเร็วเกินไป'; tone = 'mid'; }
      else if (!right) { title = 'ยังไม่เสียอะไร แต่มองไม่ออกว่าเป็นมิจฉาชีพ'; tone = 'mid'; }
      else if (risk >= 20) { title = 'มองออก แต่เผลอเปิดช่องให้เขา'; tone = 'mid'; }
      else { title = 'รู้ทัน เรื่องนี้เป็นมิจฉาชีพ'; tone = 'good'; }
    } else if (right) { title = 'ถูกต้อง เรื่องนี้เป็นของจริง'; tone = 'good'; }
    else { title = v === 'scam' ? 'ระวังตัวไว้ดี แต่ครั้งนี้เป็นของจริง' : 'เรื่องนี้เป็นของจริง'; tone = 'mid'; }
    tone === 'good' ? sfx.good() : sfx.bad();

    st.dock.remove(); st.body.classList.add('two');
    st.log.querySelectorAll('.from,.linkbox').forEach(e => e.classList.add('open'));
    st.log.parentNode.querySelectorAll('[data-f]').forEach(e => e.classList.add('flag', c.scam ? 'red' : 'green'));

    const r = el('div', 'reveal ' + tone); r.tabIndex = -1;
    r.append(el('h2', '', title), el('p', 'truth', c.truth));
    if (c.scam && st.loss) r.append(el('p', 'loss', 'เงินที่เสียไป ' + baht(st.loss)));
    r.append(el('h3', '', c.scam ? 'จุดที่ควรสงสัย' : 'จุดที่บอกว่าเป็นของจริง'));
    const ol = el('ol', c.scam ? 'red' : 'green'); c.flags.forEach(f => ol.append(el('li', '', f))); r.append(ol);
    const le = el('div', 'lesson'); le.append(el('b', '', 'จำไว้ใช้'), el('p', '', c.lesson)); r.append(le);
    const nx = el('button', 'btn primary', results.length < CASES.length ? 'ไปต่อ' : 'ดูผลของฉัน');
    nx.onclick = () => { if (reportEl || results.length === CASES.length) return showReport(); show(c.channel); }; r.append(nx);
    st.body.append(r); render(); r.focus({ preventScroll: true });
    if (innerWidth < 900) st.body.scrollTo({ top: r.offsetTop - 60, behavior: 'smooth' }); else st.log.scrollTo({ top: 0 });
  }

  /* ---------- ผลรวม ---------- */
  const avg = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0;
  function showReport() { reportEl = reportEl || report(); view = { app: 'report', item: null }; render(); }
  function report() {
    const scams = results.filter(r => r.c.scam), reals = results.filter(r => !r.c.scam);
    const pct = avg(scams.map(r => r.risk)), loss = results.reduce((a, r) => a + r.loss, 0);
    const over = reals.filter(r => r.v === 'scam').length;
    const lv = pct <= 15 ? ['ความเสี่ยงต่ำ', 'คุณหยุดคิดและตรวจสอบก่อนเกือบทุกครั้ง รักษานิสัยนี้ไว้ เพราะกลโกงเปลี่ยนไปเรื่อยๆ', 'good']
      : pct <= 40 ? ['ความเสี่ยงปานกลาง', 'คุณจับทางได้หลายเรื่อง แต่ยังมีบางจังหวะที่เผลอคุยต่อหรือเปิดช่องให้เขา', 'mid']
      : pct <= 70 ? ['ความเสี่ยงสูง', 'มีหลายจังหวะที่คุณเชื่อเร็วเกินไป ลองหยุดสักหนึ่งนาทีก่อนโอนหรือให้ข้อมูล', 'bad']
      : ['ความเสี่ยงสูงมาก', 'ถ้าเป็นเรื่องจริง คุณน่าจะเสียเงินไปแล้ว อ่านคำแนะนำด้านล่าง แล้วลองเล่นอีกรอบ', 'bad'];

    const b = el('div', 'report ' + lv[2]);
    const hero = el('section', 'hero');
    const big = el('div', 'big'); const num = el('strong', '', '0%'); big.append(el('span', '', 'คุณมีโอกาสโดนหลอก'), num);
    const say = el('div', 'say'); say.append(el('h2', '', lv[0]), el('p', '', lv[1]));
    const scale = el('div', 'scale'); scale.append(el('i')); scale.style.setProperty('--v', pct + '%');
    const lab = el('div', 'lab'); ['ต่ำ', 'ปานกลาง', 'สูง', 'สูงมาก'].forEach(x => lab.append(el('span', '', x))); say.append(scale, lab);
    hero.append(big, say); b.append(hero);
    const t0 = performance.now(); (function up() { const k = Math.min(1, (performance.now() - t0) / 1100); num.textContent = Math.round(pct * (1 - Math.pow(1 - k, 3))) + '%'; if (k < 1) setTimeout(up, 30); })();

    const facts = el('dl', 'facts');
    [['แยกจริงกับหลอกถูก', `${results.filter(r => r.right).length} จาก ${results.length} เรื่อง`], ['เงินที่เสียไปในเกม', baht(loss)], ['ของจริงที่คิดว่าหลอก', `${over} จาก ${reals.length} เรื่อง`]]
      .forEach(f => { const d = el('div'); d.append(el('dt', '', f[0]), el('dd', '', f[1])); facts.append(d); });
    b.append(facts);

    const cols = el('div', 'cols'), left = el('section'), rightC = el('section');
    left.append(el('h3', '', 'เสี่ยงมากแค่ไหนในแต่ละช่องทาง'));
    [['chat', 'แชท'], ['mail', 'อีเมล'], ['call', 'โทรศัพท์']].forEach(([k, n]) => {
      const v = avg(scams.filter(r => r.c.channel === k).map(r => r.risk)), d = el('div', 'ch'); const bar = el('div', 'cb'); bar.style.setProperty('--v', v + '%'); d.append(el('span', '', n), bar, el('b', '', v + '%')); left.append(d);
    });
    left.append(el('h3', '', 'ทีละเรื่อง'));
    const ul = el('ul', 'list');
    results.forEach(r => {
      const li = el('li'), a = el('div'); a.append(el('b', '', r.c.title), el('small', '', `${r.c.scam ? 'มิจฉาชีพ' : 'ของจริง'} · คุณตอบว่า${{ scam: 'มิจฉาชีพ', safe: 'ของจริง', unsure: 'ไม่แน่ใจ' }[r.v]}`));
      const s = r.c.scam ? [`เสี่ยง ${r.risk}%`, r.risk >= 50 ? 'bad' : r.risk >= 20 ? 'mid' : 'good'] : [r.right ? 'แยกถูก' : 'ยังแยกไม่ออก', r.right ? 'good' : 'mid'];
      li.append(a, el('span', 'tag ' + s[1], s[0])); ul.append(li);
    }); left.append(ul);

    const weak = scams.filter(r => r.risk >= 20).sort((x, y) => y.risk - x.risk).slice(0, 3);
    rightC.append(el('h3', '', weak.length ? 'เรื่องที่คุณควรระวังเป็นพิเศษ' : 'นิสัยที่ควรรักษาไว้'));
    if (weak.length) weak.forEach(r => { const d = el('div', 'adv'); d.append(el('b', '', r.c.trick), el('p', '', r.c.lesson)); rightC.append(d); });
    else [['หยุด', 'ใครเร่งให้โอนหรือให้ข้อมูลเดี๋ยวนี้ ให้หยุดก่อน'], ['เช็ก', 'เปิดแอปทางการหรือโทรกลับเบอร์ที่คุณมีเอง'], ['เล่า', 'บอกคนใกล้ตัวก่อนตัดสินใจเรื่องเงิน']].forEach(x => { const d = el('div', 'adv'); d.append(el('b', '', x[0]), el('p', '', x[1])); rightC.append(d); });
    const h = el('div', 'hot'); h.append(el('b', '', 'โอนเงินไปแล้ว ทำอย่างไร'), el('p', '', 'โทร 1441 ทันที ศูนย์ AOC รับแจ้งและช่วยระงับบัญชีปลายทาง ตลอด 24 ชั่วโมง เก็บสลิปและภาพแชทไว้เป็นหลักฐาน')); rightC.append(h);
    const again = el('button', 'btn primary', 'เล่นรอบใหม่'); again.onclick = startGame; rightC.append(again);
    cols.append(left, rightC); b.append(cols);
    b.append(el('p', 'how', `ตัวเลขนี้เฉลี่ยจากเรื่องที่เป็นมิจฉาชีพ ${scams.length} เรื่อง โดยดูจากสิ่งที่คุณเลือกทำและคำตอบว่าจริงหรือหลอก ใช้เพื่อการเรียนรู้ในเกม ไม่ใช่การประเมินทางสถิติ`));
    return b;
  }

  /* ---------- เริ่ม ---------- */
  function showOS(cleanup) {
    $('#os').hidden = false; $('#skip').remove();
    requestAnimationFrame(() => $('#os').classList.add('in'));
    setTimeout(() => { $('#room').remove(); if (cleanup) cleanup(); $('#login').focus({ preventScroll: true }); }, 900);
  }
  setupDesktop();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || location.hash === '#desktop' || !window.THREE) showOS();
  else { const end = playIntro($('#room'), showOS); if ($('#skip')) $('#skip').onclick = end; }
})();
