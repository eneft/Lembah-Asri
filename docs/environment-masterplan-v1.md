# Masterplan Lembah Asri — v1 blockout

Source: user-approved 90% Indonesian homestead concept in the New Lembah Asri project, 1 December 2026. Art direction: Grand Bazaar rendering and material separation only, Indonesian asset identity. Existing house and shed GLBs, well, tree, fence and bridge remain original models. Dimensions are provisional and not approval of the remaining 10%.

- Domain 120 × 110 m (proposed); +Z faces village.
- Continuous river from northwest to southeast; only one village crossing in front. Hill trail on home side, no extra bridge.
- Open flat grassy future farming reserve behind house, no planted beds or props. Existing four rows in front-right, shed beside house, well left.
- Compact warm brown garden footway pigment for paths and courtyard, grassy surface elsewhere. Stable fixed grass roots with zoned height; no chunk-distance grass popping in preview.
- Preserve live game: preview `?masterplan=1` is a separate Three.js scene, not a replacement for physics, controls, farming or saved positions. Existing terrain and collision remain untouched until the blockout is reviewed. The saung is a reserved point and no approved saung/coop GLB is in the audited asset set. Existing trees are a repeated existing model pending tropical species placement review. Water, fence joins and asset fit require visual QA. No claimed production gameplay migration.

Next integration: update layout authority in gameplay, riverbank and bridge geometry + colliders, fence collisions and path clearance, playable hill heightfield, garden plot IDs/save migration, shadow receiver, vegetation, camera and navigation. Add gameplay tests before default switch.

## v1.1 exploration QA
Corrected hill opening alignment. Preview adds actual 1.68m FBX with Idle/Walk clips, Rapier trimeshes for ground, garden, house and bridge, fence/trunk/rail collisions, swept river guard, keyboard/touch navigation. This is a layout traversal test, not the full farming/interaction/save loop. Main game remains unchanged.