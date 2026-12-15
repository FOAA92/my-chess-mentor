# Maia-3 5M (half precision)

- Model: Maia-3 5M by the University of Toronto Computational Social Science Lab (CSSLab), https://github.com/CSSLab/maia3
  and https://huggingface.co/UofTCSSLab/Maia3-5M. Paper: Chessformer: A Unified Architecture for Chess Modeling (ICLR 2026).
- Licence: AGPL-3.0 (LICENSE in this folder). This app is open source (GPL-3.0, compatible through section 13); its full
  source, including this file, is public at https://github.com/FOAA92/my-chess-mentor.
- Source file: maia3_5m.onnx (fp32, 22,550,022 bytes, sha256 f7bd01b3e41dceb5e93eb9f4c61e9c4db8b35411effd1d8c984b006cd74bb804)
  from the npm package maia3-js 0.2.0 (MIT, Cem Unuvar), an ONNX export of the official checkpoint with 8 positions of history.
- This file: maia3_5m_fp16.onnx (12,224,112 bytes, sha256 41105a97b7e7760474b1be20b5dc536f5a89e60b8d61cd3f4b7649b95ad44b2a),
  converted with tools/convert_maia_fp16.py (onnxruntime.transformers float16, inputs and outputs kept in float32).
- Check on 345 positions from real games at rating 1100: same top move as the fp32 file in 99.42% of positions, largest
  difference in any move probability 0.27 points. Board encoding in js/maia.js matches maia3-js on 1,708 positions.
