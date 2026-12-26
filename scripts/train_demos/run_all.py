"""Run all 6 vlm-explainer PyTorch training demos, verify NumPy parity, and write MANIFEST.json."""

from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import torch

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from common import OUT_DIR
import train_ch1_vit_relation
import train_ch2_clip_siglip
import train_ch3_tiny_vlm
import train_ch4_diffusion_vae
import train_ch5_dit_flow
import train_ch6_unified


def main() -> None:
    modules = [
        train_ch1_vit_relation,
        train_ch2_clip_siglip,
        train_ch3_tiny_vlm,
        train_ch4_diffusion_vae,
        train_ch5_dit_flow,
        train_ch6_unified,
    ]
    results = []
    total_bytes = 0
    for mod in modules:
        summary = mod.run()
        assert summary["rawMaxAbsDiff"] < 3e-5, f"{summary['file']} rawMaxAbsDiff={summary['rawMaxAbsDiff']}"
        assert summary["jsonMaxAbsDiff"] < 2e-3, f"{summary['file']} jsonMaxAbsDiff={summary['jsonMaxAbsDiff']}"
        assert summary["sizeKB"] <= 95.0, f"{summary['file']} sizeKB={summary['sizeKB']} > 95"
        total_bytes += summary["sizeBytes"]
        results.append(summary)
        print(f"OK {summary['file']} ({summary['sizeKB']} KB) | rawDiff={summary['rawMaxAbsDiff']:.2e} | metrics={summary['metrics']}")

    manifest = {
        "schemaVersion": 1,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "seed": 42,
        "runtime": {
            "python": sys.version.split()[0],
            "torch": torch.__version__,
            "numpy": np.__version__,
        },
        "totalBytes": total_bytes,
        "totalKB": round(total_bytes / 1024, 2),
        "allPassed": True,
        "files": results,
    }
    (OUT_DIR / "MANIFEST.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"ALL PASSED! Total size: {manifest['totalKB']} KB")


if __name__ == "__main__":
    main()
