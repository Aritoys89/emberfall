/* EMBERFALL — rendering: canvas 2D, palette-locked, layered.
   One clear job: turn game state into the picture — world, firelight,
   darkness overlay, stags, keeper, HUD, panels and end screens. */
'use strict';

const VW = 1280, VH = 720;
const C = PALETTE;

/* Phase tints: how dark the world is, and the sky colour of the moment.
   Day is bright midday — warm, desaturated daylight, clearly lighter than
   dusk or night — so the day shot reads as day at a glance. */
function phaseLook(phase, t) {
  if (phase === 'day') return { dark: 0.0, sky: '#a9c6d4', sun: 1 };
  if (phase === 'dusk') return { dark: 0.34 + 0.22 * t, sky: '#b06a3c', sun: 1 - t };
  if (phase === 'night') return { dark: 0.62, sky: '#16283f', sun: 0 };
  return { dark: 0.1, sky: '#e8c98f', sun: 1 }; // dawn
}

function drawWorld(ctx, game) {
  const world = game.world, cam = game.cam;
  const look = phaseLook(game.phase, game.phaseT);
  // Water — the drowned sea around the island. Bright blue by day so the
  // midday shot is unmistakably daylight; dark teal at dusk, near-black at night.
  ctx.fillStyle = game.phase === 'day' ? '#3f7ea6' : game.phase === 'night' ? '#0b1a2c' : '#1d4a63';
  ctx.fillRect(0, 0, VW, VH);
  // Waves: faint rings drifting around the island.
  ctx.strokeStyle = 'rgba(232,220,195,0.10)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const r = 560 + i * 46 + Math.sin(game.time * 0.5 + i) * 6;
    ctx.beginPath();
    ctx.ellipse(world.cx - cam.x, world.cy - cam.y, r, r * 0.74, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Sand ring, then grass heart. Sunlit green by day, muted at dusk.
  ctx.fillStyle = C.sand;
  ctx.beginPath(); ctx.ellipse(world.cx - cam.x, world.cy - cam.y, 760, 560, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = game.phase === 'night' ? '#2c4636' : game.phase === 'day' ? '#7fae62' : C.moss;
  ctx.beginPath(); ctx.ellipse(world.cx - cam.x, world.cy - cam.y, 690, 500, 0, 0, Math.PI * 2); ctx.fill();
  // Grass tufts.
  ctx.strokeStyle = game.phase === 'night' ? '#3d5c40' : game.phase === 'day' ? '#6a9a52' : '#4a6b3e';
  ctx.lineWidth = 2;
  for (const t of world.tufts) {
    const x = t.x - cam.x, y = t.y - cam.y;
    if (x < -20 || x > VW + 20 || y < -20 || y > VH + 20) continue;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3, y - 7); ctx.moveTo(x, y); ctx.lineTo(x + 3, y - 8); ctx.stroke();
  }
  // Shipwreck planks on the south beach.
  const w = world.wreck;
  ctx.save();
  ctx.translate(w.x - cam.x, w.y - cam.y); ctx.rotate(0.5);
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(-46, -8, 92, 16);
  ctx.fillStyle = '#8a5f3a';
  ctx.fillRect(-40, -4, 80, 4);
  ctx.restore();
  drawNodes(ctx, game);
  drawPyre(ctx, game);
  drawPalisade(ctx, game);
  drawFire(ctx, game);
  drawTrees(ctx, game);
  // Warm midday wash: a thin sunlight tint over the whole world, day only.
  if (game.phase === 'day') {
    ctx.fillStyle = 'rgba(255,236,180,0.10)';
    ctx.fillRect(0, 0, VW, VH);
  }
}

function drawNodes(ctx, game) {
  const cam = game.cam;
  for (const n of game.world.nodes) {
    const x = n.x - cam.x, y = n.y - cam.y;
    if (x < -60 || x > VW + 60 || y < -60 || y > VH + 60) continue;
    if (n.amount <= 0) {
      // Spent node: a stump / bare bush.
      ctx.fillStyle = 'rgba(90,70,45,0.8)';
      ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill();
      continue;
    }
    if (n.kind === 'wood') {
      ctx.fillStyle = '#5d4126';
      ctx.fillRect(x - 7, y - 26, 14, 30);
      ctx.fillStyle = '#7a5a34';
      ctx.beginPath(); ctx.arc(x, y - 30, 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4a6b3e';
      ctx.beginPath(); ctx.arc(x - 10, y - 36, 10, 0, Math.PI * 2); ctx.arc(x + 10, y - 36, 10, 0, Math.PI * 2); ctx.fill();
    } else if (n.kind === 'berry') {
      ctx.fillStyle = '#3f5c33';
      ctx.beginPath(); ctx.arc(x, y - 8, 18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.berry;
      for (let i = 0; i < n.amount; i++) {
        const a = i * 2.1;
        ctx.beginPath(); ctx.arc(x + Math.cos(a) * 10, y - 8 + Math.sin(a) * 8, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      ctx.fillStyle = '#8d8578';
      ctx.beginPath(); ctx.moveTo(x, y - 20); ctx.lineTo(x - 16, y + 6); ctx.lineTo(x + 16, y + 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#a89f8d';
      ctx.beginPath(); ctx.moveTo(x, y - 20); ctx.lineTo(x - 8, y + 6); ctx.lineTo(x + 8, y + 6); ctx.closePath(); ctx.fill();
    }
    // Remaining count pips.
    ctx.fillStyle = C.bone;
    ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('×' + n.amount, x, y + 24);
  }
}

function drawTrees(ctx, game) {
  const cam = game.cam;
  for (const t of game.world.trees) {
    const x = t.x - cam.x, y = t.y - cam.y;
    if (x < -60 || x > VW + 60 || y < -60 || y > VH + 60) continue;
    ctx.fillStyle = '#3a2c1c';
    ctx.fillRect(x - 3 * t.s, y - 14 * t.s, 6 * t.s, 16 * t.s);
    ctx.fillStyle = game.phase === 'night' ? '#1d3320' : game.phase === 'day' ? '#4a7d3f' : '#33502e';
    ctx.beginPath(); ctx.arc(x, y - 24 * t.s, 20 * t.s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = game.phase === 'night' ? '#243d26' : game.phase === 'day' ? '#578f4a' : '#3d6036';
    ctx.beginPath(); ctx.arc(x - 8 * t.s, y - 30 * t.s, 12 * t.s, 0, Math.PI * 2); ctx.fill();
  }
}

function drawPalisade(ctx, game) {
  const cam = game.cam;
  for (const p of game.world.palisade) {
    if (!p.built) continue;
    const x = p.x - cam.x, y = p.y - cam.y;
    ctx.save(); ctx.translate(x, y); ctx.rotate(p.angle + Math.PI / 2);
    ctx.fillStyle = '#6b4a2f';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(i * 12 - 6, -14); ctx.lineTo(i * 12 + 6, -14); ctx.lineTo(i * 12, 14); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#8a5f3a'; ctx.fillRect(-22, -2, 44, 5);
    ctx.restore();
  }
}

function drawPyre(ctx, game) {
  const cam = game.cam, pyre = game.world.pyre;
  const x = pyre.x - cam.x, y = pyre.y - cam.y;
  // Stone base ring.
  ctx.fillStyle = '#8d8578';
  ctx.beginPath(); ctx.arc(x, y, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#a89f8d';
  ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2); ctx.fill();
  // Wood stack grows with stage.
  ctx.fillStyle = '#5d4126';
  const logs = 3 + pyre.stage * 3;
  for (let i = 0; i < logs; i++) {
    const a = (i / logs) * Math.PI;
    ctx.save(); ctx.translate(x, y - 4); ctx.rotate(a - Math.PI / 2);
    ctx.fillRect(-16, -3, 32, 6);
    ctx.restore();
  }
  if (pyre.stage >= pyre.maxStage) {
    ctx.fillStyle = C.bone; ctx.font = 'bold 12px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(pyre.lit ? 'PYRE LIT' : 'PYRE READY — press F', x, y - 46);
  } else {
    ctx.fillStyle = C.bone; ctx.font = 'bold 12px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`PYRE ${pyre.stage}/3`, x, y - 46);
  }
  if (pyre.lit) drawFlame(ctx, x, y - 14, 46 + Math.sin(game.time * 9) * 6, 1.4);
}

function drawFlame(ctx, x, y, size, glow) {
  const g = ctx.createRadialGradient(x, y, 2, x, y, size * 2.4 * glow);
  g.addColorStop(0, 'rgba(255,200,90,0.85)');
  g.addColorStop(0.4, 'rgba(255,154,60,0.45)');
  g.addColorStop(1, 'rgba(255,154,60,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, size * 2.4 * glow, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.quadraticCurveTo(x + size * 0.55, y - size * 0.2, x, y + size * 0.4);
  ctx.quadraticCurveTo(x - size * 0.55, y - size * 0.2, x, y - size);
  ctx.fill();
  ctx.fillStyle = C.ember;
  ctx.beginPath();
  ctx.moveTo(x, y - size * 0.55);
  ctx.quadraticCurveTo(x + size * 0.35, y, x, y + size * 0.3);
  ctx.quadraticCurveTo(x - size * 0.35, y, x, y - size * 0.55);
  ctx.fill();
}

function drawFire(ctx, game) {
  const cam = game.cam, fire = game.world.fire;
  const x = fire.x - cam.x, y = fire.y - cam.y;
  // Stone ring.
  ctx.fillStyle = '#6f675c';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * 26, y + Math.sin(a) * 26, 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#2c2118';
  ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2); ctx.fill();
  const strength = clamp(fire.fuel / fire.maxFuel, 0.12, 1);
  const flick = Math.sin(game.time * 11) * 3 + Math.sin(game.time * 23) * 1.5;
  drawFlame(ctx, x, y - 6, (16 + flick) * (0.5 + strength * 0.6), 0.7 + strength * 0.6);
  // Sparks rising.
  ctx.fillStyle = 'rgba(255,190,90,0.9)';
  for (let i = 0; i < 10; i++) {
    const s = (game.time * 0.7 + i * 0.37) % 1;
    const sx = x + Math.sin(i * 7.3) * 14 * s;
    const sy = y - 14 - s * 46;
    ctx.globalAlpha = 1 - s;
    ctx.fillRect(sx, sy, 2.5, 2.5);
  }
  ctx.globalAlpha = 1;
}

/* --- characters ---------------------------------------------------------- */

function drawStag(ctx, game, s) {
  const cam = game.cam;
  const x = s.x - cam.x, y = s.y - cam.y;
  if (x < -80 || x > VW + 80 || y < -80 || y > VH + 80) return;
  const dark = game.phase === 'night' || game.phase === 'dusk';
  const body = dark ? '#0a0f16' : '#1a2230';
  ctx.save(); ctx.translate(x, y);
  // Long legs.
  ctx.strokeStyle = body; ctx.lineWidth = 3.5;
  const step = Math.sin(game.time * 6 + s.angle * 5) * (s.state === 'charge' ? 8 : 3);
  ctx.beginPath();
  ctx.moveTo(-8, -4); ctx.lineTo(-10, 14 + step);
  ctx.moveTo(8, -4); ctx.lineTo(10, 14 - step);
  ctx.moveTo(-4, -4); ctx.lineTo(-6, 14 - step);
  ctx.moveTo(4, -4); ctx.lineTo(6, 14 + step);
  ctx.stroke();
  // Body + neck + head.
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, -10, 22 * s.antler, 11, 0, 0, Math.PI * 2); ctx.fill();
  const faceA = Math.atan2(game.world.fire.y - s.y, game.world.fire.x - s.x);
  ctx.save(); ctx.rotate(faceA);
  ctx.beginPath(); ctx.ellipse(16, -14, 12, 4.5, -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(26, -22, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Antlers.
  ctx.strokeStyle = body; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(24, -26); ctx.lineTo(18, -40); ctx.lineTo(12, -46);
  ctx.moveTo(20, -34); ctx.lineTo(26, -42);
  ctx.moveTo(24, -26); ctx.lineTo(30, -40); ctx.lineTo(36, -44);
  ctx.stroke();
  // The ember eyes — the only bright thing on the beast.
  ctx.fillStyle = C.ember;
  ctx.beginPath(); ctx.arc(27, -24, 2.6, 0, Math.PI * 2); ctx.arc(27, -19, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,154,60,0.35)';
  ctx.beginPath(); ctx.arc(27, -24, 6, 0, Math.PI * 2); ctx.arc(27, -19, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.restore();
  if (s.flinchT > 0) {
    ctx.fillStyle = C.bone; ctx.font = 'bold 13px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('!', x, y - 52);
  }
}

function drawPlayer(ctx, game) {
  const cam = game.cam, p = game.player;
  const x = p.x - cam.x, y = p.y - cam.y;
  const bob = p.moving ? Math.sin(game.time * 12) * 2 : Math.sin(game.time * 2) * 1;
  ctx.save(); ctx.translate(x, y + bob * 0.4);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 14, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Bone cloak (hooded keeper).
  ctx.fillStyle = '#d9cba8';
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.quadraticCurveTo(13, -18, 12, 2);
  ctx.quadraticCurveTo(12, 12, 0, 12);
  ctx.quadraticCurveTo(-12, 12, -12, 2);
  ctx.quadraticCurveTo(-13, -18, 0, -26);
  ctx.fill();
  ctx.fillStyle = '#b8a67e';
  ctx.beginPath(); ctx.arc(0, -20, 9, 0, Math.PI * 2); ctx.fill();
  // Face shadow + glowing eyes under the hood.
  ctx.fillStyle = '#241a10';
  ctx.beginPath(); ctx.arc(0, -19, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath(); ctx.arc(-2.5, -19, 1.3, 0, Math.PI * 2); ctx.arc(2.5, -19, 1.3, 0, Math.PI * 2); ctx.fill();
  // Lantern: the keeper's own ember.
  const lx = Math.cos(p.face) * 16, ly = Math.sin(p.face) * 12 + 2;
  ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(6, -6); ctx.lineTo(lx, ly); ctx.stroke();
  ctx.fillStyle = C.ember;
  ctx.beginPath(); ctx.arc(lx, ly, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,154,60,0.3)';
  ctx.beginPath(); ctx.arc(lx, ly, 10, 0, Math.PI * 2); ctx.fill();
  // Spear in hand when crafted, raised on poke.
  if (p.spear) {
    const ext = p.pokeT > 0 ? 14 : 0;
    ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(Math.cos(p.face) * 8, Math.sin(p.face) * 8 - 4);
    ctx.lineTo(Math.cos(p.face) * (30 + ext), Math.sin(p.face) * (30 + ext) - 10);
    ctx.stroke();
    ctx.fillStyle = '#cbb98a';
    ctx.beginPath(); ctx.arc(Math.cos(p.face) * (32 + ext), Math.sin(p.face) * (32 + ext) - 10, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  // Torch flare ring.
  if (p.flareT > 0) {
    ctx.strokeStyle = `rgba(255,154,60,${p.flareT * 2})`; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 34 + (0.35 - p.flareT) * 120, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
  if (p.hurtT > 0) {
    ctx.fillStyle = `rgba(200,69,44,${p.hurtT * 0.5})`;
    ctx.fillRect(0, 0, VW, VH);
  }
}

/* --- darkness + light ---------------------------------------------------- */

function drawDarkness(ctx, game) {
  const look = phaseLook(game.phase, game.phaseT);
  if (look.dark <= 0.01 && game.phase !== 'night' && game.phase !== 'dusk') return;
  const cam = game.cam, fire = game.world.fire;
  const fx = fire.x - cam.x, fy = fire.y - cam.y;
  const dark = document.createElement('canvas');
  dark.width = VW; dark.height = VH;
  const d = dark.getContext('2d');
  d.fillStyle = `rgba(10,18,36,${look.dark})`;
  d.fillRect(0, 0, VW, VH);
  // Punch the firelight hole.
  d.globalCompositeOperation = 'destination-out';
  const r = fireRadius(fire) * 1.15;
  const g = d.createRadialGradient(fx, fy, r * 0.15, fx, fy, r);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  d.fillStyle = g;
  d.beginPath(); d.arc(fx, fy, r, 0, Math.PI * 2); d.fill();
  // The keeper's lantern + torch add a small pool of light.
  const p = game.player;
  const px = p.x - cam.x, py = p.y - cam.y;
  const pr = p.torchLit ? 120 : 55;
  const pg = d.createRadialGradient(px, py, 4, px, py, pr);
  pg.addColorStop(0, 'rgba(0,0,0,0.9)');
  pg.addColorStop(1, 'rgba(0,0,0,0)');
  d.fillStyle = pg;
  d.beginPath(); d.arc(px, py, pr, 0, Math.PI * 2); d.fill();
  // Lit pyre is a second beacon.
  if (game.world.pyre.lit) {
    const qx = game.world.pyre.x - cam.x, qy = game.world.pyre.y - cam.y;
    const qg = d.createRadialGradient(qx, qy, 10, qx, qy, 260);
    qg.addColorStop(0, 'rgba(0,0,0,0.95)');
    qg.addColorStop(1, 'rgba(0,0,0,0)');
    d.fillStyle = qg;
    d.beginPath(); d.arc(qx, qy, 260, 0, Math.PI * 2); d.fill();
  }
  ctx.drawImage(dark, 0, 0);
}

/* --- particles + popups ---------------------------------------------------- */

function drawParticles(ctx, game) {
  const cam = game.cam;
  ctx.textAlign = 'center';
  for (const pt of game.particles) {
    const x = pt.x - cam.x, y = pt.y - cam.y;
    if (pt.kind === 'popup') {
      ctx.globalAlpha = clamp(pt.life / pt.max, 0, 1);
      ctx.fillStyle = pt.color || C.bone;
      ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
      ctx.fillText(pt.text, x, y - (pt.max - pt.life) * 30);
      ctx.globalAlpha = 1;
    } else if (pt.kind === 'spark') {
      ctx.globalAlpha = clamp(pt.life / pt.max, 0, 1);
      ctx.fillStyle = '#ffbe5a';
      ctx.fillRect(x, y, 3, 3);
      ctx.globalAlpha = 1;
    }
  }
}

/* --- HUD ------------------------------------------------------------------- */

function bar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = 'rgba(10,18,36,0.72)';
  ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
  ctx.fillStyle = '#0b1622';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  ctx.strokeStyle = C.bone; ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = C.bone;
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${icon} ${label} ${Math.round(frac * 100)}`, x + 6, y + h - 4);
}

function drawHUD(ctx, game) {
  const p = game.player;
  // Top-left: health + hunger.
  bar(ctx, 20, 18, 220, 20, p.health / p.maxHealth, C.berry, 'HEALTH', '♥');
  bar(ctx, 20, 48, 220, 20, p.hunger / p.maxHunger, '#d98a2b', 'HUNGER', '●');
  // Top-right: night dial + phase. Panel is tall enough to hold the fire
  // hint line inside it (it used to sit below the panel and run off the edge).
  const label = game.phase === 'day' ? `DAY ${game.night}` : game.phase === 'dusk' ? `DUSK — NIGHT ${game.night} COMES` : game.phase === 'night' ? `NIGHT ${game.night} / 3` : `DAWN — DAY ${game.night}`;
  ctx.fillStyle = 'rgba(10,18,36,0.72)';
  ctx.fillRect(VW - 330, 14, 310, 92);
  ctx.fillStyle = C.bone; ctx.font = 'bold 18px "Trebuchet MS", sans-serif'; ctx.textAlign = 'right';
  ctx.fillText(label, VW - 30, 40);
  // Phase progress strip.
  ctx.fillStyle = '#0b1622'; ctx.fillRect(VW - 310, 52, 270, 8);
  ctx.fillStyle = game.phase === 'night' ? C.ember : '#7fa3b8';
  ctx.fillRect(VW - 310, 52, 270 * game.phaseT, 8);
  // Fire fuel gauge under the dial. Short form so the whole line fits
  // inside the panel on every shot.
  ctx.fillStyle = C.bone; ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
  ctx.fillText(`FIRE ${Math.round(game.world.fire.fuel)} — press F to feed`, VW - 30, 66 + 18);
  // Bottom-left: 4-slot hotbar.
  const slots = [
    { key: '1', name: 'WOOD', n: p.inv.wood, color: '#8a5f3a' },
    { key: '2', name: 'BERRY', n: p.inv.berry, color: C.berry },
    { key: '3', name: 'STONE', n: p.inv.stone, color: '#8d8578' },
    { key: '4', name: 'TORCH', n: p.inv.torch, color: C.ember },
  ];
  slots.forEach((s, i) => {
    const x = 20 + i * 64, y = VH - 64;
    ctx.fillStyle = p.selected === i ? 'rgba(255,154,60,0.35)' : 'rgba(10,18,36,0.72)';
    ctx.fillRect(x, y, 56, 56);
    ctx.strokeStyle = p.selected === i ? C.ember : C.bone; ctx.lineWidth = p.selected === i ? 3 : 1.5;
    ctx.strokeRect(x, y, 56, 56);
    ctx.fillStyle = s.color;
    ctx.fillRect(x + 14, y + 12, 28, 18);
    ctx.fillStyle = C.bone; ctx.textAlign = 'left';
    ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
    ctx.fillText(s.key, x + 5, y + 14);
    ctx.textAlign = 'center';
    ctx.fillText(s.name, x + 28, y + 42);
    ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
    ctx.fillText('×' + s.n, x + 28, y + 54);
  });
  // Day stats line, bottom-right.
  ctx.fillStyle = 'rgba(10,18,36,0.72)';
  const stats = `Wood ${game.stats.wood} · Berries ${game.stats.berries} · Stags repelled ${game.stats.repelled} · Palisade ${palisadeBuiltCount(game.world)}/8`;
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  const sw = ctx.measureText(stats).width;
  ctx.fillRect(VW - sw - 40, VH - 40, sw + 24, 26);
  ctx.fillStyle = C.bone; ctx.textAlign = 'right';
  ctx.fillText(stats, VW - 28, VH - 22);
  // Toast message.
  if (game.toastT > 0) {
    ctx.globalAlpha = clamp(game.toastT, 0, 1);
    ctx.fillStyle = 'rgba(10,18,36,0.8)';
    ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
    const tw = ctx.measureText(game.toast).width;
    ctx.fillRect((VW - tw) / 2 - 14, VH - 120, tw + 28, 32);
    ctx.fillStyle = C.ember; ctx.textAlign = 'center';
    ctx.fillText(game.toast, VW / 2, VH - 97);
    ctx.globalAlpha = 1;
  }
  // Context prompt near the player.
  if (game.prompt) {
    ctx.fillStyle = 'rgba(10,18,36,0.8)';
    ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
    const pw = ctx.measureText(game.prompt).width;
    ctx.fillRect((VW - pw) / 2 - 12, 92, pw + 24, 30);
    ctx.fillStyle = C.bone; ctx.textAlign = 'center';
    ctx.fillText(game.prompt, VW / 2, 113);
  }
}

/* --- crafting panel -------------------------------------------------------- */

function drawCrafting(ctx, game) {
  // Backdrop scrim: heavy at night (the panel is the focus), light at midday
  // so the world behind the panel still reads as bright day — a 0.72 scrim
  // over the day scene made shot 2 look like night.
  const dim = game.phase === 'day' ? 0.28 : game.phase === 'dawn' ? 0.45 : game.phase === 'dusk' ? 0.55 : 0.72;
  ctx.fillStyle = `rgba(8,14,26,${dim})`;
  ctx.fillRect(0, 0, VW, VH);
  const pw = 560, ph = 420, px = VW - pw - 30, py = (VH - ph) / 2;
  ctx.fillStyle = '#16283f';
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = C.ember; ctx.lineWidth = 3; ctx.strokeRect(px, py, pw, ph);
  ctx.fillStyle = C.ember; ctx.font = 'bold 26px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('CRAFT AT THE FIRE', px + pw / 2, py + 44);
  ctx.fillStyle = C.bone; ctx.font = '15px "Trebuchet MS", sans-serif';
  ctx.fillText('1–5 to craft · C / Tab to close', px + pw / 2, py + 68);
  RECIPES.forEach((r, i) => {
    const y = py + 96 + i * 58;
    const afford = canAfford(game.player.inv, r.cost);
    const owned = r.id === 'spear' && game.player.spear;
    ctx.fillStyle = game.craftSel === i ? 'rgba(255,154,60,0.22)' : 'rgba(51,80,110,0.4)';
    ctx.fillRect(px + 20, y, pw - 40, 50);
    ctx.fillStyle = afford && !owned ? C.bone : '#8a94a6';
    ctx.font = 'bold 18px "Trebuchet MS", sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}  ${r.name}`, px + 34, y + 22);
    ctx.font = '14px "Trebuchet MS", sans-serif';
    ctx.fillStyle = afford ? C.ember : '#8a94a6';
    ctx.textAlign = 'right';
    ctx.fillText(owned ? 'OWNED' : costText(r.cost), px + pw - 34, y + 22);
    ctx.fillStyle = '#cbb98a'; ctx.font = '13px "Trebuchet MS", sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(r.desc, px + 34, y + 42);
  });
}

/* Cover title treatment — only on the staged cover shot, so the first
   screenshot carries the game's name over the live dusk scene. */
function drawShotTitle(ctx, game) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,18,36,0.55)';
  ctx.fillRect(16, 76, 520, 108);
  ctx.strokeStyle = C.ember; ctx.lineWidth = 2;
  ctx.strokeRect(16, 76, 520, 108);
  ctx.fillStyle = C.ember;
  ctx.font = 'bold 62px "Trebuchet MS", sans-serif';
  ctx.fillText('EMBERFALL', 276, 138);
  ctx.fillStyle = C.bone;
  ctx.font = 'bold 19px "Trebuchet MS", sans-serif';
  ctx.fillText('T H E   L O N G   N I G H T', 276, 168);
}

/* --- screens ---------------------------------------------------------------- */

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(10,18,36,0.55)';
  ctx.fillRect(0, 0, VW, VH);
  ctx.textAlign = 'center';
  ctx.fillStyle = C.ember;
  ctx.font = 'bold 84px "Trebuchet MS", sans-serif';
  ctx.fillText('EMBERFALL', VW / 2, 240);
  ctx.fillStyle = C.bone;
  ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
  ctx.fillText('T H E   L O N G   N I G H T', VW / 2, 282);
  ctx.font = '17px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#cbb98a';
  ctx.fillText('Shipwrecked on a drowned island. The campfire is health, kitchen,', VW / 2, 330);
  ctx.fillText('workshop and weapon — and the dark itself hunts.', VW / 2, 354);
  ctx.fillStyle = C.bone;
  ctx.fillText('Gather by day. Build the Signal Pyre. Survive 3 nights. Light the dawn.', VW / 2, 392);
  const pulse = 0.65 + Math.sin(game.time * 3) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = C.ember; ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
  ctx.fillText('— PRESS ENTER TO BEGIN —', VW / 2, 470);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#8a94a6'; ctx.font = '14px "Trebuchet MS", sans-serif';
  ctx.fillText('WASD move · E gather · F feed fire / light pyre · C craft · Space spear / flare', VW / 2, 520);
}

function drawEnd(ctx, game) {
  ctx.fillStyle = game.screen === 'win' ? 'rgba(232,201,143,0.5)' : 'rgba(10,18,36,0.82)';
  ctx.fillRect(0, 0, VW, VH);
  ctx.textAlign = 'center';
  if (game.screen === 'win') {
    ctx.fillStyle = '#7a3a10';
    ctx.font = 'bold 58px "Trebuchet MS", sans-serif';
    ctx.fillText('YOU LIT THE DAWN', VW / 2, 170);
    ctx.fillStyle = '#3a2c1c'; ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
    ctx.fillText(`Night ${game.stats.nightsSurvived} survived — the signal fire burns and the stags retreat.`, VW / 2, 215);
  } else {
    ctx.fillStyle = C.ember;
    ctx.font = 'bold 58px "Trebuchet MS", sans-serif';
    ctx.fillText('THE DARK TOOK YOU', VW / 2, 170);
    ctx.fillStyle = C.bone; ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
    ctx.fillText(`...on Night ${game.night}. The fire went out, and the Hollow Stags came in.`, VW / 2, 215);
  }
  ctx.fillStyle = game.screen === 'win' ? '#3a2c1c' : C.bone;
  ctx.font = 'bold 19px "Trebuchet MS", sans-serif';
  const s = game.stats;
  ctx.fillText(`Wood gathered ${s.wood} · Berries ${s.berries} · Stone ${s.stone} · Stags repelled ${s.repelled}`, VW / 2, 280);
  ctx.fillText(`Palisade ${palisadeBuiltCount(game.world)}/8 · Pyre stage ${game.world.pyre.stage}/3`, VW / 2, 312);
  const pulse = 0.65 + Math.sin(game.time * 3) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = game.screen === 'win' ? '#7a3a10' : C.ember;
  ctx.font = 'bold 21px "Trebuchet MS", sans-serif';
  ctx.fillText('— PRESS ENTER TO PLAY AGAIN —', VW / 2, 400);
  ctx.globalAlpha = 1;
}
