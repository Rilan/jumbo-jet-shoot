import { Bullet } from './Bullet.js';
import { Vector2 } from '../utils/Vector2.js';
import { POWERUPS, SPECIAL_WEAPONS, hexColor } from '../utils/Constants.js';

const UP = -Math.PI / 2;

/** Homing missile that damages everything near its impact. */
export class Missile extends Bullet {
    constructor(scene, x, y, target) {
        const cfg = SPECIAL_WEAPONS.missile;
        super(scene, x, y, UP, cfg.SPEED, cfg.DAMAGE);

        // Square, because the hit box doesn't rotate with the missile
        this.width       = cfg.SIZE;
        this.height      = cfg.SIZE;
        this.blastRadius = cfg.BLAST_RADIUS;
        this.target      = target;
        this.lifetime    = cfg.LIFETIME;
        this.colorInt    = 0xffaa33;
        this.maxTrailLength = 12;
    }

    update(deltaTime, targets) {
        // A missile circling a target it can't reach would otherwise never leave
        this.lifetime -= deltaTime;
        if (this.lifetime <= 0) { this.destroy(); return; }

        if (!targets.includes(this.target)) { this.target = findNearest(this.position, targets); }
        if (this.target) { this.steer(deltaTime); }
        super.update(deltaTime);
    }

    steer(deltaTime) {
        const wanted  = Vector2.angleBetween(this.position, this.target.position);
        const turn    = Phaser.Math.Angle.Wrap(wanted - this.angle);
        const maxTurn = SPECIAL_WEAPONS.missile.TURN_RATE * deltaTime;
        this.angle   += Math.max(-maxTurn, Math.min(maxTurn, turn));
        this.velocity = Vector2.fromAngle(this.angle, this.speed);
    }

    _drawBody(g) {
        g.fillStyle(0xff4444, 1);
        g.fillTriangle(-7, 10, 7, 10, 0, 0);
        g.fillStyle(0xffffff, 1);
        g.fillRect(-3, -6, 6, 15);
        g.fillStyle(0xff4444, 1);
        g.fillTriangle(-3, -6, 3, -6, 0, -13);
    }
}

/** Bolt that passes through targets, damaging each one once. */
export class LaserBolt extends Bullet {
    constructor(scene, x, y) {
        const cfg = SPECIAL_WEAPONS.laser;
        super(scene, x, y - cfg.LENGTH / 2, UP, cfg.SPEED, cfg.DAMAGE);

        this.width      = cfg.WIDTH;
        this.height     = cfg.LENGTH;
        this.colorInt   = hexColor(POWERUPS.COLORS.laser);
        this.hitTargets = new Set();
    }

    canHit(target) { return !this.hitTargets.has(target); }
    onHit(target)  { this.hitTargets.add(target); }

    _drawTrail() {}

    _drawBody(g) {
        const { width: w, height: h } = this;
        g.fillStyle(this.colorInt, 0.35);
        g.fillRoundedRect(-w, -h / 2, w * 2, h, w);
        g.fillStyle(0xffffff, 1);
        g.fillRoundedRect(-w / 4, -h / 2, w / 2, h, w / 4);
    }
}

function findNearest(position, targets) {
    const distanceTo = t => Math.hypot(t.position.x - position.x, t.position.y - position.y);
    return targets.reduce(
        (best, t) => (!best || distanceTo(t) < distanceTo(best) ? t : best), null
    );
}
