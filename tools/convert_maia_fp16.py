# Converts the Maia-3 5M ONNX file (fp32, from the npm package maia3-js) to half precision for a smaller download.
# Usage: python3 tools/convert_maia_fp16.py path/to/maia3_5m.onnx vendor/maia3/maia3_5m_fp16.onnx
import sys, onnx
from onnxruntime.transformers.float16 import convert_float_to_float16
m = onnx.load(sys.argv[1])
onnx.save(convert_float_to_float16(m, keep_io_types=True), sys.argv[2])
