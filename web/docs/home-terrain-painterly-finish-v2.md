# Lembah Asri — Landscape Art Finish V2

**Reference:** mobile gameplay screenshot of the bamboo fence, old shade tree and outer gate road supplied on 29 November 2026, compared with the subsequent approved hand-painted concept image. This pass corrects **materials and non-colliding ground vegetation only**.

## Visual direction

The childhood home, old shade tree, bamboo fence and the gently ascending exterior hills are part of **one village environment**. The fence cannot read as the boundary between two grass texture families. The approved Ghibli-like concept uses:

- A restrained **olive-jade grass carpet**, with small blades, clustered herbs and lighter dry-season tips
- A narrow **matte brown-earth tread** that looks compacted from daily walking, not a solid orange asphalt strip
- Weathered ochre dust and tiny gravel detail retained from the existing authored 320×320 seamless WebP
- Greenish raised slopes, with low-contrast painterly grain instead of long, high-saturation yellow diagonal ribbons
- Plants gathering beside the path, behind the main tree roots and along either side of the fence
- No dark paint stamps, photo-realistic grass, bright neon strips or repeated straight tile bands

## Materials

**Dirt:** Continue using `home_dirt_path_painterly.webp`, with the existing common `pathUV=worldXZ/8`. On the shader color, remove 25% chroma in linear color and grade RGB by `(0.86, 0.91, 0.88)`. Retain the original soil underlay. Reduce authored dirt dominance to 73% on paths and 33% on broad worn soil. At the short side of each walking strip, gently reduce opacity toward the sides **on top of** the original UV0 irregular alpha feather. The gate path is 78% opaque, entrance 68%, central worn earth 16%, and the two-metre connecting patch 76%. **No path geometry or collision changed.**

**Grass:** Continue using the very same `home_unified_meadow.webp` and world-space 8m UV on *both* surfaces; keep UV and approved artwork unaltered. Smooth only the raised hill pigment from y=0.35m toward 2.9m and greater, mixing at most 43% toward soft green-olive. The courtyard level stays unchanged; no hard tint boundary at the fence and no new texture download.

## Vegetation

- Preserve the existing hand-painted 3D low-poly blade geometry and **two instanced draw calls**
- At fence margins, increase density to 58% in small groups of 3–5 blades, leaving gaps to avoid an artificial continuous lawn
- The scenic grass band expands from 8m to **13m** beyond the home area, but **does not widen the playable boundary**
- Add a small deterministic density increase for roots of the mature shade tree, while retaining all path, crop, house, well and stream exclusions
- Ground all instanced plants on the existing sculpted `homeLandscapeHeight(x,z)`; no additional physics colliders

## Non-breaking constraints

Do not remodel the house, bamboo fence, character, shade tree geometry or bridge. Do not alter Rapier world bounds, gate clearance, farming beds, water or creeks. No UV rewrites, no local scene expansion, no additional mobile draw calls or new 3D tree/grass assets.

## Validation

- Dedicated automated art-finish test covers dirt shader, macro hill color, shared UV, seeded grass, scene limits, and absence of extra draw calls
- Existing path/terrain/grass/collision tests must remain green
- TypeScript build and production-browser farming must succeed
- Visual acceptance is reserved for an actual screenshot of the deployed game from the **same camera near the large tree and gate**. Shader/functional CI alone cannot certify the artistic result.
