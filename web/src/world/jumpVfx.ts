import * as THREE from 'three';

type Position = { x: number; y: number; z: number };
type Slot = { sprite: THREE.Sprite; material: THREE.SpriteMaterial; age: number; duration: number; size: number };
const ATLAS_URL = new URL('./assets/jump-vfx.webp', import.meta.url).href;

// Six hand-painted frames, top-to-bottom, left-to-right. Three sprites
// are allocated once; no per-jump geometry, texture loads or physics bodies.
export class JumpVfx {
  private readonly atlas: THREE.Texture;
  private readonly takeoff: Slot;
  private readonly landing: Slot;
  private readonly air: Slot;
  private readonly slots: Slot[];
  private disposed = false;
  private ready = false;
  private activeJump = false;
  private landed = false;
  private airPlayed = false;

  constructor(private readonly scene: THREE.Scene) {
    this.takeoff = this.makeSlot('Jump VFX takeoff', 0.16);
    this.landing = this.makeSlot('Jump VFX landing', 0.16);
    this.air = this.makeSlot('Jump VFX airborne', 0.5);
    this.slots = [this.takeoff, this.landing, this.air];
    this.atlas = new THREE.TextureLoader().load(ATLAS_URL, texture => {
      if (this.disposed) { texture.dispose(); return; }
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      for (const slot of this.slots) {
        const map = texture.clone();
        map.needsUpdate = true;
        slot.material.map = map;
        slot.material.needsUpdate = true;
      }
      this.ready = true;
    }, undefined, () => { /* VFX is optional; never block character loading. */ });
  }

  private makeSlot(name: string, anchorY: number): Slot {
    const material = new THREE.SpriteMaterial({
      transparent: true, opacity: 0, depthTest: true, depthWrite: false,
      toneMapped: false, fog: true
    });
    const sprite = new THREE.Sprite(material);
    sprite.name = name;
    sprite.center.set(0.5, anchorY);
    sprite.visible = false;
    this.scene.add(sprite);
    return { sprite, material, age: 0, duration: 0, size: 1 };
  }

  private show(slot: Slot, p: Position, duration: number, size: number) {
    slot.age = 0;
    slot.duration = duration;
    slot.size = size;
    slot.sprite.position.set(p.x, p.y + 0.035, p.z);
    slot.sprite.visible = false;
  }

  start(p: Position) {
    this.activeJump = true;
    this.landed = false;
    this.airPlayed = false;
    this.air.duration = 0;
    this.air.sprite.visible = false;
    this.show(this.takeoff, p, 0.34, 1.25);
  }

  land(p: Position) {
    if (!this.activeJump || this.landed) return;
    this.landed = true;
    this.activeJump = false;
    this.air.duration = 0;
    this.air.sprite.visible = false;
    this.show(this.landing, p, 0.40, 1.45);
  }

  private frame(slot: Slot, frame: number, opacity: number, scale: number) {
    const map = slot.material.map;
    if (!map || !this.ready) return;
    // Sample half a texel inside each 96px cell to avoid adjacent-frame bleed.
    map.repeat.set(95 / 288, 95 / 192);
    map.offset.set((frame % 3 * 96 + 0.5) / 288, (1 - Math.floor(frame / 3)) * 0.5 + 0.5 / 192);
    slot.material.opacity = opacity;
    slot.sprite.scale.setScalar(slot.size * scale);
    slot.sprite.visible = opacity > 0;
  }

  update(dt: number, feet?: Position, jumpElapsed = 0, airborne = false) {
    if (this.activeJump && airborne && feet && !this.airPlayed && jumpElapsed >= 0.25) {
      this.airPlayed = true;
      this.show(this.air, feet, 0.20, 0.85);
    }
    if (this.air.duration > 0 && feet) {
      this.air.sprite.position.set(feet.x, feet.y + 0.12, feet.z);
    }
    for (const slot of this.slots) {
      if (slot.duration <= 0) continue;
      const t = slot.age / slot.duration;
      if (t >= 1) {
        slot.duration = 0;
        slot.sprite.visible = false;
        continue;
      }
      if (slot === this.takeoff) {
        this.frame(slot, t < 0.16 ? 0 : t < 0.62 ? 1 : 2, 0.88 * Math.min(1, (1 - t) * 3), 0.80 + t * 0.24);
      } else if (slot === this.landing) {
        this.frame(slot, t < 0.45 ? 4 : 5, 0.90 * Math.min(1, (1 - t) * 2.5), 0.86 + t * 0.30);
      } else {
        this.frame(slot, 3, 0.46 * Math.sin(Math.PI * t), 1);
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
