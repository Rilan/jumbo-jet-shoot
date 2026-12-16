import { Boss } from './Boss.js';
import { BOSS_SPECIALS, CANVAS, ENEMY_TYPES } from '../utils/Constants.js';

const HOVER_Y = 100;
const WHITE   = 0xffffff;

function fillPolygon(g, points) {
    g.beginPath();
    g.moveTo(points[0][0], points[0][1]);
    for (const [x, y] of points.slice(1)) { g.lineTo(x, y); }
    g.closePath();
    g.fillPath();
}

/** Red delta wing. Fires a wall of bullets with one safe gap. */
class Vanguard extends Boss {
    static NAME     = 'VANGUARD';
    static PATTERNS = ['spread', 'circle', 'aimed'];

    startSpecial() {
        this.gapLeft = Math.random() * (CANVAS.WIDTH - BOSS_SPECIALS.WALL.GAP_WIDTH);
    }

    updateSpecial() {
        const { WARN, GAP_WIDTH, SPACING, SPEED } = BOSS_SPECIALS.WALL;
        if (this.specialTime < WARN) { return; }

        const y = this.position.y + this.height / 2;
        for (let x = SPACING / 2; x < CANVAS.WIDTH; x += SPACING) {
            const inGap = x > this.gapLeft && x < this.gapLeft + GAP_WIDTH;
            if (!inGap) { this.pendingShots.push({ x, y, angle: Math.PI / 2, speed: SPEED }); }
        }
        this.endSpecial();
    }

    drawSpecial(g) {
        const top      = this.position.y + this.height / 2;
        const gapRight = this.gapLeft + BOSS_SPECIALS.WALL.GAP_WIDTH;
        this.fillDanger(g, 0, top, this.gapLeft, CANVAS.HEIGHT);
        this.fillDanger(g, gapRight, top, CANVAS.WIDTH, CANVAS.HEIGHT);
    }

    drawHull(g, w, h, flash) {
        g.fillStyle(flash ? WHITE : 0xcc0000, 1);
        fillPolygon(g, [[0, -h / 2], [-w / 2, h / 4], [-w / 3, h / 2], [w / 3, h / 2], [w / 2, h / 4]]);
        g.fillStyle(flash ? WHITE : 0xaa0000, 1);
        fillPolygon(g, [[-w / 3, 0], [-w / 2 - 18, h / 3], [-w / 2, h / 4]]);
        fillPolygon(g, [[w / 3, 0], [w / 2 + 18, h / 3], [w / 2, h / 4]]);
        g.fillStyle(0x660000, 1);
        g.fillRect(-w / 2 - 5, h / 4, 14, 18);
        g.fillRect(w / 2 - 9, h / 4, 14, 18);
    }
}

/** Slim violet ship. Sweeps a laser over part of the screen. */
class Lancer extends Boss {
    static NAME     = 'LANCER';
    static PATTERNS = ['aimed', 'spread', 'aimed'];

    startSpecial() {
        const reach    = CANVAS.WIDTH * BOSS_SPECIALS.LASER.SWEEP_FRACTION;
        const fromLeft = Math.random() < 0.5;
        this.sweepFrom = fromLeft ? 0 : CANVAS.WIDTH;
        this.sweepTo   = fromLeft ? reach : CANVAS.WIDTH - reach;
    }

    updateSpecial() {
        const { WARN, DURATION } = BOSS_SPECIALS.LASER;
        if (this.specialTime >= WARN + DURATION) { this.endSpecial(); }
    }

    getBeam() {
        const { WARN, DURATION, WIDTH } = BOSS_SPECIALS.LASER;
        if (!this.specialActive || this.specialTime < WARN) { return null; }

        const progress = Math.min(1, (this.specialTime - WARN) / DURATION);
        const beam = {
            x1: this.position.x,
            y1: this.position.y + this.height / 2,
            x2: this.sweepFrom + (this.sweepTo - this.sweepFrom) * progress,
            y2: CANVAS.HEIGHT,
            width: WIDTH
        };
        return beam;
    }

    drawSpecial(g) {
        const muzzle = this.height / 2;
        const floor  = CANVAS.HEIGHT - this.position.y;
        g.fillStyle(0xff3333, this.getWarningAlpha());
        fillPolygon(g, [
            [0, muzzle],
            [this.sweepFrom - this.position.x, floor],
            [this.sweepTo - this.position.x, floor]
        ]);

        const beam = this.getBeam();
        if (!beam) { return; }
        const endX = beam.x2 - this.position.x;
        g.lineStyle(beam.width * 1.8, 0xcc44ff, 0.35);
        g.lineBetween(0, muzzle, endX, floor);
        g.lineStyle(beam.width, 0xdd88ff, 1);
        g.lineBetween(0, muzzle, endX, floor);
        g.lineStyle(beam.width / 3, WHITE, 1);
        g.lineBetween(0, muzzle, endX, floor);
    }

    drawHull(g, w, h, flash) {
        g.fillStyle(flash ? WHITE : 0x5522aa, 1);
        fillPolygon(g, [[-w / 2, -h / 3], [-w / 5, -h / 6], [-w / 5, h / 4], [-w / 2, h / 2]]);
        fillPolygon(g, [[w / 2, -h / 3], [w / 5, -h / 6], [w / 5, h / 4], [w / 2, h / 2]]);
        g.fillStyle(flash ? WHITE : 0x8844dd, 1);
        fillPolygon(g, [[0, -h / 2], [-w / 4, 0], [-10, h / 2], [10, h / 2], [w / 4, 0]]);
    }
}

/** Wide green hauler. Launches escorts. */
class Carrier extends Boss {
    static NAME     = 'CARRIER';
    static PATTERNS = ['circle', 'spread', 'circle'];

    getBayOffsets() {
        const { COUNT, SPACING } = BOSS_SPECIALS.SUMMON;
        return Array.from({ length: COUNT }, (_, i) => (i - (COUNT - 1) / 2) * SPACING);
    }

    updateSpecial() {
        if (this.specialTime < BOSS_SPECIALS.SUMMON.WARN) { return; }

        const y = this.position.y + this.height / 2;
        this.pendingSummons = this.getBayOffsets().map(offset => ({
            x: this.position.x + offset, y, type: ENEMY_TYPES.BASIC
        }));
        this.endSpecial();
    }

    drawSpecial(g) {
        g.fillStyle(0x88ffcc, this.getWarningAlpha() * 3);
        for (const offset of this.getBayOffsets()) { g.fillCircle(offset, this.height / 2, 16); }
    }

    drawHull(g, w, h, flash) {
        g.fillStyle(flash ? WHITE : 0x117755, 1);
        fillPolygon(g, [
            [-w / 3, -h / 2], [w / 3, -h / 2], [w / 2 + 10, 0],
            [w / 2, h / 2], [-w / 2, h / 2], [-w / 2 - 10, 0]
        ]);
        g.fillStyle(flash ? WHITE : 0x0b4d38, 1);
        for (const x of [-w / 3, 0, w / 3]) { g.fillRect(x - 12, h / 8, 24, h / 3); }
    }
}

/** Amber spearhead. Locks onto a lane, then rams down it. */
class Ravager extends Boss {
    static NAME     = 'RAVAGER';
    static PATTERNS = ['spread', 'aimed', 'circle'];

    startSpecial(playerPosition) {
        const margin     = this.width / 2;
        this.chargeFromX = this.position.x;
        this.chargeX     = Math.max(margin, Math.min(CANVAS.WIDTH - margin, playerPosition.x));
        this.returning   = false;
    }

    updateSpecial(dt) {
        const { WARN, SPEED, RETURN_SPEED, FLOOR_MARGIN } = BOSS_SPECIALS.CHARGE;
        if (this.specialTime < WARN) {
            const progress  = this.specialTime / WARN;
            this.position.x = this.chargeFromX + (this.chargeX - this.chargeFromX) * progress;
            return;
        }

        this.position.x = this.chargeX;
        if (!this.returning) {
            this.position.y += SPEED * dt;
            this.returning   = this.position.y >= CANVAS.HEIGHT - FLOOR_MARGIN;
            return;
        }

        this.position.y = Math.max(HOVER_Y, this.position.y - RETURN_SPEED * dt);
        if (this.position.y === HOVER_Y) { this.endSpecial(); }
    }

    drawSpecial(g) {
        if (this.returning) { return; }
        const half = this.width / 2;
        this.fillDanger(g, this.chargeX - half, this.position.y, this.chargeX + half, CANVAS.HEIGHT);
    }

    drawHull(g, w, h, flash) {
        g.fillStyle(flash ? WHITE : 0xaa5500, 1);
        fillPolygon(g, [[-w / 2, -h / 2], [-w / 6, -h / 4], [-w / 5, h / 3]]);
        fillPolygon(g, [[w / 2, -h / 2], [w / 6, -h / 4], [w / 5, h / 3]]);
        g.fillStyle(flash ? WHITE : 0xee8800, 1);
        fillPolygon(g, [[-w / 4, -h / 2], [w / 4, -h / 2], [w / 4, h / 8], [0, h / 2 + 8], [-w / 4, h / 8]]);
    }
}

const ROTATION = [Vanguard, Lancer, Carrier, Ravager];

/** Bosses rotate by level, so endless mode keeps cycling through all of them. */
export function createBoss(scene, x, y, level) {
    const BossType = ROTATION[(level - 1) % ROTATION.length];
    return new BossType(scene, x, y, level);
}
