/**
 * Game configuration constants — Portrait canvas 450×800
 */
export const CANVAS = {
    WIDTH: 450,
    HEIGHT: 800
};

export const PLAYER = {
    WIDTH: 36,
    HEIGHT: 46,
    SPEED: 260,
    MAX_HEALTH: 100,
    STARTING_LIVES: 3,
    INVINCIBILITY_TIME: 2,
    FIRE_RATE: 0.15,
    BULLET_SPEED: 550,
    BULLET_DAMAGE: 25
};

export const ENEMY_TYPES = {
    BASIC: 'basic',
    ZIGZAG: 'zigzag',
    CIRCULAR: 'circular',
    SHOOTER: 'shooter'
};

export const ENEMIES = {
    BASIC: {
        WIDTH: 34, HEIGHT: 34,
        SPEED: 130, HEALTH: 25, SCORE: 100, COLOR: '#ff4444'
    },
    ZIGZAG: {
        WIDTH: 30, HEIGHT: 30,
        SPEED: 110, HEALTH: 25, SCORE: 150, COLOR: '#ff8800',
        AMPLITUDE: 80, FREQUENCY: 3
    },
    CIRCULAR: {
        WIDTH: 26, HEIGHT: 26,
        SPEED: 85, HEALTH: 35, SCORE: 200, COLOR: '#ff00ff',
        RADIUS: 50, ANGULAR_SPEED: 4
    },
    SHOOTER: {
        WIDTH: 40, HEIGHT: 40,
        SPEED: 65, HEALTH: 50, SCORE: 300, COLOR: '#8844ff',
        FIRE_RATE: 2, BULLET_SPEED: 200
    }
};

export const BOSS = {
    WIDTH: 110,
    HEIGHT: 75,
    SPEED: 90,
    HEALTH_MULTIPLIER: 20,
    SCORE_MULTIPLIER: 10,
    COLOR: '#cc0000',
    SPAWN_THRESHOLDS: [1000, 3000, 6000, 10000],
    // Points to earn after a boss dies before the next, per level of the boss beaten
    SCORE_GAP_PER_LEVEL: 3000,
    // Applied for each level beyond the last spawn threshold
    ENDLESS: { HEALTH_STEP: 0.1, COOLDOWN_STEP: 0.08, MIN_COOLDOWN_SCALE: 0.5 },
    SPECIAL_COOLDOWN: 6,
    // Each boss type lists one attack pattern per phase
    PHASES: [
        { healthPercent: 100 },
        { healthPercent: 66 },
        { healthPercent: 33 }
    ]
};

/** Signature boss attacks. WARN is how long the danger zone shows first, in seconds. */
export const BOSS_SPECIALS = {
    WALL:   { WARN: 0.9, GAP_WIDTH: 110, SPACING: 30, SPEED: 190 },
    LASER:  { WARN: 1.1, DURATION: 1.8, SWEEP_FRACTION: 0.6, WIDTH: 16, DAMAGE: 25 },
    SUMMON: { WARN: 0.8, COUNT: 3, SPACING: 46, SCORE: 50, MAX_ENEMIES: 6 },
    CHARGE: { WARN: 1, SPEED: 620, RETURN_SPEED: 280, FLOOR_MARGIN: 90 }
};

export const BULLET = {
    WIDTH: 6,
    HEIGHT: 14,
    PLAYER_COLOR: '#00ffff',
    ENEMY_COLOR: '#ff6600'
};

export const POWERUP_TYPES = {
    WEAPON_UPGRADE: 'weapon',
    SHIELD: 'shield',
    SPEED_BOOST: 'speed',
    HEALTH: 'health',
    EXTRA_LIFE: 'life',
    RAPID_FIRE: 'rapid',
    MISSILE: 'missile',
    LASER: 'laser',
    DRONES: 'drones'
};

export const POWERUPS = {
    SIZE: 24,
    SPEED: 90,
    DROP_CHANCE: 0.2,
    // Keyed by POWERUP_TYPES value, like COLORS
    DURATION: {
        shield: 5,
        speed: 8,
        rapid: 6,
        missile: 12,
        laser: 12,
        drones: 12
    },
    COLORS: {
        weapon: '#ffff00',
        shield: '#00ffff',
        speed: '#00ff00',
        health: '#ff4444',
        life: '#ff69b4',
        rapid: '#ff8800',
        missile: '#ffffff',
        laser: '#dd88ff',
        drones: '#66aaff'
    }
};

/** Timed weapons that fire alongside the main gun. COOLDOWN is in seconds. */
export const SPECIAL_WEAPONS = {
    missile: {
        COOLDOWN: 0.9, DAMAGE: 40, SPEED: 380, SIZE: 12, MUZZLE_OFFSET: 18,
        TURN_RATE: 7, LIFETIME: 4, BLAST_RADIUS: 70, BLAST_DURATION: 0.3
    },
    laser:  { COOLDOWN: 0.45, DAMAGE: 50, SPEED: 900, WIDTH: 8, LENGTH: 50 },
    drones: { COOLDOWN: 0.25, DAMAGE: 15, OFFSET_X: 42, OFFSET_Y: 10 }
};

export const SPAWN = {
    INITIAL_DELAY: 2,
    MIN_INTERVAL: 0.5,
    MAX_INTERVAL: 2,
    DIFFICULTY_INCREASE: 0.007, // reaches MIN_INTERVAL after about 3.5 minutes
    WAVE_BREAK: 2
};

/** Per-wave enemy scaling. Wave numbers are zero-based. */
export const WAVE_SCALING = {
    HEALTH_START_WAVE: 2,
    HEALTH_STEP: 0.12,
    MAX_HEALTH: 3,
    SPEED_STEP: 0.05,
    MAX_SPEED: 1.6
};

export const COMBO = {
    WINDOW: 3,
    KILLS_PER_LEVEL: 5,
    MAX_MULTIPLIER: 4,
    MIN_VISIBLE: 2
};

export const FORMATION = {
    START_WAVE: 1, // zero-based, so formations begin in wave 2
    BASE_CHANCE: 0.3,
    CHANCE_STEP: 0.05,
    MAX_CHANCE: 0.6,
    DELAY_PER_SHIP: 0.5, // spawn intervals to wait per ship in the formation
    DRIFT_SPEED: 70
};

export const BOMB = {
    STARTING: 2,
    MAX: 3,
    INVINCIBILITY: 1,
    WAVE_SPEED: 1400,
    WAVE_MAX_RADIUS: 900
};

/** Seconds between the boss dying and the level result, so the explosion can be seen. */
export const LEVEL_END_DELAY = 1.5;

export const SCORE_POPUP = {
    DURATION: 0.8,
    RISE_SPEED: 50
};

export const BANNER = {
    WAVE_COLOR: '#00ffff',
    WARNING_COLOR: '#ff4444',
    DURATION: 1.8,
    FADE: 0.4
};

export const COLORS = {
    PLAYER: '#00ccff',
    PLAYER_ACCENT: '#0088cc',
    EXPLOSION: ['#ff4444', '#ff8800', '#ffcc00', '#ffffff'],
    TRAIL: 'rgba(0, 200, 255, 0.3)'
};

export const EFFECTS = {
    EXPLOSION_PARTICLES: 15,
    TRAIL_LENGTH: 5,
    SCREEN_SHAKE_INTENSITY: 0.006,
    SCREEN_SHAKE_DURATION: 200
};

export const KEYS = {
    UP:    ['ArrowUp',    'KeyW'],
    DOWN:  ['ArrowDown',  'KeyS'],
    LEFT:  ['ArrowLeft',  'KeyA'],
    RIGHT: ['ArrowRight', 'KeyD'],
    SHOOT: ['Space'],
    PAUSE: ['KeyP', 'Escape']
};

export const GAME_STATES = {
    MENU:      'menu',
    PLAYING:   'playing',
    PAUSED:    'paused',
    GAME_OVER: 'gameover',
    LEVEL_END: 'levelend'
};

/** Convert CSS hex colour string to Phaser integer */
export function hexColor(str) {
    return parseInt(str.replace('#', ''), 16);
}
