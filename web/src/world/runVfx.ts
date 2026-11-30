import * as THREE from 'three';

type Position = { x: number; y: number; z: number };
type Slot = { sprite: THREE.Sprite; material: THREE.SpriteMaterial; age: number; row: number };

const ATLAS_URL = new URL('./assets/run-vfx.webp', import.meta.url).href;
const CELL = 48;
const WIDTH = CELL * 3;
const HEIGHT = CELL * 2;
const STRIDE = 1.12;
const LIFE = 0.32;

/** World-space footfall sprites: no physics changes or per-step allocations. */
export class RunVfx {
  private readonly atlas: THREE.Texture;
  private readonly slots: Slot[] = [];
  private ready = false;
  private disposed = false;
  private previous = new THREE.Vector3();
  private tracking = false;
  private distance = 0;
  private side = 1;

  constructor(private readonly scene: THREE.Scene) {
    for (let i = 0; i < 4; i++) {
      const material = new THREE.SpriteMaterial({
        transparent: true, opacity: 0, depthTest: true, depthWrite: false,
        toneMapped: false, fog: true
      });
      const sprite = new THREE.Sprite(material);
      sprite.name = 'Run VFX footfall ' + (i + 1);
      sprite.center.set(0.5, 0.17);
      sprite.visible = false;
      scene.add(sprite);
      this.slots.push({ sprite, material, age: LIFE, row: 0 });
    }
    this.atlas = new THREE.TextureLoader().load(ATLAS_URL, texture => {
      if (this.disposed) { texture.dispose(); return; }
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      for (const slot of this.slots) {
        slot.material.map = texture.clone();
        slot.material.map.needsUpdate = true;
        slot.material.needsUpdate = true;
      }
      this.ready = true;
    }, undefined, () => { /* Optional effect must not block gameplay. */ });
  }

  // Measured horizontal travel, not key repeats or intended velocity:
  // sprinting against an obstacle cannot create a stationary dust fountain.
  track(feet: Position, runningOnGround: boolean, dt: number) {
    if (!runningOnGround || !this.ready) {
      this.tracking = false;
      this.distance = 0;
      return;
    }
    if (!this.tracking) {
      this.previous.set(feet.x, feet.y, feet.z);
      this.tracking = true;
      this.distance = STRIDE * 0.65;
      return;
    }
    const dx = feet.x - this.previous.x;
    const dz = feet.z - this.previous.z;
    const travel = Math.hypot(dx, dz);
    this.previous.set(feet.x, feet.y, feet.z);
    // Discard teleports and implausible position corrections.
    if (travel > Math.max(0.25, dt * 9)) { this.distance = 0; return; }
    if (travel < 0.0001) return;
    this.distance += travel;
    if (this.distance < STRIDE) return;
    this.distance %= STRIDE;
    const fx = dx / travel;
    const fz = dz / travel;
    const slot = this.slots.find(s => s.age >= LIFE);
    if (!slot) return;
    slot.age = 0;
    slot.row = this.side > 0 ? 0 : 1;
    slot.sprite.position.set(
      feet.x - fx * 0.12 + fz * 0.11 * this.side,
      feet.y + 0.035,
      feet.z - fz * 0.12 - fx * 0.11 * this.side
    );
    this.side *= -1;
  }

  update(dt: number) {
    for (const slot of this.slots) {
      if (slot.age >= LIFE) {
        slot.sprite.visible = false;
        continue;
      }
      const t = slot.age / LIFE;
      const map = slot.material.map;
      if (map && this.ready) {
        // Each row is its own impact / streak / fade animation.
        // Never wrap into another foot's impact during the fade.
        const col = t < 0.27 ? 0 : t < 0.62 ? 1 : 2;
        map.repeat.set((CELL - 1) / WIDTH, (CELL - 1) / HEIGHT);
        map.offset.set((col * CELL + 0.5) / WIDTH, ((1 - slot.row) * CELL + 0.5) / HEIGHT);
        slot.material.opacity = 0.78 * (1 - t);
        slot.sprite.scale.setScalar(0.80 + t * 0.20);
        slot.sprite.visible = true;
      }
      slot.age += Math.max(0, dt);
    }
  }

  dispose() {
    this.disposed = true;
    for (const slot of this.slots) {
      this.scene.remove(slot.sprite);
      slot.material.map?.dispose();
      slot.material.dispose();
    }
    this.atlas.dispose();
  }
}
