/* EMBERFALL — the game itself: state machine, day/night clock, fire + hunger,
   gathering, interactions, win/lose, input, and the deterministic screenshot
   mode (?shot=N&seed=S) plus a debug hook for scripted verification. */
'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const PHASE_LEN = { day: 75, dusk: 15, night: 50, dawn: 8 };

const game = {
  screen: 'title',        // title | play | win | dead
  phase: 'day',           // day | dusk | night | dawn
  phaseT: 0,              // 0..1 progress through the current phase
  night: 1,               // current night number (1..3+)
  time: 0,
  world: null,
  player: null,
  stags: [],
  particles: [],
  keys: { up: false, down: false, left: false, right: false },
  craftOpen: false,
  craftSel: 0,
  toast: '', toastT: 0,
  prompt: '',
  gatherT: 0, gatherNode: null,
  stats: { wood: 0, berries: 0, stone: 0, repelled: 0, nightsSurvived: 0 },
  cam: { x: 0, y: 0 },
  frozen: false,          // screenshot mode: render once, never advance
  shot: 0,
  shotTitle: false,       // cover shot carries the EMBERFALL title treatment
  seed: 20261201,
};

function newGame(seed) {
  game.seed = seed;
  game.world = buildWorld(seed);
  game.player = makePlayer(game.world);
  game.stags = [];
  game.particles = [];
  game.screen = 'play';
  game.phase = 'day';
  game.phaseT = 0;
  game.night = 1;
  game.time = 0;
  game.craftOpen = false;
  game.shotTitle = false;
  game.toast = '';
  game.toastT = 0;
  game.stats = { wood: 0, berries: 0, stone: 0, repelled: 0, nightsSurvived: 0 };
  updateCamera(0);
}

function updateCamera(dt) {
  const p = game.player;
  const tx = clamp(p.x - VW / 2, 0, WORLD.w - VW);
  const ty = clamp(p.y - VH / 2, 0, WORLD.h - VH);
  if (dt <= 0) { game.cam.x = tx; game.cam.y = ty; return; }
  game.cam.x = lerp(game.cam.x, tx, clamp(dt * 6, 0, 1));
  game.cam.y = lerp(game.cam.y, ty, clamp(dt * 6, 0, 1));
}

function toast(msg, dur) {
  game.toast = msg;
  game.toastT = dur || 2.6;
}

function addPopup(x, y, text, color) {
  game.particles.push({ kind: 'popup', x, y, text, color: color || C.bone, life: 1.1, max: 1.1 });
}

function addSparks(x, y, n) {
  for (let i = 0; i < n; i++) {
    game.particles.push({
      kind: 'spark', x: x + (Math.random() - 0.5) * 40, y: y + (Math.random() - 0.5) * 20,
      life: 0.6 + Math.random() * 0.5, max: 1.1,
    });
  }
}

/* --- phases ---------------------------------------------------------------- */

function advancePhase(dt) {
  game.phaseT += dt / PHASE_LEN[game.phase];
  if (game.phaseT < 1) return;
  game.phaseT = 0;
  if (game.phase === 'day') { game.phase = 'dusk'; toast('Dusk — the stag eyes open at the treeline. Get to the fire.', 4); Sfx.stag(); }
  else if (game.phase === 'dusk') {
    game.phase = 'night';
    game.stags = spawnStag(game.world, game.world.rng, Math.min(2 + game.night, 5));
    toast(`Night ${game.night} — hold the light.`, 4);
    Sfx.stag();
  } else if (game.phase === 'night') {
    game.phase = 'dawn';
    game.stats.nightsSurvived = game.night;
    game.stags = game.stags.filter((s) => s.state !== 'gone');
  } else if (game.phase === 'dawn') {
    if (game.night >= 3 && game.world.pyre.lit) return winGame();
    game.night += 1;
    game.phase = 'day';
    // Berry bushes regrow a little each dawn; wood drifts back in.
    for (const nd of game.world.nodes) if (nd.amount < nd.max) nd.amount = Math.min(nd.max, nd.amount + 1);
    toast(`Day ${game.night} — gather, build, and light the pyre before Night ${game.night}.`, 4);
  }
}

function winGame() {
  game.screen = 'win';
  Sfx.win();
}

function loseGame() {
  game.screen = 'dead';
  Sfx.lose();
}

/* --- per-tick simulation ----------------------------------------------------- */

function tick(dt) {
  game.time += dt;
  const p = game.player, world = game.world;
  const fire = world.fire;

  advancePhase(dt);

  // Fire burns: faster at night, slower by day.
  const burn = game.phase === 'night' ? 1.5 : game.phase === 'dusk' ? 1.0 : 0.55;
  fire.fuel = Math.max(0, fire.fuel - burn * dt);
  if (fire.fuel <= 0 && game.phase === 'night') {
    // The dark comes in when the fire dies at night.
    p.health -= 14 * dt;
    if (Math.random() < dt * 0.5) toast('The fire is OUT — feed it or the dark takes you!', 2);
  }

  // Hunger drains slowly; starving drains health.
  p.hunger = Math.max(0, p.hunger - 0.55 * dt);
  if (p.hunger <= 0) p.health -= 3 * dt;

  // Health regen only inside the light, while fed.
  const dFire = dist(p.x, p.y, fire.x, fire.y);
  if (dFire < fireRadius(fire) && p.hunger > 0 && p.health > 0) {
    p.health = Math.min(p.maxHealth, p.health + 2.2 * dt);
  }

  movePlayer(p, game.keys, dt, world);
  updateCamera(dt);

  // Stags.
  for (const s of game.stags) {
    const evs = updateStag(s, dt, world, p, game.phase);
    for (const ev of evs) {
      if (ev.type === 'hit') {
        p.health -= 20;
        p.hurtT = 0.7;
        Sfx.hurt();
        toast('A stag struck you in the dark!', 2);
        addSparks(p.x, p.y, 8);
      }
    }
  }
  game.stags = game.stags.filter((s) => s.state !== 'gone');
  // Stragglers drift in during long nights so the siege never fully empties.
  if (game.phase === 'night' && game.stags.length < 2 && Math.random() < dt * 0.05) {
    game.stags.push(...spawnStag(world, world.rng, 1));
  }

  // Gathering: hold E near a node; 0.9s per gather.
  const node = nearestNode(world, p.x, p.y, 74);
  if (node && game.keys.interact) {
    if (game.gatherNode !== node) { game.gatherNode = node; game.gatherT = 0; }
    game.gatherT += dt;
    if (game.gatherT >= 0.9) {
      game.gatherT = 0;
      node.amount -= 1;
      if (node.kind === 'wood') { p.inv.wood += 1; game.stats.wood += 1; addPopup(node.x, node.y - 20, '+1 WOOD', '#cbb98a'); }
      if (node.kind === 'berry') { p.inv.berry += 1; game.stats.berries += 1; addPopup(node.x, node.y - 20, '+1 BERRY', C.berry); }
      if (node.kind === 'stone') { p.inv.stone += 1; game.stats.stone += 1; addPopup(node.x, node.y - 20, '+1 STONE', '#a89f8d'); }
      Sfx.gather();
      addSparks(node.x, node.y - 10, 5);
      if (node.amount <= 0) { game.gatherNode = null; toast('That source is spent — it regrows at dawn.', 2); }
    }
  } else {
    game.gatherNode = null;
    game.gatherT = 0;
  }

  // Context prompt.
  game.prompt = '';
  const nearFire = dFire < 110;
  const nearPyre = dist(p.x, p.y, world.pyre.x, world.pyre.y) < 100;
  if (node) game.prompt = 'E — GATHER';
  else if (nearPyre && world.pyre.stage >= world.pyre.maxStage && !world.pyre.lit) game.prompt = 'F — LIGHT THE SIGNAL PYRE';
  else if (nearFire && p.inv.wood > 0) game.prompt = 'F — FEED THE FIRE  (1 wood)';
  else if (nearFire) game.prompt = 'C — CRAFT AT THE FIRE';

  // Particles.
  for (const pt of game.particles) pt.life -= dt;
  game.particles = game.particles.filter((pt) => pt.life > 0);
  game.toastT = Math.max(0, game.toastT - dt);

  if (p.health <= 0) loseGame();
}

/* --- actions ----------------------------------------------------------------- */

function feedFire() {
  const p = game.player, world = game.world;
  const dFire = dist(p.x, p.y, world.fire.x, world.fire.y);
  const nearPyre = dist(p.x, p.y, world.pyre.x, world.pyre.y) < 100;
  if (nearPyre && world.pyre.stage >= world.pyre.maxStage && !world.pyre.lit) {
    world.pyre.lit = true;
    addSparks(world.pyre.x, world.pyre.y - 10, 26);
    toast('THE PYRE IS LIT — hold it to the dawn!', 4);
    Sfx.feed();
    return;
  }
  if (dFire > 110) return;
  if (p.inv.wood <= 0) { toast('No wood — gather driftwood first (E).', 2.5); return; }
  p.inv.wood -= 1;
  world.fire.fuel = clamp(world.fire.fuel + 30, 0, world.fire.maxFuel);
  addSparks(world.fire.x, world.fire.y - 10, 18);
  toast('Fed the fire. The light holds.', 2);
  Sfx.feed();
}

function eatBerry() {
  const p = game.player;
  if (p.inv.berry <= 0) { toast('No berries. Pick the red bushes (E).', 2.5); return; }
  const nearFire = dist(p.x, p.y, game.world.fire.x, game.world.fire.y) < 110;
  p.inv.berry -= 1;
  // Cooking at the fire restores more — the fire is the kitchen too.
  p.hunger = clamp(p.hunger + (nearFire ? 34 : 18), 0, p.maxHunger);
  addPopup(p.x, p.y - 30, nearFire ? '+34 COOKED BERRY' : '+18 BERRY', C.berry);
  Sfx.gather();
}

function pokeOrFlare() {
  const p = game.player;
  if (p.torchLit && p.inv.torch > 0) {
    if (p.flareCd > 0) return;
    p.flareCd = 1.1; p.flareT = 0.35;
    const n = flareStags(game.stags, p);
    if (n > 0) { game.stats.repelled += n; toast(`The flare drives back ${n} stag${n > 1 ? 's' : ''}!`, 2); }
    Sfx.flare();
  } else {
    if (p.pokeCd > 0) return;
    p.pokeCd = 0.55; p.pokeT = 0.22;
    const n = repelStags(game.stags, p);
    if (n > 0) { game.stats.repelled += n; toast(`Poked back ${n} stag${n > 1 ? 's' : ''}!`, 2); }
    Sfx.poke();
  }
}

function toggleTorch() {
  const p = game.player;
  if (p.inv.torch <= 0) { toast('No torch — craft one (C).', 2.5); return; }
  p.torchLit = !p.torchLit;
  toast(p.torchLit ? 'Torch raised — a small light of your own.' : 'Torch lowered.', 2);
}

/* --- input ------------------------------------------------------------------- */

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
};

window.addEventListener('keydown', (e) => {
  Sfx.unlock();
  if (e.code === 'Tab') e.preventDefault();
  if (KEYMAP[e.code]) { game.keys[KEYMAP[e.code]] = true; e.preventDefault(); }
  if (e.code === 'KeyE') game.keys.interact = true;
  if (e.repeat) return;

  if (e.code === 'Enter') {
    if (game.screen !== 'play') { newGame(game.seed); }
    return;
  }
  if (game.screen !== 'play') return;

  if (e.code === 'KeyF') feedFire();
  if (e.code === 'Space') { pokeOrFlare(); e.preventDefault(); }
  if (e.code === 'KeyC' || e.code === 'Tab') { game.craftOpen = !game.craftOpen; game.craftSel = 0; }
  if (e.code === 'Digit1') { game.player.selected = 0; }
  if (e.code === 'Digit2') { game.player.selected = 1; eatBerry(); }
  if (e.code === 'Digit3') { game.player.selected = 2; }
  if (e.code === 'Digit4') { game.player.selected = 3; toggleTorch(); }
  if (game.craftOpen) {
    if (e.code === 'ArrowUp' || e.code === 'KeyW') game.craftSel = (game.craftSel + RECIPES.length - 1) % RECIPES.length;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') game.craftSel = (game.craftSel + 1) % RECIPES.length;
    const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].indexOf(e.code);
    if (n >= 0 && n < RECIPES.length) {
      const res = applyCraft(game, RECIPES[n]);
      toast(res.msg, 2.5);
      if (res.ok) Sfx.craft();
    }
  }
});

window.addEventListener('keyup', (e) => {
  if (KEYMAP[e.code]) game.keys[KEYMAP[e.code]] = false;
  if (e.code === 'KeyE') game.keys.interact = false;
});

/* --- render + loop ----------------------------------------------------------- */

function render() {
  ctx.clearRect(0, 0, VW, VH);
  if (game.screen === 'title') {
    // Title over a live dusk scene so the first paint already sells the game.
    drawWorld(ctx, game);
    for (const s of game.stags) drawStag(ctx, game, s);
    drawPlayer(ctx, game);
    drawDarkness(ctx, game);
    drawTitle(ctx, game);
    return;
  }
  drawWorld(ctx, game);
  for (const s of game.stags) drawStag(ctx, game, s);
  drawPlayer(ctx, game);
  drawDarkness(ctx, game);
  drawParticles(ctx, game);
  drawHUD(ctx, game);
  if (game.shotTitle) drawShotTitle(ctx, game);
  if (game.craftOpen) drawCrafting(ctx, game);
  if (game.screen === 'win' || game.screen === 'dead') drawEnd(ctx, game);
}

let lastT = 0;
function loop(t) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016);
  lastT = t;
  if (game.frozen) return;
  if (game.screen === 'play' && !game.craftOpen) tick(dt);
  else if (game.screen === 'title' || game.screen === 'win' || game.screen === 'dead') game.time += dt;
  render();
}

/* --- deterministic screenshot mode ------------------------------------------- */

function setupShot(n) {
  const seed = game.seed;
  newGame(seed);
  const p = game.player, world = game.world;
  game.shot = n;
  if (n === 1) {
    // COVER — dusk: roaring fire, keeper at the hearth, three stags at the
    // light's edge, palisade + half-built pyre visible, HUD on.
    game.phase = 'dusk'; game.phaseT = 0.55; game.night = 1;
    world.fire.fuel = 92;
    world.palisade[0].built = true; world.palisade[2].built = true; world.palisade[5].built = true;
    world.pyre.stage = 2;
    p.inv = { wood: 6, berry: 4, stone: 3, torch: 1 };
    p.x = world.fire.x + 60; p.y = world.fire.y + 110; p.face = -Math.PI / 2;
    game.stags = [
      makeStag(world.fire.x - 320, world.fire.y + 40, world.rng),
      makeStag(world.fire.x + 280, world.fire.y + 40, world.rng),
      makeStag(world.fire.x - 250, world.fire.y + 240, world.rng),
    ];
    game.stags[0].state = 'test'; game.stags[1].state = 'circle'; game.stags[2].state = 'test';
    addSparks(world.fire.x, world.fire.y - 10, 14);
    game.shotTitle = true;
    toast('Dusk — the stag eyes open at the treeline.', 4);
    game.toastT = 4;
  } else if (n === 2) {
    // DAY ACTION — midday gathering at a driftwood log, crafting panel open.
    game.phase = 'day'; game.phaseT = 0.4; game.night = 1;
    world.fire.fuel = 70;
    const node = world.nodes.find((nd) => nd.kind === 'wood' && nd.amount > 0) || world.nodes[0];
    p.x = node.x - 46; p.y = node.y + 20; p.face = 0;
    p.inv = { wood: 5, berry: 3, stone: 2, torch: 1 };
    p.health = 92; p.hunger = 78;
    game.stats.wood = 5; game.stats.berries = 3;
    addPopup(node.x, node.y - 20, '+1 WOOD', '#cbb98a');
    game.craftOpen = true;
    game.craftSel = 3;
    game.prompt = 'E — GATHER';
  } else if (n === 3) {
    // THE TWIST — deep night siege: small fire, torch raised, two stags at
    // the light edge, one flinching from the flare, palisade behind.
    game.phase = 'night'; game.phaseT = 0.45; game.night = 2;
    world.fire.fuel = 26;
    world.palisade.forEach((s, i) => { s.built = i < 4; });
    p.inv = { wood: 2, berry: 2, stone: 1, torch: 2 };
    p.torchLit = true;
    p.health = 74; p.hunger = 52;
    p.x = world.fire.x + 50; p.y = world.fire.y + 60; p.face = Math.PI;
    p.flareT = 0.3;
    game.stags = [
      makeStag(world.fire.x - 170, world.fire.y - 30, world.rng),
      makeStag(world.fire.x + 190, world.fire.y + 80, world.rng),
    ];
    game.stags[0].state = 'test'; game.stags[0].flinchT = 1.2;
    game.stags[1].state = 'charge'; game.stags[1].chargeTx = p.x; game.stags[1].chargeTy = p.y;
    game.stats.repelled = 3;
    toast('Night 2 — hold the light.', 4);
    game.toastT = 4;
  } else if (n === 4) {
    // PAYOFF — dawn victory: pyre lit, flare huge, win panel with stats.
    game.phase = 'dawn'; game.phaseT = 0.6; game.night = 3;
    world.fire.fuel = 64;
    world.pyre.stage = 3; world.pyre.lit = true;
    world.palisade.forEach((s) => { s.built = true; });
    p.inv = { wood: 4, berry: 5, stone: 2, torch: 1 };
    p.health = 88; p.hunger = 66;
    p.x = world.pyre.x + 90; p.y = world.pyre.y + 120; p.face = -Math.PI / 2;
    game.stats = { wood: 41, berries: 12, stone: 9, repelled: 7, nightsSurvived: 3 };
    game.screen = 'win';
    addSparks(world.pyre.x, world.pyre.y - 10, 24);
  }
  updateCamera(0);
  if (n === 2) game.cam.x += 230; // keeper + node sit left of the crafting panel
  if (n === 4) game.cam.y -= 110; // pyre + fire sit below the victory text block
  game.frozen = true;
  game.time = 12; // fixed clock so sparks/flicker are deterministic
  render();
}

/* --- boot -------------------------------------------------------------------- */

(function boot() {
  const q = new URLSearchParams(location.search);
  const seed = parseInt(q.get('seed') || '20261201', 10) || 20261201;
  const shot = parseInt(q.get('shot') || '0', 10) || 0;
  // A title-scene backdrop: dusk, a roaring fire, stags at the treeline.
  game.world = buildWorld(seed);
  game.player = makePlayer(game.world);
  game.phase = 'dusk'; game.phaseT = 0.5;
  game.world.fire.fuel = 88;
  game.stags = [
    makeStag(game.world.fire.x - 280, game.world.fire.y - 80, game.world.rng),
    makeStag(game.world.fire.x + 300, game.world.fire.y + 60, game.world.rng),
  ];
  updateCamera(0);
  if (shot >= 1 && shot <= 4) {
    game.seed = seed;
    setupShot(shot);
  } else {
    render();
    requestAnimationFrame(loop);
  }
})();

/* Debug + verification hook (not part of play): drives the game headlessly. */
window.__emberfall = {
  game,
  newGame,
  tick,
  feedFire,
  eatBerry,
  pokeOrFlare,
  applyCraft,
  RECIPES,
  setupShot,
  state() {
    return {
      screen: game.screen, phase: game.phase, phaseT: game.phaseT, night: game.night,
      health: game.player.health, hunger: game.player.hunger,
      inv: { ...game.player.inv }, fuel: game.world.fire.fuel,
      pyreStage: game.world.pyre.stage, pyreLit: game.world.pyre.lit,
      stags: game.stags.length, stats: { ...game.stats },
      palisade: palisadeBuiltCount(game.world),
    };
  },
};
