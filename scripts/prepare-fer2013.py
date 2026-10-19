"""Convert a Jeneral/fer-2013 pickle split into a JSONL image manifest.

This script deliberately accepts only the primitive-only pickle opcode format
used by that public dataset mirror. Do not remove the opcode allow-list or use
this converter for arbitrary pickle files.
"""

import argparse
import base64
import json
import pickle
import pickletools
from pathlib import Path


SAFE_PICKLE_OPCODES = {
    "APPENDS", "BINBYTES", "BINGET", "BINPUT", "BINUNICODE", "EMPTY_DICT",
    "EMPTY_LIST", "LONG_BINPUT", "MARK", "PROTO", "SETITEMS", "STOP",
}
LABELS = {"angry", "disgust", "fear", "happy", "neutral", "sad", "surprise"}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pickle_path", type=Path, help="Downloaded train.pt or test.pt from Jeneral/fer-2013")
    parser.add_argument("--output", type=Path, required=True, help="Output JSONL manifest path")
    args = parser.parse_args()

    payload = args.pickle_path.read_bytes()
    opcodes = {opcode.name for opcode, _, _ in pickletools.genops(payload)}
    unexpected = opcodes - SAFE_PICKLE_OPCODES
    if unexpected:
        raise ValueError(f"Refusing pickle containing non-primitive opcodes: {sorted(unexpected)}")

    records = pickle.loads(payload)
    if not isinstance(records, list) or not records:
        raise ValueError("Expected a non-empty list of FER2013 records.")

    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("w", encoding="utf-8", newline="\n") as manifest:
        for index, record in enumerate(records):
            if not isinstance(record, dict) or set(record) != {"img_bytes", "labels"}:
                raise ValueError(f"Unexpected record shape at index {index}.")
            image = record["img_bytes"]
            label = record["labels"]
            if not isinstance(image, bytes) or label not in LABELS:
                raise ValueError(f"Invalid image or label at index {index}.")
            manifest.write(json.dumps({"label": label, "image": base64.b64encode(image).decode("ascii")}) + "\n")

    print(f"Prepared {len(records)} examples at {args.output}")


if __name__ == "__main__":
    main()
