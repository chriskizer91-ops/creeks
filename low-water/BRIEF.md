# LOW WATER: shared rules for everyone making pieces

A first-person walk up a North Texas creek (Dallas side: pale Austin Chalk ledges over dark Eagle Ford shale), looking for
fossils and lost things. One offline .html file, three.js / WebGL2, played on a Pixel 7a phone (upright) and a gaming laptop.
Owner: Christopher ("noisy", Noise Productions). He judges with his eyes.

## The look (this matters most)
"Really beautiful, stylized, extremely realistic." The target is HIS OWN creek paintings, look at them first:
  ../assets/extras/*.jpg  and  ../assets/pictures/*.jpg   (heron-at-dawn, first-flow, turtle-return, creekside-evening, 03-dry-creek)
Late October, late afternoon. Low warm gold sun, blue sky, green going to gold. Rich but natural colour, clear readable shapes, real
detail when you walk right up (the player's eye is 0.4 to 1.6 m from things). Not cartoon, not grey photo-scan. Never weird-looking.
Animals: "stylized cuteness with a realistic flair", correct anatomy and proportions, treated with dignity.

## Units and files
- Metres, Y up, real sizes. Origin at the point that touches the ground (animals: under the body's middle, facing -Z).
- Geometry: one numpy .npz per mesh per level of detail, named `<name>_lod0.npz`, `_lod1`, `_lod2`:
    pos float32 (N,3) | nrm float32 (N,3) unit | uv float32 (N,2), origin at the TOP-LEFT of the picture (v grows downward)
    ext uint8 (N,4)  meaning given per job | idx uint32 (M,3) counter-clockwise from outside
  Index and weld the vertices (no triangle soup). Keep vertex counts sensible: they all ship inside one file.
- Pictures: PNG (lossless), sizes given per job. Colour maps are sRGB ALBEDO ONLY: no sunlight, no shadows, no highlights painted in
  (a little crevice darkening is good). Real albedo: leaves about 0.05-0.25 linear, chalk 0.5-0.7, bark 0.08-0.35, never pure black or white.
  Normal maps: tangent space, +X right, +Y UP the picture (OpenGL), stored 0..1.
  Alpha cut-outs: bleed the colour outward under the transparent pixels (at least 16 px) so edges never go black or white.
- `manifest.json` in your folder lists every piece: files, real size, triangle counts, and anything the game needs to know.
- Method for anything sculpted: make a very detailed model first (hundreds of thousands to millions of triangles) and bake it onto a light one.

## The machine (shared by several of us at once!)
- 2 CPU cores, 7 GB memory, NO graphics card. One heavy program at a time each. Start heavy jobs with `nice -n 10`. Stay under ~1.3 GB.
- Blender is the python module: `python3 -c "import bpy"` (5.3.1). Cycles on CPU works: keep samples low (bakes 4-16, previews 32) and sizes small while
  testing. bpy keeps state between scenes: start each script with `bpy.ops.wm.read_factory_settings(use_empty=True)`.
- Also here: numpy, scipy, PIL, cv2, gcc, node 22, Chrome (/usr/bin/google-chrome) with Playwright for python
  (flags: --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist). Heavy loops go in C.
- Scratch work goes in your own /tmp/<job> folder. Only finished pieces and their generator scripts go in this folder.
  Never touch another job's folder, src/, or refs/ (refs is read only: his repos). No git pushes, no publishing, no messages to anyone.
- No downloaded models or photos. Everything is made here, or taken from refs/ (his own work).

## Checking
Look at your own work: render it lit by a low warm sun with a blue sky fill, close up and at 5 m, and LOOK at the pictures. Compare to real
references you know and to his paintings. Fix what looks fake, then look again. At least two rounds. Leave one `sheet.jpg`
(max 1600 px wide) in your folder showing every piece.
In your final message: what is done, what is not, what looks weakest. Short. No file contents.
