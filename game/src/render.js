// Astral Chart — rendering: everything the player sees, drawn on one canvas.
// The starfield, the systems, the ship, the HUD with its resource figures and
// the survey log are all painted here, in plain canvas 2D.
'use strict';

/** A fixed background starfield, seeded so it never shimmers between frames. */
function makeStarfield(seed, width, height) {
  const rng = makeRng(seed ^ 0x5f3759df);
  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({
      x: rng() * width,
      y: rng() * height,
      r: 0.5 + rng() * 1.6,
      tw: rng() * Math.PI * 2,
      warm: rng() < 0.25,
    });
  }
  return stars;
}

/** Draw the deep-space background: gradient, stars, faint nebula blobs. */
function drawBackground(ctx, stars, cam, time) {
  const grad = ctx.createRadialGradient(640, 360, 80, 640, 360, 900);
  grad.addColorStop(0, '#0d1530');
  grad.addColorStop(1, CONFIG.colors.space);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);

  // Nebula blobs drift with the camera, very slowly.
  ctx.save();
  ctx.globalAlpha = 0.10;
  const blobs = [
    { x: 300 - cam.x * 0.02, y: 180 - cam.y * 0.02, r: 260, c: '#3b2a6b' },
    { x: 980 - cam.x * 0.03, y: 520 - cam.y * 0.03, r: 300, c: '#123a4d' },
    { x: 640 - cam.x * 0.015, y: 80 - cam.y * 0.015, r: 200, c: '#4d1f2e' },
  ];
  for (const b of blobs) {
    const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    g.addColorStop(0, b.c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Stars, twinkling gently.
  for (const s of stars) {
    const sx = ((s.x - cam.x * 0.05) % CONFIG.canvasWidth + CONFIG.canvasWidth) % CONFIG.canvasWidth;
    const sy = ((s.y - cam.y * 0.05) % CONFIG.canvasHeight + CONFIG.canvasHeight) % CONFIG.canvasHeight;
    const alpha = 0.45 + 0.4 * Math.sin(time * 1.3 + s.tw);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = s.warm ? '#ffe9c4' : '#dfeaff';
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Draw one planet: a shaded disc, land patches, and a ring for giants. */
function drawPlanet(ctx, x, y, planet, t) {
  const r = planet.radius;
  const look = planet.look;
  // Ring first, behind the disc.
  if (look.ring) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.35);
    ctx.strokeStyle = 'rgba(220, 200, 160, 0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.9, r * 0.55, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, look.base);
  g.addColorStop(1, '#101018');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  // Land patches.
  ctx.fillStyle = look.land;
  ctx.globalAlpha = 0.75;
  for (let i = 0; i < 3; i++) {
    const a = (i * 2.1 + planet.orbit * 0.01 + t * 0.05) % (Math.PI * 2);
    const px = x + Math.cos(a) * r * 0.45;
    const py = y + Math.sin(a) * r * 0.4;
    ctx.beginPath();
    ctx.arc(px, py, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Gas giants get bands.
  if (look.gas) {
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - r, y - r * 0.25, r * 2, r * 0.16);
    ctx.fillRect(x - r, y + r * 0.2, r * 2, r * 0.12);
    ctx.globalAlpha = 1;
  }
  // Station marker.
  if (planet.station) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r + 9, 0, Math.PI * 2);
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('STATION', x, y - r - 14);
  }
  ctx.fillStyle = '#e8f1ff';
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(planet.name, x, y + r + 15);
}

/** Draw a star: a glowing disc with a name and a charted tick. */
function drawStar(ctx, system) {
  const x = system.x;
  const y = system.y;
  const r = system.starRadius;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
  glow.addColorStop(0, `hsla(${system.starHue}, 90%, 65%, 0.55)`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 3.2, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
  body.addColorStop(0, '#fff7d6');
  body.addColorStop(0.5, `hsl(${system.starHue}, 85%, 62%)`);
  body.addColorStop(1, `hsl(${system.starHue}, 80%, 40%)`);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = system.charted ? '#4ade80' : '#e8f1ff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(system.charted ? `✓ ${system.name}` : system.name, x, y + r + 18);
  // Orbit rings for its planets.
  ctx.strokeStyle = 'rgba(160, 190, 240, 0.14)';
  ctx.lineWidth = 1;
  for (const p of system.planets) {
    ctx.beginPath();
    ctx.arc(x, y, p.orbit, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** Draw a hidden site once a scan has revealed it. */
function drawSite(ctx, site, t) {
  const pulse = 1 + 0.12 * Math.sin(t * 3);
  const colors = { artifact: '#ffd166', derelict: '#f87171', anomaly: '#c084fc' };
  const c = colors[site.kind] || '#ffffff';
  ctx.save();
  ctx.translate(site.x, site.y);
  ctx.scale(pulse, pulse);
  ctx.strokeStyle = c;
  ctx.lineWidth = 2;
  if (site.kind === 'anomaly') {
    // A swirling diamond.
    ctx.rotate(t * 0.4);
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(10, 0);
    ctx.lineTo(0, 14);
    ctx.lineTo(-10, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.stroke();
  } else if (site.kind === 'derelict') {
    // A broken hull: two rectangles askew.
    ctx.rotate(0.5);
    ctx.strokeRect(-14, -5, 22, 10);
    ctx.strokeRect(-2, 2, 14, 7);
  } else {
    // An artifact: a small lantern star.
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + t * 0.2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
      ctx.lineTo(Math.cos(a) * 16, Math.sin(a) * 16);
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.fillStyle = c;
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(site.kind.toUpperCase(), site.x, site.y + 26);
}

/** Draw the ship: a little survey dart with a thrust flame when driving. */
function drawShip(ctx, ship, thrusting, t) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.heading);
  if (thrusting && ship.fuel > 0) {
    const flick = 14 + Math.sin(t * 40) * 5;
    const flame = ctx.createLinearGradient(-12, 0, -12 - flick, 0);
    flame.addColorStop(0, '#ffd166');
    flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - flick, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a dart with side pods.
  ctx.fillStyle = '#dfe9ff';
  ctx.strokeStyle = '#5a7bb8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -9);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-10, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7dd3fc';
  ctx.beginPath();
  ctx.arc(4, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Ship label.
  ctx.fillStyle = '#e8f1ff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(SHIP_NAME, ship.x, ship.y + 26);
}

/** Draw the expanding scan ring and the discovery flash. */
function drawScan(ctx, world) {
  if (world.scan.active) {
    const p = world.scan.t / 1.4;
    const r = CONFIG.scanRange * (0.15 + 0.85 * p);
    ctx.strokeStyle = `rgba(125, 211, 252, ${0.9 * (1 - p)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(world.scan.x, world.scan.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(125, 211, 252, ${0.35 * (1 - p)})`;
    ctx.beginPath();
    ctx.arc(world.scan.x, world.scan.y, CONFIG.scanRange, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (world.scanFlash) {
    const f = world.scanFlash;
    const alpha = Math.max(0, 1 - f.t / 3);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`DISCOVERY: ${f.name}`, f.x, f.y - 34);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 24 + f.t * 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

/** A small panel helper. */
function panel(ctx, x, y, w, h) {
  ctx.fillStyle = CONFIG.colors.hudPanel;
  ctx.strokeStyle = CONFIG.colors.hudBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.fill();
  ctx.stroke();
}

/** The top HUD: fuel gauge, credits, ore, score, systems charted, time. */
function drawHud(ctx, world) {
  const ship = world.ship;
  panel(ctx, 12, 10, 1256, 54);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Fuel gauge.
  ctx.fillStyle = CONFIG.colors.hudDim;
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('FUEL', 24, 30);
  const fx = 70;
  const fw = 180;
  ctx.fillStyle = '#12233d';
  ctx.fillRect(fx, 18, fw, 18);
  const fuelFrac = ship.fuel / CONFIG.fuelMax;
  ctx.fillStyle = fuelFrac > 0.3 ? CONFIG.colors.fuelGood : CONFIG.colors.fuelLow;
  ctx.fillRect(fx, 18, fw * fuelFrac, 18);
  ctx.strokeStyle = CONFIG.colors.hudBorder;
  ctx.strokeRect(fx, 18, fw, 18);
  ctx.fillStyle = CONFIG.colors.hudText;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(`${Math.ceil(ship.fuel)} / ${CONFIG.fuelMax}`, fx + 6, 32);

  // Credits, ore, score.
  const stats = [
    ['CREDITS', `${ship.credits}`],
    ['ORE', `${ship.ore}`],
    ['SCORE', `${ship.score}`],
    ['SYSTEMS', `${world.chartedCount} / ${world.systems.length}`],
  ];
  let sx = 300;
  for (const [label, value] of stats) {
    ctx.fillStyle = CONFIG.colors.hudDim;
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(label, sx, 30);
    ctx.fillStyle = CONFIG.colors.hudText;
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(value, sx, 52);
    sx += label === 'SYSTEMS' ? 130 : 110;
  }

  // Mission clock.
  const mins = Math.floor(world.timeLeft / 60);
  const secs = Math.floor(world.timeLeft % 60);
  const clock = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  ctx.fillStyle = world.timeLeft < 60 ? CONFIG.colors.fuelLow : CONFIG.colors.hudDim;
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('TIME LEFT', 1080, 30);
  ctx.fillStyle = world.timeLeft < 60 ? CONFIG.colors.fuelLow : CONFIG.colors.hudText;
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(clock, 1080, 54);

  // Docked / scooping hints.
  if (ship.docked) {
    ctx.fillStyle = CONFIG.colors.accent;
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`DOCKED at ${ship.docked.planet.name} station — press R to refuel (${CONFIG.refuelCost} cr)`, 24, 84);
  } else if (ship.scooping) {
    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('Scooping hydrogen from the gas giant…', 24, 84);
  }
}

/** The survey log: the last entries, newest on top. */
function drawLog(ctx, world) {
  const w = 420;
  const h = 168;
  const x = 12;
  const y = CONFIG.canvasHeight - h - 12;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = CONFIG.colors.accent;
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SURVEY LOG', x + 12, y + 20);
  ctx.fillStyle = CONFIG.colors.logText;
  ctx.font = '13px sans-serif';
  const shown = world.log.slice(0, 6);
  shown.forEach((line, i) => {
    ctx.globalAlpha = 1 - i * 0.14;
    ctx.fillText(`• ${line}`, x + 12, y + 42 + i * 20);
  });
  ctx.globalAlpha = 1;
  if (world.log.length === 0) {
    ctx.fillStyle = CONFIG.colors.hudDim;
    ctx.fillText('No discoveries yet — fly to a system and scan.', x + 12, y + 42);
  }
}

/** Controls reminder, bottom-right. */
function drawHints(ctx, world) {
  const lines = [
    'WASD / arrows — thrust & steer   •   Click — set waypoint',
    'E — scan for hidden sites   •   R — refuel when docked',
    'M — star map   •   Wheel — zoom   •   Space — brake',
  ];
  ctx.textAlign = 'right';
  ctx.font = '12px sans-serif';
  ctx.fillStyle = CONFIG.colors.hudDim;
  lines.forEach((line, i) => {
    ctx.fillText(line, CONFIG.canvasWidth - 16, CONFIG.canvasHeight - 52 + i * 17);
  });
  if (world.state === 'playing' && world.chartedCount === 0 && world.ship.score === 0) {
    ctx.fillStyle = CONFIG.colors.accent;
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Chart all ${world.systems.length} systems of the ${REACH_NAME}, or reach ${CONFIG.winScore} points, before time runs out.`, CONFIG.canvasWidth / 2, 96);
  }
}

/** The win / lose overlay. */
function drawEndOverlay(ctx, world) {
  ctx.fillStyle = 'rgba(4, 8, 18, 0.72)';
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  ctx.textAlign = 'center';
  ctx.fillStyle = world.state === 'won' ? '#4ade80' : '#f87171';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(world.state === 'won' ? 'SURVEY COMPLETE' : 'MISSION OVER', 640, 300);
  ctx.fillStyle = CONFIG.colors.hudText;
  ctx.font = '20px sans-serif';
  ctx.fillText(world.endReason, 640, 350);
  ctx.font = '16px sans-serif';
  ctx.fillText(
    `Final score ${world.ship.score}  •  Systems charted ${world.chartedCount} / ${world.systems.length}  •  Credits ${world.ship.credits}  •  Ore ${world.ship.ore}`,
    640, 392,
  );
  ctx.fillStyle = CONFIG.colors.accent;
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('Press Enter to fly again', 640, 440);
}

/** The star-map view: the whole reach at a glance. */
function drawMapView(ctx, world, cam) {
  ctx.save();
  ctx.translate(CONFIG.canvasWidth / 2, CONFIG.canvasHeight / 2);
  const scale = CONFIG.zoomMap;
  ctx.scale(scale, scale);
  ctx.translate(-CONFIG.worldWidth / 2, -CONFIG.worldHeight / 2);
  for (const s of world.systems) {
    drawStar(ctx, s);
    for (const p of s.planets) {
      const pos = planetPosition(s, p, world.ticks * 0.016);
      ctx.fillStyle = p.look.base;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, Math.max(6, p.radius * 0.8), 0, Math.PI * 2);
      ctx.fill();
    }
    for (const site of s.sites) {
      if (site.found && !site.collected) {
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.arc(site.x, site.y, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  drawShip(ctx, world.ship, false, world.ticks * 0.016);
  ctx.restore();
  ctx.fillStyle = CONFIG.colors.accent;
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`STAR MAP — ${REACH_NAME}  •  ${world.chartedCount} / ${world.systems.length} systems charted`, 640, 96);
}

/** The whole frame: background, world, ship, HUD, log, hints, overlays. */
function renderFrame(ctx, world, view, stars, time) {
  const cam = view.camera;
  drawBackground(ctx, stars, cam, time);
  ctx.save();
  if (view.mapMode) {
    drawMapView(ctx, world, cam);
  } else {
    ctx.translate(CONFIG.canvasWidth / 2, CONFIG.canvasHeight / 2);
    ctx.scale(view.zoom, view.zoom);
    ctx.translate(-cam.x, -cam.y);
    // Draw systems in view, then the ship and effects.
    for (const s of world.systems) {
      drawStar(ctx, s);
      for (const p of s.planets) {
        const pos = planetPosition(s, p, world.ticks * 0.016);
        drawPlanet(ctx, pos.x, pos.y, p, world.ticks * 0.016);
      }
      for (const site of s.sites) {
        if (site.found && !site.collected) drawSite(ctx, site, world.ticks * 0.016);
      }
    }
    // Waypoint marker.
    if (world.autopilot) {
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(world.autopilot.x, world.autopilot.y, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(world.autopilot.x - 18, world.autopilot.y);
      ctx.lineTo(world.autopilot.x + 18, world.autopilot.y);
      ctx.moveTo(world.autopilot.x, world.autopilot.y - 18);
      ctx.lineTo(world.autopilot.x, world.autopilot.y + 18);
      ctx.stroke();
    }
    const thrusting = view.thrusting;
    drawShip(ctx, world.ship, thrusting, time);
    drawScan(ctx, world);
    ctx.restore();
  }
  drawHud(ctx, world);
  drawLog(ctx, world);
  drawHints(ctx, world);
  if (world.state !== 'playing') drawEndOverlay(ctx, world);
}
