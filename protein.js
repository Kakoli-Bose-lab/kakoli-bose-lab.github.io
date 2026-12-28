// Draws the HtrA2 trimer (PDB 5WYN) as a ribbon, from data/structure.js.
{
  const canvas = document.getElementById('protein'), ctx = canvas.getContext('2d');
  const SITE = [65, 95, 173], PDZ_START = 226;       // residue numbers as in 5WYN
  const PROTEASE = [255, 255, 255], PDZ = [134, 197, 255], BACK = [29, 55, 150];
  const STEPS = innerWidth < 700 ? 3 : 4;

  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  const spline = (a, b, c, d, t) => a.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * t
    + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t));

  const verts = [], quads = [], sites = [];
  const addPiece = res => {
    const n = res.length;
    if (n < 4) return;
    const at = i => res[Math.max(0, Math.min(n - 1, i))];
    // Smooth the zigzag out of strands so they lie flat
    const pos = res.map((r, i) => r.ss === 2 && i && i < n - 1
      ? r.p.map((v, k) => (at(i - 1).p[k] + 2 * v + at(i + 1).p[k]) / 4) : r.p);
    let last = null;
    const side = res.map((r, i) => {
      const j = Math.max(1, Math.min(n - 2, i));
      let s = unit(cross(sub(res[j].p, res[j - 1].p), sub(res[j + 1].p, res[j].p)));
      if (last && dot(s, last) < 0) s = s.map(v => -v);
      return last = s;
    });
    const smooth = side.map((s, i) => unit(s.map((v, k) => side[Math.max(0, i - 1)][k] + 2 * v + side[Math.min(n - 1, i + 1)][k])));
    const width = (i, t) => {
      const r = at(i), next = at(i + 1);
      if (r.ss === 2 && next.ss !== 2) return 2.1 * (1 - t) + .3 * t;     // arrowhead
      const w = q => q.ss === 1 ? 1.5 : q.ss === 2 ? 1.25 : .38;
      return w(r) * (1 - t) + w(next) * t;
    };
    const P = i => pos[Math.max(0, Math.min(n - 1, i))];
    let before = -1;
    for (let i = 0; i < n - 1; i++) for (let s = 0; s < STEPS + (i === n - 2); s++) {
      const t = s / STEPS, c = spline(P(i - 1), P(i), P(i + 1), P(i + 2), t), w = width(i, t);
      const d = unit(smooth[i].map((v, k) => v * (1 - t) + smooth[i + 1][k] * t));
      const id = verts.length;
      verts.push(c.map((v, k) => v + d[k] * w), c.map((v, k) => v - d[k] * w));
      if (before >= 0) quads.push({ v: [before, before + 1, id + 1, id], c: res[i].n >= PDZ_START ? PDZ : PROTEASE, z: 0 });
      before = id;
    }
  };
  for (const chain of window.HTRA2) {
    let piece = [];
    const site = [];
    for (const [n, x, y, z, ss] of chain) {
      const r = { n, ss, p: [x / 10, y / 10, z / 10] };
      if (piece.length && n !== piece[piece.length - 1].n + 1) { addPiece(piece); piece = []; }
      piece.push(r);
      if (SITE.includes(n)) site.push(r.p);
    }
    addPiece(piece);
    for (const p of site) sites.push({ p, z: 0, site: true });
  }
  const radius = Math.max(...verts.map(v => Math.hypot(...v)));

  let yaw = .35, pitch = -.45, spin = 0, size = 0, visible = true, dragging = false, frame = 0, then = 0;
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  const draw = () => {
    const S = size * .49 / radius, mid = size / 2;
    const cs = Math.cos(spin), ss = Math.sin(spin), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const turn = ([x, y, z]) => {                    // spin round the three-fold axis, then tilt
      const a = x * cs - y * ss, b = x * ss + y * cs;
      const c = a * cy + z * sy, d = -a * sy + z * cy;
      return [c, b * cp - d * sp, b * sp + d * cp];
    };
    const V = verts.map(turn), px = p => mid + p[0] * S, py = p => mid - p[1] * S;
    for (const q of quads) q.z = (V[q.v[0]][2] + V[q.v[1]][2] + V[q.v[2]][2] + V[q.v[3]][2]) / 4;
    for (const s of sites) { s.t = turn(s.p); s.z = s.t[2] + 1.5; }
    ctx.clearRect(0, 0, size, size);
    ctx.lineJoin = 'round';
    for (const q of [...quads, ...sites].sort((a, b) => a.z - b.z)) {
      const depth = Math.max(0, Math.min(1, (q.z / radius + 1) / 2));
      if (q.site) {
        ctx.beginPath();
        ctx.arc(px(q.t), py(q.t), 1.75 * S, 0, 7);
        ctx.fillStyle = '#ffb648'; ctx.fill();
        ctx.lineWidth = 1; ctx.strokeStyle = '#8a4b00'; ctx.stroke();
        continue;
      }
      const [a, b, c, d] = q.v.map(i => V[i]);
      const normal = unit(cross(sub(c, a), sub(d, b)));
      const light = .5 + .5 * Math.abs(dot(normal, [.3, .5, .81]));
      const mix = (.3 + .7 * depth) * light;
      const fill = `rgb(${q.c.map((v, k) => Math.round(BACK[k] + (v - BACK[k]) * mix)).join()})`;
      ctx.beginPath();
      ctx.moveTo(px(a), py(a)); ctx.lineTo(px(b), py(b)); ctx.lineTo(px(c), py(c)); ctx.lineTo(px(d), py(d));
      ctx.closePath();
      ctx.fillStyle = ctx.strokeStyle = fill;
      ctx.lineWidth = .28 * S;
      ctx.fill(); ctx.stroke();
    }
  };
  const loop = now => {
    frame = 0;
    if (now - then > 32) {                           // about 30 frames a second
      if (!dragging) spin += Math.min(now - then, 60) * .00016;
      then = now;
      draw();
    }
    start();
  };
  const start = () => { if (!frame && visible && !still.matches) frame = requestAnimationFrame(loop); };

  const resize = new ResizeObserver(() => {
    const box = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    size = Math.min(box.width, box.height);
    canvas.width = box.width * dpr; canvas.height = box.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, (box.width - size) / 2 * dpr, (box.height - size) / 2 * dpr);
    draw();
  });
  resize.observe(canvas);
  const watch = new IntersectionObserver(e => { visible = e[0].isIntersecting; start(); });
  watch.observe(canvas);
  still.onchange = start;

  let from = null;
  canvas.onpointerdown = e => { dragging = true; from = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = e => {
    if (!dragging) return;
    yaw += (e.clientX - from[0]) * .008;
    pitch -= (e.clientY - from[1]) * .008;
    from = [e.clientX, e.clientY];
    if (still.matches) draw();
  };
  canvas.onpointerup = canvas.onpointercancel = () => { dragging = false; };
  canvas.onkeydown = e => {
    const step = { ArrowLeft: -.12, ArrowRight: .12 }[e.key];
    if (step) { yaw += step; e.preventDefault(); draw(); }
  };
}
