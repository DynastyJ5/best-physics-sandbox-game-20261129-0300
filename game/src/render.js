// Tumbleworks rendering: sky, hills, ground, parts, effects, drag previews.
import { FIELD, COLORS } from './config.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBackground(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  g.addColorStop(0, COLORS.skyTop);
  g.addColorStop(0.55, COLORS.skyMid);
  g.addColorStop(1, COLORS.skyBot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Sun with a soft halo.
  const sx = 1090, sy = 96;
  const halo = ctx.createRadialGradient(sx, sy, 10, sx, sy, 110);
  halo.addColorStop(0, 'rgba(255,217,77,0.9)');
  halo.addColorStop(1, 'rgba(255,217,77,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sx - 110, sy - 110, 220, 220);
  ctx.fillStyle = COLORS.sun;
  ctx.beginPath(); ctx.arc(sx, sy, 42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(sx - 12, sy - 12, 12, 0, Math.PI * 2); ctx.fill();
  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 340 + time * 12) % 1500) - 120;
    const cy = 70 + i * 46;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 62, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 44, cy + 6, 46, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 48, cy + 7, 40, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Parallax hills.
  ctx.fillStyle = COLORS.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, FIELD.groundY);
  for (let x = 0; x <= FIELD.width; x += 80) ctx.lineTo(x, FIELD.groundY - 70 - Math.sin(x * 0.006 + 1.2) * 46);
  ctx.lineTo(FIELD.width, FIELD.groundY);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = COLORS.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, FIELD.groundY);
  for (let x = 0; x <= FIELD.width; x += 80) ctx.lineTo(x, FIELD.groundY - 34 - Math.sin(x * 0.009 + 4.0) * 26);
  ctx.lineTo(FIELD.width, FIELD.groundY);
  ctx.closePath(); ctx.fill();
}

export function drawGround(ctx, world) {
  // Dirt below the ground line, then the grass strip on top.
  ctx.fillStyle = COLORS.ground;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
  ctx.fillStyle = COLORS.groundDark;
  for (let x = 20; x < FIELD.width; x += 90) {
    ctx.beginPath(); ctx.ellipse(x, FIELD.groundY + 34, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 44, FIELD.groundY + 56, 11, 5, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = COLORS.groundTop;
  ctx.fillRect(0, FIELD.groundY - 8, FIELD.width, 12);
  ctx.fillStyle = '#4e8a3f';
  for (let x = 8; x < FIELD.width; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x, FIELD.groundY - 8);
    ctx.lineTo(x + 5, FIELD.groundY - 18 - (x % 52 === 0 ? 4 : 0));
    ctx.lineTo(x + 10, FIELD.groundY - 8);
    ctx.closePath(); ctx.fill();
  }
  // Static segments that are not the ground line: platforms, ramps, basket.
  ctx.lineCap = 'round';
  for (const s of world.segments) {
    const isGround = s.y1 === FIELD.groundY && s.y2 === FIELD.groundY;
    const isWall = s.x1 === s.x2 && (s.x1 === 0 || s.x1 === FIELD.width);
    if (isGround || isWall) continue;
    ctx.strokeStyle = COLORS.woodDark;
    ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
    ctx.strokeStyle = COLORS.wood;
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
  }
}

function drawBody(ctx, b, time) {
  const [a] = b.parts;
  ctx.save();
  if (b.kind === 'ball') {
    const p = a;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(p.x, FIELD.groundY + 4, p.r * 0.9, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(p.x - p.r * 0.32, p.y - p.r * 0.36, p.r * 0.34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = p.dark;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r - 1.5, 0, Math.PI * 2); ctx.stroke();
    if (b.extra.isCrown) {
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.moveTo(p.x - 12, p.y - p.r - 2);
      ctx.lineTo(p.x - 6, p.y - p.r - 16);
      ctx.lineTo(p.x, p.y - p.r - 4);
      ctx.lineTo(p.x + 6, p.y - p.r - 16);
      ctx.lineTo(p.x + 12, p.y - p.r - 2);
      ctx.closePath(); ctx.fill();
    }
  } else if (b.kind === 'box') {
    const pts = b.parts;
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.beginPath();
    ctx.moveTo(pts[0].x, FIELD.groundY + 4);
    ctx.lineTo(pts[1].x, FIELD.groundY + 4);
    ctx.lineTo(pts[2].x, FIELD.groundY + 4);
    ctx.lineTo(pts[3].x, FIELD.groundY + 4);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[1].x, pts[1].y);
    ctx.lineTo(pts[2].x, pts[2].y); ctx.lineTo(pts[3].x, pts[3].y);
    ctx.closePath();
    ctx.fillStyle = b.color; ctx.fill();
    ctx.strokeStyle = b.dark; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pts[0].x + 4, pts[0].y + 4); ctx.lineTo(pts[1].x - 4, pts[1].y + 4);
    ctx.stroke();
    // Cross planks.
    ctx.strokeStyle = b.dark; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[2].x, pts[2].y);
    ctx.moveTo(pts[1].x, pts[1].y); ctx.lineTo(pts[3].x, pts[3].y);
    ctx.stroke();
  } else if (b.kind === 'beam') {
    const [p, q] = b.parts;
    ctx.strokeStyle = b.dark;
    ctx.lineWidth = (b.extra.thick || 12) + 4;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
    ctx.strokeStyle = b.color;
    ctx.lineWidth = b.extra.thick || 12;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
    ctx.fillStyle = '#fff';
    for (const e of [p, q]) {
      ctx.beginPath(); ctx.arc(e.x, e.y, 4, 0, Math.PI * 2); ctx.fill();
    }
  } else if (b.kind === 'wheel') {
    const p = a;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(p.x, FIELD.groundY + 4, p.r * 0.95, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = p.dark;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r - 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const an = p.spin + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(an) * (p.r - 6), p.y + Math.sin(an) * (p.r - 6));
      ctx.stroke();
    }
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.fill();
  } else if (b.kind === 'spring') {
    const [p, q] = b.parts;
    const dx = q.x - p.x, dy = q.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    ctx.strokeStyle = b.dark;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    const coils = 7;
    for (let i = 1; i < coils; i++) {
      const t = i / coils;
      const off = (i % 2 === 0 ? 1 : -1) * 13;
      ctx.lineTo(p.x + dx * t + nx * off, p.y + dy * t + ny * off);
    }
    ctx.lineTo(q.x, q.y);
    ctx.stroke();
    ctx.fillStyle = b.color;
    for (const e of [p, q]) { ctx.beginPath(); ctx.arc(e.x, e.y, 8, 0, Math.PI * 2); ctx.fill(); }
  } else if (b.kind === 'rope') {
    const [p, q] = b.parts;
    ctx.strokeStyle = b.dark;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
  } else if (b.kind === 'pin') {
    const p = a;
    ctx.fillStyle = '#495057';
    ctx.beginPath(); ctx.arc(p.x, p.y, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f1f3f5';
    ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#868e96';
    ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
  } else if (b.kind === 'bomb') {
    const p = a;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(p.x, FIELD.groundY + 4, p.r * 0.9, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(p.x - 5, p.y - 6, 5, 0, Math.PI * 2); ctx.fill();
    // Fuse + spark.
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(p.x + 6, p.y - p.r + 2); ctx.quadraticCurveTo(p.x + 14, p.y - p.r - 8, p.x + 10, p.y - p.r - 12); ctx.stroke();
    const flick = 3 + Math.sin(time * 18) * 1.5;
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(p.x + 10, p.y - p.r - 13, flick, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff922b';
    ctx.beginPath(); ctx.arc(p.x + 10, p.y - p.r - 13, flick * 0.55, 0, Math.PI * 2); ctx.fill();
  } else if (b.kind === 'fan') {
    const p = a;
    ctx.fillStyle = '#868e96';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#dee2e6';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = p.color;
    for (let i = 0; i < 3; i++) {
      const an = b.extra.angle + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.ellipse(p.x + Math.cos(an) * 9, p.y + Math.sin(an) * 9, 12, 5, an, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = p.dark;
    ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.fill();
    // Air column hint.
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 8]);
    ctx.beginPath(); ctx.moveTo(p.x - 30, p.y - 30); ctx.lineTo(p.x - 44, p.y - 130); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p.x + 30, p.y - 30); ctx.lineTo(p.x + 44, p.y - 130); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

export function drawFx(ctx, world) {
  for (const f of world.fx) {
    const a = Math.max(0, f.life / f.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = f.color;
    ctx.beginPath(); ctx.arc(f.x, f.y, f.size * (0.5 + a * 0.5), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawDragPreview(ctx, drag) {
  if (!drag || !drag.start) return;
  const { start, current, tool } = drag;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  if (tool === 'beam' || tool === 'spring' || tool === 'rope') {
    ctx.beginPath(); ctx.moveTo(start.x, start.y); ctx.lineTo(current.x, current.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(start.x, start.y, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(current.x, current.y, 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawGoalMarkers(ctx, world, sceneName) {
  ctx.save();
  ctx.font = '700 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  if (sceneName === 'bridge') {
    ctx.fillStyle = '#e03131';
    ctx.fillText('▼ GAP — build across! ▼', 640, FIELD.groundY - 64);
  }
  if (sceneName === 'basket') {
    ctx.fillStyle = '#e8590c';
    ctx.fillText('★ HOOP ★', 1020, FIELD.groundY - 190);
  }
  if (sceneName === 'tower') {
    ctx.fillStyle = '#e03131';
    ctx.fillText('▼ KNOCK THE CROWN OFF ▼', 760, 120);
  }
  ctx.restore();
}

export function drawWorld(ctx, world, view) {
  const shake = view.shake || 0;
  ctx.save();
  if (shake > 0.5) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  drawBackground(ctx, world.time);
  drawGround(ctx, world);
  drawGoalMarkers(ctx, world, view.sceneName);
  for (const b of world.bodies) drawBody(ctx, b, world.time);
  drawFx(ctx, world);
  drawDragPreview(ctx, view.drag);
  ctx.restore();
}
