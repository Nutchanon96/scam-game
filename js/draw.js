/* สุ่มเหตุการณ์ของแต่ละรอบ: แชท 3 อีเมล 2 โทรศัพท์ 3 */
(function () {
  const QUOTA = { chat: 3, mail: 2, call: 3 }, KEY = 'scam-game-seen';
  let seen = {}; // id -> รอบล่าสุดที่เจอ
  let count = {}; // id -> เคยออกมาแล้วกี่ครั้ง
  let round = 0;
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d) { seen = d.seen || {}; count = d.count || {}; round = d.round || 0; } } catch (e) { /* เล่นได้แม้บันทึกไม่ได้ */ }

  const shuffle = window.shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function candidate(pool) {
    const picks = [];
    for (const ch in QUOTA) {
      const groups = new Set();
      for (const s of shuffle(pool.filter(s => s.channel === ch))) {
        if (groups.size === QUOTA[ch]) break;
        if (!groups.has(s.group)) { groups.add(s.group); picks.push(s); }
      }
    }
    return picks;
  }
  function valid(p) {
    const scams = p.filter(s => s.scam).length;
    return scams >= 4 && scams <= 5
      && Object.keys(QUOTA).every(ch => p.some(s => s.channel === ch && s.scam))
      && new Set(p.map(s => s.note).filter(Boolean)).size <= 5;
  }
  // เหตุการณ์ที่เพิ่งเจอ หรือออกบ่อยกว่าเรื่องอื่น มีแต้มสูง จึงเลือกชุดที่แต้มรวมต่ำสุด
  const stale = p => p.reduce((n, s) => n + (seen[s.id] ? 1 / Math.pow(4, round - seen[s.id]) : 0) + 0.12 * (count[s.id] || 0), 0);

  // ใส่ค่าที่สุ่ม เช่น จำนวนเงินหรือเวลา ลงในบท
  function fill(s) {
    const v = {};
    for (const k in s.vars || {}) v[k] = s.vars[k][Math.random() * s.vars[k].length | 0];
    const walk = x => typeof x === 'string' ? x.replace(/\{(\w+)\}/g, (m, k) => k in v ? v[k].toLocaleString('th-TH') : m)
      : Array.isArray(x) ? x.map(walk) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, k === 'loss' && typeof y === 'string' ? v[y] : walk(y)])) : x;
    return walk(s);
  }

  window.drawRound = function () {
    let best = null, low = Infinity;
    for (let i = 0; i < 1500; i++) {
      const c = candidate(window.SCENARIOS); if (!valid(c)) continue;
      const v = stale(c); if (v < low - 1e-9) { low = v; best = c; }
    }
    round++; best.forEach(s => { seen[s.id] = round; count[s.id] = (count[s.id] || 0) + 1; });
    try { localStorage.setItem(KEY, JSON.stringify({ seen, count, round })); } catch (e) { /* ไม่เป็นไร */ }
    // สลับลำดับโดยไม่ให้ช่องทางเดียวกันมาติดกันเกินสองครั้ง
    let order;
    for (let i = 0; i < 200; i++) {
      order = shuffle(best);
      const at = id => order.findIndex(s => s.id === id);
      const runs = order.some((s, k) => k > 1 && s.channel === order[k - 1].channel && s.channel === order[k - 2].channel);
      const early = at('shop') >= 0 && at('rider-real') >= 0 && at('rider-real') < at('shop'); // ของต้องส่งออกก่อนถึงบ้าน
      const calm = order[0].channel !== 'call' && order[1].channel !== 'call'; // ให้มีข้อความรอเปิดก่อนสายแรก
      if (!runs && !early && calm) break;
    }
    return order.map(fill);
  };
})();
