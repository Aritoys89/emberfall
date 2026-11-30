/* EMBERFALL — the island: terrain, resource nodes, campfire, palisade ring, signal pyre.
   One clear job: own the world layout and the things the player gathers/builds on it. */
'use strict';

const WORLD = { w: 2200, h: 1500 };
const PALETTE = {
  dusk: '#16283f', slate: '#33506e', ember: '#ff9a3c', bone: '#e8dcc3',
  moss: '#5f7d4f', berry: '#c8452c', sand: '#cbb98a',
};

/* Resource node kinds. amount = how many gathers remain before the node is spent. */
function makeNode(kind, x, y, rng) {
  const base = { kind, x, y, amount: 0, max: 0, respawn: 0 };
  if (kind === 'wood') { base.max = base.amount = rng.int(3, 5); }
  if (kind === 'berry') { base.max = base.amount = rng.int(3, 4); }
  if (kind === 'stone') { base.max = base.amount = rng.int(2, 3); }
  return base;
}

function buildWorld(seed) {
  const rng = makeRng(seed);
  const cx = WORLD.w / 2, cy = WORLD.h / 2;

  // Campfire at the heart of the island; the pyre site stands just north of it.
  const fire = { x: cx, y: cy, fuel: 70, maxFuel: 100 };
  const pyre = { x: cx + 130, y: cy - 150, stage: 0, maxStage: 3, lit: false };

  // Palisade ring: 8 slots around the fire; each can be built (4 wood) and blocks stags.
  const palisade = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    palisade.push({ x: cx + Math.cos(a) * 190, y: cy + Math.sin(a) * 190, angle: a, built: false });
  }

  // Scatter resource nodes on the grass band, clear of the fire clearing.
  const nodes = [];
  const kinds = ['wood', 'wood', 'wood', 'wood', 'wood', 'berry', 'berry', 'berry', 'berry', 'stone', 'stone', 'stone'];
  for (const kind of kinds) {
    let x = 0, y = 0, tries = 0;
    do {
      const a = rng.range(0, Math.PI * 2);
      const r = rng.range(280, 640);
      x = cx + Math.cos(a) * r;
      y = cy + Math.sin(a) * r * 0.72;
      tries++;
    } while (tries < 40 && (dist(x, y, fire.x, fire.y) < 260 || dist(x, y, pyre.x, pyre.y) < 120));
    nodes.push(makeNode(kind, x, y, rng));
  }

  // Decorative trees (forest ring) and grass tufts — pure scenery, seeded too.
  const trees = [];
  for (let i = 0; i < 70; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(430, 700);
    trees.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.72, s: rng.range(0.7, 1.4) });
  }
  const tufts = [];
  for (let i = 0; i < 160; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(120, 680);
    tufts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.72 });
  }

  // Shipwreck planks on the south beach — the keeper's origin, and a landmark.
  const wreck = { x: cx - 420, y: cy + 430 };

  return { seed, rng, cx, cy, fire, pyre, palisade, nodes, trees, tufts, wreck };
}

/* Island shape: ellipse beach inside water. Returns 0 water, 1 sand, 2 grass. */
function groundAt(world, x, y) {
  const nx = (x - world.cx) / 760, ny = (y - world.cy) / 560;
  const d = nx * nx + ny * ny;
  if (d > 1.0) return 0;
  if (d > 0.78) return 1;
  return 2;
}

function nearestNode(world, x, y, maxDist) {
  let best = null, bestD = maxDist;
  for (const n of world.nodes) {
    if (n.amount <= 0) continue;
    const d = dist(x, y, n.x, n.y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

/* Fire light radius in world units — the safe circle. Shrinks as fuel burns. */
function fireRadius(fire) {
  return 90 + (fire.fuel / fire.maxFuel) * 190;
}

function palisadeBuiltCount(world) {
  return world.palisade.filter((p) => p.built).length;
}
