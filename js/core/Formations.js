import { CANVAS, ENEMY_TYPES } from '../utils/Constants.js';

const SPAWN_Y     = -50;
const ROW_SPACING = 44;

/** Five ships with the leader in front. */
function vShape() {
    const spacing   = 48;
    const halfWidth = spacing * 2 + 30;
    const centre    = halfWidth + Math.random() * (CANVAS.WIDTH - halfWidth * 2);
    const members   = [-2, -1, 0, 1, 2].map(i => ({
        x: centre + i * spacing,
        y: SPAWN_Y - Math.abs(i) * ROW_SPACING
    }));
    return { type: ENEMY_TYPES.BASIC, members };
}

/** Four ships side by side, weaving in unison. */
function line() {
    const spacing = 60;
    const members = [-1.5, -0.5, 0.5, 1.5].map(i => ({ x: CANVAS.WIDTH / 2 + i * spacing, y: SPAWN_Y }));
    return { type: ENEMY_TYPES.ZIGZAG, members };
}

/** Two columns closing in from the edges. */
function pincer() {
    const edge    = 35;
    const gap     = 35;
    const members = [0, 1, 2].flatMap(row => {
        const y = SPAWN_Y - row * ROW_SPACING;
        return [
            { x: edge, y, targetX: CANVAS.WIDTH / 2 - gap },
            { x: CANVAS.WIDTH - edge, y, targetX: CANVAS.WIDTH / 2 + gap }
        ];
    });
    return { type: ENEMY_TYPES.BASIC, members };
}

const FORMATIONS = [vShape, line, pincer];

export function getRandomFormation() {
    const build = FORMATIONS[Math.floor(Math.random() * FORMATIONS.length)];
    return build();
}
