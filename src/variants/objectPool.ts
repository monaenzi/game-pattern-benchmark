/**
 * Object Pool variant: same scenario as the baseline, but projectiles and
 * enemies are taken from object pools and put back instead of being created
 * and destroyed.
 */
import type Phaser from 'phaser';
import type { ScenarioConfig } from '../config';
import { SeededRandom } from '../scenario/rng';
import {
    ENEMY_RADIUS,
    PROJECTILE_LIFETIME,
    PROJECTILE_RADIUS,
    PROJECTILE_SPEED,
    TURRET_SPIN,
    TURRET_X,
    TURRET_Y,
    bounce,
    circlesOverlap,
    deriveLoad,
    enemySpawn,
    FIXED_DT,
} from '../scenario/rules';
import { ENEMY_TEXTURE, PROJECTILE_TEXTURE } from '../scenes/textures';
import type { StepStats, Variant } from './Variant';
import { ObjectPool } from '../patterns/ObjectPool';

interface Mover {
    sprite: Phaser.GameObjects.Image;
    x: number;
    y: number;
    vx: number;
    vy: number;
}

interface Projectile extends Mover {
    age: number;
}

export class ObjectPoolVariant implements Variant {
    readonly name = 'object-pool';
    private rng!: SeededRandom;
    private enemies: Mover[] = [];
    private projectiles: Projectile[] = [];
    private projectilePool!: ObjectPool<Projectile>;
    private enemyPool!: ObjectPool<Mover>;
    private shotsPerSecond = 0;
    private shotAccumulator = 0;
    private turretAngle = 0;
    
    create(scene: Phaser.Scene, config: ScenarioConfig): void {
        this.rng = new SeededRandom(config.seed);
        
        const load = deriveLoad(config.count);
        this.shotsPerSecond = load.shotsPerSecond;

        const maxProjectiles = Math.ceil(this.shotsPerSecond * PROJECTILE_LIFETIME) + Math.ceil(this.shotsPerSecond * FIXED_DT) + 1;
        
        this.projectilePool = new ObjectPool<Projectile>(
            () => ({ sprite: hiddenImage(scene, PROJECTILE_TEXTURE), x: 0, y: 0, vx: 0, vy: 0, age: 0}),
            hide,
            maxProjectiles,
        );

        this.enemyPool = new ObjectPool<Mover>(
            () => ({ sprite: hiddenImage(scene, ENEMY_TEXTURE), x: 0, y: 0, vx: 0, vy: 0 }),
            hide,
            load.enemies,
        );

        for (let i = 0; i < load.enemies; i++) {
            this.enemies.push(this.spawnEnemy())
        }
    }
    
    step(dt: number): StepStats {
        this.fire(dt);
        this.moveEnemies(dt);
        this.moveProjectiles(dt);
        const { checks, hits } = this.collide();
        
        return {
            enemies: this.enemies.length,
            projectiles: this.projectiles.length,
            collisionChecks: checks,
            hits,
        };
    }
    
    /** Fires new projectiles from the turret in a rotating pattern. */
    private fire(dt: number): void {
        this.turretAngle += TURRET_SPIN * dt;
        this.shotAccumulator += this.shotsPerSecond * dt;
        
        while (this.shotAccumulator >= 1) {
            this.shotAccumulator -= 1;
            const angle = this.turretAngle + this.shotAccumulator * Math.PI * 2;
            const p = this.projectilePool.acquire();
            p.x = TURRET_X;
            p.y = TURRET_Y;
            p.vx = Math.cos(angle) * PROJECTILE_SPEED;
            p.vy = Math.sin(angle) * PROJECTILE_SPEED;
            p.age = 0;
            show(p);
            this.projectiles.push(p);
        }
    }
    private moveEnemies(dt: number): void {
        for (const e of this.enemies) {
            e.x += e.vx * dt;
            e.y += e.vy * dt;
            bounce(e, ENEMY_RADIUS);
            e.sprite.setPosition(e.x, e.y);
        }
    }
    
    /**
     * Moves projectiles and returns expired ones to the pool.
     * The array is compacted in place instead of creating a new one with
     * filter(), and the order of the remaining projectiles stays the same.
     */
    private moveProjectiles(dt: number): void {
        let write = 0;

        for (let read = 0; read < this.projectiles.length; read++) {
            const p = this.projectiles[read];
            p.age += dt;

            if (p.age >= PROJECTILE_LIFETIME) {
                this.projectilePool.release(p);
                continue;
            }

            p.x += p.vx * dt;
            p.y += p.vy * dt;
            bounce(p, PROJECTILE_RADIUS);
            p.sprite.setPosition(p.x, p.y);

            this.projectiles[write] = p;
            write++;
        }

        this.projectiles.length = write;
    }
    
    /** Collision detection: every projectile against every enemy. */
    private collide(): { checks: number; hits: number } {
        let checks = 0;
        let hits = 0;
        
        for (const p of this.projectiles) {
            for (let i = 0; i < this.enemies.length; i++) {
                const e = this.enemies[i];
                checks++;
                
                if (circlesOverlap(p.x, p.y, PROJECTILE_RADIUS, e.x, e.y, ENEMY_RADIUS)) {
                    hits++;
                    this.enemyPool.release(e);
                    this.enemies[i] = this.spawnEnemy();
                }
            }
        }
        return { checks, hits };
    }
    
    private spawnEnemy(): Mover {
        const s = enemySpawn(this.rng);
        const e = this.enemyPool.acquire();
        e.x = s.x;
        e.y = s.y;
        e.vx = s.vx;
        e.vy = s.vy;
        show(e);
        return e;
    }
}

/** Creates an image that is hidden until it is taken from the pool. */
function hiddenImage(scene: Phaser.Scene, texture: string): Phaser.GameObjects.Image {
    return scene.add.image(0, 0, texture).setVisible(false).setActive(false);
}

/** Hides an object when it goes back into the pool. */
function hide(o: Mover): void {
    o.sprite.setVisible(false).setActive(false);
}

/** Shows an object at its current position after it is taken from the pool. */
function show(o: Mover): void {
    o.sprite.setPosition(o.x, o.y).setVisible(true).setActive(true);
}