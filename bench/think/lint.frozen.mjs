// Finds body profiles whose smoothed outline crosses itself or bulges past its
// points. It replays the viewer's Hermite smoothing (index.html smooth()), so
// it sees the same curve the viewer draws. Self-contained: sheet.mjs also runs
// it inside the page through Function.prototype.toString.
export function lintProfile(name, pts, seg = 8) {
  const n = pts.length, out = [], owner = [];
  const tan = (i) => { const p = pts[(i + n) % n]; if (p[2]) return [0, 0]; const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n]; return [(b[0] - a[0]) * 0.5, (b[1] - a[1]) * 0.5]; };
  const issues = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], ta = tan(i), tb = tan(i + 1);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let worst = 0;
    for (let k = 0; k < seg; k++) {
      const t = k / seg, t2 = t * t, t3 = t2 * t, h1 = 2 * t3 - 3 * t2 + 1, h2 = -2 * t3 + 3 * t2, h3 = t3 - 2 * t2 + t, h4 = t3 - t2;
      const p = [h1 * a[0] + h2 * b[0] + h3 * ta[0] + h4 * tb[0], h1 * a[1] + h2 * b[1] + h3 * ta[1] + h4 * tb[1]];
      out.push(p); owner.push(i);
      // Distance outside the segment's own bounding box.
      const dx = Math.max(Math.min(a[0], b[0]) - p[0], 0, p[0] - Math.max(a[0], b[0]));
      const dy = Math.max(Math.min(a[1], b[1]) - p[1], 0, p[1] - Math.max(a[1], b[1]));
      worst = Math.max(worst, Math.hypot(dx, dy));
    }
    if (worst > Math.max(1 / 12, len * 0.5)) issues.push(`${name} points ${i}-${(i + 1) % n}: curve bulges ${(worst * 12).toFixed(1)} in outside its points; flag a corner sharp (third value 1)`);
  }
  const m = out.length;
  const cross = (p, q, r, s) => {
    const d = (q[0] - p[0]) * (s[1] - r[1]) - (q[1] - p[1]) * (s[0] - r[0]);
    if (Math.abs(d) < 1e-12) return false;
    const u = ((r[0] - p[0]) * (s[1] - r[1]) - (r[1] - p[1]) * (s[0] - r[0])) / d;
    const v = ((r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0])) / d;
    return u > 1e-9 && u < 1 - 1e-9 && v > 1e-9 && v < 1 - 1e-9;
  };
  for (let i = 0; i < m; i++) for (let j = i + 2; j < m; j++) {
    if (i === 0 && j === m - 1) continue;
    if (cross(out[i], out[(i + 1) % m], out[j], out[(j + 1) % m])) {
      issues.push(`${name} points ${owner[i]} and ${owner[j]}: outline crosses itself (bad triangles); flag those corners sharp or move them`);
      return issues;
    }
  }
  return issues;
}
