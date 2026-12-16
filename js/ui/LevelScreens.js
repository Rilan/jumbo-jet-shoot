import { LEVELS } from '../core/Levels.js';
import { STARS, describeChallenge } from '../core/Challenges.js';

const STAR_IDS = Object.values(STARS);

/** Fills in the level select and level result screens. */
export class LevelScreens {
    /** @param {(levelIndex: number) => void} onPlay */
    constructor(onPlay) {
        this.onPlay      = onPlay;
        this.grid        = document.getElementById('level-grid');
        this.total       = document.getElementById('star-total');
        this.resultTitle = document.getElementById('result-title');
        this.resultScore = document.getElementById('result-score');
        this.resultStars = document.getElementById('result-stars');
        this.nextButton  = document.getElementById('next-level-button');
    }

    renderLevels(progress) {
        this.total.textContent = `\u2605 ${progress.getTotal()} / ${progress.getMaximum()}`;
        this.grid.replaceChildren(...LEVELS.map((level, index) => this.createCard(level, index, progress)));
    }

    createCard(level, index, progress) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'level-card';
        card.disabled = !progress.isUnlocked(index);
        card.append(
            createText('level-name', `${index + 1}. ${level.name}`),
            createStars(progress.getStars(index).length),
            createText('level-challenge', card.disabled ? 'Locked' : describeChallenge(level.challenge))
        );
        card.addEventListener('click', () => this.onPlay(index));

        const item = document.createElement('li');
        item.append(card);
        return item;
    }

    /** @param {string[]|null} earned  Stars from this attempt, or null if the level was lost */
    renderResult({ levelIndex, score, earned }) {
        const level  = LEVELS[levelIndex];
        const isWon  = earned !== null;
        const labels = {
            [STARS.COMPLETE]:      'Beat the boss',
            [STARS.NO_LIVES_LOST]: 'Lose no lives',
            [STARS.CHALLENGE]:     describeChallenge(level.challenge)
        };

        this.resultTitle.textContent = `LEVEL ${levelIndex + 1} ${isWon ? 'COMPLETE' : 'FAILED'}`;
        this.resultScore.textContent = `Score: ${score.toLocaleString()}`;
        this.resultStars.replaceChildren(...STAR_IDS.map(
            id => createResultRow(labels[id], isWon && earned.includes(id))
        ));
        this.nextButton.classList.toggle('hidden', !isWon || levelIndex === LEVELS.length - 1);
    }
}

function createText(className, text) {
    const span = document.createElement('span');
    span.className = className;
    span.textContent = text;
    return span;
}

function createStars(count) {
    const stars = createText('level-stars', '\u2605'.repeat(count) + '\u2606'.repeat(STAR_IDS.length - count));
    stars.setAttribute('role', 'img');
    stars.setAttribute('aria-label', `${count} of ${STAR_IDS.length} stars`);
    return stars;
}

function createResultRow(label, isEarned) {
    const star = createText('result-star', isEarned ? '\u2605' : '\u2606');
    star.setAttribute('role', 'img');
    star.setAttribute('aria-label', isEarned ? 'Star earned:' : 'Star not earned:');

    const row = document.createElement('li');
    row.classList.toggle('earned', isEarned);
    row.append(star, createText('result-label', label));
    return row;
}
