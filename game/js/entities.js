/* EMBERFALL — the living things: the keeper and the Hollow Stags.
   One clear job: movement, stag AI (circle the light, test the edge, charge),
   and what happens when the dark reaches the player. */
'use strict';

function makePlayer(world) {
  return {
    x: world.fire.x + 40, y: world.fire.y + 90,
    vx: 0, vy: 0, speed: 210, r: 16,
    face: -Math.PI / 2, moving: false,
    health: 100, maxHealth: 100,
    hunger: 100, maxHunger: 100,
    inv: { wood: 0, berry: 0, stone: 0, torch: 1 },
    selected: 0,            // hotbar slot 0..3: wood, berry, stone, torch
    torchLit: false,
    spear: false,           // crafted spear — Space becomes a longer, stronger poke
    pokeCd: 0, pokeT: 0,    // spear-poke animation + cooldown
    flareCd: 0, flareT: 0,  // torch-flare animation + cooldown
    hurtT: 0,               // red flash timer after a stag hit
  };
}

function movePlayer(p, keys, dt, world) {
  let mx = 0, my = 0;
  if (keys.left) mx -= 1;
  if (keys.right) mx += 1;
  if (keys.up) my -= 1;
  if (keys.down) my += 1;
  const len = Math.hypot(mx, my);
  p.moving = len > 0;
  if (len > 0) {
    mx /= len; my /= len;
    p.face = Math.atan2(my, mx);
    p.x += mx * p.speed * dt;
    p.y += my * p.speed * dt;
  }
  // Stay on the island (sand edge), never swim out.
  const nx = (p.x - world.cx) / 730, ny = (p.y - world.cy) / 530;
  const d = nx * nx + ny * ny;
  if (d > 1) {
    const s = 1 / Math.sqrt(d);
    p.x = world.cx + nx * 730 * s;
    p.y = world.cy + ny * 530 * s;
  }
  p.x = clamp(p.x, 30, WORLD.w - 30);
  p.y = clamp(p.y, 30, WORLD.h - 30);
  p.pokeCd = Math.max(0, p.pokeCd - dt);
  p.flareCd = Math.max(0, p.flareCd - dt);
  p.pokeT = Math.max(0, p.pokeT - dt);
  p.flareT = Math.max(0, p.flareT - dt);
  p.hurtT = Math.max(0, p.hurtT - dt);
}

/* --- Hollow Stags ------------------------------------------------------- */

function makeStag(x, y, rng) {
  return {
    x, y, r: 20,
    state: 'circle',        // circle | test | charge | flee | gone
    angle: rng.range(0, Math.PI * 2),
    orbitR: 0,
    speed: rng.range(55, 80),
    stateT: rng.range(2, 6),
    chargeTx: 0, chargeTy: 0,
    flinchT: 0,             // flinching from a torch flare
    antler: rng.range(0.8, 1.25),
  };
}

function spawnStag(world, rng, count) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(520, 620);
    out.push(makeStag(world.cx + Math.cos(a) * r, world.cy + Math.sin(a) * r * 0.72, rng));
  }
  return out;
}

/* Stag AI, one tick. Returns events: { charged: stag } when a charge connects. */
function updateStag(s, dt, world, player, phase) {
  const events = [];
  s.stateT -= dt;
  s.flinchT = Math.max(0, s.flinchT - dt);
  const fx = world.fire.x, fy = world.fire.y;
  const lightR = fireRadius(world.fire);
  const dFire = dist(s.x, s.y, fx, fy);
  const dPlayer = dist(s.x, s.y, player.x, player.y);
  const inLight = dFire < lightR;

  if (s.state === 'flee') {
    const a = angleTo(fx, fy, s.x, s.y);
    s.x += Math.cos(a) * 260 * dt;
    s.y += Math.sin(a) * 260 * dt;
    if (dFire > 720) s.state = 'gone';
    return events;
  }
  if (s.flinchT > 0) {
    const a = angleTo(fx, fy, s.x, s.y);
    s.x += Math.cos(a) * 140 * dt;
    s.y += Math.sin(a) * 140 * dt;
    return events;
  }

  if (phase === 'night' || phase === 'dusk') {
    if (s.state === 'circle') {
      // Drift around the fire just outside the light, waiting for weakness.
      s.angle += dt * 0.25;
      const targetR = lightR + 70;
      const tx = fx + Math.cos(s.angle) * targetR;
      const ty = fy + Math.sin(s.angle) * targetR * 0.8;
      s.x = lerp(s.x, tx, clamp(dt * 1.2, 0, 1));
      s.y = lerp(s.y, ty, clamp(dt * 1.2, 0, 1));
      if (s.stateT <= 0) {
        // Test the edge when the fire is weak, or when the keeper strays into dark.
        const playerInDark = dist(player.x, player.y, fx, fy) > lightR;
        if (world.fire.fuel < 45 || playerInDark) { s.state = 'test'; s.stateT = 2.5; }
        else s.stateT = 2 + Math.random() * 3;
      }
    } else if (s.state === 'test') {
      // Creep toward the light edge; a built palisade in the way turns it back.
      const a = angleTo(s.x, s.y, fx, fy);
      s.x += Math.cos(a) * s.speed * 0.9 * dt;
      s.y += Math.sin(a) * s.speed * 0.9 * dt;
      const blocked = world.palisade.some((p) => p.built && dist(s.x, s.y, p.x, p.y) < 46);
      if (blocked) { s.state = 'circle'; s.stateT = 3; s.angle = angleTo(fx, fy, s.x, s.y); return events; }
      if (dFire < lightR * 0.55) { s.state = 'charge'; s.chargeTx = player.x; s.chargeTy = player.y; s.stateT = 1.4; }
      else if (s.stateT <= 0) { s.state = 'circle'; s.stateT = 3; }
    } else if (s.state === 'charge') {
      const a = angleTo(s.x, s.y, s.chargeTx, s.chargeTy);
      s.x += Math.cos(a) * 300 * dt;
      s.y += Math.sin(a) * 300 * dt;
      if (dPlayer < 34) {
        events.push({ type: 'hit', stag: s });
        s.state = 'flee'; s.stateT = 4;
      } else if (s.stateT <= 0) { s.state = 'circle'; s.stateT = 2; s.angle = angleTo(fx, fy, s.x, s.y); }
    }
  } else {
    // Day: stags melt back into the treeline.
    const a = angleTo(fx, fy, s.x, s.y);
    s.x += Math.cos(a) * 120 * dt;
    s.y += Math.sin(a) * 120 * dt;
    if (dFire > 700) s.state = 'gone';
  }
  return events;
}

/* Spear poke / torch flare: repels stags in a cone in front of the keeper. */
function repelStags(stags, player) {
  let repelled = 0;
  const reach = player.spear ? 95 : 70;
  for (const s of stags) {
    if (s.state === 'gone' || s.state === 'flee') continue;
    const d = dist(player.x, player.y, s.x, s.y);
    if (d > reach + 30) continue;
    const a = angleTo(player.x, player.y, s.x, s.y);
    let diff = Math.abs(a - player.face);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff < 1.1) { s.state = 'flee'; s.flinchT = 0; s.stateT = 5; repelled++; }
  }
  return repelled;
}

function flareStags(stags, player) {
  let repelled = 0;
  for (const s of stags) {
    if (s.state === 'gone' || s.state === 'flee') continue;
    const d = dist(player.x, player.y, s.x, s.y);
    if (d < 190) { s.flinchT = 1.6; s.state = 'circle'; s.stateT = 4; repelled++; }
  }
  return repelled;
}
