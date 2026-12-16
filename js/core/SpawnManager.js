import { createEnemy } from '../entities/Enemy.js';
import { createBoss } from '../entities/BossTypes.js';
import { getRandomFormation } from './Formations.js';
import { PowerUp, getRandomPowerUpType } from '../entities/PowerUp.js';
import { SPAWN, WAVE_SCALING, FORMATION, BOSS_SPECIALS, ENEMY_TYPES, POWERUPS, BOSS, CANVAS } from '../utils/Constants.js';

/**
 * Manages spawning of enemies, bosses, and power-ups.
 * Requires a Phaser scene reference so entities can create Graphics.
 */
export class SpawnManager {
    constructor() { this.reset(); }

    /** @param {Phaser.Scene} scene */
    update(scene, deltaTime, score, currentEnemyCount) {
        const result = { enemies: [], boss: null, powerUps: [], waveStarted: false };

        // Keeps rising during boss fights so they don't stall the ramp-up
        this.updateDifficulty(deltaTime);

        if (this.bossActive) return result;

        const boss = this.level
            ? this.checkLevelBossSpawn(scene, currentEnemyCount)
            : this.checkBossSpawn(scene, score);
        if (boss) {
            result.boss  = boss;
            this.bossActive = true;
            return result;
        }

        if (this.areLevelWavesDone()) { return result; }

        this.spawnTimer -= deltaTime;
        if (this.spawnTimer <= 0) {
            const enemies = this.shouldSpawnFormation()
                ? this.spawnFormation(scene)
                : [this.spawnEnemy(scene)];
            result.enemies.push(...enemies);
            this.enemiesSpawnedInWave += enemies.length;

            const intervals = Math.max(1, enemies.length * FORMATION.DELAY_PER_SHIP);
            this.spawnTimer = this.spawnInterval * intervals + (Math.random() - 0.5) * 0.5;
            if (this.enemiesSpawnedInWave >= this.enemiesPerWave) {
                this.advanceWave();
                result.waveStarted = !this.areLevelWavesDone();
            }
        }

        return result;
    }

    spawnEnemy(scene) {
        const type = this.getRandomEnemyType();
        return createEnemy(scene, this.getSpawnX(), -50, type, this.getEnemyScaling());
    }

    shouldSpawnFormation() {
        const wavesSinceStart = this.waveNumber - FORMATION.START_WAVE;
        if (wavesSinceStart < 0) { return false; }
        const chance = FORMATION.BASE_CHANCE + wavesSinceStart * FORMATION.CHANCE_STEP;
        return Math.random() < Math.min(FORMATION.MAX_CHANCE, chance);
    }

    spawnFormation(scene) {
        const { type, members } = getRandomFormation();
        const scaling = this.getEnemyScaling();
        return members.map(member => {
            const enemy = createEnemy(scene, member.x, member.y, type, scaling);
            enemy.time    = 0; // same phase, so the group moves together
            enemy.targetX = member.targetX;
            return enemy;
        });
    }

    /** Boss escorts are worth little, so stalling a boss to farm them doesn't pay. */
    spawnEscort(scene, { x, y, type }) {
        const enemy = createEnemy(scene, x, y, type, this.getEnemyScaling());
        enemy.score = BOSS_SPECIALS.SUMMON.SCORE;
        return enemy;
    }

    getEnemyScaling() {
        const healthWaves = Math.max(0, this.waveNumber - WAVE_SCALING.HEALTH_START_WAVE + 1);
        const scaling = {
            health: Math.min(WAVE_SCALING.MAX_HEALTH, 1 + healthWaves * WAVE_SCALING.HEALTH_STEP),
            speed:  Math.min(WAVE_SCALING.MAX_SPEED, 1 + this.waveNumber * WAVE_SCALING.SPEED_STEP)
        };
        return scaling;
    }

    getRandomEnemyType() {
        const total = Object.values(this.enemyWeights).reduce((a, b) => a + b, 0);
        let r = Math.random() * total;
        for (const [type, w] of Object.entries(this.enemyWeights)) {
            r -= w;
            if (r <= 0) return type;
        }
        return ENEMY_TYPES.BASIC;
    }

    getSpawnX() {
        const margin = 50;
        return margin + Math.random() * (CANVAS.WIDTH - margin * 2);
    }

    checkBossSpawn(scene, score) {
        if (score < this.nextBossScore) { return null; }
        this.bossLevel++;
        return createBoss(scene, CANVAS.WIDTH / 2, -80, this.bossLevel);
    }

    /** A level's boss arrives once its waves are over and the screen is clear. */
    checkLevelBossSpawn(scene, enemyCount) {
        if (!this.areLevelWavesDone() || enemyCount > 0) { return null; }
        return createBoss(scene, CANVAS.WIDTH / 2, -80, this.bossLevel);
    }

    areLevelWavesDone() {
        return this.level !== null && this.wavesCleared >= this.level.waves;
    }

    /** @param {number} score  Score including the boss reward */
    onBossDefeated(score) {
        // The boss ends a level, so leave spawning stopped
        if (this.level) { return; }

        this.bossActive  = false;
        this.spawnTimer  = 3;

        // The gap stops combo scores from triggering bosses back to back
        const threshold    = BOSS.SPAWN_THRESHOLDS[this.bossLevel] ?? 0;
        this.nextBossScore = Math.max(threshold, score + this.bossLevel * BOSS.SCORE_GAP_PER_LEVEL);
    }

    advanceWave() {
        this.wavesCleared++;
        this.setWave(this.waveNumber + 1);
        this.spawnTimer = SPAWN.WAVE_BREAK;
    }

    setWave(waveNumber) {
        this.waveNumber = waveNumber;
        this.enemiesSpawnedInWave = 0;
        this.enemiesPerWave = Math.min(20, 10 + waveNumber * 2);
        this.updateEnemyWeights();
    }

    updateEnemyWeights() {
        const w = this.waveNumber;
        this.enemyWeights = {
            [ENEMY_TYPES.BASIC]:    Math.max(20, 50 - w * 3),
            [ENEMY_TYPES.ZIGZAG]:   Math.min(35, 30 + w),
            [ENEMY_TYPES.CIRCULAR]: Math.min(30, 15 + w * 2),
            [ENEMY_TYPES.SHOOTER]:  Math.min(25,  5 + w * 2)
        };
    }

    updateDifficulty(deltaTime) {
        this.spawnInterval = Math.max(
            SPAWN.MIN_INTERVAL,
            this.spawnInterval - SPAWN.DIFFICULTY_INCREASE * deltaTime
        );
        this.difficulty = 1 + (SPAWN.MAX_INTERVAL - this.spawnInterval);
    }

    shouldDropPowerUp() { return Math.random() < POWERUPS.DROP_CHANCE; }

    createPowerUp(scene, x, y) {
        return new PowerUp(scene, x, y, getRandomPowerUpType());
    }

    /** @param {number} levelIndex */
    startLevel(level, levelIndex) {
        this.reset();
        this.level         = level;
        this.spawnInterval = level.spawnInterval;
        this.bossLevel     = levelIndex + 1;
        this.setWave(level.startWave);
    }

    reset() {
        this.level         = null; // endless mode
        this.wavesCleared  = 0;
        this.spawnTimer    = SPAWN.INITIAL_DELAY;
        this.spawnInterval = SPAWN.MAX_INTERVAL;
        this.difficulty    = 1;
        this.waveNumber    = 0;
        this.enemiesSpawnedInWave = 0;
        this.enemiesPerWave       = 10;
        this.bossActive        = false;
        this.bossLevel         = 0;
        this.nextBossScore     = BOSS.SPAWN_THRESHOLDS[0];
        this.enemyWeights = {
            [ENEMY_TYPES.BASIC]: 50, [ENEMY_TYPES.ZIGZAG]: 30,
            [ENEMY_TYPES.CIRCULAR]: 15, [ENEMY_TYPES.SHOOTER]: 5
        };
    }

    getWaveNumber()  { return this.waveNumber; }
    getDifficulty()  { return this.difficulty; }
}
