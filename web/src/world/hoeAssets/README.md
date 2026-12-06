# Original hoe action assets

Upload both original files in this directory, preserving their bytes and names.

- `cangkul.fbx` — SHA-256 `8a90887edbb05cacbae96cab15867afafbbc7351e36f3c067493b8585c5d0984`.
- `shaded.png` — original 2048 × 2048 RGBA atlas, SHA-256 `dc99f875b1a332a94c6cd01019b3fa9cc9b54e2c45b626993493878e83d251c4`.

The source FBX references the external shaded.png. Native hoe playback requires
both files and never substitutes the old locomotion atlas. It uses the original
mesh, skeleton, weights, UVs and complete source clip. No track reduction,
retargeting or procedural IK. Only the entire model is placed in world units
and the existing tool is attached to the animated hands. Locomotion is restored
after the action. Until both files are present the existing behavior is retained.
