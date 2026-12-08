import * as THREE from 'three';

// ---------------------------------------------------------------
// Tuning: change these to make the game easier or harder.
// ---------------------------------------------------------------
const LANE_WIDTH = 2.2;
const LANES = [-1, 0, 1];
const START_SPEED = 14;       // units per second
const MAX_SPEED = 38;
const SPEED_GAIN = 0.35;      // extra speed per second of play
const JUMP_VELOCITY = 9.5;
const GRAVITY = 26;
const SPAWN_AHEAD = 120;      // how far ahead new rows appear
const DESPAWN_BEHIND = 12;
const PLAYER_RADIUS = 0.55;
const CRYSTAL_POINTS = 25;

const COLORS = {
  bg: 0x10141b,
  ground: 0x171d27,
  grid: '#2f5378',
  accent: 0x93bee9,
  wall: 0x4b5a70,
  wallEdge: 0x93bee9,
  gate: 0xe0a458,
};

// ---------------------------------------------------------------
// Renderer, scene and camera
// ---------------------------------------------------------------
const canvas = document.getElementById('scene');
const dpr = Math.min(window.devicePixelRatio || 1, 2);
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: dpr < 2,           // high-DPI screens look fine without it, and it saves battery
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(dpr);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(COLORS.bg);
scene.fog = new THREE.Fog(COLORS.bg, 30, SPAWN_AHEAD - 10);

const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 200);

scene.add(new THREE.HemisphereLight(0xbcd6f2, 0x10141b, 1.1));
const sun = new THREE.DirectionalLight(0xffffff, 1.4);
sun.position.set(4, 10, 6);
scene.add(sun);

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // On a tall phone screen, widen the view so all three lanes stay visible.
  camera.fov = camera.aspect < 1 ? 60 + (1 - camera.aspect) * 30 : 60;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------
// Ground with a scrolling grid
// ---------------------------------------------------------------
function makeGridTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = '#171d27';
  g.fillRect(0, 0, size, size);
  g.strokeStyle = COLORS.grid;
  g.lineWidth = 4;
  g.strokeRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

const GROUND_LENGTH = 220;
const gridTex = makeGridTexture();
gridTex.repeat.set(3, GROUND_LENGTH / LANE_WIDTH);
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(LANE_WIDTH * 3, GROUND_LENGTH),
  new THREE.MeshStandardMaterial({ map: gridTex, roughness: 0.9 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.z = -GROUND_LENGTH / 2 + 20;
scene.add(ground);

// Glowing rails along both edges of the track.
const railGeo = new THREE.BoxGeometry(0.12, 0.12, GROUND_LENGTH);
const railMat = new THREE.MeshBasicMaterial({ color: COLORS.accent });
for (const side of [-1, 1]) {
  const rail = new THREE.Mesh(railGeo, railMat);
  rail.position.set(side * LANE_WIDTH * 1.5, 0.06, ground.position.z);
  scene.add(rail);
}

// Distant floating shards for a sense of depth.
const shardGeo = new THREE.OctahedronGeometry(1);
const shardMat = new THREE.MeshStandardMaterial({ color: 0x2f5378, flatShading: true, roughness: 0.6 });
const shards = [];
for (let i = 0; i < 40; i++) {
  const s = new THREE.Mesh(shardGeo, shardMat);
  resetShard(s, -Math.random() * SPAWN_AHEAD);
  scene.add(s);
  shards.push(s);
}
function resetShard(s, z) {
  const side = Math.random() < 0.5 ? -1 : 1;
  s.position.set(side * (8 + Math.random() * 18), -2 + Math.random() * 12, z);
  s.scale.setScalar(0.4 + Math.random() * 1.6);
  s.rotation.set(Math.random() * 3, Math.random() * 3, 0);
}

// ---------------------------------------------------------------
// Player
// ---------------------------------------------------------------
const player = new THREE.Group();
const orb = new THREE.Mesh(
  new THREE.IcosahedronGeometry(PLAYER_RADIUS, 1),
  new THREE.MeshStandardMaterial({
    color: COLORS.accent,
    emissive: 0x2f5d8a,
    emissiveIntensity: 0.9,
    flatShading: true,
    roughness: 0.35,
  })
);
player.add(orb);
const glow = new THREE.PointLight(COLORS.accent, 6, 8, 2);
glow.position.y = 0.4;
player.add(glow);
const shadow = new THREE.Mesh(
  new THREE.CircleGeometry(PLAYER_RADIUS * 0.95, 24),
  new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 })
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = 0.01;
scene.add(shadow);
scene.add(player);

// ---------------------------------------------------------------
// Obstacles and crystals (pooled so phones don't stutter on garbage collection)
// ---------------------------------------------------------------
const wallGeo = new THREE.BoxGeometry(LANE_WIDTH * 0.82, 2.2, 0.9);
const wallMat = new THREE.MeshStandardMaterial({ color: COLORS.wall, roughness: 0.5, metalness: 0.2 });
const wallEdgeGeo = new THREE.EdgesGeometry(wallGeo);
const wallEdgeMat = new THREE.LineBasicMaterial({ color: COLORS.wallEdge, transparent: true, opacity: 0.85 });
const gateGeo = new THREE.BoxGeometry(LANE_WIDTH * 0.82, 0.55, 0.5);
const gateMat = new THREE.MeshStandardMaterial({ color: COLORS.gate, emissive: 0x6b4518, emissiveIntensity: 0.6, roughness: 0.4 });
const crystalGeo = new THREE.OctahedronGeometry(0.38);
const crystalMat = new THREE.MeshStandardMaterial({
  color: 0xd6ebff, emissive: COLORS.accent, emissiveIntensity: 0.8, flatShading: true,
});

const pools = { wall: [], gate: [], crystal: [] };
const active = [];

function makeItem(type) {
  let mesh;
  if (type === 'wall') {
    mesh = new THREE.Mesh(wallGeo, wallMat);
    mesh.add(new THREE.LineSegments(wallEdgeGeo, wallEdgeMat));
  } else if (type === 'gate') {
    mesh = new THREE.Mesh(gateGeo, gateMat);
  } else {
    mesh = new THREE.Mesh(crystalGeo, crystalMat);
  }
  scene.add(mesh);
  return { type, mesh, lane: 0 };
}

function spawn(type, lane, z) {
  const item = pools[type].pop() || makeItem(type);
  item.lane = lane;
  item.mesh.visible = true;
  item.mesh.scale.setScalar(1);
  const x = lane * LANE_WIDTH;
  const y = type === 'wall' ? 1.1 : type === 'gate' ? 0.35 : 0.9;
  item.mesh.position.set(x, y, z);
  active.push(item);
}

function recycle(i) {
  const item = active[i];
  item.mesh.visible = false;
  pools[item.type].push(item);
  active[i] = active[active.length - 1];
  active.pop();
}

function clearItems() {
  for (let i = active.length - 1; i >= 0; i--) recycle(i);
}

// Each row picks a pattern. At least one lane is always clear or jumpable.
let nextRowZ = 0;
function spawnRow(z, difficulty) {
  const roll = Math.random();
  const lanes = [...LANES].sort(() => Math.random() - 0.5);

  if (roll < 0.18) {
    // A line of crystals down one lane.
    const lane = lanes[0];
    for (let k = 0; k < 5; k++) spawn('crystal', lane, z - k * 2.4);
    return;
  }

  const blocked = difficulty > 0.5 && Math.random() < 0.45 ? 2 : 1;
  for (let k = 0; k < blocked; k++) {
    const useGate = Math.random() < 0.3;
    spawn(useGate ? 'gate' : 'wall', lanes[k], z);
  }
  // Sometimes place a crystal in a free lane as a reward for the right move.
  if (Math.random() < 0.5) spawn('crystal', lanes[2], z);
}

// ---------------------------------------------------------------
// Game state
// ---------------------------------------------------------------
const ui = {
  hud: document.getElementById('hud'),
  score: document.getElementById('score'),
  bestHud: document.getElementById('best-hud'),
  start: document.getElementById('start'),
  paused: document.getElementById('paused'),
  over: document.getElementById('over'),
  finalScore: document.getElementById('final-score'),
  newBest: document.getElementById('new-best'),
  bestStart: document.getElementById('best-start'),
  bestOver: document.getElementById('best-over'),
};

const BEST_KEY = 'drift-best';
let best = Number(localStorage.getItem(BEST_KEY)) || 0;
ui.bestStart.textContent = ui.bestHud.textContent = best;

const state = {
  mode: 'title',        // title | playing | paused | over
  speed: START_SPEED,
  distance: 0,
  bonus: 0,
  lane: 0,
  x: 0,
  y: 0,
  vy: 0,
  elapsed: 0,
  shake: 0,
};

function score() {
  return Math.floor(state.distance / 2) + state.bonus;
}

function show(panel) {
  for (const p of [ui.start, ui.paused, ui.over]) p.classList.toggle('hidden', p !== panel);
}

function startGame() {
  clearItems();
  Object.assign(state, {
    mode: 'playing', speed: START_SPEED, distance: 0, bonus: 0,
    lane: 0, x: 0, y: 0, vy: 0, elapsed: 0, shake: 0,
  });
  orb.scale.setScalar(1);
  nextRowZ = -30;
  while (nextRowZ > -SPAWN_AHEAD) {
    spawnRow(nextRowZ, 0);
    nextRowZ -= rowGap();
  }
  show(null);
  ui.hud.classList.remove('hidden');
  lastTime = performance.now();
}

function pause() {
  if (state.mode !== 'playing') return;
  state.mode = 'paused';
  show(ui.paused);
}

function resume() {
  if (state.mode !== 'paused') return;
  state.mode = 'playing';
  show(null);
  lastTime = performance.now();
}

function crash() {
  state.mode = 'over';
  state.shake = 0.5;
  ui.score.textContent = score();
  if (navigator.vibrate) navigator.vibrate(120);
  const s = score();
  const isBest = s > best;
  if (isBest) {
    best = s;
    localStorage.setItem(BEST_KEY, String(best));
  }
  ui.finalScore.textContent = s;
  ui.newBest.hidden = !isBest;
  ui.bestOver.textContent = ui.bestStart.textContent = ui.bestHud.textContent = best;
  // Short delay so the player sees what they hit before the panel covers it.
  setTimeout(() => { if (state.mode === 'over') show(ui.over); }, 650);
}

function rowGap() {
  // Rows get a little closer together as speed rises, but never closer than a safe reaction distance.
  const t = (state.speed - START_SPEED) / (MAX_SPEED - START_SPEED);
  return THREE.MathUtils.lerp(16, 11, t) + Math.random() * 6;
}

// ---------------------------------------------------------------
// Input: swipe, tap, keyboard
// ---------------------------------------------------------------
function moveLane(dir) {
  if (state.mode !== 'playing') return;
  state.lane = THREE.MathUtils.clamp(state.lane + dir, -1, 1);
}

function jump() {
  if (state.mode !== 'playing' || state.y > 0.01) return;
  state.vy = JUMP_VELOCITY;
}

let touchStart = null;
const SWIPE_MIN = 24; // pixels

canvas.addEventListener('pointerdown', (e) => {
  touchStart = { x: e.clientX, y: e.clientY, t: performance.now(), handled: false };
});

canvas.addEventListener('pointermove', (e) => {
  if (!touchStart || touchStart.handled) return;
  const dx = e.clientX - touchStart.x;
  const dy = e.clientY - touchStart.y;
  // React mid-swipe rather than on release, so the game feels immediate.
  if (Math.max(Math.abs(dx), Math.abs(dy)) >= SWIPE_MIN) {
    if (Math.abs(dx) > Math.abs(dy)) moveLane(dx > 0 ? 1 : -1);
    else if (dy < 0) jump();
    touchStart.handled = true;
  }
});

canvas.addEventListener('pointerup', (e) => {
  if (!touchStart) return;
  if (!touchStart.handled && performance.now() - touchStart.t < 300) {
    // A quick tap: left or right half of the screen.
    moveLane(e.clientX < window.innerWidth / 2 ? -1 : 1);
  }
  touchStart = null;
});

canvas.addEventListener('pointercancel', () => { touchStart = null; });

window.addEventListener('keydown', (e) => {
  switch (e.code) {
    case 'ArrowLeft': case 'KeyA': moveLane(-1); break;
    case 'ArrowRight': case 'KeyD': moveLane(1); break;
    case 'ArrowUp': case 'KeyW': case 'Space':
      if (state.mode === 'title' || state.mode === 'over') startGame();
      else jump();
      break;
    case 'Enter':
      if (state.mode === 'title' || state.mode === 'over') startGame();
      else if (state.mode === 'paused') resume();
      break;
    case 'Escape': case 'KeyP':
      if (state.mode === 'playing') pause(); else resume();
      break;
    default: return;
  }
  e.preventDefault();
});

document.getElementById('play-btn').addEventListener('click', startGame);
document.getElementById('again-btn').addEventListener('click', startGame);
document.getElementById('resume-btn').addEventListener('click', resume);
document.getElementById('pause-btn').addEventListener('click', pause);

// Pause automatically when the player switches apps or tabs.
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

// ---------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------
let lastTime = performance.now();

function update(dt) {
  state.elapsed += dt;
  state.speed = Math.min(MAX_SPEED, START_SPEED + state.elapsed * SPEED_GAIN);
  const move = state.speed * dt;
  state.distance += move;

  // Smooth lane change and jump arc.
  const targetX = state.lane * LANE_WIDTH;
  state.x += (targetX - state.x) * Math.min(1, dt * 14);
  state.vy -= GRAVITY * dt;
  state.y = Math.max(0, state.y + state.vy * dt);
  if (state.y === 0) state.vy = 0;

  // Move every obstacle and crystal toward the player.
  const difficulty = (state.speed - START_SPEED) / (MAX_SPEED - START_SPEED);
  nextRowZ += move;
  while (nextRowZ > -SPAWN_AHEAD) {
    spawnRow(nextRowZ, difficulty);
    nextRowZ -= rowGap();
  }

  for (let i = active.length - 1; i >= 0; i--) {
    const item = active[i];
    const m = item.mesh;
    m.position.z += move;

    if (item.type === 'crystal') {
      m.rotation.y += dt * 3;
      m.position.y = 0.9 + Math.sin(state.elapsed * 4 + m.position.z) * 0.12;
    }

    if (m.position.z > DESPAWN_BEHIND) { recycle(i); continue; }

    // Collision: same lane (by actual x position) and overlapping in depth.
    // Depth is tested over the whole distance moved this frame, so nothing
    // can slip through between two frames at top speed.
    const dx = Math.abs(m.position.x - state.x);
    if (dx > LANE_WIDTH * 0.55) continue;
    const hits = (reach) => m.position.z >= -reach && m.position.z - move <= reach;

    if (item.type === 'crystal') {
      if (hits(0.9) && Math.abs(m.position.y - (state.y + 0.55)) < 1.1) {
        state.bonus += CRYSTAL_POINTS;
        recycle(i);
      }
    } else if (item.type === 'wall') {
      if (hits(0.45 + PLAYER_RADIUS * 0.8)) { crash(); return; }
    } else if (item.type === 'gate') {
      if (hits(0.25 + PLAYER_RADIUS * 0.8) && state.y < 0.55) { crash(); return; }
    }
  }

  ui.score.textContent = score();
}

function render(dt) {
  // Player visuals.
  player.position.set(state.x, PLAYER_RADIUS + state.y, 0);
  if (state.mode === 'playing') {
    orb.rotation.x -= (state.speed * dt) / PLAYER_RADIUS;
    orb.rotation.z = (state.x - state.lane * LANE_WIDTH) * 0.25;
  } else if (state.mode === 'title') {
    orb.rotation.y += dt * 0.8;
  }
  shadow.position.x = state.x;
  shadow.scale.setScalar(1 / (1 + state.y * 0.4));

  // Scroll the grid and background shards.
  const scroll = state.mode === 'playing' ? state.speed * dt : state.mode === 'title' ? 6 * dt : 0;
  gridTex.offset.y += scroll / LANE_WIDTH;
  for (const s of shards) {
    s.position.z += scroll * 0.6;
    s.rotation.y += dt * 0.2;
    if (s.position.z > 15) resetShard(s, -SPAWN_AHEAD);
  }

  // Camera trails the player, with a little shake on crash.
  const camX = state.x * 0.55;
  camera.position.x += (camX - camera.position.x) * Math.min(1, dt * 6);
  // Taller screens get a higher, farther camera so all three lanes fit.
  const portrait = Math.max(0, 1 - camera.aspect);
  camera.position.y = 4.2 + portrait * 2.2 + state.y * 0.3;
  camera.position.z = 7 + portrait * 3;
  if (state.shake > 0) {
    state.shake = Math.max(0, state.shake - dt);
    const k = state.shake * 0.6;
    camera.position.x += (Math.random() - 0.5) * k;
    camera.position.y += (Math.random() - 0.5) * k;
    orb.scale.setScalar(1 + (0.5 - state.shake) * 0.6);
  }
  camera.lookAt(camera.position.x * 0.6, 0.6, -10);

  renderer.render(scene, camera);
}

function frame(now) {
  // Cap the step so a long frame (e.g. after a hiccup) can't teleport you through a wall.
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (state.mode === 'playing') update(dt);
  render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
