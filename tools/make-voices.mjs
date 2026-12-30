// สร้างไฟล์เสียงพากย์จากบทใน js/scenarios*.js  ->  audio/<สถานการณ์>-<node>.mp3
// ต้องมี Node.js, ffmpeg และอินเทอร์เน็ต:  cd tools; npm install; npm run voices
// ข้ามไฟล์ที่มีอยู่แล้ว ถ้าแก้บท ให้ลบไฟล์ mp3 ของบทนั้นก่อนรัน
//
// สร้างเสียงทีละประโยค ตัดช่วงเงียบหัวท้าย แล้วต่อกันด้วยจังหวะหายใจที่กำหนดเอง
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import LINES from './voice-lines.mjs';

const RATE = 24000;
const GAP_SENTENCE = 0.36, GAP_PHRASE = 0.18, HEAD = 0.05, TAIL = 0.15; // วินาที
const root = process.argv[2] || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const win = {};
for (const f of ['js/scenarios.js', 'js/scenarios-more.js', 'js/scenarios-tech.js']) new Function('window', readFileSync(path.join(root, f), 'utf8'))(win);
const out = path.join(root, 'audio');
mkdirSync(out, { recursive: true });
const cache = path.join(os.tmpdir(), 'scam-voice-cache'); // ประโยคที่ได้แล้ว รันซ้ำไม่ต้องขอใหม่
mkdirSync(cache, { recursive: true });

function phrases(name, text) {
  const line = LINES[name];
  if (!line || line.replace(/[| ]/g, '') !== text.replace(/ /g, '')) throw new Error('บทใน voice-lines.mjs ไม่ตรงกับบทในเกม: ' + name);
  return line.split(/(\|+)/).reduce((r, p, i) => { if (i % 2) r.at(-1).gap = p.length > 1 ? GAP_SENTENCE : GAP_PHRASE; else r.push({ s: p, gap: 0 }); return r; }, []);
}

function ff(args, input) {
  const r = spawnSync('ffmpeg', ['-hide_banner', ...args], { input, maxBuffer: 1 << 28 });
  if (r.status) throw new Error(r.stderr.toString().slice(-300));
  return r;
}
const silence = s => Buffer.alloc(Math.round(s * RATE) * 2);

function trim(pcm) {
  const n = pcm.length >> 1, w = 120, loud = [];
  for (let i = 0; i + w < n; i += w) {
    let e = 0; for (let k = 0; k < w; k++) e += pcm.readInt16LE((i + k) * 2) ** 2;
    if (Math.sqrt(e / w) > 160) loud.push(i);
  }
  const a = Math.max(0, loud[0] - 0.02 * RATE), b = Math.min(n, loud.at(-1) + w + 0.06 * RATE), f = 0.012 * RATE;
  const cut = Buffer.from(pcm.subarray(a * 2, b * 2)), m = cut.length >> 1;
  for (let i = 0; i < f; i++) for (const p of [i, m - 1 - i]) cut.writeInt16LE(Math.round(cut.readInt16LE(p * 2) * i / f), p * 2);
  return cut;
}

async function speak(text, v) {
  const hit = path.join(cache, createHash('md5').update([text, v.voice, v.rate, v.pitch].join('/')).digest('hex') + '.pcm');
  if (existsSync(hit)) return readFileSync(hit);
  // บริการเสียงหลุดเป็นช่วงๆ จึงลองใหม่ได้หลายครั้ง
  for (let i = 0; i < 15; i++) {
    try {
      const tts = new MsEdgeTTS();
      await tts.setMetadata(v.voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(text, { rate: v.rate, pitch: v.pitch });
      const chunks = [];
      for await (const c of audioStream) chunks.push(c);
      tts.close();
      if (chunks.length) { const pcm = trim(ff(['-loglevel', 'error', '-i', 'pipe:0', '-f', 's16le', '-ar', String(RATE), '-ac', '1', 'pipe:1'], Buffer.concat(chunks)).stdout); writeFileSync(hit, pcm); return pcm; }
    } catch { /* ลองใหม่ */ }
    await new Promise(r => setTimeout(r, 500));
  }
  return null;
}

const jobs = win.SCENARIOS.filter(s => s.channel === 'call').flatMap(s =>
  Object.entries(s.nodes).map(([id, n]) => ({ name: `${s.id}-${id}`, text: n.msgs[0].t, v: s.voices[n.msgs[0].by] })))
  .filter(j => !existsSync(path.join(out, j.name + '.mp3')));
const failed = [];

async function worker() {
  for (let j; (j = jobs.shift());) {
    const parts = [silence(HEAD)], ps = phrases(j.name, j.text);
    let ok = true;
    for (const [i, p] of ps.entries()) {
      const a = await speak(p.s, j.v);
      if (!a) { ok = false; break; }
      parts.push(a, silence(i === ps.length - 1 ? TAIL : p.gap));
    }
    if (!ok) { failed.push(j.name); continue; }
    const raw = Buffer.concat(parts), inp = ['-f', 's16le', '-ar', String(RATE), '-ac', '1', '-i', 'pipe:0'];
    // แต่งให้เหมือนฟังผ่านโทรศัพท์แค่เล็กน้อย แล้วปรับความดังทั้งไฟล์เท่ากัน ไม่ให้เสียงวูบ
    const tone = 'highpass=f=170,lowpass=f=6500';
    const mean = +/mean_volume: ([-\d.]+)/.exec(ff([...inp, '-af', tone + ',volumedetect', '-f', 'null', '-'], raw).stderr)[1];
    ff(['-y', '-loglevel', 'error', ...inp, '-af', `${tone},volume=${(-19 - mean).toFixed(1)}dB,alimiter=limit=0.85:level=false`, '-b:a', '96k', path.join(out, j.name + '.mp3')], raw);
    console.log('ok', j.name, ps.map(p => p.s).join(' | '));
  }
}
await Promise.all([worker(), worker(), worker(), worker()]);
if (failed.length) console.error('ไม่สำเร็จ รันซ้ำอีกครั้ง:', failed.join(', '));
process.exit(failed.length ? 1 : 0);
