# bay-scene

Station 1 for the Burnout Badge Co. home page hero: three bays side by side. Bay 02's roll-up door opens, you walk
in between the rigs parked in bays 01 and 03, and bay 02's ambulance lights up as you come through the door (its
own warning lenses, flashing red and white). The camera settles on its DNR logo, then the far door rolls up and
the ambulance drives out into the night before the company logo animation plays over it.

- `bay.js`: the three.js (r128) scene. Load it with a plain `<script src>` right after the hero's `</section>`;
  the inline bay door script in the code block then stands down. If this file can't load, the original door runs instead.
- `models/ambulance.glb`: the ambulance (Draco-compressed, about 4 MB), exported from `armored_truck_v2.blend`.
- `models/ambulance_lod.glb`: a lighter, geometry-only copy of it (about 400 KB, roughly a third of the triangles)
  for the side bays. Same parts and transforms, so they keep the full model's textures; if it fails to load, the
  side bays just keep the full model.

Served from GitHub Pages: https://mikewarn.github.io/bay-scene/bay.js
