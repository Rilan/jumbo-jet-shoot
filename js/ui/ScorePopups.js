import { SCORE_POPUP } from '../utils/Constants.js';

const DEPTH = 60;

/** Floating "+400" labels. Driven by game time so they freeze when paused. */
export class ScorePopups {
    constructor(scene) {
        this.scene  = scene;
        this.popups = [];
    }

    add(x, y, points, multiplier = 1) {
        const boosted = multiplier > 1;
        const label   = this.scene.add.text(x, y, `+${points.toLocaleString()}`, {
            fontFamily: 'monospace',
            fontSize: boosted ? '18px' : '14px',
            color: boosted ? '#ffcc00' : '#ffffff',
            stroke: '#000000',
            strokeThickness: 3
        }).setOrigin(0.5).setDepth(DEPTH);
        this.popups.push({ label, life: SCORE_POPUP.DURATION });
    }

    update(deltaTime) {
        for (const popup of this.popups) {
            popup.life    -= deltaTime;
            popup.label.y -= SCORE_POPUP.RISE_SPEED * deltaTime;
            popup.label.setAlpha(Math.max(0, popup.life / SCORE_POPUP.DURATION));
        }
        for (const popup of this.popups.filter(p => p.life <= 0)) { popup.label.destroy(); }
        this.popups = this.popups.filter(p => p.life > 0);
    }

    clear() {
        for (const popup of this.popups) { popup.label.destroy(); }
        this.popups = [];
    }
}
