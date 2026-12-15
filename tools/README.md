# Asset tools

Scripts used to build the files in assets/. They run on a developer machine, not in the app.

- slim_staunton.mjs: Poly Haven chess set (2k glTF) to assets/models/chess_set_1k.glb (one of each piece plus the board, 1k WebP).
- slim_modern.mjs: Khronos "A Beautiful Game" GLB to assets/models/modern_set_1k.glb (one of each piece plus the board, simplified, quantized, meshopt, 1k WebP).
  Needs: npm i @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions sharp meshoptimizer
- make_thumbs.py: renders the picture tiles in assets/thumbs from the running app (python -m http.server 8765 in the repo, then python make_thumbs.py).
  Reads the catalog from a JSON dump of js/board_styles.js (see the script). Needs: playwright, pillow.
- Scenes: each Poly Haven HDRI (2k .hdr) becomes NAME_light.hdr (512 x 256, for lighting) and NAME_back.jpg (2048 x 1024, ACES tone mapped, for the background), made with OpenCV.
