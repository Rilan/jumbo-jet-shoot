import { LEVELS } from './Levels.js';
import { STARS } from './Challenges.js';

const STORAGE_KEY = 'jetShooterLevelStars';
const STAR_IDS    = Object.values(STARS);

/** Stars earned per level, saved in the browser. */
export class LevelProgress {
    constructor() { this.stars = this.load(); }

    load() {
        const saved = readSaved();
        return LEVELS.map((_, index) => {
            const earned = Array.isArray(saved?.[index]) ? saved[index] : [];
            return STAR_IDS.filter(id => earned.includes(id));
        });
    }

    /** Add newly earned stars to those already won on this level. */
    record(levelIndex, earned) {
        this.stars[levelIndex] = STAR_IDS.filter(
            id => earned.includes(id) || this.stars[levelIndex].includes(id)
        );
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(this.stars));
        } catch (error) {
            console.warn('Level progress could not be saved:', error);
        }
    }

    getStars(levelIndex)    { return this.stars[levelIndex]; }
    isCompleted(levelIndex) { return this.stars[levelIndex].includes(STARS.COMPLETE); }
    isUnlocked(levelIndex)  { return levelIndex === 0 || this.isCompleted(levelIndex - 1); }
    getTotal()              { return this.stars.reduce((total, earned) => total + earned.length, 0); }
    getMaximum()            { return LEVELS.length * STAR_IDS.length; }
}

function readSaved() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY));
    } catch (error) {
        console.warn('Saved level progress could not be read:', error);
        return null;
    }
}
