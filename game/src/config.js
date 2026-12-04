// Astral Chart — configuration: every tunable number of the game in one place.
// The survey ship "Kestrel" charts the twelve systems of the Vireo Reach.
'use strict';

const CONFIG = {
  // Canvas the game draws into (internal pixels; CSS scales it to the page).
  canvasWidth: 1280,
  canvasHeight: 720,

  // The star map the ship flies in.
  worldWidth: 5200,
  worldHeight: 3600,
  systemCount: 12,

  // The ship.
  shipRadius: 14,
  thrustAccel: 260, // px per second squared while thrusting
  thrustFuelPerSecond: 6, // fuel burned while the main drive fires
  turnRate: 3.4, // radians per second (keyboard steering)
  drag: 0.35, // velocity damping per second
  maxSpeed: 320,

  // Fuel and the mission clock.
  fuelMax: 100,
  fuelStart: 100,
  missionSeconds: 480, // eight minutes on the clock
  scanFuelCost: 2,
  scanRange: 420, // px: hidden sites inside this ring are revealed
  scanCooldownSeconds: 1.2,

  // Docking, refuelling and scooping.
  dockRange: 90, // px from a station centre to dock
  refuelAmount: 45, // fuel per paid refuel
  refuelCost: 15, // credits per paid refuel
  scoopRange: 130, // px from a gas giant to scoop
  scoopFuelPerSecond: 3,

  // Discovery: how close the ship must get to collect a site.
  collectRange: 64,

  // Scoring.
  scorePerSystem: 60, // charting a whole system
  scorePerPlanet: 10, // first close pass of a planet
  scoreArtifact: 120,
  scoreDerelict: 90,
  scoreAnomaly: 150,
  scoreOre: 5, // per unit of ore sold at a station (auto on dock)
  winScore: 1200, // reach this score to win outright

  // Camera.
  zoomFlight: 1.0,
  zoomMap: 0.32,

  // Colours of the fiction.
  colors: {
    space: '#070b1a',
    hudPanel: 'rgba(8, 16, 34, 0.82)',
    hudBorder: '#2e4a7a',
    hudText: '#cfe3ff',
    hudDim: '#7fa0c8',
    fuelGood: '#4ade80',
    fuelLow: '#f87171',
    accent: '#ffd166',
    logText: '#b8d4f0',
  },
};

// The ship's callsign and the reach's name: original to this game.
const SHIP_NAME = 'Kestrel';
const REACH_NAME = 'Vireo Reach';
