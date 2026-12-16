export const CHALLENGE_TYPES = {
    COMBO:    'combo',
    NO_BOMBS: 'noBombs',
    ESCAPES:  'escapes',
    HITS:     'hits',
    TIME:     'time'
};

export const CHALLENGE_STATUS = {
    OPEN:   'open',
    MET:    'met',
    FAILED: 'failed'
};

/** Stars a level can award. Each is kept once earned, so they can be won on separate attempts. */
export const STARS = {
    COMPLETE:     'complete',
    NO_LIVES_LOST: 'noLivesLost',
    CHALLENGE:    'challenge'
};

/**
 * A goal is met as soon as its value reaches the target.
 * A limit fails as soon as its value passes the target, and is met if it holds to the end.
 */
const RULES = {
    [CHALLENGE_TYPES.COMBO]: {
        isGoal: true,
        value: stats => stats.bestCombo,
        describe: target => `Reach a ${target}-kill combo`,
        progress: (value, target) => `COMBO ${Math.min(value, target)}/${target}`
    },
    [CHALLENGE_TYPES.NO_BOMBS]: {
        value: stats => stats.bombsUsed,
        describe: () => 'Win without using a bomb',
        progress: () => 'NO BOMBS'
    },
    [CHALLENGE_TYPES.ESCAPES]: {
        value: stats => stats.escapes,
        describe: target => `Let no more than ${target} enemies past`,
        progress: (value, target) => `PAST YOU ${value}/${target}`
    },
    [CHALLENGE_TYPES.HITS]: {
        value: stats => stats.hits,
        describe: target => `Take no more than ${target} hits`,
        progress: (value, target) => `HITS ${value}/${target}`
    },
    [CHALLENGE_TYPES.TIME]: {
        value: stats => stats.time,
        describe: target => `Win within ${formatTime(target)}`,
        progress: (value, target) => `TIME ${formatTime(Math.max(0, target - value))}`
    }
};

function formatTime(seconds) {
    const whole = Math.ceil(seconds);
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

export function describeChallenge({ type, target }) { return RULES[type].describe(target); }

/** Records what happens during one attempt at a level and works out the stars it earns. */
export class ChallengeTracker {
    constructor(challenge) {
        this.challenge = challenge;
        this.rule      = RULES[challenge.type];
        this.livesLost = 0;
        this.stats     = { bestCombo: 0, bombsUsed: 0, escapes: 0, hits: 0, time: 0 };
    }

    update(deltaTime)   { this.stats.time += deltaTime; }
    recordCombo(count)  { this.stats.bestCombo = Math.max(this.stats.bestCombo, count); }
    recordBomb()        { this.stats.bombsUsed++; }
    recordEscapes(count) { this.stats.escapes += count; }

    recordHit(lostLife) {
        this.stats.hits++;
        if (lostLife) { this.livesLost++; }
    }

    getStatus() {
        const value = this.rule.value(this.stats);
        const { target } = this.challenge;
        if (this.rule.isGoal) {
            return value >= target ? CHALLENGE_STATUS.MET : CHALLENGE_STATUS.OPEN;
        }
        return value > target ? CHALLENGE_STATUS.FAILED : CHALLENGE_STATUS.OPEN;
    }

    getProgressText() {
        return this.rule.progress(this.rule.value(this.stats), this.challenge.target);
    }

    /** Call once the level is won. */
    getEarnedStars() {
        const status = this.getStatus();
        const isChallengeMet = this.rule.isGoal
            ? status === CHALLENGE_STATUS.MET
            : status !== CHALLENGE_STATUS.FAILED;

        const earned = [STARS.COMPLETE];
        if (this.livesLost === 0) { earned.push(STARS.NO_LIVES_LOST); }
        if (isChallengeMet) { earned.push(STARS.CHALLENGE); }
        return earned;
    }
}
