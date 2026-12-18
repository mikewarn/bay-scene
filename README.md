# bay-scene

Station 1 for the Burnout Badge Co. home page hero: three bays side by side. Bay 02's roll-up door opens, you walk
in between the rigs parked in bays 01 and 03, and bay 02's armored truck lights up as you come through the door (its
own warning lenses, flashing red and white). The camera settles on its DNR logo, then the far door rolls up and
the truck drives out into the night before the company logo animation plays over it.

- `bay.js`: the three.js (r128) scene. Load it with a plain `<script src>` right after the hero's `</section>`;
  the inline bay door script in the code block then stands down. If this file can't load, the original door runs instead.
- `models/truck.glb`: the DNR armored truck (Draco-compressed, about 4.4 MB), exported from `armored_truck_v6.blend`
  (helpers and LOD copies dropped, the minigun pose baked, heavy scan parts decimated, textures shrunk to JPEG/PNG).
  Its rear warning lights are drawn over its own `LED_Rear_*` heads.
- `models/truck_mobile.glb`: what phones load instead (about 1.7 MB): one merged mesh apart from the parts `bay.js`
  looks up by name, textures at 512 px (1024 for the box and cab), no normal maps. About 41 MB of GPU memory against
  161 MB for the full truck. Phones skip the LOD file.

On phones `bay.js` also hands its own painted canvases (walls, doors, concrete, signs) to the GPU at no more than 512 px
a side (256 on phones reporting 2 GB of memory or less), lets go of each texture's pixels once it's on the GPU (except
the clock, which redraws), and sends textures up a couple a frame from the start instead of all at once as the door
opens. That took a phone's texture load from about 170 MB to about 50 MB; the full set going up at once is what crashed
phones.
- `models/truck_lod.glb`: a lighter, geometry-only copy of it (about 700 KB, roughly half the triangles)
  for the side bays. Same parts and transforms, so they keep the full model's textures; if it fails to load, the
  side bays just keep the full model.

Served from GitHub Pages: https://mikewarn.github.io/bay-scene/bay.js

The previous ambulance (`models/ambulance.glb`, `models/ambulance_lod.glb`) is still in the repo: point `MODEL_URL` and
`LOD_URL` in `bay.js` back at those files to bring it back.

`bay.js` also lifts the hero's code block to the top of the page whatever the gap above it. The hero script only does
this when the gap is under one screen tall, and Squarespace's phone layout puts the block about 880 px down, so phones
opened on empty space above the door.
