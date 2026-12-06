# Original hoe action assets

Upload the **unmodified** user file as `cangkul.fbx` in this directory.
Expected SHA-256: `8a90887edbb05cacbae96cab15867afafbbc7351e36f3c067493b8585c5d0984`.
Expected size: 901052 bytes.

The source FBX references, but does not embed, `shaded.png`. Place the
matching original texture here as `shaded.png` when available. Otherwise
the current game's atlas is used provisionally; UV compatibility is unverified.

With the FBX present, Masterplan uses its own mesh, skeleton, weights and
complete original clip during the hoe action, and restores the locomotion
model afterwards. It does not retarget or modify source animation tracks.
Without the FBX, the currently deployed hoe behavior remains intact.
