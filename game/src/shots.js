// Staged screenshot scenes (?shot=<name>&seed=<n>). Each one builds a real
// scene with the game's own rules, plays it forward a fixed number of steps,
// and leaves a frame that shows the game as it really plays: parts in motion,
// a structure mid-collapse or mid-flight, the toolbar, and a visible result.
import { FIELD } from './config.js';
import { mulberry32 } from './random.js';
import { loadScene } from './scenes.js';

const DT = 1 / 120; // the sim's substep dt (PHYS.dt / PHYS.substeps): a kick
// sets prev so (pos - prev) / DT equals the wanted velocity.

function kick(p, vx, vy) {
  p.px = p.x - vx * DT;
  p.py = p.y - vy * DT;
}

function run(world, steps) {
  for (let i = 0; i < steps; i++) world.step();
}

function findBody(world, pred) {
  return world.bodies.find(pred);
}

export function stageShot(name, world, seed = 1) {
  const rng = mulberry32(seed);
  world.gravityScale = 1;
  world.wind = 0;
  world.motorOn = true;

  if (name === '2-play') {
    // Tower scene: drop a heavy crate on the tower and swing the wrecker in.
    loadScene(world, 'tower', rng);
    const crate = world.addBox(760, 90, 60, 0.2);
    crate.parts.forEach((p) => { p.color = '#495057'; p.dark = '#212529'; });
    const wrecker = findBody(world, (b) => b.extra.goal === 'wrecker');
    if (wrecker) kick(wrecker.parts[0], 520, 0);
    run(world, 78); // ~1.3 s: tower mid-collapse, crown falling, dust in the air
    return { scene: 'tower', playing: true, title: 'Tower under attack' };
  }

  if (name === '3-collapse') {
    // Bridge scene: one long rigid beam resting on both banks, ball rolling
    // across it. (Two beams pinned at the middle fold into a V — a single
    // beam is the deck that holds.)
    loadScene(world, 'bridge', rng);
    world.addBeam(500, FIELD.groundY - 6, 780, FIELD.groundY - 6);
    const ball = findBody(world, (b) => b.extra.goal === 'bridge-ball');
    if (ball) {
      const p = ball.parts[0];
      // Start clear of the gap-edge pin at (540,520) (r 8): the ball must
      // be >28 px from it or the pin shoves it back off the beam.
      p.x = 580; p.y = FIELD.groundY - 26;
      p.px = p.x; p.py = p.y;
      kick(p, 120, 0);
    }
    run(world, 75); // ~1.25 s: ball mid-gap on the deck
    return { scene: 'bridge', playing: true, title: 'Bridge under load' };
  }

  if (name === '4-flight') {
    // Basket scene: launch the ball up the ramp, arcing toward the hoop.
    loadScene(world, 'basket', rng);
    const ball = findBody(world, (b) => b.extra.goal === 'basket-ball');
    if (ball) {
      const p = ball.parts[0];
      p.x = 430; p.y = FIELD.groundY - 190;
      p.px = p.x; p.py = p.y;
      kick(p, 480, -780);
    }
    const springBall = findBody(world, (b) => b.extra.goal === 'basket-ball2');
    if (springBall) kick(springBall.parts[0], 0, -500);
    run(world, 66); // ~1.1 s: ball arcing toward the hoop, spring ball bouncing
    return { scene: 'basket', playing: true, title: 'Basket shot in flight' };
  }

  // Default: 1-start — the yard at rest, build mode, toolbar front and centre.
  loadScene(world, 'yard', rng);
  return { scene: 'yard', playing: false, title: 'Build your machine' };
}
