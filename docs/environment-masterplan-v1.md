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

## v1.2 farming integration candidate
Reuse HomeFarm, GardenSurface, FarmPlots, stable 24 plot IDs and existing localStorage keys through a reversible coordinate translation. Existing HoeSwing rig and free-swing guard reused. Action HUD bottom right, E/Space and touch. Back meadow is unchanged and not a plot yet. Add browser smoke for new scene and layout/plot/save regression tests. Chapter/story, jump/run, and full main game migration are not included; default game remains unchanged until end-to-end validation.


## v1.3 locomotion integration candidate
Reuse original Run/Jump clips, character movement constants, root-motion correction, jump phase, VFX and camera follow. Kinematic collision sweeps retain ground and river boundaries, disable stair/snap assist in air and restore on touchdown. Action is blocked during jump; Space jumps, E acts, Shift runs, touch Run/Jump next to Action. Browser gate verifies jump and run plus prior farm lifecycle. Story/HUD/default world migration still separate.


## v1.4 chapter integration candidate
Optional ?masterplan=1&bab=pulang uses original ChapterFarm and homeChapter save, inventory and day growth logic. Map terrace and well to existing assets and Bu Sari delivery point to village side of sole bridge. Station labels are interaction signs; no new NPC model. Compact story HUD and contextual Action with kit gating. Keep free farm and existing default game until browser validation and main HUD migration.


Browser QA follow-up: the first v1.4 CI reached the final assertion after successfully collecting the kit, but recorded a failed FBX fetch when the test navigated away immediately after scene-ready on a preceding reload. Wait for walk-ready on both reloads; verify chapter kit/save after a full reload. Do not suppress loading errors or bypass the deployment gate.


## v1.5 player HUD candidate
Masterplan playable entry `?masterplan=play` auto-enters character control. The legacy home journal links to it and story mode preserves `bab=pulang`. Reuse the existing painted HUD assets, CSS layout, tool art, joystick and control preference key. Journal/calendar/settings replace preview controls while walking, Action retains chapter context, F/E and 1–4 work. Existing developer/export tools remain in legacy game; no default-route switch before feature parity. Browser QA adds HUD landscape/portrait screenshots and control overlap assertions.


## v1.6 developer parity candidate
Developer mode in playable masterplan supports FPS/draw/triangle diagnostics and PNG/JSON/GLB downloads. Bake the actual ground, water and garden shader through an orthographic render target into portable UV textures, rather than discarding custom-shader meshes in GLB. Export static world only, without player, transient VFX, or placeholder markers. Keep old game default until export/browser gates and full parity review pass. The static export atlas is not yet a replacement for stage 5 runtime UV material.


## v1.7 canonical scene candidate
The root and `?bab=pulang` auto-enter masterplan gameplay. `?masterplan=1` remains the overview; `?masterplan=play` is retained; `?masterplan=0`, existing `scene`, `terrain` and `view` routes preserve the previous game and diagnostics. Fallback is explicit, with saved story/query context retained. CI checks the canonical root and chapter save as well as both previous terrain modes. NPC delivery is still represented by a station sign, and whole-route physical traversal plus visual art parity remain QA items; stage 5–7 improve terrain, vegetation and light.


## v1.8 stage 5 — unified runtime terrain UV candidate
Use a native 2048px world albedo canvas texture and a global UV across the entire 120×110m sculpted mesh, with the same coordinate paint function for atlas and near detail. Three-scale meadow blend and restrained macro pigment variation reduce obvious repeated patterns. Retain all terrain geometry, paths, masks, farm local UV, grass root positions and collision. Browser verifies the real native atlas, UV coverage, pigment separation, shader compilation and prior gameplay/export. This is the first runtime UV pass, not final visual approval; evaluate screenshot quality and refine separately.


Stage 5 follow-up: UV stamping changes only the UV attribute, not the geometry/index buffer. Terrain PNG now uses the exact resident global canvas atlas; GLB/JSON preserve that material, while water and garden remain independently baked. Browser checks SHA-256 equality between native atlas PNG and downloaded PNG, plus shader and export gates. Added world-spanning UV and road/reserve mask tests. No visual approval implied.


Stage 5 browser failure follow-up: actual readback returned opaque black at road and meadow. Rename GLSL reserved identifier `patch` to `meadowVariation`; preserve and restore renderer viewport/scissor/XR state; reject empty surface readbacks instead of accepting black atlases. Browser reports shader errors before checking atlas pigments. Root cause hypothesis remains subject to CI validation.


## v1.9 stage 6 — stable meadow and existing tropical tree variety candidate
Fixed deterministic .53m scatter, zoned root heights, eight blade variants in spatial chunks, small curved leaf clusters and wildflowers. Ground roots sample actual mesh triangles. All root matrices/counts remain constant as hysteretic LOD changes blade complexity, no distance-based root disappearance. Reserve remains grass-only; paths and existing assets remain protected. Reuse authored courtyard tree and existing generated shade/orchard GLBs at the same 18 positions and existing collider footprints; no invented species or new asset file. Exports normalize grass to medium detail. Rebased onto latest stage 5 shader repair. Visual approval and species-specific palm/banana models remain pending.


Stage 6 follow-up: reuse existing `bananaGeometry.ts` and painted leaf albedo from home art pass for four proposed banana clump placements, with trunk collision and local grass clearance. Retain prior tree and house positions, paths, cultivated beds and grassy reserve. Existing banana geometry is not a newly approved model; coconut palm remains a separate asset item.


## v2.0 stage 7 — warm daylight candidate
Reuse approved legacy warm morning light rig and cloud artwork, two moving cloud bands scaled to masterplan camera range, fog, actual terrain/garden/ramp shadow receivers sharing their geometries, one bounded 1024px sun shadow map tracking the player, and character contact shadow on bridge and land. No change to geometry/physics/UV or game rules. Runtime atmospheric helpers excluded from world export. Slightly restore green banana pigment. Browser verifies real cloud movement, light/receiver installation, actor shadow and prior gameplay and exports. First daylight pass only; nighttime/moon, sky gradient, coconut palm and final art review remain pending.


## v2.1 — stage 7 sky and night preview candidate
Camera-centred gradient sky with a sun or moon disc, subtle night stars, reused moving cloud layers. `?waktu=malam` is an explicit visual preview only; no clock/day progression changes, chapter or farm save keys untouched. A reversible URL switch preserves route/chapter/dev parameters. Night pigment chains existing material shaders, leaving actual albedo and UVs unchanged. Water night tint is suspended during export. Runtime sky helpers excluded from portable world export. A low-angle Langit overview view allows checking celestial artwork. Pending CI/visual review; not an automatic day/night cycle.


## v2.2 — brighter grass atlas, distinct darker 3D blades
User requested bright sunlit grass atlas contrasting existing dark green 3D tufts, matching supplied color reference. Lift meadow pigment in linear RGB (0.40, 0.35, 0.045) toward white, before earth blend. Same function bakes global atlas and live near detail. Preserve source texture, soil pigment, geometric grass colors, density, layout, UVs, gameplay, lights and night pass. Bump atlas revision; browser compares actual baked atlas luminance with vertex/instance/material blade pigment, retaining existing export/night equality checks. Visual brightness is a first tuning choice subject to rendered review.


## v2.3 — imported tree 03
Exact user-supplied OBJ, Git blob a40d6b69839c35fcc26cc5501795c3a36788ce4b, 1008 triangles, authored UVs. Missing referenced PNG; temporary original procedurally painted UV texture with cutout foliage and woody bark, no claim of original coloration. Two proposed locations, 4.8m/5.4m tall, retain existing 18 tree placements and gameplay routes. Optional asset loading; only create trunk colliders for successfully placed trees. Browser verifies mesh, UV, alpha, shadows and GLB export. Review final original texture once supplied.


## v2.4 — actual textured tree 912
Use the supplied tree_912_stage03.glb (SHA256 bafe97232c70fecdd9fb82567b3c3c6b02995f2207c78e7f92ecf7bdcb1289e4). 1036 triangles, exact original embedded tex_crp_frt_912_02_01 PNG, alpha MASK 0.45, double-sided unlit material. Replace only the two temporary imported 907 placements; keep all 18 existing trees, height, positions, collision and terrain. Archive original 907 OBJ; do not mix its missing texture with the 912 atlas. Browser verifies actual texture resolution, cutout material, shadow and GLB export. Other FBX growth stages and companion assets are not introduced in this change.


## v2.5 — soft organic meadow
Reference: user's AFTER screenshot of Tessera meadow. Adapt the color and ground-to-grass relationship, not the tree model or gameplay. Replace uniform yellow-green lift with two softer green linear pigments and a continuous spatial field, retaining texture detail. A vertex-sampled canopy shelter field affects only grass pigment before earth blending. Existing deterministic root scatter and LOD budget retained, with shorter open meadow, irregular taller/wider root fringes and clear trunks for both 912 trees. Existing 20 trees, UV mapping, terrain heights, roads, collision, farm and night/export invariants preserved. Palette is an initial interpretation; visual and performance verification pending CI.


## v2.6 — meadow structure pass
User requested more visible blade length variation. Keep v2.5 atlas and terrain UVs unchanged. Deterministic correlated density/growth fields at two scales; three visible height bands from 5.5 to 44 cm maximum tuft height, shortened along trails and in yard, taller near tree fringes/fences and reserve. Each real curved tuft contains independently sized blades, with short, medium and tall silhouettes in all LODs; retain same per-blade topology, LOD budgets, stable matrices and chunk count strategy. Legacy spring meadow remains unchanged. Browser checks actual instance height bands and blade tips. Proposed tuning pending rendered review.


## v2.7 — meadow ground-to-blade integration
User screenshot after v2.6 shows discrete dark grass clumps with wide triangular leaves. Use the actual baked terrain pigment at each root (one downsampled canvas readback), with subtle root value matching, darker mid-blade and softly lighter tips; retain atlas brighter on average. Replace broad leaf-fan geometry with narrower, more upright curved blades and a less concentrated base footprint, keeping the three height bands, instance count, LOD triangle budget and global atlas unchanged. Browser QA compares each sampled tuft against its own terrain pixel. No water, bridge, tree or gameplay changes; screenshot also shows those unrelated issues, not addressed in this pass. Visual review pending.
