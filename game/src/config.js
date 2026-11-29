// Tumbleworks — shared constants. All sizes in canvas pixels (1280x720 stage).
export const FIELD = { width: 1280, height: 720, groundY: 560 };

// Physics tuning (verlet / position-based dynamics).
export const PHYS = {
  gravity: 1500,        // px/s^2 at gravity slider 100%
  dt: 1 / 60,           // fixed step
  substeps: 2,          // substeps per frame
  iterations: 10,       // constraint solver passes per substep
  damping: 0.999,       // air drag on verlet velocity
  groundFriction: 0.35, // tangential velocity kept when sliding on ground
  wallFriction: 0.2,
  restitution: 0.25,    // bounciness used in the velocity fix-up
  maxParticles: 600,
  maxConstraints: 1200,
};

// Part catalogue: what the toolbar builds.
export const PARTS = {
  ball:   { name: 'Ball',   color: '#ff6b6b', dark: '#c92a2a', radius: 20 },
  box:    { name: 'Box',    color: '#ffa94d', dark: '#d9480f', size: 44 },
  beam:   { name: 'Beam',   color: '#9775fa', dark: '#5f3dc4', thick: 12 },
  wheel:  { name: 'Wheel',  color: '#4dabf7', dark: '#1971c2', radius: 26 },
  spring: { name: 'Spring', color: '#69db7c', dark: '#2b8a3e', thick: 6 },
  rope:   { name: 'Rope',   color: '#e599f7', dark: '#862e9c', thick: 4 },
  pin:    { name: 'Pin',    color: '#ced4da', dark: '#868e96', radius: 9 },
  bomb:   { name: 'Bomb',   color: '#343a40', dark: '#000000', radius: 16 },
  fan:    { name: 'Fan',    color: '#3bc9db', dark: '#0b7285', radius: 22 },
};

// Palette for the world.
export const COLORS = {
  skyTop: '#7ec8f7',
  skyMid: '#bfe6fb',
  skyBot: '#e8f7ff',
  sun: '#ffd94d',
  hillFar: '#a8d8a0',
  hillNear: '#7cc47f',
  ground: '#8a5a2b',
  groundTop: '#69a84f',
  groundDark: '#5e3a17',
  wood: '#b08954',
  woodDark: '#7a5a30',
  basket: '#e8590c',
  text: '#10233d',
};

// Challenge definitions (ids match the DOM goal rows).
export const GOALS = {
  tower:  { label: 'Topple the Tower', done: false },
  bridge: { label: 'Bridge the Gap', done: false },
  basket: { label: 'Basket Shot', done: false },
};

// Screenshot scenes staged by shots.js (?shot=<name>&seed=<n>).
export const SHOTS = ['1-start', '2-play', '3-collapse', '4-flight'];
