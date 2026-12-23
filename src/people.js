// Painted wooden dolls, turned on a lathe. Each one is a single mesh with three hidden numbers per point:
// which part it belongs to (body, head, writing hand) and whether it takes the shirt or the skin colour.

export const KINDS = ['short', 'plait', 'bun', 'crop', 'bob', 'turban', 'scarf'];
const BODY = 0, HEAD = 1, HAND = 2, OWN = 0, SHIRT = 1, SKIN = 2;

function gather(T) {
  const pos = [], nor = [], tone = [], kind = [];
  return {
    add(g, colour, part = BODY, paint = OWN) {
      g = g.index ? g.toNonIndexed() : g;
      const c = new T.Color(colour).convertSRGBToLinear(), p = g.attributes.position, n = g.attributes.normal;
      for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); tone.push(c.r, c.g, c.b); kind.push(part, paint); }
    },
    done() {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
      g.setAttribute('tone', new T.Float32BufferAttribute(tone, 3)); g.setAttribute('kind', new T.Float32BufferAttribute(kind, 2));
      return g;
    },
  };
}
// a turned shape from [radius, height] pairs, flattened front to back
function turned(T, profile, flat = 1, seg = 18, from = 0, sweep = Math.PI * 2, smooth = 3) {
  const pts = [];
  // a soft curve through the points (Catmull-Rom)
  for (let i = 0; i < profile.length - 1; i++) for (let k = 0; k < smooth; k++) {
    const t = k / smooth, [a, b, c, d] = [profile[Math.max(0, i - 1)], profile[i], profile[i + 1], profile[Math.min(profile.length - 1, i + 2)]];
    const at = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
    pts.push(new T.Vector2(Math.max(0.001, at(0)), at(1)));
  }
  pts.push(new T.Vector2(...profile.at(-1)));
  return new T.LatheGeometry(pts, seg, from, sweep).scale(1, 1, flat);
}
const ball = (T, r, x, y, z, sx = 1, sy = 1, sz = 1, w = 14, h = 10) => new T.SphereGeometry(r, w, h).scale(sx, sy, sz).translate(x, y, z);
function limb(T, a, b, r0, r1 = r0) {
  const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), g = new T.CylinderGeometry(r1, r0, l, 10, 1);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()));
  return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}

// Sits facing the front of the hall (away from you, towards -z). The origin is on the floor under the seat.
export function buildDoll(T, kind) {
  const b = gather(T), hair = kind === 'crop' ? '#1d1a1c' : kind === 'bob' ? '#2a1d18' : '#171416';
  b.add(turned(T, [[0.001, 0.44], [0.15, 0.44], [0.182, 0.50], [0.17, 0.66], [0.178, 0.80], [0.19, 0.90], [0.165, 0.985], [0.09, 1.03], [0.05, 1.045], [0.001, 1.045]], 0.74, 24), '#ffffff', BODY, SHIRT);
  b.add(limb(T, [0, 1.02, 0], [0, 1.11, -0.01], 0.046), '#ffffff', BODY, SKIN);
  for (const s of [-1, 1]) {
    b.add(limb(T, [s * 0.09, 0.50, -0.02], [s * 0.10, 0.50, -0.40], 0.075, 0.06), '#33435c'); b.add(ball(T, 0.06, s * 0.10, 0.50, -0.40), '#33435c');
    b.add(limb(T, [s * 0.10, 0.50, -0.40], [s * 0.10, 0.06, -0.36], 0.058, 0.045), '#33435c'); b.add(ball(T, 0.055, s * 0.10, 0.045, -0.41, 0.85, 0.6, 1.6), '#5a3423');
    b.add(ball(T, 0.075, s * 0.185, 0.945, 0), '#ffffff', BODY, SHIRT);
    b.add(limb(T, [s * 0.195, 0.945, 0], [s * 0.245, 0.80, -0.09], 0.066, 0.06), '#ffffff', BODY, SHIRT);
    const part = s > 0 ? HAND : BODY;
    b.add(limb(T, [s * 0.243, 0.81, -0.08], [s * 0.225, 0.79, -0.15], 0.044), '#ffffff', part, SKIN);
    b.add(limb(T, [s * 0.235, 0.80, -0.12], [s * 0.11, 0.79, -0.40], 0.042, 0.032), '#ffffff', part, SKIN); b.add(ball(T, 0.042, s * 0.10, 0.795, -0.42, 1, 0.8, 1.1), '#ffffff', part, SKIN);
  }
  b.add(limb(T, [0.085, 0.77, -0.45], [0.12, 0.90, -0.40], 0.007), '#c22b4e', HAND);
  // head
  b.add(ball(T, 0.118, 0, 1.205, -0.01, 0.94, 1.1, 1, 20, 14), '#ffffff', HEAD, SKIN);
  for (const s of [-1, 1]) { b.add(ball(T, 0.017, s * 0.043, 1.215, -0.119, 1, 1.35, 0.6, 8, 6), '#141216', HEAD); b.add(ball(T, 0.03, s * 0.111, 1.20, 0, 0.5, 1, 0.8, 8, 6), '#ffffff', HEAD, SKIN); }
  b.add(ball(T, 0.013, 0, 1.185, -0.128, 1, 1, 1, 6, 5), '#ffffff', HEAD, SKIN);
  const cap = (r, from, tilt, w = 1, h = 1.1) => { const g = new T.SphereGeometry(r, 22, 12, 0, Math.PI * 2, 0, from); g.rotateX(tilt); g.scale(w, h, 1); return g.translate(0, 1.21, 0.0); };
  if (kind === 'turban') {
    b.add(cap(0.128, 1.5, 0.2), '#2a4a8c', HEAD); for (const [y, r, t] of [[1.265, 0.118, 0.2], [1.30, 0.108, 0.05], [1.33, 0.088, -0.1]]) { const g = new T.TorusGeometry(r, 0.034, 8, 22); g.rotateX(Math.PI / 2 + t); b.add(g.translate(0, y, 0.005), '#33589f', HEAD); }
  } else if (kind === 'scarf') {
    b.add(cap(0.137, 2.15, 0.72, 1, 1.12), '#7d3b5e', HEAD); b.add(turned(T, [[0.001, 1.13], [0.10, 1.12], [0.15, 1.03], [0.19, 0.95], [0.18, 0.93], [0.001, 0.93]], 0.82), '#7d3b5e');
  } else {
    b.add(cap(0.131, kind === 'crop' ? 1.55 : 1.9, kind === 'crop' ? 0.42 : 0.62), hair, HEAD);
    if (kind === 'short') b.add(ball(T, 0.06, 0.03, 1.315, -0.05, 1.5, 0.7, 1.1), hair, HEAD);
    if (kind === 'bun') { b.add(ball(T, 0.062, 0, 1.27, 0.135), hair, HEAD); b.add(new T.TorusGeometry(0.038, 0.012, 6, 14).translate(0, 1.265, 0.10), '#e9e4d4', HEAD); }
    if (kind === 'bob') b.add(turned(T, [[0.128, 1.22], [0.145, 1.14], [0.142, 1.09], [0.10, 1.09]], 0.98), hair, HEAD);
    if (kind === 'plait') { for (let i = 0; i < 6; i++) b.add(ball(T, 0.036 - i * 0.002, (i % 2 - 0.5) * 0.012, 1.14 - i * 0.052, 0.125 + Math.sin(i * 0.5) * 0.025, 1, 0.95, 0.8, 10, 7), hair, HEAD); b.add(ball(T, 0.026, 0, 0.83, 0.14, 1.7, 0.7, 0.7, 8, 6), '#c22b4e', HEAD); }
  }
  return b.done();
}

// Stands facing +z. Sari, bun, round glasses, hands behind her back.
export function buildInvigilator(T) {
  const b = gather(T), sari = '#2f7f9a', edge = '#e6c766', skin = '#c08a63';
  b.add(turned(T, [[0.001, 0.01], [0.27, 0.01], [0.275, 0.05], [0.235, 0.35], [0.205, 0.65], [0.185, 0.86], [0.15, 1.0], [0.001, 1.0]], 0.86, 26), sari);
  b.add(turned(T, [[0.274, 0.012], [0.281, 0.03], [0.273, 0.075], [0.268, 0.08]], 0.86, 26), edge);
  b.add(turned(T, [[0.145, 0.95], [0.15, 1.02], [0.175, 1.16], [0.17, 1.25], [0.12, 1.32], [0.05, 1.345], [0.001, 1.345]], 0.74, 20), '#c4405f');
  // the sari goes round, up across the front and over the left shoulder
  const drape = [[0.155, 0.93], [0.160, 1.02], [0.184, 1.16], [0.179, 1.255], [0.128, 1.325], [0.075, 1.35]];
  b.add(turned(T, drape, 0.76, 20, -0.35, Math.PI * 1.15), sari); b.add(turned(T, drape.map(([r, y]) => [r + 0.002, y]), 0.76, 3, -0.42, 0.13), edge);
  b.add(turned(T, [[0.150, 0.93], [0.158, 0.97], [0.170, 1.05], [0.160, 1.10]], 0.78, 24), sari);
  b.add(limb(T, [0.12, 1.26, -0.09], [0.11, 0.50, -0.21], 0.07, 0.085), sari); b.add(limb(T, [0.11, 0.55, -0.205], [0.11, 0.50, -0.212], 0.088, 0.089), edge);
  for (const s of [-1, 1]) {
    b.add(ball(T, 0.062, s * 0.175, 1.245, 0), '#c4405f'); b.add(limb(T, [s * 0.185, 1.24, 0], [s * 0.225, 1.06, -0.05], 0.052, 0.045), s > 0 ? sari : '#c4405f');
    b.add(limb(T, [s * 0.223, 1.07, -0.05], [s * 0.06, 0.93, -0.19], 0.038, 0.03), skin);
  }
  b.add(limb(T, [0, 1.32, 0], [0, 1.42, 0.01], 0.043), skin); b.add(ball(T, 0.112, 0, 1.51, 0.01, 0.93, 1.12, 1, 20, 14), skin);
  const cap = new T.SphereGeometry(0.122, 22, 12, 0, Math.PI * 2, 0, 1.75); cap.rotateX(-0.62); cap.scale(0.97, 1.1, 1); b.add(cap.translate(0, 1.518, -0.002), '#2b2526');
  b.add(ball(T, 0.07, 0, 1.54, -0.135), '#2b2526');
  for (const s of [-1, 1]) {
    b.add(ball(T, 0.014, s * 0.043, 1.515, 0.121, 1, 1.2, 0.6, 8, 6), '#141216'); b.add(new T.TorusGeometry(0.033, 0.0055, 6, 20).translate(s * 0.043, 1.513, 0.126), '#1b1a1e');
    b.add(limb(T, [s * 0.020, 1.568, 0.118], [s * 0.066, 1.562, 0.108], 0.006), '#2b2526');
  }
  b.add(limb(T, [-0.012, 1.515, 0.13], [0.012, 1.515, 0.13], 0.005), '#1b1a1e'); b.add(ball(T, 0.009, 0, 1.578, 0.116, 1, 1, 0.5, 8, 6), '#b3123c'); b.add(ball(T, 0.014, 0, 1.488, 0.128), skin);
  b.add(limb(T, [-0.024, 1.448, 0.108], [0.024, 1.448, 0.108], 0.006), '#8c2f3d');
  return b.done();
}
