import { Player }           from '../entities/Player.js';
import { Bullet, BossBullet } from '../entities/Bullet.js';
import { Missile, LaserBolt } from '../entities/SpecialShots.js';
import { CollisionManager }  from '../core/CollisionManager.js';
import { SpawnManager }      from '../core/SpawnManager.js';
import { ComboTracker }      from '../core/ComboTracker.js';
import { LEVELS }            from '../core/Levels.js';
import { ChallengeTracker, CHALLENGE_STATUS } from '../core/Challenges.js';
import { LevelProgress }     from '../core/LevelProgress.js';
import { UIManager }         from '../ui/UIManager.js';
import { ScorePopups }       from '../ui/ScorePopups.js';
import { TouchController }   from '../core/TouchController.js';
import { AudioManager }      from '../core/AudioManager.js';
import { CANVAS, GAME_STATES, ENEMIES, EFFECTS, BANNER, BOMB, BOSS_SPECIALS,
         POWERUP_TYPES, SPECIAL_WEAPONS, LEVEL_END_DELAY }
    from '../utils/Constants.js';

// HUD depth — above all game objects
const HUD_DEPTH = 90;
const HP_BAR_WIDTH = 100;

const CHALLENGE_COLORS = {
    [CHALLENGE_STATUS.OPEN]:   '#ffffff',
    [CHALLENGE_STATUS.MET]:    '#00ff00',
    [CHALLENGE_STATUS.FAILED]: '#ff6666'
};

/**
 * GameScene — main Phaser scene.
 * Replaces Game.js + GameLoop.js.
 * All entities own their Phaser Graphics; HUD is rendered via Phaser Text/Graphics.
 */
export class GameScene extends Phaser.Scene {
    constructor() { super({ key: 'GameScene' }); }

    // =====================================================================
    //  LIFECYCLE
    // =====================================================================

    create() {
        const W = CANVAS.WIDTH;
        const H = CANVAS.HEIGHT;

        // ---- Background starfield ----
        this.stars = this._createStarfield();
        this.starGraphics = this.add.graphics().setDepth(0);

        // ---- Explosion particles (manual, rendered on shared graphics) ----
        this.explosions    = [];
        this.blasts        = [];
        this.fxGraphics    = this.add.graphics().setDepth(50);

        // ---- Game state ----
        this.gameState = GAME_STATES.MENU;
        this.score     = 0;
        this.bombs     = BOMB.STARTING;
        this.bombWave  = null;

        // ---- Level state: all null in endless mode ----
        this.levelIndex    = null;
        this.challenge     = null;
        this.levelEndTimer = null;
        this.levelProgress = new LevelProgress();

        // ---- Entity arrays ----
        this.player        = null;
        this.playerBullets = [];
        this.enemies       = [];
        this.enemyBullets  = [];
        this.powerUps      = [];
        this.boss          = null;

        // ---- Managers ----
        this.collisionManager = new CollisionManager();
        this.spawnManager     = new SpawnManager();
        this.comboTracker     = new ComboTracker();
        this.scorePopups      = new ScorePopups(this);
        this.audioManager     = new AudioManager();
        this.touchController  = new TouchController();
        this.touchController.init();

        // ---- Input ----
        this._setupInput();

        // ---- Auto-pause when the player switches tab, app or window ----
        this.game.events.on(Phaser.Core.Events.HIDDEN, this._pauseGame, this);
        this.game.events.on(Phaser.Core.Events.BLUR, this._pauseGame, this);

        // ---- HUD (Phaser Text + Graphics, no HTML) ----
        this._createHUD();

        // ---- UI (HTML overlay screens) ----
        this.uiManager = new UIManager();
        this._setupUICallbacks();
        this.uiManager.setAudioManager(this.audioManager);

        // ---- Camera ----
        this.cameras.main.setBackgroundColor('#0a0a1a');

        // ---- Show start screen ----
        this.uiManager.showScreen('start');
    }

    update(time, delta) {
        const dt = delta / 1000;

        this._handlePause();
        this._handleBomb();
        this._updateStars(dt);
        this._drawStars();

        if (this.gameState !== GAME_STATES.PLAYING) {
            this._drawFX(dt);
            return;
        }

        // ---- Game logic ----
        this._updatePlayer(dt);
        this._updateBullets(dt);
        this._updateEnemies(dt);
        this._updateBoss(dt);
        this._updatePowerUps(dt);
        this._updateSpawning(dt);
        this._updateCombo(dt);
        this._updateCollisions();
        this._updateBanner(dt);
        this._updateFX(dt);
        this.scorePopups.update(dt);

        // ---- Draw all entities ----
        this.player.draw();
        for (const b of this.playerBullets) b.draw();
        for (const b of this.enemyBullets)  b.draw();
        for (const e of this.enemies)       e.draw();
        if (this.boss) this.boss.draw();
        for (const p of this.powerUps)      p.draw();

        this._drawFX(dt);
        this._updateHUD();

        // ---- Game-over check ----
        if (this.player.isGameOver()) { this._gameOver(); return; }
        this._updateLevel(dt);
    }

    // =====================================================================
    //  GAME FLOW
    // =====================================================================

    /** @param {number|null} levelIndex  Level to play, or null for endless mode */
    _startGame(levelIndex = null) {
        this.gameState = GAME_STATES.PLAYING;
        this.score     = 0;
        this.bombs     = BOMB.STARTING;
        this.input.keyboard.enableGlobalCapture();

        // Destroy leftover entities
        this._clearEntities();

        // Create fresh player
        this.player = new Player(this, CANVAS.WIDTH / 2, CANVAS.HEIGHT - 80);

        this.playerBullets = [];
        this.enemies       = [];
        this.enemyBullets  = [];
        this.powerUps      = [];
        this.boss          = null;
        this.explosions    = [];

        this._setupMode(levelIndex);
        this.comboTracker.reset();

        this.uiManager.showScreen('game');
        this._hideBossHealthHUD();
        this._showHUD(true);
        this._showWaveBanner();

        this.audioManager.init();
        this.audioManager.resume();
        this.audioManager.startMusic();
    }

    _setupMode(levelIndex) {
        this.levelIndex    = levelIndex;
        this.levelEndTimer = null;
        if (levelIndex === null) {
            this.challenge = null;
            this.spawnManager.reset();
            return;
        }

        const level    = LEVELS[levelIndex];
        this.challenge = new ChallengeTracker(level.challenge);
        this.player.weaponLevel = level.weaponLevel;
        this.spawnManager.startLevel(level, levelIndex);
    }

    _showLevels() {
        this._quitToMenu();
        this.uiManager.showLevels(this.levelProgress);
    }

    _updateLevel(dt) {
        if (!this.challenge) { return; }
        if (this.levelEndTimer === null) {
            this.challenge.update(dt);
            return;
        }
        this.levelEndTimer -= dt;
        if (this.levelEndTimer <= 0) { this._completeLevel(); }
    }

    _completeLevel() {
        const earned = this.challenge.getEarnedStars();
        this.levelProgress.record(this.levelIndex, earned);
        this._endLevel(earned);
        this.audioManager.playLevelComplete();
    }

    /** @param {string[]|null} earned  Stars won, or null if the level was lost */
    _endLevel(earned) {
        this._stopPlay(GAME_STATES.LEVEL_END);
        this.uiManager.showLevelResult({ levelIndex: this.levelIndex, score: this.score, earned });
    }

    _pauseGame() {
        if (this.gameState !== GAME_STATES.PLAYING) return;
        this.gameState = GAME_STATES.PAUSED;
        // A release over the pause screen never reaches the canvas, which would leave the gun firing
        this.mouseDown = false;
        this.uiManager.showScreen('pause');
        this.audioManager.pauseMusic();
    }

    _resumeGame() {
        if (this.gameState !== GAME_STATES.PAUSED) return;
        this.gameState = GAME_STATES.PLAYING;
        this.uiManager.showScreen('game');
        this.audioManager.resumeMusic();
    }

    _quitToMenu() {
        this.gameState = GAME_STATES.MENU;
        this._clearEntities();
        this.uiManager.showScreen('start');
        this._hideBossHealthHUD();
        this._showHUD(false);
        this.audioManager.stopMusic();
    }

    _gameOver() {
        if (this.challenge) {
            this._endLevel(null);
        } else {
            this._stopPlay(GAME_STATES.GAME_OVER);
            this.uiManager.showGameOver(this.score);
        }
        this.audioManager.playGameOver();
    }

    _stopPlay(state) {
        this.gameState = state;
        this.scorePopups.clear();
        // Otherwise the game keys can't be typed into the leaderboard name field
        this.input.keyboard.disableGlobalCapture();
        this._showHUD(false);
        this.audioManager.stopMusic();
    }

    // =====================================================================
    //  UPDATE METHODS
    // =====================================================================

    _handlePause() {
        const justPause = Phaser.Input.Keyboard.JustDown(this.keyP) ||
                          Phaser.Input.Keyboard.JustDown(this.keyEsc);
        if (justPause) {
            if (this.gameState === GAME_STATES.PLAYING)  this._pauseGame();
            else if (this.gameState === GAME_STATES.PAUSED) this._resumeGame();
        }
    }

    _handleBomb() {
        // Read both inputs every frame so a press while paused doesn't fire on resume
        const keyPressed   = Phaser.Input.Keyboard.JustDown(this.keyB);
        const touchPressed = this.touchController.consumeBombPress();
        if (!keyPressed && !touchPressed) { return; }
        if (this.gameState !== GAME_STATES.PLAYING || this.bombs <= 0) { return; }
        this._detonateBomb();
    }

    _detonateBomb() {
        this.bombs--;
        this.challenge?.recordBomb();
        this.bombWave = { x: this.player.position.x, y: this.player.position.y, radius: 0 };
        this.player.grantInvincibility(BOMB.INVINCIBILITY);
        this.cameras.main.shake(300, 0.01);
        this.audioManager.playBossDestroyed();

        for (const bullet of this.enemyBullets) { bullet.destroy(); }
        this.enemyBullets = [];

        const onScreen = this.enemies.filter(e => e.position.y > -e.height / 2);
        for (const enemy of onScreen) {
            enemy.destroy();
            this._onEnemyDestroyed({ position: enemy.position, score: enemy.score });
        }
        this.enemies = this.enemies.filter(e => e.isActive());
    }

    _updatePlayer(dt) {
        this.player.update(dt, this.inputAdapter);

        if (this.inputAdapter.isShooting() && this.player.canShoot()) {
            this._playerShoot();
        }
        if (this.inputAdapter.isShooting() && this.player.canFireSpecial()) {
            this._fireSpecialWeapon();
        }
    }

    _playerShoot() {
        for (const spawn of this.player.getBulletSpawnPositions()) {
            this.playerBullets.push(
                new Bullet(this, spawn.x, spawn.y, spawn.angle,
                    this.player.bulletSpeed, this.player.bulletDamage, true)
            );
        }
        this.player.shoot();
        this.audioManager.playShoot();
    }

    _fireSpecialWeapon() {
        switch (this.player.specialWeapon) {
            case POWERUP_TYPES.MISSILE: this._fireMissiles(); break;
            case POWERUP_TYPES.LASER:   this._fireLaser(); break;
            case POWERUP_TYPES.DRONES:  this._fireDrones(); break;
        }
        this.player.fireSpecial();
    }

    _fireMissiles() {
        const { x, y }  = this.player.position;
        const offset    = SPECIAL_WEAPONS.missile.MUZZLE_OFFSET;
        const distance  = t => Math.hypot(t.position.x - x, t.position.y - y);
        const targets   = this._getMissileTargets().sort((a, b) => distance(a) - distance(b));
        // Send the pair after different targets when there are two
        const [first, second = first] = targets;
        this.playerBullets.push(
            new Missile(this, x - offset, y, first),
            new Missile(this, x + offset, y, second)
        );
        this.audioManager.playMissile();
    }

    _getMissileTargets() {
        const targets = this.enemies.filter(e => e.isActive() && e.position.y > 0);
        if (this.boss?.isFighting()) { targets.push(this.boss); }
        return targets;
    }

    _fireLaser() {
        const { position, height } = this.player;
        this.playerBullets.push(new LaserBolt(this, position.x, position.y - height / 2));
        this.audioManager.playLaser();
    }

    _fireDrones() {
        for (const { x, y } of this.player.getDronePositions()) {
            this.playerBullets.push(
                new Bullet(this, x, y, -Math.PI / 2, this.player.bulletSpeed, SPECIAL_WEAPONS.drones.DAMAGE)
            );
        }
    }

    _updateBullets(dt) {
        const targets = this._getMissileTargets();
        for (const b of this.playerBullets) b.update(dt, targets);
        for (const b of this.enemyBullets)  b.update(dt);
        this.playerBullets = this.playerBullets.filter(b => b.isActive());
        this.enemyBullets  = this.enemyBullets.filter(b => b.isActive());
    }

    _updateEnemies(dt) {
        // Clear last frame's kills first, so they aren't mistaken for enemies that got past
        this.enemies = this.enemies.filter(e => e.isActive());
        for (const e of this.enemies) {
            e.update(dt, this.player.position);
            if (e.canShoot()) this._enemyShoot(e);
        }
        // From here, enemies only go inactive by flying off the bottom
        this.challenge?.recordEscapes(this.enemies.filter(e => !e.isActive()).length);
        this.enemies = this.enemies.filter(e => e.isActive());
    }

    _enemyShoot(enemy) {
        this.enemyBullets.push(
            new Bullet(this, enemy.position.x, enemy.position.y + enemy.height / 2,
                Math.PI / 2, ENEMIES.SHOOTER.BULLET_SPEED, 15, false)
        );
        enemy.shoot();
    }

    _updateBoss(dt) {
        if (!this.boss) return;
        this.boss.update(dt, this.player.position);

        if (this.boss.canAttack()) this._bossAttack();
        this._releaseBossSpecial();

        if (this.boss.isFighting()) {
            this._showBossHealthHUD(`${this.boss.name} LV.${this.boss.level}`, this.boss.getHealthPercent());
        }

        if (this.boss.state === 'defeated') this._onBossDefeated();
    }

    _bossAttack() {
        this._fireBossShots(this.boss.getAttackPattern(this.player.position));
        this.boss.attack();
    }

    _fireBossShots(shots) {
        for (const shot of shots) {
            this.enemyBullets.push(
                new BossBullet(this, shot.x, shot.y, shot.angle, shot.speed, 20)
            );
        }
    }

    _releaseBossSpecial() {
        const { shots, summons } = this.boss.takePending();
        this._fireBossShots(shots);

        const room    = Math.max(0, BOSS_SPECIALS.SUMMON.MAX_ENEMIES - this.enemies.length);
        const escorts = summons.slice(0, room).map(s => this.spawnManager.spawnEscort(this, s));
        this.enemies.push(...escorts);
    }

    _onBossDefeated() {
        this.score += this.boss.score;
        this.bombs  = Math.min(BOMB.MAX, this.bombs + 1);
        this.scorePopups.add(this.boss.position.x, this.boss.position.y, this.boss.score);
        this._createExplosion(this.boss.position.x, this.boss.position.y, 3);
        this.cameras.main.shake(500, 0.015);
        this.audioManager.playBossDestroyed();

        if (this.challenge) {
            // Nothing may hurt the player once the level is won
            this.levelEndTimer = LEVEL_END_DELAY;
            this.player.grantInvincibility(LEVEL_END_DELAY + 1);
        }

        for (let i = 0; i < 3; i++) {
            this.powerUps.push(
                this.spawnManager.createPowerUp(this,
                    this.boss.position.x + (Math.random() - 0.5) * 100,
                    this.boss.position.y + (Math.random() - 0.5) * 50
                )
            );
        }

        this.boss.destroy();
        this.boss = null;
        this.spawnManager.onBossDefeated(this.score);
        this._hideBossHealthHUD();
    }

    _updatePowerUps(dt) {
        for (const p of this.powerUps) p.update(dt);
        this.powerUps = this.powerUps.filter(p => p.isActive());
    }

    _updateSpawning(dt) {
        const spawned = this.spawnManager.update(this, dt, this.score, this.enemies.length);
        this.enemies.push(...spawned.enemies);
        if (spawned.boss) {
            this.boss = spawned.boss;
            this._showBanner(`WARNING\n${this.boss.name}`, BANNER.WARNING_COLOR);
            this.audioManager.playBossWarning();
        }
        if (spawned.waveStarted) { this._showWaveBanner(); }
    }

    _updateCombo(dt) {
        // Bosses leave few other targets, so hold the combo until it ends
        if (this.boss) { return; }
        this.comboTracker.update(dt);
    }

    _updateCollisions() {
        const res = this.collisionManager.checkCollisions(
            this.player, this.playerBullets,
            this.enemies, this.enemyBullets,
            this.powerUps, this.boss
        );

        if (res.playerHit) {
            const dmg = res.bulletDamage || res.collisionDamage || 10;
            const lostLife = this.player.takeDamage(dmg);
            this.challenge?.recordHit(lostLife);
            this.comboTracker.reset();
            this.cameras.main.shake(EFFECTS.SCREEN_SHAKE_DURATION, EFFECTS.SCREEN_SHAKE_INTENSITY);
            this.audioManager.playPlayerHit();
        }

        for (const { x, y } of res.blasts) {
            this.blasts.push({ x, y, age: 0 });
            this._createExplosion(x, y, 0.6);
        }

        for (const d of res.enemiesDestroyed) { this._onEnemyDestroyed(d); }

        for (const c of res.powerUpsCollected) {
            this.player.applyPowerUp(c.type, c.duration);
            this.audioManager.playPowerUp();
        }
    }

    _onEnemyDestroyed({ position, score }) {
        this._createExplosion(position.x, position.y);
        this.audioManager.playEnemyDestroyed();

        // Ramming an enemy scores nothing and doesn't count as a kill
        if (score <= 0) { return; }
        this._awardKill(position, score);
        if (this.spawnManager.shouldDropPowerUp()) {
            this.powerUps.push(this.spawnManager.createPowerUp(this, position.x, position.y));
        }
    }

    _awardKill(position, baseScore) {
        const previous   = this.comboTracker.getMultiplier();
        const points     = this.comboTracker.registerKill(baseScore);
        const multiplier = this.comboTracker.getMultiplier();
        this.challenge?.recordCombo(this.comboTracker.count);

        this.score += points;
        this.scorePopups.add(position.x, position.y, points, multiplier);
        if (multiplier > previous) { this.audioManager.playComboUp(multiplier); }
    }

    // =====================================================================
    //  VISUAL EFFECTS
    // =====================================================================

    _createExplosion(x, y, size = 1) {
        const colorHex = [0xff4444, 0xff8800, 0xffcc00, 0xffffff];
        const count    = Math.floor(EFFECTS.EXPLOSION_PARTICLES * size);

        for (let i = 0; i < count; i++) {
            const angle  = (Math.PI * 2 / count) * i + Math.random() * 0.5;
            const speed  = 50 + Math.random() * 100 * size;
            const color  = colorHex[Math.floor(Math.random() * colorHex.length)];

            this.explosions.push({
                x, y,
                vx:    Math.cos(angle) * speed,
                vy:    Math.sin(angle) * speed,
                size:  3 + Math.random() * 4 * size,
                color,
                life:  1,
                decay: 2 + Math.random()
            });
        }
    }

    _updateFX(dt) {
        for (const p of this.explosions) {
            p.x    += p.vx * dt;
            p.y    += p.vy * dt;
            p.life -= p.decay * dt;
            p.size *= 0.98;
        }
        this.explosions = this.explosions.filter(p => p.life > 0);

        for (const blast of this.blasts) { blast.age += dt; }
        this.blasts = this.blasts.filter(b => b.age < SPECIAL_WEAPONS.missile.BLAST_DURATION);

        if (!this.bombWave) { return; }
        this.bombWave.radius += BOMB.WAVE_SPEED * dt;
        if (this.bombWave.radius > BOMB.WAVE_MAX_RADIUS) { this.bombWave = null; }
    }

    _drawFX(dt) {
        if (this.gameState !== GAME_STATES.PLAYING) {
            this.fxGraphics.clear();
            return;
        }
        this.fxGraphics.clear();
        for (const p of this.explosions) {
            this.fxGraphics.fillStyle(p.color, p.life);
            this.fxGraphics.fillCircle(p.x, p.y, p.size);
        }

        const { BLAST_RADIUS, BLAST_DURATION } = SPECIAL_WEAPONS.missile;
        for (const { x, y, age } of this.blasts) {
            const progress = age / BLAST_DURATION;
            this.fxGraphics.lineStyle(5, 0xffaa33, 1 - progress);
            this.fxGraphics.strokeCircle(x, y, BLAST_RADIUS * progress);
        }

        if (!this.bombWave) { return; }
        const { x, y, radius } = this.bombWave;
        this.fxGraphics.lineStyle(14, 0xffcc00, 1 - radius / BOMB.WAVE_MAX_RADIUS);
        this.fxGraphics.strokeCircle(x, y, radius);
    }

    // =====================================================================
    //  STARFIELD
    // =====================================================================

    _createStarfield() {
        const stars = [];
        for (let i = 0; i < 110; i++) {
            stars.push({
                x:          Math.random() * CANVAS.WIDTH,
                y:          Math.random() * CANVAS.HEIGHT,
                size:       Math.random() * 2 + 0.5,
                speed:      Math.random() * 55 + 20,
                brightness: Math.random() * 0.5 + 0.5
            });
        }
        return stars;
    }

    _updateStars(dt) {
        for (const s of this.stars) {
            s.y += s.speed * dt;
            if (s.y > CANVAS.HEIGHT) { s.y = 0; s.x = Math.random() * CANVAS.WIDTH; }
        }
    }

    _drawStars() {
        this.starGraphics.clear();
        for (const s of this.stars) {
            this.starGraphics.fillStyle(0xffffff, s.brightness);
            this.starGraphics.fillCircle(s.x, s.y, s.size);
        }
    }

    // =====================================================================
    //  HUD (Phaser Text + Graphics — scales with canvas)
    // =====================================================================

    _createHUD() {
        const textStyle = (size, color = '#ffffff') => ({
            fontFamily: 'monospace',
            fontSize:   `${size}px`,
            color,
            stroke:      '#000000',
            strokeThickness: 2
        });

        // HP label + bar
        this.hudHpLabel  = this.add.text(10, 10, 'HP', textStyle(13, '#ff4444')).setDepth(HUD_DEPTH).setScrollFactor(0);
        this.hudHealthBg = this.add.graphics().setDepth(HUD_DEPTH).setScrollFactor(0);

        // Lives
        this.hudLives = this.add.text(10, 40, 'LIVES: 3', textStyle(13, '#00ff00')).setDepth(HUD_DEPTH).setScrollFactor(0);

        // Bombs
        this.hudBombs = this.add.text(10, 58, '', textStyle(13, '#ffcc00')).setDepth(HUD_DEPTH).setScrollFactor(0);

        // Challenge progress (levels only)
        this.hudChallenge = this.add.text(10, 76, '', textStyle(13)).setDepth(HUD_DEPTH).setScrollFactor(0);

        // Score (centred)
        this.hudScore = this.add.text(CANVAS.WIDTH / 2, 10, 'SCORE: 0', textStyle(18))
            .setOrigin(0.5, 0).setDepth(HUD_DEPTH).setScrollFactor(0);

        // Combo (below score)
        this.hudCombo = this.add.text(CANVAS.WIDTH / 2, 36, '', textStyle(14, '#ffcc00'))
            .setOrigin(0.5, 0).setDepth(HUD_DEPTH).setScrollFactor(0);

        // Banner for waves and boss warnings
        this.bannerTimer = 0;
        this.hudBanner = this.add.text(CANVAS.WIDTH / 2, CANVAS.HEIGHT * 0.35, '', textStyle(44))
            .setOrigin(0.5).setAlign('center').setDepth(HUD_DEPTH).setScrollFactor(0);

        // Power-up indicators (right side, below the pause and mute buttons)
        this.hudPowerupTexts = [];
        for (let i = 0; i < 4; i++) {
            const t = this.add.text(CANVAS.WIDTH - 10, 60 + i * 22, '', textStyle(11, '#00ffff'))
                .setOrigin(1, 0).setDepth(HUD_DEPTH).setScrollFactor(0);
            this.hudPowerupTexts.push(t);
        }

        // Boss health bar (hidden initially)
        this.hudBossGroup = this.add.graphics().setDepth(HUD_DEPTH).setScrollFactor(0);
        this.hudBossLabel = this.add.text(CANVAS.WIDTH / 2, CANVAS.HEIGHT - 74, '', textStyle(12, '#ff6666'))
            .setOrigin(0.5, 0).setDepth(HUD_DEPTH).setScrollFactor(0);
        this.hudBossVisible = false;

        this._showHUD(false);
    }

    _showHUD(visible) {
        const els = [
            this.hudHpLabel, this.hudHealthBg, this.hudLives, this.hudBombs, this.hudChallenge,
            this.hudScore, this.hudCombo, this.hudBanner, this.hudBossLabel, this.hudBossGroup,
            ...this.hudPowerupTexts
        ];
        for (const el of els) if (el) el.setVisible(visible);
        if (!visible && this.hudBossGroup) this.hudBossGroup.clear();
    }

    _showWaveBanner() {
        this._showBanner(this._getWaveTitle(), BANNER.WAVE_COLOR);
    }

    _getWaveTitle() {
        if (!this.challenge) { return `WAVE ${this.spawnManager.getWaveNumber() + 1}`; }

        const { name, waves } = LEVELS[this.levelIndex];
        const { wavesCleared } = this.spawnManager;
        return wavesCleared === 0
            ? `LEVEL ${this.levelIndex + 1}\n${name}`
            : `WAVE ${wavesCleared + 1} OF ${waves}`;
    }

    _showBanner(text, color) {
        this.bannerTimer = BANNER.DURATION;
        this.hudBanner.setText(text).setColor(color).setAlpha(1);
    }

    _updateBanner(dt) {
        this.bannerTimer = Math.max(0, this.bannerTimer - dt);
        this.hudBanner.setAlpha(Math.min(1, this.bannerTimer / BANNER.FADE));
    }

    _updateHUD() {
        if (!this.player) return;

        // Health bar
        const hp  = this.player.health / this.player.maxHealth;
        const hpc = hp > 0.5 ? 0x00ff00 : hp > 0.25 ? 0xffff00 : 0xff0000;
        this.hudHealthBg.clear();
        this.hudHealthBg.fillStyle(0x333333, 1);
        this.hudHealthBg.fillRect(36, 10, HP_BAR_WIDTH, 14);
        this.hudHealthBg.fillStyle(hpc, 1);
        this.hudHealthBg.fillRect(36, 10, HP_BAR_WIDTH * hp, 14);
        this.hudHealthBg.lineStyle(1, 0x666666, 1);
        this.hudHealthBg.strokeRect(36, 10, HP_BAR_WIDTH, 14);

        // Lives
        this.hudLives.setText(`LIVES: ${this.player.lives}`);
        this.hudBombs.setText(`BOMBS: ${this.bombs}`);

        this.hudChallenge.setText(this.challenge?.getProgressText() ?? '');
        if (this.challenge) { this.hudChallenge.setColor(CHALLENGE_COLORS[this.challenge.getStatus()]); }

        // Score
        this.hudScore.setText(`SCORE: ${this.score.toLocaleString()}`);

        // Combo
        const combo = this.comboTracker;
        this.hudCombo.setText(combo.isVisible() ? `COMBO ${combo.count}  x${combo.getMultiplier()}` : '');

        // Power-up timers
        const pups = this.player.getActivePowerUps();
        for (let i = 0; i < this.hudPowerupTexts.length; i++) {
            if (i < pups.length) {
                const p = pups[i];
                this.hudPowerupTexts[i].setText(`${p.type.toUpperCase()} ${p.timer.toFixed(1)}s`);
            } else {
                this.hudPowerupTexts[i].setText('');
            }
        }
    }

    // Called by UIManager callbacks
    _showBossHealthHUD(name, percent) {
        if (!this.hudBossGroup) return;
        const bw = 200;
        const bx = (CANVAS.WIDTH - bw) / 2;
        const by = CANVAS.HEIGHT - 55;
        this.hudBossGroup.clear();
        this.hudBossGroup.fillStyle(0x333333, 1);
        this.hudBossGroup.fillRect(bx, by, bw, 12);
        const bpc = percent > 0.5 ? 0xff6600 : percent > 0.25 ? 0xff3300 : 0xff0000;
        this.hudBossGroup.fillStyle(bpc, 1);
        this.hudBossGroup.fillRect(bx, by, bw * percent, 12);
        this.hudBossGroup.lineStyle(1, 0xff3333, 1);
        this.hudBossGroup.strokeRect(bx, by, bw, 12);
        this.hudBossLabel.setText(name);
        this.hudBossLabel.setVisible(true);
        this.hudBossGroup.setVisible(true);
    }

    _hideBossHealthHUD() {
        if (this.hudBossGroup) this.hudBossGroup.setVisible(false).clear();
        if (this.hudBossLabel) this.hudBossLabel.setText('').setVisible(false);
    }

    // =====================================================================
    //  INPUT
    // =====================================================================

    _setupInput() {
        this.cursors = this.input.keyboard.createCursorKeys();
        this.keyW    = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W);
        this.keyA    = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
        this.keyS    = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S);
        this.keyD    = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
        this.keySpace = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
        this.keyB    = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.B);
        this.keyP    = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.P);
        this.keyEsc  = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);

        this.mouseDown = false;
        this.input.on('pointerdown', () => { this.mouseDown = true; });
        this.input.on('pointerup',   () => { this.mouseDown = false; });

        // Adapter compatible with entity update() signatures
        const scene = this;
        this.inputAdapter = {
            getMovementDirection() { return scene._getMovementDir(); },
            isShooting()           { return scene._isShooting(); },
            isPausePressed()       { return false; }, // handled directly in update
            clearPressed()         {}
        };
    }

    _getMovementDir() {
        // Touchscreen laptops have both inputs, so only let the joystick win while it's in use
        const touch = this.touchController.getDirection();
        if (touch.x !== 0 || touch.y !== 0) { return touch; }

        let x = 0, y = 0;
        if (this.cursors.left.isDown  || this.keyA.isDown) x = -1;
        if (this.cursors.right.isDown || this.keyD.isDown) x =  1;
        if (this.cursors.up.isDown    || this.keyW.isDown) y = -1;
        if (this.cursors.down.isDown  || this.keyS.isDown) y =  1;
        if (x !== 0 && y !== 0) { const l = Math.SQRT2; x /= l; y /= l; }
        return { x, y };
    }

    _isShooting() {
        if (this.touchController && this.touchController.isFiring()) return true;
        if (this.keySpace.isDown) return true;
        if (this.mouseDown)       return true;
        return false;
    }

    // =====================================================================
    //  UI CALLBACKS
    // =====================================================================

    _setupUICallbacks() {
        this.uiManager.setCallback('start',   () => this._startGame());
        this.uiManager.setCallback('pause',   () => this._pauseGame());
        this.uiManager.setCallback('resume',  () => this._resumeGame());
        this.uiManager.setCallback('quit',    () => this._quitToMenu());
        this.uiManager.setCallback('restart', () => this._startGame());
        this.uiManager.setCallback('menu',    () => this._quitToMenu());
        this.uiManager.setCallback('levels',     () => this._showLevels());
        this.uiManager.setCallback('playLevel',  index => this._startGame(index));
        this.uiManager.setCallback('nextLevel',  () => this._startGame(this.levelIndex + 1));
        this.uiManager.setCallback('retryLevel', () => this._startGame(this.levelIndex));
    }

    // =====================================================================
    //  HELPERS
    // =====================================================================

    _clearEntities() {
        const all = [
            ...(this.playerBullets || []),
            ...(this.enemyBullets  || []),
            ...(this.enemies       || []),
            ...(this.powerUps      || [])
        ];
        if (this.boss)   { this.boss.graphic?.destroy(); this.boss = null; }
        if (this.player) { this.player.graphic?.destroy(); this.player = null; }
        for (const e of all) if (e.graphic) e.graphic.destroy();

        this.playerBullets = [];
        this.enemyBullets  = [];
        this.enemies       = [];
        this.powerUps      = [];
        this.explosions    = [];
        this.blasts        = [];
        this.bombWave      = null;
        this.scorePopups.clear();
    }
}
