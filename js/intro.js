/* ฉากเปิด: เดินเข้าห้อง นั่งลงหน้าคอม แล้วค่อยๆ ซูมเข้าหน้าจอ */
(function () {
  // วอลเปเปอร์ชุดเดียวกันใช้ทั้งบนจอ 3 มิติและเดสก์ท็อปจริง ภาพจึงต่อกันสนิท
  window.drawWallpaper = function (ctx, w, h) {
    const g = ctx.createLinearGradient(0, 0, 0, h * 0.7);
    g.addColorStop(0, '#5f9ea0'); g.addColorStop(0.55, '#b9d3bd'); g.addColorStop(1, '#f6d7a4');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fbe8c4'; ctx.beginPath(); ctx.arc(w * 0.7, h * 0.43, h * 0.07, 0, 7); ctx.fill();
    const hill = (y, amp, f, ph, c) => {
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, h);
      for (let i = 0; i <= 120; i++) {
        const x = i / 120;
        ctx.lineTo(x * w, h * (y - amp * (Math.sin(x * f + ph) * 0.6 + Math.sin(x * f * 2.3 + ph * 2) * 0.4)));
      }
      ctx.lineTo(w, h); ctx.fill();
    };
    hill(0.53, 0.07, 7, 0.5, '#8fb5a4');
    hill(0.59, 0.06, 5, 2.4, '#5d9184');
    hill(0.66, 0.045, 6, 4.2, '#35705f');
    // คันนา
    const cols = ['#5c9a55', '#74ad55', '#4b8a50', '#8dbb5a', '#569650', '#6fa653', '#3f7a48'];
    for (let i = 0; i < cols.length; i++) {
      const y = 0.69 + i * i * 0.0065 + i * 0.012;
      hill(y, 0.012 + i * 0.002, 3 + i * 0.5, i * 1.7, cols[i]);
    }
  };

  const SW = 0.8, SH = 0.45, SY = 1.2, SZ = -0.17; // จอ 16:9
  const ease = t => t * t * (3 - 2 * t);
  const clamp = t => Math.min(1, Math.max(0, t));

  function tex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }

  function buildRoom(scene) {
    const mat = (color, rough = 0.8, extra) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: rough }, extra));
    const add = (geo, m, x, y, z, o = {}) => {
      const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z);
      if (o.r) mesh.rotation.set(...o.r);
      mesh.castShadow = o.cast !== false; mesh.receiveShadow = true;
      (o.to || scene).add(mesh); return mesh;
    };
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    const cyl = (a, b, h, s = 28) => new THREE.CylinderGeometry(a, b, h, s);

    // พื้นไม้และผนัง
    const floorT = tex(1024, 1024, (c, w, h) => {
      for (let i = 0; i < 12; i++) {
        c.fillStyle = `hsl(${24 + (i % 3) * 2},38%,${27 + (i * 7 % 5) * 1.6}%)`; c.fillRect(i * w / 12, 0, w / 12, h);
        c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(i * w / 12, 0, 2, h); c.fillRect(i * w / 12, (i * 377) % h, w / 12, 2);
      }
    });
    add(new THREE.PlaneGeometry(8, 8), new THREE.MeshStandardMaterial({ map: floorT, roughness: 0.55 }), 0, 0, 1.5, { r: [-Math.PI / 2, 0, 0], cast: false });
    const wall = mat('#c9b79a', 0.95);
    add(new THREE.PlaneGeometry(8, 3.4), wall, 0, 1.7, -0.75, { cast: false });
    add(new THREE.PlaneGeometry(8, 3.4), wall, -2.6, 1.7, 1.5, { r: [0, Math.PI / 2, 0], cast: false });
    add(new THREE.PlaneGeometry(8, 3.4), wall, 2.8, 1.7, 1.5, { r: [0, -Math.PI / 2, 0], cast: false });
    add(box(8, 0.12, 0.03), mat('#efe6d3'), 0, 0.06, -0.73);

    // หน้าต่างยามค่ำ
    const night = tex(512, 640, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1d2f55'); g.addColorStop(0.6, '#6d5a82'); g.addColorStop(1, '#e08a5b');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 9; i++) {
        const x = i * 60 - 10, bh = 140 + (i * 97 % 190); c.fillStyle = i % 2 ? '#1a2036' : '#232a45'; c.fillRect(x, h - bh, 56, bh);
        for (let a = 0; a < 4; a++) for (let b = 0; b < bh / 24 - 1; b++) if ((a * 5 + b * 3 + i * 7) % 4 < 2) { c.fillStyle = '#ffd88a'; c.fillRect(x + 8 + a * 12, h - bh + 12 + b * 24, 6, 9); }
      }
    });
    const wx = -1.45, wy = 1.75;
    add(new THREE.PlaneGeometry(0.95, 1.2), new THREE.MeshBasicMaterial({ map: night }), wx, wy, -0.74, { cast: false });
    const frame = mat('#f0e7d6', 0.6);
    [[1.07, 0.06, 0, 0.62], [1.07, 0.06, 0, -0.62], [0.95, 0.03, 0, 0.05]].forEach(a => add(box(a[0], a[1], 0.07), frame, wx + a[2], wy + a[3], -0.71));
    [-0.5, 0, 0.5].forEach(x => add(box(x ? 0.06 : 0.03, 1.24, 0.07), frame, wx + x, wy, -0.71));
    const curtain = mat('#8d4a3a', 0.95);
    [-1, 1].forEach(s => { for (let i = 0; i < 5; i++) add(cyl(0.04, 0.045, 1.6, 10), curtain, wx + s * (0.55 + i * 0.06), wy - 0.08, -0.64); });
    add(cyl(0.013, 0.013, 1.9, 10), mat('#3b2c22', 0.4), wx, wy + 0.74, -0.64, { r: [0, 0, Math.PI / 2] });

    // โต๊ะ
    const wood = mat('#8a5a35', 0.5);
    add(box(2, 0.045, 0.85), wood, 0, 0.75, 0);
    [[-0.92, -0.36], [0.92, -0.36], [-0.92, 0.36], [0.92, 0.36]].forEach(p => add(box(0.06, 0.74, 0.06), mat('#6e4526', 0.6), p[0], 0.37, p[1]));
    add(box(0.42, 0.5, 0.6), mat('#7b4f2d', 0.6), 0.68, 0.48, 0);
    [0.6, 0.36].forEach(y => add(box(0.38, 0.2, 0.02), wood, 0.68, y, 0.305));

    // จอคอมพิวเตอร์
    const dark = mat('#22252a', 0.4);
    add(box(SW + 0.05, SH + 0.05, 0.035), dark, 0, SY, SZ - 0.021);
    add(box(0.07, 0.24, 0.03), dark, 0, 0.88, SZ - 0.055);
    add(box(0.3, 0.015, 0.2), dark, 0, 0.78, SZ - 0.03);
    const screenT = tex(1920, 1080, window.drawWallpaper);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: screenT, toneMapped: false }));
    screen.position.set(0, SY, SZ); scene.add(screen);

    // คีย์บอร์ด เมาส์
    add(box(0.46, 0.018, 0.15), mat('#d9d4c8', 0.6), -0.02, 0.783, 0.18);
    const key = box(0.026, 0.012, 0.025), keyM = mat('#f6f2e8', 0.6), keyR = mat('#c8452f', 0.6);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 14; c++) add(key, r === 0 && c === 13 ? keyR : keyM, -0.22 + c * 0.0308, 0.797, 0.13 + r * 0.031, { cast: false });
    const mouse = add(new THREE.SphereGeometry(0.035, 20, 14), mat('#f6f2e8', 0.5), 0.34, 0.782, 0.19); mouse.scale.set(0.85, 0.6, 1.35);

    // แก้วกาแฟ
    const mug = mat('#2f6f73', 0.35);
    add(cyl(0.04, 0.035, 0.095), mug, 0.53, 0.82, 0.12);
    add(cyl(0.035, 0.035, 0.002), mat('#3a2014', 0.3), 0.53, 0.8685, 0.12);
    add(new THREE.TorusGeometry(0.026, 0.007, 10, 20), mug, 0.575, 0.82, 0.12);

    // โคมไฟ
    const brass = mat('#b88a3e', 0.35, { metalness: 0.6 });
    add(cyl(0.085, 0.09, 0.02), brass, -0.76, 0.783, -0.16);
    add(cyl(0.009, 0.009, 0.46, 12), brass, -0.76, 1.01, -0.16);
    add(new THREE.CylinderGeometry(0.075, 0.15, 0.17, 32, 1, true), mat('#f2dcae', 0.9, { side: THREE.DoubleSide, emissive: '#ffb45a', emissiveIntensity: 0.55 }), -0.76, 1.3, -0.16, { cast: false });

    // หนังสือ ต้นไม้
    [['#b5503c', 0.2], ['#e0c27a', 0.19], ['#33605a', 0.21]].forEach((b, i) => add(box(b[1], 0.03, 0.15), mat(b[0]), 0.78, 0.788 + i * 0.031, -0.2, { r: [0, i * 0.14 - 0.1, 0] }));
    add(cyl(0.06, 0.045, 0.1), mat('#c9744f', 0.9), 0.78, 0.914, -0.2);
    const leaf = mat('#4f8a4a', 0.7);
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4, m = add(new THREE.SphereGeometry(0.05, 10, 8), leaf, 0.78 + Math.cos(a) * 0.055, 1.02 + (i % 4) * 0.035, -0.2 + Math.sin(a) * 0.055, { r: [Math.sin(a) * 0.6, a, Math.cos(a) * -0.7] });
      m.scale.set(0.42, 1.35, 0.16);
    }

    // กระดาษโน้ตที่ขอบจอ
    [['#f7dc6f', 0.5, 1.3, 0.05], ['#f4a98a', 0.505, 1.18, -0.07]].forEach(n => add(new THREE.PlaneGeometry(0.085, 0.085), mat(n[0], 0.95, { side: THREE.DoubleSide }), n[1] - 0.045, n[2], SZ + 0.012, { r: [0, 0, n[3]], cast: false }));

    // กรอบรูปและชั้น
    const pic = tex(256, 320, (c, w, h) => { c.fillStyle = '#efe3c8'; c.fillRect(0, 0, w, h); c.fillStyle = '#c8452f'; c.beginPath(); c.arc(w * 0.55, h * 0.36, 52, 0, 7); c.fill(); c.fillStyle = '#2f6f73'; c.beginPath(); c.moveTo(20, 270); c.quadraticCurveTo(110, 130, 236, 270); c.fill(); });
    add(box(0.42, 0.52, 0.025), mat('#4a3324', 0.5), 1.05, 1.85, -0.73);
    add(new THREE.PlaneGeometry(0.36, 0.46), new THREE.MeshStandardMaterial({ map: pic, roughness: 0.9 }), 1.05, 1.85, -0.714, { cast: false });
    add(box(0.9, 0.03, 0.2), wood, 0.05, 1.93, -0.65);
    const bc = ['#33605a', '#b5503c', '#e0c27a', '#54688f', '#d98f5c', '#7a3f4d', '#8fae8b'];
    let x = -0.34; bc.forEach((c, i) => { const w = 0.03 + (i % 3) * 0.009, h = 0.2 + (i * 5 % 4) * 0.018; add(box(w, h, 0.14), mat(c), x + w / 2, 1.945 + h / 2, -0.65); x += w + 0.003; });
    add(new THREE.SphereGeometry(0.07, 24, 18), mat('#d9d4c8', 0.4), 0.3, 2.015, -0.65);

    // เก้าอี้
    const chair = new THREE.Group(); chair.position.set(0, 0, 0.98); scene.add(chair);
    const fab = mat('#3f6b66', 0.95);
    add(box(0.5, 0.08, 0.46), fab, 0, 0.47, 0, { to: chair });
    add(box(0.46, 0.5, 0.06), fab, 0, 0.82, 0.25, { to: chair, r: [0.1, 0, 0] });
    add(cyl(0.025, 0.025, 0.36, 12), dark, 0, 0.26, 0, { to: chair });
    for (let i = 0; i < 5; i++) { const a = i * Math.PI * 0.4; add(box(0.28, 0.03, 0.045), dark, Math.cos(a) * 0.14, 0.07, Math.sin(a) * 0.14, { to: chair, r: [0, -a, 0] }); }
    add(cyl(1.15, 1.15, 0.012, 48), mat('#a9553f', 1), 0, 0.006, 1.15, { cast: false });

    // แสง
    scene.add(new THREE.HemisphereLight('#8a93b8', '#5b3d2a', 0.75));
    const lamp = new THREE.PointLight('#ffb765', 2.6, 6, 1.6); lamp.position.set(-0.76, 1.27, -0.1); scene.add(lamp);
    const spot = new THREE.SpotLight('#ffd7a0', 16, 8, 0.75, 0.8, 1.6); spot.position.set(-1.1, 2.9, 2); spot.target.position.set(0.1, 0.7, 0);
    spot.castShadow = true; spot.shadow.mapSize.set(1536, 1536); spot.shadow.bias = -0.0006; spot.shadow.radius = 5; scene.add(spot, spot.target);
    const glow = new THREE.PointLight('#a9d6cc', 0.7, 2.4, 1.5); glow.position.set(0, SY, 0.15); scene.add(glow);
    return chair;
  }

  window.playIntro = function (canvas, done) {
    let finished = false, raf = 0, renderer;
    const finish = () => {
      if (finished) return; finished = true; cancelAnimationFrame(raf);
      window.removeEventListener('resize', size);
      done(() => { if (renderer) renderer.dispose(); });
    };
    const size = () => {
      const w = window.innerWidth, h = window.innerHeight;
      renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    };
    let cam;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    } catch (e) { finish(); return finish; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.shadowMap.enabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
    const scene = new THREE.Scene(); scene.background = new THREE.Color('#2a211c');
    cam = new THREE.PerspectiveCamera(46, 1, 0.02, 30);
    buildRoom(scene); size();
    window.addEventListener('resize', size);

    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const walk = new THREE.CatmullRomCurve3([V(1.75, 1.62, 3.9), V(1.35, 1.62, 2.7), V(0.8, 1.58, 1.55), V(0.42, 1.45, 0.98), V(0, 1.27, 0.86)]);
    const T1 = 5.2, HOLD = 0.7, T2 = 3.6; // เดินและนั่ง, หยุดมอง, ซูม
    const sit = V(0, 1.27, 0.86), look = V(0, 0, 0), tmp = V(0, 0, 0);
    let t = 0, last = 0;

    const frame = now => {
      raf = requestAnimationFrame(frame);
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now; t += dt;
      const p = clamp(t / T1), k = ease(p);
      cam.position.copy(walk.getPoint(k));
      const walking = 1 - clamp((p - 0.55) / 0.2);
      cam.position.y += Math.abs(Math.sin(t * 4.4)) * 0.03 * walking * clamp(t / 0.8);
      cam.position.x += Math.sin(t * 4.4) * 0.012 * walking;
      // สายตา: กวาดมองห้อง ก่อนมาหยุดที่จอ
      look.set(-0.55 * (1 - ease(clamp(p * 1.5))), 1.1 + (SY - 1.1) * k, SZ);
      const z = ease(clamp((t - T1 - HOLD) / T2));
      if (z > 0) {
        const tan = Math.tan(cam.fov * Math.PI / 360);
        const d = Math.min(SH, SW / cam.aspect) / (2 * tan) * 0.998;
        tmp.set(0, SY, SZ + d); cam.position.lerpVectors(sit, tmp, z);
      }
      cam.lookAt(look);
      renderer.render(scene, cam);
      if (t > T1 + HOLD + T2 + 0.1) finish();
    };
    raf = requestAnimationFrame(frame);
    window.__introSeek = s => { t = s; }; // ใช้ตอนทดสอบ
    return finish;
  };
})();
