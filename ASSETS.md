# Assets and licences

Every asset shipped in this public repo, its source and its licence.

| Asset | Files | Source | Licence |
|---|---|---|---|
| Outfit font (400, 500, 600) | fonts/Outfit_*.woff2 | Google Fonts, Outfit by Rodrigo Fuenzalida | SIL Open Font License 1.1 |
| JetBrains Mono font | fonts/JetBrains-Mono_100-800.woff2 | Google Fonts, JetBrains Mono by JetBrains | SIL Open Font License 1.1 |
| App look (tokens, components, icons) | css/tokens.css, css/components.css, js/icons.js | Remy's own design system, made with Claude | Original work, GPL-3.0 with the app |
| Logo mark | img/logo.svg | Remy's own design system, made with Claude | Original work, GPL-3.0 with the app |
| Chess pieces | inline SVG symbols in index.html | Drawn for this app with Claude | Original work, GPL-3.0 with the app |
| three.js r187 (3D board) | vendor/three/ (three.module.min.js bundled from the npm package, plus addon files: controls, loaders, post-processing, Reflector, RoundedBoxGeometry) | three.js authors, npm package three 0.187.0 | MIT (vendor/three/LICENSE) |
| Chess set: pieces and marble board (3D model) | assets/models/chess_set_1k.glb (one of each piece plus the board, textures cut to 1k WebP) | Poly Haven, "Chess Set" by Riley Queen, https://polyhaven.com/a/chess_set | CC0 |
| Studio light map (HDRI) | assets/env/studio_512.hdr (cut to 512 x 256) | Poly Haven, "Studio Small 09", https://polyhaven.com/a/studio_small_09 | CC0 |
| Oak veneer texture | assets/textures/oak_*.webp | Poly Haven, "Oak Veneer 01", https://polyhaven.com/a/oak_veneer_01 | CC0 |
| Walnut veneer texture | assets/textures/walnut_*.webp | Poly Haven, "American Walnut Veneer", https://polyhaven.com/a/american_walnut_veneer | CC0 |
| Neon board, labels, effects, fallback pieces | js/board3d.js, js/board3d_assets.js (drawn in code) | Made for this app with Claude | Original work, GPL-3.0 with the app |
| Stockfish 19 lite | vendor/stockfish/ | Stockfish.js by Nathan Rugg | GPL-3.0 |
| chess.js 0.10.3 | vendor/chess.js | Jeff Hlywa | BSD-2-Clause |

Add a row here before adding any new model, texture, sound or font. Only CC0, public domain, or licences that
allow redistribution in a public repo.
