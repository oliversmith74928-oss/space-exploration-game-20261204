// Astral Chart — seeded randomness and name-making.
// One deterministic generator drives the whole star map, so the same seed
// always charts the same reach, and every name is invented here.
'use strict';

/** mulberry32: a small seeded pseudo-random generator. */
function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick one item from an array with the seeded generator. */
function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

/** A number between min and max from the seeded generator. */
function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** An integer between min and max inclusive from the seeded generator. */
function rangeInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Invented system names: a star-syllable plus a catalogue suffix, never a
// real star or a name borrowed from another game.
const SYSTEM_PREFIXES = [
  'Vireo', 'Kestrel', 'Tarn', 'Mire', 'Solenne', 'Bramble', 'Halcyon',
  'Quill', 'Fenris', 'Lumen', 'Ostral', 'Pell', 'Sable', 'Thistledown',
  'Wren', 'Zephyr', 'Alder', 'Corvin', 'Dunlin', 'Ember', 'Fallow', 'Glimmer',
];
const SYSTEM_SUFFIXES = ['Prime', 'Minor', 'Reach', 'Deep', 'Gate', 'Veil', 'March'];

/** An invented system name, unique within the supplied set. */
function systemName(rng, used) {
  for (let tries = 0; tries < 40; tries++) {
    const name = `${pick(rng, SYSTEM_PREFIXES)} ${pick(rng, SYSTEM_SUFFIXES)}`;
    if (!used.has(name)) {
      used.add(name);
      return name;
    }
  }
  const fallback = `Uncharted ${used.size + 1}`;
  used.add(fallback);
  return fallback;
}

// Invented planet names: a short word plus a Roman numeral.
const PLANET_WORDS = [
  'Astra', 'Bore', 'Cael', 'Dune', 'Eos', 'Fable', 'Gale', 'Hollow',
  'Iris', 'Jove', 'Kelpie', 'Lark', 'Moss', 'Nadir', 'Onyx', 'Pico',
  'Quartz', 'Rill', 'Sable', 'Tide', 'Umbra', 'Vesper', 'Wisp', 'Yara',
];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];

/** An invented planet name for a system, unique within the supplied set. */
function planetName(rng, system, used) {
  for (let tries = 0; tries < 40; tries++) {
    const name = `${pick(rng, PLANET_WORDS)} ${pick(rng, ROMAN)}`;
    const full = `${system} ${name}`;
    if (!used.has(full)) {
      used.add(full);
      return name;
    }
  }
  return `World ${used.size + 1}`;
}

/** Invented discoverable-site names, one per kind. */
function siteName(rng, kind) {
  const artifacts = [
    'the Lantern of First Light', 'a Choir Stone', 'the Cartographer\'s Lens',
    'a Seed Vault of Old Vireo', 'the Silent Orrery',
  ];
  const derelicts = [
    'the drifting hulk Meridian', 'the silent freighter Gullwing',
    'the lost surveyor Pipit', 'a scorched colony pod',
  ];
  const anomalies = [
    'a whispering nebula fold', 'a gravity bloom', 'a time-lagged echo',
    'a singing void pocket',
  ];
  if (kind === 'artifact') return pick(rng, artifacts);
  if (kind === 'derelict') return pick(rng, derelicts);
  return pick(rng, anomalies);
}
