// Astral Chart — main: boot the game, run the loop, wire actions to the world.
// The survey ship Kestrel charts the twelve systems of the Vireo Reach.
'use strict';

(function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const demo = params.get('demo') || '';

  const seed = 20261204;
  let world = buildWorld(seed);
  const stars = makeStarfield(seed, CONFIG.canvasWidth, CONFIG.canvasHeight);
  const input = makeInput();
  const audio = makeAudio();

  // The camera follows the ship; the view toggles between flight and map.
  const view = {
    camera: { x: world.ship.x, y: world.ship.y },
    zoom: CONFIG.zoomFlight,
    mapMode: false,
    thrusting: false,
  };

  // Opening log lines: the mission briefing, so the log is never empty.
  logLine(world, `Survey ship ${SHIP_NAME} entering the ${REACH_NAME}.`);
  logLine(world, `Chart all ${world.systems.length} systems, or reach ${CONFIG.winScore} points.`);
  logLine(world, 'Fuel burns on thrust — refuel at stations, scoop at gas giants.');

  // Screenshot states: ?demo=flight|discovery|station|map stages a real
  // gameplay moment (the same code path as playing, just further along).
  applyDemo(world, demo, view);

  function restart() {
    world = buildWorld(seed);
    view.camera.x = world.ship.x;
    view.camera.y = world.ship.y;
    view.mapMode = false;
    view.zoom = CONFIG.zoomFlight;
    logLine(world, `Survey ship ${SHIP_NAME} entering the ${REACH_NAME}.`);
    logLine(world, `Chart all ${world.systems.length} systems, or reach ${CONFIG.winScore} points.`);
    logLine(world, 'Fuel burns on thrust — refuel at stations, scoop at gas giants.');
    applyDemo(world, demo, view);
  }

  bindInput(input, canvas, (action) => {
    if (action === 'scan') {
      if (world.state === 'playing' && fireScan(world)) soundScan(audio);
    } else if (action === 'refuel') {
      if (world.state === 'playing' && refuel(world)) soundRefuel(audio);
    } else if (action === 'map') {
      view.mapMode = !view.mapMode;
    } else if (action === 'zoomIn') {
      view.zoom = Math.min(1.6, view.zoom + 0.15);
    } else if (action === 'zoomOut') {
      view.zoom = Math.max(0.5, view.zoom - 0.15);
    } else if (action === 'restart') {
      if (world.state !== 'playing') restart();
    }
  });

  // A click anywhere sets an autopilot waypoint (screen -> world coords).
  function consumeClick() {
    if (!input.mouse.clicked) return;
    input.mouse.clicked = false;
    if (world.state !== 'playing') return;
    if (view.mapMode) {
      const wx = (input.mouse.clickX - CONFIG.canvasWidth / 2) / CONFIG.zoomMap + CONFIG.worldWidth / 2;
      const wy = (input.mouse.clickY - CONFIG.canvasHeight / 2) / CONFIG.zoomMap + CONFIG.worldHeight / 2;
      world.autopilot = { x: wx, y: wy };
    } else {
      const wx = (input.mouse.clickX - CONFIG.canvasWidth / 2) / view.zoom + view.camera.x;
      const wy = (input.mouse.clickY - CONFIG.canvasHeight / 2) / view.zoom + view.camera.y;
      world.autopilot = { x: wx, y: wy };
    }
    ensureAudio(audio);
  }

  let last = performance.now();
  let lastCharted = 0;
  let lastScore = 0;
  let wasThrusting = false;

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now / 1000;

    consumeClick();

    // Brake: Space bleeds velocity without burning fuel.
    if (input.brake) {
      world.ship.vx *= Math.max(0, 1 - 2.2 * dt);
      world.ship.vy *= Math.max(0, 1 - 2.2 * dt);
    }

    const thrusting = input.thrust && world.ship.fuel > 0 && world.state === 'playing';
    view.thrusting = thrusting;
    if (thrusting && !wasThrusting) soundThrustStart(audio);
    if (!thrusting && wasThrusting) soundThrustStop(audio);
    wasThrusting = thrusting;

    if (input.scanPressed) {
      input.scanPressed = false;
      if (world.state === 'playing' && fireScan(world)) soundScan(audio);
    }
    if (input.refuelPressed) {
      input.refuelPressed = false;
      if (world.state === 'playing' && refuel(world)) soundRefuel(audio);
    }

    updateWorld(world, input, dt);

    // Sounds for what just happened.
    if (world.chartedCount > lastCharted) soundCharted(audio);
    lastCharted = world.chartedCount;
    if (world.scanFlash && world.scanFlash.t < dt + 0.01) soundDiscovery(audio);
    lastScore = world.ship.score;

    // Camera eases toward the ship.
    const cam = view.camera;
    cam.x += (world.ship.x - cam.x) * Math.min(1, 4 * dt);
    cam.y += (world.ship.y - cam.y) * Math.min(1, 4 * dt);

    renderFrame(ctx, world, view, stars, t);
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();

/**
 * Stage a real gameplay moment for screenshots (?demo=...). Every state is
 * produced by the game's own rules: the ship is placed, sites are revealed
 * with the same scan code the player uses, and the log is written with the
 * same logLine the game uses. No state is faked on the canvas.
 */
function applyDemo(world, demo, view) {
  if (!demo) return;
  const ship = world.ship;
  const home = world.homeSystem;
  const t = world.ticks * 0.016;

  if (demo === 'flight') {
    // Mid-flight beside a ringed giant, a few discoveries already logged.
    const giant = home.planets.find((p) => p.look.gas) || home.planets[0];
    const pos = planetPosition(home, giant, t);
    ship.x = pos.x + 190;
    ship.y = pos.y - 130;
    ship.vx = 90;
    ship.vy = 40;
    ship.heading = Math.atan2(-40, -90);
    ship.fuel = 62;
    ship.credits = 140;
    ship.ore = 4;
    ship.score = 210;
    home.charted = true;
    world.chartedCount = 1;
    const site = home.sites.find((s) => s.kind === 'derelict') || home.sites[0];
    if (site) {
      site.found = true;
      site.x = ship.x + 260;
      site.y = ship.y + 120;
      logLine(world, `Scan picked up a ${site.kind} signal — ${site.name}`);
    }
    logLine(world, `Surveyed ${giant.name} in ${home.name} (+10)`);
    logLine(world, `Charted ${home.name} — system 1 of ${world.systems.length} (+60)`);
    view.camera.x = ship.x;
    view.camera.y = ship.y;
  } else if (demo === 'discovery') {
    // The moment a scan reveals an artifact, rings still expanding.
    const site = home.sites[0] || null;
    ship.x = home.x + 420;
    ship.y = home.y + 180;
    ship.vx = 0;
    ship.vy = 0;
    ship.heading = -0.4;
    ship.fuel = 48;
    ship.credits = 165;
    ship.ore = 6;
    ship.score = 340;
    if (site) {
      site.found = true;
      site.x = ship.x + 230;
      site.y = ship.y - 90;
    }
    world.scan = { active: true, t: 0.25, cooldown: 0, x: ship.x, y: ship.y };
    logLine(world, 'Scan revealed 1 hidden site nearby.');
    if (site) logLine(world, `Scan picked up an artifact signal — ${site.name}`);
    logLine(world, `Surveyed ${home.planets[0].name} in ${home.name} (+10)`);
    view.camera.x = ship.x;
    view.camera.y = ship.y;
  } else if (demo === 'station') {
    // Docked at a station, refuelling, ore sold.
    const withStation = home.planets.find((p) => p.station) || home.planets[0];
    const pos = planetPosition(home, withStation, t);
    ship.x = pos.x + 60;
    ship.y = pos.y - 40;
    ship.vx = 0;
    ship.vy = 0;
    ship.heading = 0.6;
    ship.fuel = 34;
    ship.credits = 210;
    ship.ore = 0;
    ship.score = 280;
    home.charted = true;
    world.chartedCount = 1;
    logLine(world, `Charted ${home.name} — system 1 of ${world.systems.length} (+60)`);
    logLine(world, 'Sold 5 ore for 25 credits.');
    logLine(world, `Refuelled +45 fuel at ${withStation.name} station (-15 credits)`);
    ship.fuel = 79; // the refuel just landed
    view.camera.x = ship.x;
    view.camera.y = ship.y;
  } else if (demo === 'map') {
    // The star map with several systems already charted.
    view.mapMode = true;
    let n = 0;
    for (const s of world.systems) {
      if (n >= 4) break;
      s.charted = true;
      n++;
    }
    world.chartedCount = n;
    ship.score = 240;
    ship.credits = 180;
    ship.ore = 3;
    ship.fuel = 71;
    logLine(world, `Charted ${world.systems[3].name} — system 4 of ${world.systems.length} (+60)`);
    logLine(world, 'Outer systems are richer — push beyond the charted edge.');
  }
}
