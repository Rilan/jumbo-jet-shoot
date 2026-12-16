import { Entity } from './Entity.js';
import { Vector2 } from '../utils/Vector2.js';
import { BOSS, CANVAS } from '../utils/Constants.js';

const DEPTH = 35;

/**
 * Shared boss behaviour. Types in BossTypes.js supply NAME, PATTERNS, drawHull()
 * and a signature attack through startSpecial(), updateSpecial() and drawSpecial().
 */
export class Boss extends Entity {
    constructor(scene, x, y, level = 1) {
        super(scene, x, y, BOSS.WIDTH, BOSS.HEIGHT, DEPTH);

        this.level    = level;
        this.endlessLevel = Math.max(0, level - BOSS.SPAWN_THRESHOLDS.length);
        this.health   = this.calculateHealth();
        this.maxHealth = this.health;
        this.speed    = BOSS.SPEED;
        this.score    = this.calculateScore();

        this.state   = 'entering';
        this.phase   = 0;
        this.phaseThresholds = BOSS.PHASES.map(p => p.healthPercent);

        this.targetX     = CANVAS.WIDTH / 2;
        this.targetY     = 100;
        this.moveTimer   = 0;
        this.moveDuration = 2;

        this.attackTimer   = 0;
        this.attackCooldown = this.calculateAttackCooldown();
        this.currentPattern = this.constructor.PATTERNS[0];

        // Start part-charged so even a short fight shows the signature attack
        this.specialTimer   = BOSS.SPECIAL_COOLDOWN / 2;
        this.specialTime    = 0;
        this.specialActive  = false;
        this.pendingShots   = [];
        this.pendingSummons = [];

        this.time        = 0;
        this.damageFlash = 0;
        this.shakeOffset = { x: 0, y: 0 };
    }

    calculateHealth() {
        const threshold  = BOSS.SPAWN_THRESHOLDS[this.level - 1] ?? BOSS.SPAWN_THRESHOLDS.at(-1);
        const baseHealth = Math.floor(threshold / BOSS.HEALTH_MULTIPLIER) * 10 + 200;
        return Math.round(baseHealth * (1 + this.endlessLevel * BOSS.ENDLESS.HEALTH_STEP));
    }

    get name() { return this.constructor.NAME; }

    getCooldownScale() {
        return Math.max(
            BOSS.ENDLESS.MIN_COOLDOWN_SCALE,
            1 - this.endlessLevel * BOSS.ENDLESS.COOLDOWN_STEP
        );
    }

    calculateAttackCooldown() {
        return Math.max(0.5, 1.5 - this.phase * 0.3) * this.getCooldownScale();
    }

    calculateScore() { return this.level * 1000; }

    update(deltaTime, playerPosition = null) {
        this.time += deltaTime;

        switch (this.state) {
            case 'entering':  this.updateEntering(deltaTime); break;
            case 'fighting':  this.updateFighting(deltaTime, playerPosition); break;
            case 'defeated':  this.updateDefeated(); break;
        }

        if (this.damageFlash > 0) this.damageFlash -= deltaTime * 3;
        this.updatePhase();
    }

    updateEntering(dt) {
        if (Math.abs(this.targetY - this.position.y) > 5) {
            this.position.y += this.speed * dt;
        } else {
            this.position.y = this.targetY;
            this.state = 'fighting';
        }
    }

    updateFighting(dt, playerPosition) {
        if (this.specialActive) {
            this.specialTime += dt;
            this.updateSpecial(dt);
            return;
        }

        this.moveTimer += dt;
        if (this.moveTimer >= this.moveDuration) {
            this.moveTimer = 0;
            this.pickNewTarget();
        }

        const dx = this.targetX - this.position.x;
        if (Math.abs(dx) > 5) this.position.x += Math.sign(dx) * this.speed * dt;

        const margin = this.width / 2 + 20;
        this.position.x = Math.max(margin, Math.min(CANVAS.WIDTH - margin, this.position.x));

        this.attackTimer += dt;

        this.specialTimer += dt;
        if (this.specialTimer >= BOSS.SPECIAL_COOLDOWN * this.getCooldownScale()) {
            this.specialActive = true;
            this.specialTime   = 0;
            this.startSpecial(playerPosition);
        }
    }

    // ---- Signature attack hooks ----
    startSpecial() {}
    updateSpecial() { this.endSpecial(); }
    drawSpecial() {}
    drawHull() {}

    endSpecial() {
        this.specialActive = false;
        this.specialTimer  = 0;
        this.attackTimer   = 0;
    }

    /** Active laser segment, or null. */
    getBeam() { return null; }

    /** Return and clear the bullets and escorts queued by the signature attack. */
    takePending() {
        const pending = { shots: this.pendingShots, summons: this.pendingSummons };
        this.pendingShots   = [];
        this.pendingSummons = [];
        return pending;
    }

    getWarningAlpha() { return 0.14 + Math.sin(this.time * 14) * 0.06; }

    /** Shade a danger zone given in canvas coordinates. */
    fillDanger(g, left, top, right, bottom) {
        g.fillStyle(0xff3333, this.getWarningAlpha());
        g.fillRect(left - this.position.x, top - this.position.y, right - left, bottom - top);
    }

    updateDefeated() {
        this.shakeOffset.x = (Math.random() - 0.5) * 10;
        this.shakeOffset.y = (Math.random() - 0.5) * 10;
    }

    pickNewTarget() {
        const margin   = this.width / 2 + 50;
        this.targetX   = margin + Math.random() * (CANVAS.WIDTH - margin * 2);
    }

    updatePhase() {
        const hp = (this.health / this.maxHealth) * 100;
        for (let i = BOSS.PHASES.length - 1; i >= 0; i--) {
            if (hp <= BOSS.PHASES[i].healthPercent) {
                if (this.phase !== i) {
                    this.phase = i;
                    this.currentPattern = this.constructor.PATTERNS[i];
                    this.attackCooldown = this.calculateAttackCooldown();
                }
                break;
            }
        }
    }

    canAttack() { return this.state === 'fighting' && !this.specialActive && this.attackTimer >= this.attackCooldown; }
    attack() { this.attackTimer = 0; }

    getAttackPattern(playerPosition) {
        const bullets = [];
        const baseY   = this.position.y + this.height / 2;

        switch (this.currentPattern) {
            case 'spread': {
                const cnt    = 5 + this.phase;
                const spread = Math.PI * 0.4;
                for (let i = 0; i < cnt; i++) {
                    const a = Math.PI / 2 - spread / 2 + (spread / (cnt - 1)) * i;
                    bullets.push({ x: this.position.x, y: baseY, angle: a, speed: 200 + this.phase * 30 });
                }
                break;
            }
            case 'circle': {
                const cnt = 8 + this.phase * 2;
                for (let i = 0; i < cnt; i++) {
                    const a = (Math.PI * 2 / cnt) * i + this.time;
                    bullets.push({ x: this.position.x, y: this.position.y, angle: a, speed: 150 + this.phase * 20 });
                }
                break;
            }
            case 'aimed': {
                if (playerPosition) {
                    const aim = Vector2.angleBetween(this.position, playerPosition);
                    bullets.push({ x: this.position.x,      y: baseY, angle: aim,         speed: 280 });
                    bullets.push({ x: this.position.x - 30, y: baseY, angle: aim - 0.2,   speed: 250 });
                    bullets.push({ x: this.position.x + 30, y: baseY, angle: aim + 0.2,   speed: 250 });
                }
                break;
            }
        }
        return bullets;
    }

    takeDamage(amount) {
        if (this.state !== 'fighting') return false;
        this.health -= amount;
        this.damageFlash = 1;
        if (this.health <= 0) {
            this.health = 0;
            this.state  = 'defeated';
            return true;
        }
        return false;
    }

    isActive()   { return this.active && this.state !== 'defeated'; }
    isFighting() { return this.state === 'fighting'; }
    getHealthPercent() { return this.health / this.maxHealth; }

    draw() {
        if (!this.graphic) return;
        const g  = this.graphic;
        const px = this.position.x + this.shakeOffset.x;
        const py = this.position.y + this.shakeOffset.y;
        const w  = this.width;
        const h  = this.height;
        const fl = this.damageFlash > 0;

        g.setPosition(px, py);
        g.clear();

        if (this.specialActive) { this.drawSpecial(g); }
        this.drawHull(g, w, h, fl);

        // Cockpit
        g.fillStyle(fl ? 0xffffff : 0x330000, 1);
        g.fillEllipse(0, -h / 6, 30, 40);

        // Phase eye
        const eyeColors = [0xffff00, 0xff8800, 0xff0000];
        const eyeColor  = eyeColors[this.phase] || 0xffff00;
        g.fillStyle(eyeColor, 1);
        g.fillCircle(0, -h / 6, 8);
        // Eye glow ring
        g.lineStyle(2, eyeColor, 0.5);
        g.strokeCircle(0, -h / 6, 14);

        // Engine glow
        const pulse = Math.sin(this.time * 10) * 0.3 + 0.7;
        g.fillStyle(0xff6400, pulse);
        g.fillEllipse(-w / 4, h / 2 + 5, 16, 8);
        g.fillEllipse( w / 4, h / 2 + 5, 16, 8);

        // Mini health bar
        const barW = 60;
        const barY = -h / 2 - 14;
        g.fillStyle(0x333333, 1);
        g.fillRect(-barW / 2, barY, barW, 6);
        const hp   = this.health / this.maxHealth;
        const hpC  = hp > 0.5 ? 0x00ff00 : hp > 0.25 ? 0xffff00 : 0xff0000;
        g.fillStyle(hpC, 1);
        g.fillRect(-barW / 2, barY, barW * hp, 6);
        g.lineStyle(1, 0xffffff, 0.8);
        g.strokeRect(-barW / 2, barY, barW, 6);
    }
}
