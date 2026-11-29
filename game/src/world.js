// Tumbleworks physics: verlet particles + position-based dynamics constraints.
// Every part is a body of particles joined by constraints; boxes are 4 particles
// with 6 rigid constraints, beams are 2 particles + 1 rigid constraint, and
// balls/wheels are single particles. No libraries — plain arithmetic.
import { FIELD, PHYS, PARTS } from './config.js';

let nextBodyId = 1;

export class World {
  constructor() {
    this.particles = [];   // {x,y,px,py,invMass,r,kind,group,color,dark,spin,spinV,grounded,dead}
    this.constraints = []; // {a,b,rest,stiff,type,group}
    this.bodies = [];      // {id,kind,parts:[particle],color,dark,extra}
    this.segments = [];    // static {x1,y1,x2,y2,friction}
    this.fx = [];          // visual particles {x,y,px,py,life,maxLife,size,color,grav}
    this.events = [];      // impact events this step {x,y,power}
    this.lastEvents = [];  // the most recent step's events (for sound/shake)
    this.time = 0;
    this.score = 0;
    this.explosions = 0;
    this.gravityScale = 1;
    this.wind = 0;
    this.motorOn = true;
    this.impactsThisStep = 0;
  }

  // ---------- construction ----------

  addSegment(x1, y1, x2, y2, friction = PHYS.groundFriction, oneSided = false) {
    this.segments.push({ x1, y1, x2, y2, friction, oneSided });
  }

  groundFlat() {
    this.segments.length = 0;
    this.addSegment(0, FIELD.groundY, FIELD.width, FIELD.groundY, PHYS.groundFriction, true);
    this.addSegment(0, 0, 0, FIELD.height, PHYS.wallFriction);
    this.addSegment(FIELD.width, 0, FIELD.width, FIELD.height, PHYS.wallFriction);
  }

  groundWithGap(x1, x2) {
    this.segments.length = 0;
    this.addSegment(0, FIELD.groundY, x1, FIELD.groundY, PHYS.groundFriction, true);
    this.addSegment(x2, FIELD.groundY, FIELD.width, FIELD.groundY, PHYS.groundFriction, true);
    this.addSegment(0, 0, 0, FIELD.height, PHYS.wallFriction);
    this.addSegment(FIELD.width, 0, FIELD.width, FIELD.height, PHYS.wallFriction);
  }

  particle(x, y, invMass, r, kind, group, color, dark) {
    const p = { x, y, px: x, py: y, invMass, r, kind, group, color, dark,
      spin: 0, spinV: 0, grounded: false, dead: false, nx: 0, ny: 0 };
    this.particles.push(p);
    return p;
  }

  body(kind, parts, color, dark, extra = {}) {
    const b = { id: nextBodyId++, kind, parts, color, dark, extra };
    this.bodies.push(b);
    return b;
  }

  constraint(a, b, rest, stiff, type, group) {
    const c = { a, b, rest, stiff, type, group };
    this.constraints.push(c);
    return c;
  }

  // Find a particle near (x,y) to snap a connector endpoint onto (welds parts).
  snapParticle(x, y, maxDist = 22) {
    let best = null, bestD = maxDist;
    for (const p of this.particles) {
      if (p.dead || p.invMass === 0) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  addBall(x, y, r = PARTS.ball.radius) {
    const p = this.particle(x, y, 1 / (r * r * 0.01), r, 'ball', 0, PARTS.ball.color, PARTS.ball.dark);
    const b = this.body('ball', [p], PARTS.ball.color, PARTS.ball.dark, { r });
    p.group = b.id;
    return b;
  }

  addBox(x, y, size = PARTS.box.size, angle = 0) {
    const h = size / 2;
    const cs = Math.cos(angle), sn = Math.sin(angle);
    const corner = (dx, dy) => {
      const rx = dx * cs - dy * sn, ry = dx * sn + dy * cs;
      return this.particle(x + rx, y + ry, 1 / (size * size * 0.004), 7, 'box', 0, PARTS.box.color, PARTS.box.dark);
    };
    const pts = [corner(-h, -h), corner(h, -h), corner(h, h), corner(-h, h)];
    const b = this.body('box', pts, PARTS.box.color, PARTS.box.dark, { size });
    pts.forEach((p) => { p.group = b.id; });
    const rigid = (i, j) => this.constraint(pts[i], pts[j], Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y), 1, 'rigid', b.id);
    rigid(0, 1); rigid(1, 2); rigid(2, 3); rigid(3, 0); rigid(0, 2); rigid(1, 3);
    return b;
  }

  addBeam(x1, y1, x2, y2) {
    const a = this.snapParticle(x1, y1) || this.particle(x1, y1, 1 / 60, 6, 'beam', 0, PARTS.beam.color, PARTS.beam.dark);
    const c = this.snapParticle(x2, y2) || this.particle(x2, y2, 1 / 60, 6, 'beam', 0, PARTS.beam.color, PARTS.beam.dark);
    const b = this.body('beam', [a, c], PARTS.beam.color, PARTS.beam.dark, { thick: PARTS.beam.thick });
    if (a.group === 0) a.group = b.id;
    if (c.group === 0) c.group = b.id;
    this.constraint(a, c, Math.hypot(a.x - c.x, a.y - c.y), 1, 'rigid', b.id);
    return b;
  }

  addWheel(x, y, r = PARTS.wheel.radius) {
    const p = this.particle(x, y, 1 / (r * r * 0.008), r, 'wheel', 0, PARTS.wheel.color, PARTS.wheel.dark);
    const b = this.body('wheel', [p], PARTS.wheel.color, PARTS.wheel.dark, { r, motor: true });
    p.group = b.id;
    return b;
  }

  addSpring(x1, y1, x2, y2) {
    const a = this.snapParticle(x1, y1) || this.particle(x1, y1, 1 / 60, 6, 'spring', 0, PARTS.spring.color, PARTS.spring.dark);
    const c = this.snapParticle(x2, y2) || this.particle(x2, y2, 1 / 60, 6, 'spring', 0, PARTS.spring.color, PARTS.spring.dark);
    const b = this.body('spring', [a, c], PARTS.spring.color, PARTS.spring.dark, { rest: Math.hypot(a.x - c.x, a.y - c.y) });
    if (a.group === 0) a.group = b.id;
    if (c.group === 0) c.group = b.id;
    this.constraint(a, c, b.extra.rest, 0.18, 'spring', b.id);
    return b;
  }

  addRope(x1, y1, x2, y2) {
    const a = this.snapParticle(x1, y1) || this.particle(x1, y1, 1 / 60, 5, 'rope', 0, PARTS.rope.color, PARTS.rope.dark);
    const c = this.snapParticle(x2, y2) || this.particle(x2, y2, 1 / 60, 5, 'rope', 0, PARTS.rope.color, PARTS.rope.dark);
    const b = this.body('rope', [a, c], PARTS.rope.color, PARTS.rope.dark, { rest: Math.hypot(a.x - c.x, a.y - c.y) });
    if (a.group === 0) a.group = b.id;
    if (c.group === 0) c.group = b.id;
    this.constraint(a, c, b.extra.rest, 1, 'rope', b.id);
    return b;
  }

  addPin(x, y) {
    const p = this.particle(x, y, 0, PARTS.pin.radius, 'pin', 0, PARTS.pin.color, PARTS.pin.dark);
    const b = this.body('pin', [p], PARTS.pin.color, PARTS.pin.dark, { r: PARTS.pin.radius });
    p.group = b.id;
    return b;
  }

  addBomb(x, y) {
    const p = this.particle(x, y, 1 / 200, PARTS.bomb.radius, 'bomb', 0, PARTS.bomb.color, PARTS.bomb.dark);
    const b = this.body('bomb', [p], PARTS.bomb.color, PARTS.bomb.dark, { r: PARTS.bomb.radius, fuse: 0 });
    p.group = b.id;
    return b;
  }

  addFan(x, y) {
    const p = this.particle(x, y, 0, PARTS.fan.radius, 'fan', 0, PARTS.fan.color, PARTS.fan.dark);
    const b = this.body('fan', [p], PARTS.fan.color, PARTS.fan.dark, { r: PARTS.fan.radius, angle: 0 });
    p.group = b.id;
    return b;
  }

  // ---------- removal ----------

  removeBody(id) {
    const b = this.bodies.find((v) => v.id === id);
    if (!b) return;
    for (const p of b.parts) p.dead = true;
    this.particles = this.particles.filter((p) => !p.dead);
    this.constraints = this.constraints.filter((c) => !c.a.dead && !c.b.dead);
    // Connectors that lost an endpoint die with it.
    const doomed = new Set();
    for (const other of this.bodies) {
      if (other.id === id) continue;
      if ((other.kind === 'beam' || other.kind === 'spring' || other.kind === 'rope')
        && other.parts.some((p) => p.dead)) doomed.add(other.id);
    }
    this.bodies = this.bodies.filter((v) => v.id !== id && !doomed.has(v.id));
    for (const d of doomed) this.constraints = this.constraints.filter((c) => c.group !== d);
  }

  bodyAt(x, y, maxDist = 26) {
    let best = null, bestD = maxDist;
    for (const b of this.bodies) {
      for (const p of b.parts) {
        const d = Math.hypot(p.x - x, p.y - y) - (p.r || 0);
        if (d < bestD) { bestD = d; best = b; }
      }
    }
    return best;
  }

  clear() {
    this.particles = [];
    this.constraints = [];
    this.bodies = [];
    this.fx = [];
    this.events = [];
    this.score = 0;
    this.explosions = 0;
  }

  // ---------- undo snapshots ----------

  snapshot() {
    const pIndex = new Map(this.particles.map((p, i) => [p, i]));
    return JSON.stringify({
      particles: this.particles.map((p) => [p.x, p.y, p.px, p.py, p.invMass, p.r, p.kind, p.group, p.color, p.dark]),
      constraints: this.constraints.map((c) => [pIndex.get(c.a), pIndex.get(c.b), c.rest, c.stiff, c.type, c.group]),
      bodies: this.bodies.map((b) => [b.id, b.kind, b.parts.map((p) => pIndex.get(p)), b.color, b.dark, b.extra]),
      nextBodyId,
    });
  }

  restore(json) {
    const data = JSON.parse(json);
    this.particles = data.particles.map((a) => ({ x: a[0], y: a[1], px: a[2], py: a[3], invMass: a[4], r: a[5], kind: a[6], group: a[7], color: a[8], dark: a[9], spin: 0, spinV: 0, grounded: false, dead: false, nx: 0, ny: 0 }));
    this.constraints = data.constraints.map((a) => ({ a: this.particles[a[0]], b: this.particles[a[1]], rest: a[2], stiff: a[3], type: a[4], group: a[5] }));
    this.bodies = data.bodies.map((a) => ({ id: a[0], kind: a[1], parts: a[2].map((i) => this.particles[i]), color: a[3], dark: a[4], extra: a[5] }));
    nextBodyId = data.nextBodyId;
    this.fx = [];
  }

  // ---------- effects ----------

  explode(x, y, radius = 190, power = 2600) {
    this.explosions++;
    for (const p of this.particles) {
      if (p.invMass === 0) continue;
      const dx = p.x - x, dy = p.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < radius) {
        const f = (1 - d / radius) * power;
        p.px -= (dx / d) * f * PHYS.dt * PHYS.dt * 60;
        p.py -= (dy / d) * f * PHYS.dt * PHYS.dt * 60;
      }
    }
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2, s = 60 + Math.random() * 420;
      this.fx.push({ x, y, px: x - Math.cos(a) * s * 0.016, py: y - Math.sin(a) * s * 0.016, life: 0.5 + Math.random() * 0.5, maxLife: 1, size: 2 + Math.random() * 4, color: ['#ffd94d', '#ff922b', '#ff6b6b', '#868e96'][i % 4], grav: 300 });
    }
    for (let i = 0; i < 10; i++) {
      this.fx.push({ x: x + (Math.random() - 0.5) * 40, y: y + (Math.random() - 0.5) * 40, px: x, py: y, life: 0.9, maxLife: 0.9, size: 8 + Math.random() * 14, color: '#adb5bd', grav: -60 });
    }
    this.events.push({ x, y, power: 1 });
  }

  dust(x, y, n, color = '#c9a06a') {
    for (let i = 0; i < n; i++) {
      this.fx.push({ x, y, px: x - (Math.random() - 0.5) * 90 * 0.016, py: y - Math.random() * 60 * 0.016, life: 0.4 + Math.random() * 0.3, maxLife: 0.7, size: 2 + Math.random() * 3, color, grav: 120 });
    }
  }

  // ---------- simulation ----------

  step() {
    const dt = PHYS.dt / PHYS.substeps;
    const dt2 = dt * dt;
    for (let s = 0; s < PHYS.substeps; s++) {
      this.time += dt;
      this.integrate(dt, dt2);
      for (let i = 0; i < PHYS.iterations; i++) this.solveConstraints();
      this.collide(dt);
    }
    this.updateFx(dt);
    // wheel spin + fan spin visuals
    for (const b of this.bodies) {
      if (b.kind === 'wheel') {
        const p = b.parts[0];
        p.spin += ((p.x - p.px) / dt / (b.extra.r || 26));
      }
      if (b.kind === 'fan') b.extra.angle += dt * 9;
    }
  }

  integrate(dt, dt2) {
    const g = PHYS.gravity * this.gravityScale;
    for (const p of this.particles) {
      if (p.invMass === 0) { p.px = p.x; p.py = p.y; continue; }
      const vx = (p.x - p.px) * PHYS.damping;
      const vy = (p.y - p.py) * PHYS.damping;
      p.px = p.x; p.py = p.y;
      let ax = this.wind * 22;
      let ay = g;
      // Motor wheels push themselves along the ground.
      if (this.motorOn && p.kind === 'wheel' && p.grounded) ax += 900;
      // Fans blow everything above them upward.
      for (const b of this.bodies) {
        if (b.kind !== 'fan') continue;
        const f = b.parts[0];
        const dx = p.x - f.x, dy = f.y - p.y;
        if (Math.abs(dx) < 70 && dy > 0 && dy < 260) {
          ay -= 2600 * (1 - dy / 260);
          ax += (dx > 0 ? 1 : -1) * 120 * (1 - dy / 260);
        }
      }
      p.x += vx + ax * dt2;
      p.y += vy + ay * dt2;
      p.grounded = false;
    }
  }

  solveConstraints() {
    for (const c of this.constraints) {
      const { a, b } = c;
      let dx = b.x - a.x, dy = b.y - a.y;
      let d = Math.hypot(dx, dy) || 0.0001;
      if (c.type === 'rope' && d <= c.rest) continue;
      const diff = (d - c.rest) / d;
      const w = a.invMass + b.invMass;
      if (w === 0) continue;
      const k = c.stiff * (c.type === 'spring' ? 0.5 : 1);
      const fa = (a.invMass / w) * diff * k;
      const fb = (b.invMass / w) * diff * k;
      a.x += dx * fa; a.y += dy * fa;
      b.x -= dx * fb; b.y -= dy * fb;
    }
  }

  collide(dt) {
    // Particle vs static segments. One-sided segments (ground, ramps,
    // platforms) only ever push a particle to their upper side, so nothing
    // can tunnel under the floor.
    //
    // Verlet rule: a positional correction must not become velocity. The
    // velocity is read BEFORE the push and written back (reflected, with
    // restitution and friction) afterwards; otherwise a 7 px push at
    // dt=1/120 injects 840 px/s of phantom speed and the scene explodes.
    for (const p of this.particles) {
      if (p.invMass === 0) continue;
      for (const s of this.segments) {
        const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
        const len2 = dx * dx + dy * dy || 1;
        let t = ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / len2;
        t = Math.max(0, Math.min(1, t));
        const cx = s.x1 + dx * t, cy = s.y1 + dy * t;
        let nx, ny, depth;
        if (s.oneSided) {
          // One-sided: the particle must actually touch the segment
          // (Euclidean distance < r) — the signed distance alone would
          // also fire for a particle far past an endpoint, on the wrong
          // side of the segment's infinite line, and teleport it.
          const d = Math.hypot(p.x - cx, p.y - cy);
          if (d >= p.r) continue;
          let ux = -dy, uy = dx;
          const nl = Math.hypot(ux, uy) || 1;
          ux /= nl; uy /= nl;
          if (uy > 0) { ux = -ux; uy = -uy; }
          const sd = (p.x - cx) * ux + (p.y - cy) * uy;
          nx = ux; ny = uy; depth = p.r - sd;
        } else {
          const vx = p.x - cx, vy = p.y - cy;
          const d = Math.hypot(vx, vy);
          if (d >= p.r || d < 0.0001) continue;
          nx = vx / d; ny = vy / d; depth = p.r - d;
        }
        const ovx = (p.x - p.px) / dt, ovy = (p.y - p.py) / dt;
        p.x += nx * depth; p.y += ny * depth;
        const vn = ovx * nx + ovy * ny;
        if (vn < 0) {
          const rest = p.kind === 'ball' ? 0.45 : PHYS.restitution;
          let vx = ovx - (1 + rest) * vn * nx;
          let vy = ovy - (1 + rest) * vn * ny;
          const tx = -ny, ty = nx;
          const vt = vx * tx + vy * ty;
          // Friction as a per-second rate: a 0.35 ground removes ~35% of
          // the sliding speed per second of contact, not per substep
          // (per-substep would stop a rolling ball in a tenth of a second).
          const f = 1 - Math.pow(1 - s.friction, dt);
          vx -= vt * f * tx;
          vy -= vt * f * ty;
          p.px = p.x - vx * dt;
          p.py = p.y - vy * dt;
          if (ny < -0.6) {
            p.grounded = true;
            if (-vn > 320) {
              this.events.push({ x: p.x, y: p.y, power: Math.min(1, -vn / 900) });
              this.dust(p.x, p.y + p.r * 0.7, 3);
              this.score += Math.min(12, Math.round(-vn / 60));
            }
          }
        } else {
          // Moving away: keep the pre-correction velocity; the push adds none.
          p.px = p.x - ovx * dt;
          p.py = p.y - ovy * dt;
        }
      }
    }
    // Particle vs particle. Same verlet rule: the push shifts prev by the
    // same amount, so separation adds no velocity; restitution is an
    // explicit impulse on the pre-correction relative velocity.
    const ps = this.particles;
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      for (let j = i + 1; j < ps.length; j++) {
        const b = ps[j];
        if (a.group !== 0 && a.group === b.group) continue; // same body: constraints hold it
        const minD = a.r + b.r;
        const dx = b.x - a.x, dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 >= minD * minD || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d, ny = dy / d;
        const overlap = minD - d;
        const w = a.invMass + b.invMass;
        if (w === 0) continue;
        const pa = (a.invMass / w) * overlap, pb = (b.invMass / w) * overlap;
        const avx = (a.x - a.px) / dt, avy = (a.y - a.py) / dt;
        const bvx = (b.x - b.px) / dt, bvy = (b.y - b.py) / dt;
        a.x -= nx * pa; a.y -= ny * pa; a.px -= nx * pa; a.py -= ny * pa;
        b.x += nx * pb; b.y += ny * pb; b.px += nx * pb; b.py += ny * pb;
        const rel = (bvx - avx) * nx + (bvy - avy) * ny;
        if (rel < 0) {
          const imp = -(1 + 0.3) * rel / w;
          a.px += nx * imp * a.invMass * dt; a.py += ny * imp * a.invMass * dt;
          b.px -= nx * imp * b.invMass * dt; b.py -= ny * imp * b.invMass * dt;
          if (rel < -260) {
            this.events.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, power: Math.min(1, -rel / 900) });
            this.score += Math.min(8, Math.round(-rel / 120));
          }
        }
      }
    }
    // Dynamic segments: beams and box edges are solid planks a ball can
    // roll on. Without this, a ball falls straight through a beam's line
    // (only its endpoint particles collide) and no bridge ever works.
    // Bodies sharing an endpoint particle with the segment are excluded,
    // so a beam welded to a box never shoves the box.
    for (const b of this.bodies) {
      let segs = null;
      if (b.kind === 'beam') segs = [[b.parts[0], b.parts[1], 6]];
      else if (b.kind === 'box') {
        const q = b.parts;
        segs = [[q[0], q[1], 4], [q[1], q[2], 4], [q[2], q[3], 4], [q[3], q[0], 4]];
      }
      if (!segs) continue;
      for (const [a, c, half] of segs) {
        const excluded = new Set([b.id, a.group, c.group]);
        for (const p of this.particles) {
          if (p.invMass === 0 || excluded.has(p.group)) continue;
          const dx = c.x - a.x, dy = c.y - a.y;
          const len2 = dx * dx + dy * dy || 1;
          let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
          t = Math.max(0, Math.min(1, t));
          const cx = a.x + dx * t, cy = a.y + dy * t;
          const vx0 = p.x - cx, vy0 = p.y - cy;
          const d = Math.hypot(vx0, vy0);
          const minD = p.r + half;
          if (d >= minD || d < 0.0001) continue;
          const nx = vx0 / d, ny = vy0 / d;
          const depth = minD - d;
          const ovx = (p.x - p.px) / dt, ovy = (p.y - p.py) / dt;
          p.x += nx * depth; p.y += ny * depth;
          const vn = ovx * nx + ovy * ny;
          if (vn < 0) {
            const rest = p.kind === 'ball' ? 0.4 : PHYS.restitution;
            let vx = ovx - (1 + rest) * vn * nx;
            let vy = ovy - (1 + rest) * vn * ny;
            const tx = -ny, ty = nx;
            const vt = vx * tx + vy * ty;
            const f = 1 - Math.pow(1 - 0.3, dt);
            vx -= vt * f * tx;
            vy -= vt * f * ty;
            p.px = p.x - vx * dt;
            p.py = p.y - vy * dt;
            if (ny < -0.6) {
              p.grounded = true;
              if (-vn > 320) {
                this.events.push({ x: p.x, y: p.y, power: Math.min(1, -vn / 900) });
                this.score += Math.min(12, Math.round(-vn / 60));
              }
            }
          } else {
            p.px = p.x - ovx * dt;
            p.py = p.y - ovy * dt;
          }
        }
      }
    }
    // Keep everything inside the walls (segments cover it, but clamp anyway).
    for (const p of this.particles) {
      if (p.invMass === 0) continue;
      if (p.x < p.r) p.x = p.r;
      if (p.x > FIELD.width - p.r) p.x = FIELD.width - p.r;
      if (p.y > FIELD.groundY + 40) { p.y = FIELD.groundY + 40; p.py = p.y; }
    }
  }

  updateFx(dt) {
    for (const f of this.fx) {
      const vx = f.x - f.px, vy = f.y - f.py;
      f.px = f.x; f.py = f.y;
      f.x += vx * 0.98;
      f.y += vy * 0.98 + f.grav * dt * dt;
      f.life -= dt;
    }
    this.fx = this.fx.filter((f) => f.life > 0);
    // Keep this step's impact events for the main loop (sound/shake), then clear.
    this.lastEvents = this.events;
    this.events = [];
  }
}
