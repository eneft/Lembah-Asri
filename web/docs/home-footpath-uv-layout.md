# Lembah Asri — Home Footpath UV Map (pre-texture, 2026-11-29)

**Current phase: map first; do not replace the approved earth albedo.**

## One coordinate system

All walking-earth meshes use **world X/Z (metres)** and the same proposed eight-metre tile:

```
pathUV.u = worldX / 8
pathUV.v = worldZ / 8
```

The shared origin is (0, 0), **not the midpoint of each mesh**. The plane is horizontal, and its local +Y points toward world -Z after the -90° X rotation.

Each affected patch carries three separate UV uses:

- `uv` / UV0: original one-shot edge feather/alpha mask (**unchanged**)
- `uv1` / UV1: existing soil WebP at 20m per repeat (**unchanged and still rendered**)
- `pathUV`: planned eight-metre ground-level path albedo (**staged but not sampled yet**)

No mesh vertices, collider, painted courtyard atlas, house mesh, garden geometry, fence, bridge or Rapier physics are altered.

## Authored path footprint in world metres

| Mesh | X min/max | Z min/max | Source |
| --- | --- | --- | --- |
| House entrance footpath | -34.4 / -30.6 | -4.0 / 8.8 | Existing painted path |
| Worn central courtyard | -36.5 / -21.5 | -0.8 / 11.2 | Existing worn soil |
| Path from the house gate to the village | -19.5 / -6.5 | 7.35 / 10.65 | Existing feathered gate path (HOME isolated) |
| Footpath through the southern gate | -33.7 / -31.8 | 13.5 / 17.7 | Chapter layout only |

The new image must be edge-stitched before runtime sampling; a non-seamless 1024px illustration will show grid seams even if world UVs match.

## Verified common landmarks

- Outer gate: **(-16.5, 9)** → **(-2.0625, 1.125)**
- Entry approach: **(-32.5, 2.4)** → **(-4.0625, 0.3000)**
- Eight metres along +X or +Z always increases U or V by exactly **1**.

## Visual continuity risk tracked, intentionally not remodeled yet

The existing worn patch ends at X=-21.5 while the outer approach begins at X=-19.5; there is a **two-metre gap in the current patch geometry** at Z≈9. The UV function continues across this gap, but geometry/pigment remains the approved baseline. When the user approves applying the new ground albedo, that missing connector must be painted/feathered organically (or a separate path strip added without changing collisions).

The new dirt ground should share the soft, matte hand-painted treatment and world UV scale of `home_unified_meadow.webp`. The path/garden ground masks, silhouettes and animation/collision remain authoritative.

## Automated regression

`node --experimental-strip-types --test tests/home-path-uv.test.mjs`

The full Three.js foundation workflow also executes that test.
