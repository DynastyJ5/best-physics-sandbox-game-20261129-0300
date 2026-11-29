// Tumbleworks — game loop, toolbar, scenes, challenges, undo, screenshots.
import { FIELD, PHYS, PARTS } from './config.js';
import { mulberry32 } from './random.js';
import { World } from './world.js';
import { loadScene, SCENES } from './scenes.js';
import { stageShot } from './shots.js';
import { drawWorld } from './render.js';
import { Input } from './input.js';
import { sfx, setEnabled as setSound, isEnabled as soundOn, unlock as unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const world = new World();
const rng = mulberry32((Date.now() % 100000) | 0);

const els = {
  play: document.getElementById('btn-play'),
  reset: document.getElementById('btn-reset'),
  clear: document.getElementById('btn-clear'),
  sound: document.getElementById('btn-sound'),
  scene: document.getElementById('btn-scene'),
  motor: document.getElementById('btn-motor'),
  boom: document.getElementById('btn-boom'),
  toast: document.getElementById('toast'),
  score: document.getElementById('score-val'),
  parts: document.getElementById('parts-val'),
  gravity: document.getElementById('sl-gravity'),
  wind: document.getElementById('sl-wind'),
  hint: document.getElementById('hint'),
};

const state = {
  playing: false,
  sceneName: 'yard',
  tool: 'ball',
  undoStack: [],
  goals: { tower: false, bridge: false, basket: false },
  shake: 0,
  shotMode: false,
  frame: 0,
};

const view = { drag: null, sceneName: 'yard', shake: 0 };

// ---------- helpers ----------

function toast(msg, ms = 2200) {
  els.toast.textContent = msg;
  els.toast.style.display = 'block';
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { els.toast.style.display = 'none'; }, ms);
}

function snapshot() {
  state.undoStack.push(world.snapshot());
  if (state.undoStack.length > 40) state.undoStack.shift();
}

function undo() {
  const snap = state.undoStack.pop();
  if (!snap) return;
  world.restore(snap);
  sfx.erase();
  updateHud();
}

function updateHud() {
  els.score.textContent = String(world.score);
  els.parts.textContent = `${world.bodies.length} parts built`;
}

function setPlaying(v) {
  state.playing = v;
  els.play.textContent = v ? '❚❚ Pause' : '▶ Play';
  els.play.classList.toggle('paused', !v);
}

function selectTool(tool) {
  state.tool = tool;
  input.tool = tool;
  document.querySelectorAll('.tool[data-tool]').forEach((el) => {
    el.classList.toggle('on', el.dataset.tool === tool);
  });
}

function markGoal(id) {
  if (state.goals[id]) return;
  state.goals[id] = true;
  world.score += 500;
  const row = document.getElementById(`goal-${id}`);
  if (row) {
    row.classList.add('done');
    row.querySelector('.stars').textContent = '★';
  }
  if (!state.shotMode) {
    toast('★ Challenge complete! +500');
    sfx.chime();
  }
  updateHud();
}

function checkGoals() {
  if (!state.playing) return;
  // Tower: the red crown has left its perch.
  if (!state.goals.tower) {
    const crown = world.bodies.find((b) => b.extra.isCrown);
    if (crown) {
      const p = crown.parts[0];
      if (p.y > FIELD.groundY - 110 || Math.abs(p.x - 760) > 130) markGoal('tower');
    }
  }
  // Bridge: the ball made it to the far side.
  if (!state.goals.bridge) {
    const ball = world.bodies.find((b) => b.extra.goal === 'bridge-ball');
    if (ball) {
      const p = ball.parts[0];
      if (p.x > 770 && p.y > FIELD.groundY - 80) markGoal('bridge');
    }
  }
  // Basket: any goal ball inside the hoop.
  if (!state.goals.basket) {
    for (const b of world.bodies) {
      if (b.extra.goal !== 'basket-ball' && b.extra.goal !== 'basket-ball2') continue;
      const p = b.parts[0];
      if (p.x > 972 && p.x < 1068 && p.y > FIELD.groundY - 170 && p.y < FIELD.groundY - 60) {
        markGoal('basket');
        break;
      }
    }
  }
}

// ---------- build actions ----------

function placePart(tool, x, y, size, x2, y2) {
  if (x < 8 || x > FIELD.width - 8 || y < 8 || y > FIELD.groundY + 30) return;
  snapshot();
  const s = size || 1;
  if (tool === 'ball') world.addBall(x, y, Math.round(PARTS.ball.radius * s));
  else if (tool === 'box') world.addBox(x, y, Math.round(PARTS.box.size * s));
  else if (tool === 'wheel') world.addWheel(x, y, Math.round(PARTS.wheel.radius * s));
  else if (tool === 'pin') world.addPin(x, y);
  else if (tool === 'bomb') world.addBomb(x, y);
  else if (tool === 'fan') world.addFan(x, y);
  else if (tool === 'beam' && x2 !== undefined) world.addBeam(x, y, x2, y2);
  else if (tool === 'spring' && x2 !== undefined) world.addSpring(x, y, x2, y2);
  else if (tool === 'rope' && x2 !== undefined) world.addRope(x, y, x2, y2);
  if (tool === 'spring') sfx.spring();
  else sfx.place();
  updateHud();
}

function eraseAt(x, y) {
  const b = world.bodyAt(x, y, 30);
  if (!b) return;
  snapshot();
  world.removeBody(b.id);
  sfx.erase();
  updateHud();
}

function blastAt(x, y) {
  world.explode(x, y, 200, 3000);
  state.shake = 14;
  sfx.boom();
  updateHud();
}

function loadSceneByName(name) {
  state.sceneName = name;
  view.sceneName = name;
  loadScene(world, name, rng);
  state.goals = { tower: false, bridge: false, basket: false };
  document.querySelectorAll('#goals .goal').forEach((row) => {
    row.classList.remove('done');
    row.querySelector('.stars').textContent = '☆';
  });
  state.undoStack.length = 0;
  updateHud();
}

// ---------- scenes menu ----------

const menu = document.createElement('div');
menu.id = 'scene-menu';
menu.style.cssText = 'position:absolute;top:56px;right:12px;z-index:8;background:rgba(16,28,48,.95);border:2px solid rgba(255,255,255,.3);border-radius:12px;padding:6px;display:none;min-width:190px;';
Object.keys(SCENES).forEach((key) => {
  const b = document.createElement('button');
  b.textContent = SCENES[key].name;
  b.style.cssText = 'display:block;width:100%;text-align:left;background:none;border:none;color:#fff;font:700 14px "Trebuchet MS",sans-serif;padding:9px 10px;border-radius:8px;cursor:pointer;';
  b.onmouseenter = () => { b.style.background = '#33507c'; };
  b.onmouseleave = () => { b.style.background = 'none'; };
  b.onclick = () => { loadSceneByName(key); menu.style.display = 'none'; sfx.click(); };
  menu.appendChild(b);
});
document.getElementById('stage').appendChild(menu);
els.scene.addEventListener('click', () => {
  menu.style.display = menu.style.display === 'none' ? 'block' : 'none';
  sfx.click();
});

// ---------- input ----------

const input = new Input(canvas, {
  onToolUse: (tool, x, y, size, x2, y2) => { unlockAudio(); placePart(tool, x, y, size, x2, y2); },
  onErase: (x, y) => { unlockAudio(); eraseAt(x, y); },
  onBlast: (x, y) => { unlockAudio(); blastAt(x, y); },
  onDrag: (drag) => { view.drag = drag; },
  onHover: () => {},
  onPlayToggle: () => setPlaying(!state.playing),
  onUndo: () => undo(),
  onSelectTool: (tool) => selectTool(tool),
});

// ---------- toolbar wiring ----------

document.querySelectorAll('.tool[data-tool]').forEach((el) => {
  el.addEventListener('click', () => {
    unlockAudio();
    sfx.click();
    if (el.id === 'btn-motor') {
      world.motorOn = !world.motorOn;
      el.classList.toggle('on', world.motorOn);
      return;
    }
    selectTool(el.dataset.tool);
  });
});
els.play.addEventListener('click', () => { unlockAudio(); setPlaying(!state.playing); sfx.click(); });
els.reset.addEventListener('click', () => { unlockAudio(); loadSceneByName(state.sceneName); setPlaying(false); sfx.click(); });
els.clear.addEventListener('click', () => {
  unlockAudio();
  snapshot();
  world.clear();
  world.groundFlat();
  state.goals = { tower: false, bridge: false, basket: false };
  updateHud();
  sfx.erase();
});
els.sound.addEventListener('click', () => {
  setSound(!soundOn());
  els.sound.innerHTML = soundOn() ? '🔊 Sound' : '🔇 Muted';
  if (soundOn()) sfx.click();
});
els.gravity.addEventListener('input', () => { world.gravityScale = els.gravity.value / 100; });
els.wind.addEventListener('input', () => { world.wind = Number(els.wind.value); });
document.addEventListener('click', (e) => {
  if (!menu.contains(e.target) && e.target !== els.scene) menu.style.display = 'none';
});

// ---------- main loop ----------

function frame() {
  state.frame++;
  if (state.playing) {
    world.step();
    checkGoals();
    // Impact sounds + shake from this step's events.
    const evs = world.lastEvents || [];
    let loud = 0;
    for (const ev of evs) {
      if (ev.power > 0.5 && loud < 2) { sfx.thud(ev.power); loud++; }
      if (ev.power > 0.65) state.shake = Math.max(state.shake, ev.power * 9);
    }
  }
  state.shake *= 0.86;
  if (state.shake < 0.3) state.shake = 0;
  view.shake = state.shake;
  drawWorld(ctx, world, view);
  if (state.frame % 12 === 0) updateHud();
  requestAnimationFrame(frame);
}

// ---------- boot ----------

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  state.shotMode = true;
  const seed = Number(params.get('seed') || 1);
  const staged = stageShot(shot, world, seed);
  state.sceneName = staged.scene;
  view.sceneName = staged.scene;
  state.playing = false; // freeze the staged frame for the screenshot
  setPlaying(false);
  els.hint.style.display = 'none';
  updateHud();
  drawWorld(ctx, world, view);
  window.__shotReady = true;
} else {
  loadSceneByName('yard');
  setPlaying(false);
}
requestAnimationFrame(frame);
