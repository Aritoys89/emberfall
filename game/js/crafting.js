/* EMBERFALL — crafting: recipes, costs, and what each craft does.
   One clear job: the recipe table and the apply-craft rules. The panel UI
   lives in render.js; the key handling lives in game.js. */
'use strict';

const RECIPES = [
  {
    id: 'torch', name: 'TORCH', cost: { wood: 1 },
    desc: 'Portable light. Press 4 to raise it — stags hate the flare.',
  },
  {
    id: 'spear', name: 'SPEAR', cost: { wood: 2, stone: 1 },
    desc: 'Longer, stronger poke (Space). A last resort that works.',
    once: true,
  },
  {
    id: 'bundle', name: 'FIREWOOD BUNDLE', cost: { wood: 3 },
    desc: 'Feeds the fire +50 fuel at once. The night is long.',
  },
  {
    id: 'palisade', name: 'PALISADE', cost: { wood: 4 },
    desc: 'A wooden wall on the fire ring. Stags turn back at it.',
    repeat: true,
  },
  {
    id: 'pyre', name: 'SIGNAL PYRE', cost: { wood: 5, stone: 3 },
    desc: 'Build the pyre in 3 stages, then light it with F. The way home.',
    repeat: true,
  },
];

function canAfford(inv, cost) {
  for (const k of Object.keys(cost)) if ((inv[k] || 0) < cost[k]) return false;
  return true;
}

function payCost(inv, cost) {
  for (const k of Object.keys(cost)) inv[k] -= cost[k];
}

function costText(cost) {
  return Object.keys(cost).map((k) => `${cost[k]} ${k}`).join(' + ');
}

/* Apply a craft. Returns { ok, msg } — msg is the toast shown to the player. */
function applyCraft(game, recipe) {
  const p = game.player, world = game.world;
  if (recipe.id === 'spear' && p.spear) return { ok: false, msg: 'Spear already crafted.' };
  if (recipe.id === 'pyre' && world.pyre.stage >= world.pyre.maxStage) {
    return { ok: false, msg: 'Pyre complete — light it with F.' };
  }
  if (recipe.id === 'palisade' && palisadeBuiltCount(world) >= world.palisade.length) {
    return { ok: false, msg: 'The ring is fully walled.' };
  }
  if (!canAfford(p.inv, recipe.cost)) return { ok: false, msg: 'Not enough materials.' };
  payCost(p.inv, recipe.cost);

  if (recipe.id === 'torch') { p.inv.torch += 1; return { ok: true, msg: 'Torch crafted. Press 4 to raise it.' }; }
  if (recipe.id === 'spear') { p.spear = true; return { ok: true, msg: 'Spear crafted! Space pokes further now.' }; }
  if (recipe.id === 'bundle') {
    world.fire.fuel = clamp(world.fire.fuel + 50, 0, world.fire.maxFuel);
    return { ok: true, msg: 'Firewood bundle fed — the fire roars.' };
  }
  if (recipe.id === 'palisade') {
    const slot = world.palisade.find((s) => !s.built);
    slot.built = true;
    return { ok: true, msg: 'Palisade raised on the fire ring.' };
  }
  if (recipe.id === 'pyre') {
    world.pyre.stage += 1;
    if (world.pyre.stage >= world.pyre.maxStage) return { ok: true, msg: 'PYRE COMPLETE — light it with F at dusk!' };
    return { ok: true, msg: `Pyre stage ${world.pyre.stage}/3 built.` };
  }
  return { ok: false, msg: 'Unknown recipe.' };
}
