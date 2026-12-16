import { COMBO } from '../utils/Constants.js';

/**
 * Tracks consecutive kills and the score multiplier they earn.
 * The combo ends when the timer runs out or the player is hit.
 */
export class ComboTracker {
    constructor() { this.reset(); }

    reset() {
        this.count = 0;
        this.timer = 0;
    }

    update(deltaTime) {
        if (this.count === 0) { return; }
        this.timer -= deltaTime;
        if (this.timer <= 0) { this.reset(); }
    }

    /** Record a kill and return the points it earns, multiplier included. */
    registerKill(baseScore) {
        this.count++;
        this.timer = COMBO.WINDOW;
        return baseScore * this.getMultiplier();
    }

    getMultiplier() {
        const multiplier = 1 + Math.floor(this.count / COMBO.KILLS_PER_LEVEL);
        return Math.min(COMBO.MAX_MULTIPLIER, multiplier);
    }

    isVisible() { return this.count >= COMBO.MIN_VISIBLE; }
}
