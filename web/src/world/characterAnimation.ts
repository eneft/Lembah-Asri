/**
 * Mixamo FBXs store forward travel inside the Hips.position keyframes.
 * Rapier already translates the player, so playing that baked travel a second
 * time makes the mesh surge forward and snap backwards at each loop boundary.
 *
 * Remove only the linear X/Z travel while preserving side-to-side hip sway,
 * vertical walk/run bob, pose rotations and the original rig/UV/materials.
 * Jump height comes from Rapier, so subtract the large FBX jump arc while
 * keeping only a restrained local hip-compression/squash for natural poses.
 */
export type CharacterMotion = 'idle' | 'walk' | 'run' | 'jump';

// Keep world gravity unchanged; only the player receives stronger gravity during a jump.
export const WORLD_GRAVITY = 9.81;
export const JUMP_GRAVITY_SCALE = 1.6;
export const JUMP_UPWARD_SPEED = 6.3;
export const JUMP_GRAVITY = WORLD_GRAVITY * JUMP_GRAVITY_SCALE;
export const JUMP_FLIGHT_SECONDS = 2 * JUMP_UPWARD_SPEED / JUMP_GRAVITY;
export const JUMP_LANDING_SECONDS = 0.10;
const AIRBORNE_POSE_FRACTION = 0.78;
const processedClips = new WeakSet<object>();
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));


type MutableSamples = { readonly length: number; [index: number]: number };
type PositionTrack = {
  name: string;
  times: ArrayLike<number>;
  values: MutableSamples;
};
type AnimationWithTracks = { tracks: PositionTrack[] };

export function removeBakedHipTravel(
  clip: AnimationWithTracks,
  motion: CharacterMotion
): void {
  if (processedClips.has(clip)) return;
  let corrected = false;
  for (const track of clip.tracks) {
    if (!track.name.endsWith('.position') || !track.name.toLowerCase().includes('hips')) continue;
    const { times, values } = track;
    if (times.length < 2 || values.length !== times.length * 3) continue;

    const t0 = times[0];
    const duration = times[times.length - 1] - t0;
    if (duration <= 0) continue;

    const firstX = values[0];
    const firstY = values[1];
    const firstZ = values[2];
    const last = values.length - 3;
    const travelX = values[last] - firstX;
    const travelZ = values[last + 2] - firstZ;
    const lastY = values[last + 1];
    let peakRise = 0;
    if (motion === 'jump') {
      for (let key = 0; key < times.length; key++) {
        const fraction = (times[key] - t0) / duration;
        const baseline = firstY + (lastY - firstY) * fraction;
        peakRise = Math.max(peakRise, values[key * 3 + 1] - baseline);
      }
    }
    const residualLimit = Math.min(6, peakRise * 0.10);
    corrected = true;

    for (let key = 0; key < times.length; key++) {
      const fraction = (times[key] - t0) / duration;
      const offset = key * 3;
      values[offset] -= travelX * fraction;
      values[offset + 2] -= travelZ * fraction;
      if (motion === 'jump') {
        // Remove the large FBX arc (physics provides it), retain a tiny
        // authored compression/extension so takeoff and landing aren't rigid.
        const baseline = firstY + (lastY - firstY) * fraction;
        const flightArc = peakRise * Math.sin(Math.PI * fraction);
        const localY = values[offset + 1] - baseline - flightArc;
        values[offset + 1] = firstY
          + Math.max(-residualLimit, Math.min(residualLimit, localY));
      }
    }
  }
  if (corrected) processedClips.add(clip);
}

/** Rapier capsule(halfHeight=0.56, radius=0.28) rests at Y=0.84 on the floor. */
export const PLAYER_BODY_GROUND_Y = 0.84;

/** Avoid using an arbitrary airborne threshold that cuts off takeoff/landing. */
export function isPlayerGrounded(bodyY: number, verticalSpeed: number): boolean {
  return bodyY <= PLAYER_BODY_GROUND_Y + 0.10 && Math.abs(verticalSpeed) <= 0.30;
}

/**
 * Drive the imported, one-shot Jump pose by the actual physics phase.
 * Airborne keyframes occupy 78% of the clip; the final 22% is held until
 * contact and played over a short landing recovery. Works with any valid
 * FBX duration and does not trigger a landing pose during a longer fall.
 */
export function jumpPoseTime(
  clipDuration: number,
  airborneSeconds: number,
  landingSeconds: number
): number {
  if (!Number.isFinite(clipDuration) || clipDuration <= 0) return 0;
  const fraction = landingSeconds < 0
    ? AIRBORNE_POSE_FRACTION * clamp01(airborneSeconds / JUMP_FLIGHT_SECONDS)
    : AIRBORNE_POSE_FRACTION +
      (1 - AIRBORNE_POSE_FRACTION) * clamp01(landingSeconds / JUMP_LANDING_SECONDS);
  return clipDuration * fraction;
}

/** Never exit Jump in mid-air, or before the short touchdown recovery. */
export function jumpMayFinish(
  leftGround: boolean,
  onGround: boolean,
  landingSeconds = -1,
  recoverySeconds = JUMP_LANDING_SECONDS
): boolean {
  return leftGround && onGround && landingSeconds >= recoverySeconds;
}

/**
 * Steering in air is deliberate, not a frame-rate-dependent instant snap.
 * Takeoff velocity is not changed; ground movement retains its original speed.
 */
export function steerAirVelocity(
  vx: number, vz: number, wantedX: number, wantedZ: number, dt: number,
  acceleration = 14
): { x: number; z: number } {
  const dx = wantedX - vx, dz = wantedZ - vz;
  const distance = Math.hypot(dx, dz);
  const allowed = Math.max(0, dt) * acceleration;
  if (distance <= allowed || distance === 0) return { x: wantedX, z: wantedZ };
  return { x: vx + dx / distance * allowed, z: vz + dz / distance * allowed };
}

/** Stabilize camera height through the jump without locking X/Z follow. */
export function followJumpCameraHeight(
  previousY: number,
  playerY: number,
  takeoffY: number,
  jumping: boolean,
  dt: number
): number {
  const target = jumping
    ? takeoffY + Math.max(0, Math.min(0.20, (playerY - takeoffY) * 0.18))
    : playerY;
  return previousY + (target - previousY) * (1 - Math.exp(-7 * Math.max(0, dt)));
}

/** Horizontal locomotion is independent of airborne/jump animation state. */
export function resolveLocomotion(forward: number, side: number, sprint: boolean): {
  moving: boolean; speed: number; motion: 'idle' | 'walk' | 'run';
} {
  const moving = Math.hypot(forward, side) > 0.08;
  return {
    moving,
    speed: sprint ? 6 : 3.5,
    motion: moving ? (sprint ? 'run' : 'walk') : 'idle'
  };
}
