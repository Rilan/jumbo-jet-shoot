import { CHALLENGE_TYPES } from './Challenges.js';

/**
 * Campaign levels. Each runs its waves, then ends with a boss.
 * startWave and spawnInterval set the difficulty on the same scale endless mode climbs.
 */
export const LEVELS = [
    { name: 'FIRST FLIGHT', waves: 2, startWave: 0,  spawnInterval: 1.8, weaponLevel: 1,
        challenge: { type: CHALLENGE_TYPES.COMBO, target: 10 } },
    { name: 'CROSSFIRE',    waves: 2, startWave: 1,  spawnInterval: 1.6, weaponLevel: 1,
        challenge: { type: CHALLENGE_TYPES.NO_BOMBS, target: 0 } },
    { name: 'BLOCKADE',     waves: 3, startWave: 3,  spawnInterval: 1.4, weaponLevel: 2,
        challenge: { type: CHALLENGE_TYPES.ESCAPES, target: 8 } },
    { name: 'RAM RAID',     waves: 3, startWave: 5,  spawnInterval: 1.2, weaponLevel: 2,
        challenge: { type: CHALLENGE_TYPES.HITS, target: 4 } },
    { name: 'FULL THRUST',  waves: 3, startWave: 7,  spawnInterval: 1.1, weaponLevel: 3,
        challenge: { type: CHALLENGE_TYPES.TIME, target: 75 } },
    { name: 'HOT STREAK',   waves: 3, startWave: 9,  spawnInterval: 1,   weaponLevel: 3,
        challenge: { type: CHALLENGE_TYPES.COMBO, target: 40 } },
    { name: 'LAST LINE',    waves: 4, startWave: 11, spawnInterval: 0.9, weaponLevel: 3,
        challenge: { type: CHALLENGE_TYPES.ESCAPES, target: 5 } },
    { name: 'ACE PILOT',    waves: 4, startWave: 13, spawnInterval: 0.8, weaponLevel: 4,
        challenge: { type: CHALLENGE_TYPES.HITS, target: 2 } }
];
