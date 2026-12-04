// Astral Chart — the world: the star map, the ship, and the rules of the survey.
// Everything the game simulates lives here; rendering only draws it.
'use strict';

/** The three kinds of hidden site a scan can reveal. */
const SITE_KINDS = ['artifact', 'derelict', 'anomaly'];

/** Palette of invented planet looks: base colour, land colour, ring or none. */
const PLANET_LOOKS = [
  { base: '#c98a4b', land: '#8a5a2b', ring: false, gas: false }, // rust desert
  { base: '#4b7fc9', land: '#2b5a8a', ring: false, gas: false }, // blue ocean
  { base: '#7fc94b', land: '#3f7a2b', ring: false, gas: false }, // green garden
  { base: '#c9c9c9', land: '#8a8a8a', ring: false, gas: false }, // grey rock
  { base: '#d8b25a', land: '#a8873a', ring: true, gas: true }, // banded giant
  { base: '#9a6bc9', land: '#6b3f9a', ring: true, gas: true }, // violet giant
  { base: '#e06a4b', land: '#a83f2b', ring: false, gas: false }, // ember world
  { base: '#5ac9c2', land: '#2b8a84', ring: false, gas: false }, // teal ice
];

/**
 * Build a fresh world from a seed. Systems are spread across the map with a
 * minimum gap so no two overlap; outer systems (far from home) hold richer
 * sites, so going further pays.
 */
function buildWorld(seed) {
  const rng = makeRng(seed);
  const usedNames = new Set();
  const usedPlanetNames = new Set();
  const systems = [];
  const home = { x: CONFIG.worldWidth * 0.5, y: CONFIG.worldHeight * 0.5 };

  let placed = 0;
  let guard = 0;
  while (placed < CONFIG.systemCount && guard < 4000) {
    guard++;
    const x = range(rng, 300, CONFIG.worldWidth - 300);
    const y = range(rng, 300, CONFIG.worldHeight - 300);
    let ok = true;
    for (const s of systems) {
      const dx = s.x - x;
      const dy = s.y - y;
      if (dx * dx + dy * dy < 620 * 620) { ok = false; break; }
    }
    if (!ok) continue;
    const distHome = Math.hypot(x - home.x, y - home.y);
    const name = systemName(rng, usedNames);
    const starHue = rangeInt(rng, 0, 360);
    const planetCount = rangeInt(rng, 1, 4);
    const planets = [];
    for (let i = 0; i < planetCount; i++) {
      const angle = rng() * Math.PI * 2;
      const orbit = 150 + i * 95 + range(rng, 0, 40);
      const look = pick(rng, PLANET_LOOKS);
      planets.push({
        name: planetName(rng, name, usedPlanetNames),
        angle,
        orbit,
        radius: look.gas ? rangeInt(rng, 30, 44) : rangeInt(rng, 14, 26),
        look,
        visited: false,
        station: false,
      });
    }
    // One planet in most systems carries a refuelling station.
    if (rng() < 0.8 && planets.length > 0) {
      planets[Math.floor(rng() * planets.length)].station = true;
    }
    // Hidden sites: more of them, and richer, the further from home.
    const richness = 0.35 + (distHome / 2600) * 0.65;
    const siteCount = rng() < richness ? rangeInt(rng, 1, 2) : (rng() < 0.35 ? 1 : 0);
    const sites = [];
    for (let i = 0; i < siteCount; i++) {
      const kind = pick(rng, SITE_KINDS);
      const angle = rng() * Math.PI * 2;
      const orbit = range(rng, 260, 560);
      sites.push({
        kind,
        name: siteName(rng, kind),
        x: x + Math.cos(angle) * orbit,
        y: y + Math.sin(angle) * orbit,
        found: false, // revealed by a scan
        collected: false,
      });
    }
    systems.push({
      name,
      x,
      y,
      starHue,
      starRadius: rangeInt(rng, 26, 40),
      distHome,
      planets,
      sites,
      charted: false,
    });
    placed++;
  }

  // The home system is the first one: the ship starts beside its star.
  const homeSystem = systems.reduce((best, s) => (s.distHome < best.distHome ? s : best), systems[0]);

  return {
    seed,
    systems,
    homeSystem,
    home,
    ship: {
      x: homeSystem.x + 120,
      y: homeSystem.y + 60,
      vx: 0,
      vy: 0,
      heading: -Math.PI / 2,
      fuel: CONFIG.fuelStart,
      credits: 40,
      ore: 0,
      score: 0,
      docked: null, // the station the ship is docked at, or null
      scooping: false,
    },
    timeLeft: CONFIG.missionSeconds,
    chartedCount: 0,
    log: [],
    scan: { active: false, t: 0, cooldown: 0, x: 0, y: 0 },
    autopilot: null, // {x, y} waypoint set by a mouse click, or null
    state: 'playing', // 'playing' | 'won' | 'lost'
    endReason: '',
    scanFlash: null, // {x, y, kind, name, t} of the latest discovery
    ticks: 0,
  };
}

/** Append a line to the survey log (newest first, capped at 40). */
function logLine(world, text) {
  world.log.unshift(text);
  if (world.log.length > 40) world.log.length = 40;
}

/** The planet's current position (planets drift slowly around their star). */
function planetPosition(system, planet, t) {
  const a = planet.angle + t * 0.02 * (planet.orbit > 300 ? 0.6 : 1);
  return {
    x: system.x + Math.cos(a) * planet.orbit,
    y: system.y + Math.sin(a) * planet.orbit,
  };
}

/** A station's current position: it sits on its planet. */
function stationPosition(world, system, planet) {
  return planetPosition(system, planet, world.ticks * 0.016);
}

/** Score for a site kind, from the config. */
function siteScore(kind) {
  if (kind === 'artifact') return CONFIG.scoreArtifact;
  if (kind === 'derelict') return CONFIG.scoreDerelict;
  return CONFIG.scoreAnomaly;
}

/** Mark a system charted when the ship comes close to its star. */
function checkCharted(world) {
  for (const s of world.systems) {
    if (s.charted) continue;
    const dx = world.ship.x - s.x;
    const dy = world.ship.y - s.y;
    if (dx * dx + dy * dy < 260 * 260) {
      s.charted = true;
      world.chartedCount++;
      world.ship.score += CONFIG.scorePerSystem;
      logLine(world, `Charted ${s.name} — system ${world.chartedCount} of ${world.systems.length} (+${CONFIG.scorePerSystem})`);
      if (world.chartedCount === world.systems.length) {
        endGame(world, 'won', `All ${world.systems.length} systems charted. The ${REACH_NAME} is mapped.`);
      }
    }
  }
}

/** First close pass of a planet: a small score and a log line. */
function checkPlanets(world) {
  for (const s of world.systems) {
    for (const p of s.planets) {
      if (p.visited) continue;
      const pos = planetPosition(s, p, world.ticks * 0.016);
      const dx = world.ship.x - pos.x;
      const dy = world.ship.y - pos.y;
      if (dx * dx + dy * dy < (p.radius + 90) * (p.radius + 90)) {
        p.visited = true;
        world.ship.score += CONFIG.scorePerPlanet;
        logLine(world, `Surveyed ${p.name} in ${s.name} (+${CONFIG.scorePerPlanet})`);
      }
    }
  }
}

/** Collect a revealed site the ship flies close to. */
function checkSites(world) {
  for (const s of world.systems) {
    for (const site of s.sites) {
      if (!site.found || site.collected) continue;
      const dx = world.ship.x - site.x;
      const dy = world.ship.y - site.y;
      if (dx * dx + dy * dy < CONFIG.collectRange * CONFIG.collectRange) {
        site.collected = true;
        const pts = siteScore(site.kind);
        world.ship.score += pts;
        const oreGain = site.kind === 'anomaly' ? 3 : 2;
        world.ship.ore += oreGain;
        world.ship.credits += 25;
        world.scanFlash = { x: site.x, y: site.y, kind: site.kind, name: site.name, t: 0 };
        logLine(world, `Discovered ${site.name}! +${pts} pts, +${oreGain} ore, +25 credits`);
        if (world.ship.score >= CONFIG.winScore && world.state === 'playing') {
          endGame(world, 'won', `Score ${world.ship.score} reached — the survey is a triumph.`);
        }
      }
    }
  }
}

/** Docking, refuelling and scooping, checked every tick. */
function checkDocking(world) {
  const ship = world.ship;
  ship.docked = null;
  ship.scooping = false;
  for (const s of world.systems) {
    for (const p of s.planets) {
      const pos = planetPosition(s, p, world.ticks * 0.016);
      const dx = ship.x - pos.x;
      const dy = ship.y - pos.y;
      const d2 = dx * dx + dy * dy;
      if (p.station && d2 < CONFIG.dockRange * CONFIG.dockRange) {
        ship.docked = { system: s, planet: p };
      }
      if (p.look.gas && d2 < CONFIG.scoopRange * CONFIG.scoopRange) {
        ship.scooping = true;
      }
    }
  }
}

/** Fire a scan: reveal hidden sites inside the scan ring. */
function fireScan(world) {
  const ship = world.ship;
  if (world.state !== 'playing') return false;
  if (world.scan.cooldown > 0) return false;
  if (ship.fuel < CONFIG.scanFuelCost) {
    logLine(world, 'Scan failed — not enough fuel.');
    return false;
  }
  ship.fuel -= CONFIG.scanFuelCost;
  world.scan = { active: true, t: 0, cooldown: CONFIG.scanCooldownSeconds, x: ship.x, y: ship.y };
  let revealed = 0;
  for (const s of world.systems) {
    for (const site of s.sites) {
      if (site.found) continue;
      const dx = site.x - ship.x;
      const dy = site.y - ship.y;
      if (dx * dx + dy * dy < CONFIG.scanRange * CONFIG.scanRange) {
        site.found = true;
        revealed++;
        logLine(world, `Scan picked up a ${site.kind} signal — ${site.name}`);
      }
    }
  }
  if (revealed === 0) {
    logLine(world, 'Scan complete — nothing hidden in range.');
  } else {
    logLine(world, `Scan revealed ${revealed} hidden site${revealed > 1 ? 's' : ''} nearby.`);
  }
  return true;
}

/** Buy fuel at the docked station. */
function refuel(world) {
  const ship = world.ship;
  if (!ship.docked) return false;
  if (ship.credits < CONFIG.refuelCost) {
    logLine(world, 'Refuel refused — not enough credits.');
    return false;
  }
  if (ship.fuel >= CONFIG.fuelMax - 1) {
    logLine(world, 'Tanks already full.');
    return false;
  }
  ship.credits -= CONFIG.refuelCost;
  ship.fuel = Math.min(CONFIG.fuelMax, ship.fuel + CONFIG.refuelAmount);
  // Docking also sells ore automatically.
  if (ship.ore > 0) {
    const earned = ship.ore * CONFIG.scoreOre;
    ship.credits += earned;
    logLine(world, `Sold ${ship.ore} ore for ${earned} credits.`);
    ship.ore = 0;
  }
  logLine(world, `Refuelled +${CONFIG.refuelAmount} fuel at ${ship.docked.planet.name} station (-${CONFIG.refuelCost} credits)`);
  return true;
}

/** End the mission, won or lost. */
function endGame(world, state, reason) {
  if (world.state !== 'playing') return;
  world.state = state;
  world.endReason = reason;
  logLine(world, reason);
}

/**
 * One simulation step: thrust, drag, autopilot, fuel, clock, and every check.
 * `input` is the live input state (see input.js). `dt` is seconds.
 */
function updateWorld(world, input, dt) {
  world.ticks++;
  if (world.state !== 'playing') return;
  const ship = world.ship;

  // The mission clock.
  world.timeLeft -= dt;
  if (world.timeLeft <= 0) {
    world.timeLeft = 0;
    endGame(world, 'lost', `Time up — the survey window closed at ${world.chartedCount} of ${world.systems.length} systems.`);
    return;
  }

  // Steering: left/right turn the ship; up (or W) fires the main drive.
  if (input.left) ship.heading -= CONFIG.turnRate * dt;
  if (input.right) ship.heading += CONFIG.turnRate * dt;

  // Autopilot: steer toward the clicked waypoint, fire the drive while far.
  let thrusting = input.thrust;
  if (world.autopilot) {
    const dx = world.autopilot.x - ship.x;
    const dy = world.autopilot.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30) {
      world.autopilot = null;
    } else {
      const want = Math.atan2(dy, dx);
      let diff = want - ship.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ship.heading += Math.max(-CONFIG.turnRate * dt, Math.min(CONFIG.turnRate * dt, diff));
      thrusting = Math.abs(diff) < 0.6;
    }
  }

  if (thrusting && ship.fuel > 0) {
    ship.vx += Math.cos(ship.heading) * CONFIG.thrustAccel * dt;
    ship.vy += Math.sin(ship.heading) * CONFIG.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - CONFIG.thrustFuelPerSecond * dt);
  }

  // Drag and speed cap.
  const damp = Math.max(0, 1 - CONFIG.drag * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.maxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.maxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Keep the ship inside the reach.
  ship.x = Math.max(40, Math.min(CONFIG.worldWidth - 40, ship.x));
  ship.y = Math.max(40, Math.min(CONFIG.worldHeight - 40, ship.y));

  // Scooping fuel from a gas giant.
  if (ship.scooping && ship.fuel < CONFIG.fuelMax) {
    ship.fuel = Math.min(CONFIG.fuelMax, ship.fuel + CONFIG.scoopFuelPerSecond * dt);
  }

  // Scan ring animation and cooldown.
  if (world.scan.active) {
    world.scan.t += dt;
    if (world.scan.t > 1.4) world.scan.active = false;
  }
  if (world.scan.cooldown > 0) world.scan.cooldown -= dt;
  if (world.scanFlash) {
    world.scanFlash.t += dt;
    if (world.scanFlash.t > 3) world.scanFlash = null;
  }

  checkDocking(world);
  checkCharted(world);
  checkPlanets(world);
  checkSites(world);

  // Out of fuel, adrift: the mission ends.
  if (ship.fuel <= 0 && !ship.docked && !ship.scooping) {
    endGame(world, 'lost', 'Out of fuel, adrift in the dark. The survey ends here.');
  }
}
