// Preset scenes. Each builder takes (world, rng) and fills it with static
// segments and parts. Bodies tagged extra.goal drive the challenge checks.
import { FIELD } from './config.js';
import { range } from './random.js';

function boxTower(world, cx, baseY, floors, size = 46) {
  for (let f = 0; f < floors; f++) {
    const y = baseY - size / 2 - f * size;
    const n = f % 2 === 0 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const x = cx + (i - (n - 1) / 2) * (size + 2);
      world.addBox(x, y, size, (Math.random() - 0.5) * 0.02);
    }
    if (f % 2 === 0 && f < floors - 1) {
      world.addBeam(cx - size - 4, y - size / 2 - 4, cx + size + 4, y - size / 2 - 4);
    }
  }
}

export const SCENES = {
  yard: {
    name: 'Empty Yard',
    build(world) {
      world.groundFlat();
      // A starter tower so the yard is not bare.
      boxTower(world, 640, FIELD.groundY, 4, 46);
      world.addBall(420, FIELD.groundY - 22, 22);
      world.addBall(880, FIELD.groundY - 18, 18);
      const w = world.addWheel(980, FIELD.groundY - 26, 26);
      w.extra.motor = true;
      // A hanging beam mobile from a pin, for instant motion.
      world.addPin(470, 80);
      world.addRope(470, 80, 430, 200);
      world.addBeam(380, 220, 530, 220);
      world.addBall(400, 252, 16);
      world.addBall(510, 252, 16);
    },
  },

  tower: {
    name: 'Topple the Tower',
    build(world) {
      world.groundFlat();
      boxTower(world, 760, FIELD.groundY, 6, 46);
      const crown = world.addBall(760, FIELD.groundY - 6 * 46 - 34, 20);
      crown.parts[0].color = '#e03131';
      crown.parts[0].dark = '#7f1d1d';
      crown.extra.goal = 'tower-crown';
      crown.extra.isCrown = true;
      // Wrecking ball on a rope, hanging from a pin crane on the left.
      world.addPin(330, 120);
      const wb = world.addBall(330, 300, 30);
      wb.parts[0].color = '#495057';
      wb.parts[0].dark = '#212529';
      wb.extra.goal = 'wrecker';
      const rope = world.addRope(330, 120, 330, 272);
      rope.extra.goal = 'wrecker-rope';
      // A couple of loose boxes to throw.
      world.addBox(150, FIELD.groundY - 22, 44);
      world.addBall(120, FIELD.groundY - 18, 18);
    },
  },

  bridge: {
    name: 'Bridge the Gap',
    build(world) {
      const gapL = 540, gapR = 740;
      world.groundWithGap(gapL, gapR);
      // Ball waiting on the left platform. Kept 50 px clear of the loose
      // beams: a beam endpoint within snapParticle's 22 px would weld the
      // ball to the beam and the constraint would yank it back.
      const ball = world.addBall(470, FIELD.groundY - 20, 20);
      ball.extra.goal = 'bridge-ball';
      // Loose beams and boxes to build with.
      world.addBeam(300, FIELD.groundY - 6, 420, FIELD.groundY - 6);
      world.addBeam(180, FIELD.groundY - 6, 300, FIELD.groundY - 6);
      world.addBox(220, FIELD.groundY - 22, 44);
      world.addBox(280, FIELD.groundY - 22, 44);
      world.addWheel(900, FIELD.groundY - 26, 26);
      world.addBall(1000, FIELD.groundY - 18, 16);
      // A signpost: two pins marking the gap edges.
      world.addPin(gapL, FIELD.groundY - 40);
      world.addPin(gapR, FIELD.groundY - 40);
    },
  },

  basket: {
    name: 'Basket Shot',
    build(world) {
      world.groundFlat();
      // Hoop: a U-shaped basket on the right, made of static segments.
      const bx = 1020, by = FIELD.groundY - 120;
      world.addSegment(bx - 46, by, bx - 46, by + 46, 0.1);
      world.addSegment(bx + 46, by, bx + 46, by + 46, 0.1);
      world.addSegment(bx - 46, by + 46, bx + 46, by + 46, 0.1, true);
      world.addSegment(bx - 46, by - 6, bx - 46, by - 26, 0.1);
      world.addSegment(bx + 46, by - 6, bx + 46, by - 26, 0.1);
      // A ramp on the left to launch from.
      world.addSegment(180, FIELD.groundY, 420, FIELD.groundY - 150, 0.05, true);
      world.addSegment(420, FIELD.groundY - 150, 470, FIELD.groundY - 150, 0.05, true);
      const ball = world.addBall(240, FIELD.groundY - 180, 20);
      ball.extra.goal = 'basket-ball';
      world.addBall(120, FIELD.groundY - 18, 16);
      world.addBox(560, FIELD.groundY - 22, 44);
      world.addSpring(700, FIELD.groundY - 8, 700, FIELD.groundY - 120);
      const b2 = world.addBall(700, FIELD.groundY - 150, 18);
      b2.extra.goal = 'basket-ball2';
    },
  },

  rube: {
    name: 'Rube Run',
    build(world, rng) {
      world.groundFlat();
      // High ledge on the left, ball ready to roll down a ramp.
      world.addSegment(80, 190, 330, 190, 0.05, true);
      world.addSegment(80, 190, 80, 240, 0.05);
      const starter = world.addBall(140, 160, 20);
      starter.extra.goal = 'rube-ball';
      world.addSegment(330, 190, 560, FIELD.groundY - 60, 0.05, true);
      // Domino row across the middle.
      for (let i = 0; i < 6; i++) {
        const d = world.addBox(620 + i * 52, FIELD.groundY - 46, 40);
        d.parts.forEach((p) => { p.color = '#9775fa'; p.dark = '#5f3dc4'; });
      }
      // A wheel at the end of the dominoes, a springboard, and a basket.
      world.addWheel(980, FIELD.groundY - 26, 26);
      world.addSpring(1080, FIELD.groundY - 8, 1080, FIELD.groundY - 130);
      const b2 = world.addBall(1080, FIELD.groundY - 160, 18);
      b2.extra.goal = 'rube-ball2';
      // Hanging beam mobile from a pin, for chaos.
      world.addPin(760, 90);
      world.addRope(760, 90, 700, 210);
      world.addBeam(640, 230, 820, 230);
      world.addBall(660, 260, 16);
      world.addBall(800, 260, 16);
      void rng;
    },
  },
};

export function loadScene(world, name, rng) {
  world.clear();
  const scene = SCENES[name] || SCENES.yard;
  scene.build(world, rng);
  return scene.name;
}
