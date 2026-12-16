# bay-scene

Bay 01 for the Burnout Badge Co. home page hero: the roll-up bay door opens, you walk into the bay, and the
camera settles on the DNR logo on the parked ambulance's rear doors before the company logo animation plays over it.

- `bay.js`: the three.js (r128) scene. Load it with a plain `<script src>` right after the hero's `</section>`;
  the inline bay door script in the code block then stands down. If this file can't load, the original door runs instead.
- `models/ambulance.glb`: the ambulance (Draco-compressed, about 4 MB), exported from `armored_truck_v2.blend`.

Served from GitHub Pages: https://mikewarn.github.io/bay-scene/bay.js
