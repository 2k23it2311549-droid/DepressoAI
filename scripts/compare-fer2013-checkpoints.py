"""Compare an unmodified ViT and a fine-tuned checkpoint on FER2013 test data."""

import argparse
import json
import pickle
import pickletools
import random
from collections import defaultdict
from io import BytesIO
from pathlib import Path

import torch
from PIL import Image
from torch.utils.data import DataLoader, Dataset
from transformers import AutoImageProcessor, AutoModelForImageClassification


LABELS = ["angry", "disgust", "fear", "happy", "sad", "surprise", "neutral"]
SAFE_PICKLE_OPCODES = {
    "APPENDS", "BINBYTES", "BINGET", "BINPUT", "BINUNICODE", "EMPTY_DICT",
    "EMPTY_LIST", "LONG_BINPUT", "MARK", "PROTO", "SETITEMS", "STOP",
}
BASE_MODEL = "abhilash88/face-emotion-detection"


def load_records(path):
    payload = path.read_bytes()
    opcodes = {opcode.name for opcode, _, _ in pickletools.genops(payload)}
    unexpected = opcodes - SAFE_PICKLE_OPCODES
    if unexpected:
        raise ValueError(f"Refusing non-primitive pickle opcodes: {sorted(unexpected)}")
    records = pickle.loads(payload)
    if not isinstance(records, list) or not records:
        raise ValueError("Expected a non-empty list of FER2013 records")
    for index, record in enumerate(records):
        if not isinstance(record, dict) or set(record) != {"img_bytes", "labels"}:
            raise ValueError(f"Unexpected record shape at index {index}")
        if not isinstance(record["img_bytes"], bytes) or record["labels"] not in LABELS:
            raise ValueError(f"Invalid image or label at index {index}")
    return records


def stratified_sample(records, limit_per_class, seed):
    by_label = defaultdict(list)
    for index, row in enumerate(records):
        by_label[row["labels"]].append(index)
    rng = random.Random(seed)
    indices = []
    for label in LABELS:
        group = by_label[label]
        rng.shuffle(group)
        indices.extend(group[:limit_per_class])
    return indices


class FerDataset(Dataset):
    def __init__(self, records, indices, processor):
        self.records, self.indices, self.processor = records, indices, processor

    def __len__(self):
        return len(self.indices)

    def __getitem__(self, position):
        record = self.records[self.indices[position]]
        image = Image.open(BytesIO(record["img_bytes"])).convert("RGB")
        pixels = self.processor(images=image, return_tensors="pt")["pixel_values"][0]
        return pixels, LABELS.index(record["labels"])


def score(model, loader, device):
    model.eval()
    confusion = torch.zeros((len(LABELS), len(LABELS)), dtype=torch.long)
    with torch.inference_mode():
        for pixels, labels in loader:
            predicted = model(pixel_values=pixels.to(device)).logits.argmax(-1).cpu()
            for actual, guess in zip(labels, predicted):
                confusion[actual, guess] += 1
    tp = confusion.diag().float()
    support = confusion.sum(1).float()
    predicted = confusion.sum(0).float()
    precision = tp / predicted.clamp_min(1)
    recall = tp / support.clamp_min(1)
    f1 = 2 * precision * recall / (precision + recall).clamp_min(1e-12)
    return {
        "sampleCount": int(support.sum().item()),
        "accuracy": (tp.sum() / support.sum()).item(),
        "macroF1": f1.mean().item(),
        "balancedAccuracy": recall.mean().item(),
        "perClass": {
            label: {"support": int(support[i]), "precision": precision[i].item(), "recall": recall[i].item(), "f1": f1[i].item()}
            for i, label in enumerate(LABELS)
        },
        "confusionMatrix": {LABELS[i]: {LABELS[j]: int(confusion[i, j]) for j in range(len(LABELS))} for i in range(len(LABELS))},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("test_pickle", type=Path)
    parser.add_argument("checkpoint", type=Path)
    parser.add_argument("--limit-per-class", type=int, default=100)
    parser.add_argument("--batch-size", type=int, default=16)
    parser.add_argument("--seed", type=int, default=2026)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    torch.set_num_threads(min(4, torch.get_num_threads()))
    records = load_records(args.test_pickle)
    indices = stratified_sample(records, args.limit_per_class, args.seed)
    processor = AutoImageProcessor.from_pretrained(BASE_MODEL)
    loader = DataLoader(FerDataset(records, indices, processor), batch_size=args.batch_size, shuffle=False, num_workers=0)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    results = {}
    for name, checkpoint in (("baseline", BASE_MODEL), ("candidate", str(args.checkpoint))):
        model = AutoModelForImageClassification.from_pretrained(checkpoint).to(device)
        results[name] = score(model, loader, device)
        print(f"{name}: {json.dumps({key: results[name][key] for key in ('sampleCount', 'accuracy', 'macroF1', 'balancedAccuracy')})}", flush=True)
        del model
    report = {
        "dataset": "FER2013 test mirror (stratified sample)",
        "baselineModel": BASE_MODEL,
        "candidateCheckpoint": args.checkpoint.name,
        "perClassSampleLimit": args.limit_per_class,
        "metrics": results,
        "deltaCandidateMinusBaseline": {
            key: results["candidate"][key] - results["baseline"][key]
            for key in ("accuracy", "macroF1", "balancedAccuracy")
        },
        "note": "This stratified sample is for a bounded local comparison; use the complete held-out test split for a promotion decision.",
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote comparison report: {args.output}")


if __name__ == "__main__":
    main()
