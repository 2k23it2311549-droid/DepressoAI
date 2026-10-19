"""Class-weighted fine-tuning of the existing FER2013 ViT classifier.

The public FER2013 mirror is a pickle file. This script checks its opcode
allow-list before unpickling and accepts only its expected primitive records.
Keep downloaded data and checkpoints outside the repository.
"""

import argparse
import json
import pickle
import pickletools
import random
from collections import Counter, defaultdict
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
MODEL_ID = "abhilash88/face-emotion-detection"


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


class FerDataset(Dataset):
    def __init__(self, records, indices, processor):
        self.records = records
        self.indices = indices
        self.processor = processor

    def __len__(self):
        return len(self.indices)

    def __getitem__(self, position):
        record = self.records[self.indices[position]]
        image = Image.open(BytesIO(record["img_bytes"])).convert("RGB")
        pixels = self.processor(images=image, return_tensors="pt")["pixel_values"][0]
        return pixels, LABELS.index(record["labels"])


def split_indices(records, seed, validation_fraction):
    by_label = defaultdict(list)
    for index, row in enumerate(records):
        by_label[row["labels"]].append(index)
    rng = random.Random(seed)
    train, validation = [], []
    for label in LABELS:
        indices = by_label[label]
        rng.shuffle(indices)
        size = max(1, round(len(indices) * validation_fraction))
        validation.extend(indices[:size])
        train.extend(indices[size:])
    rng.shuffle(train)
    rng.shuffle(validation)
    return train, validation


def stratified_cap(indices, records, limit):
    if not limit or len(indices) <= limit:
        return indices
    groups = defaultdict(list)
    for index in indices:
        groups[records[index]["labels"]].append(index)
    quota = max(1, limit // len(LABELS))
    selected = [index for label in LABELS for index in groups[label][:quota]]
    selected_set = set(selected)
    selected.extend(index for index in indices if index not in selected_set and len(selected) < limit)
    return selected[:limit]


def evaluate(model, loader, device):
    model.eval()
    confusion = torch.zeros((len(LABELS), len(LABELS)), dtype=torch.long)
    with torch.inference_mode():
        for pixels, labels in loader:
            output = model(pixel_values=pixels.to(device)).logits.argmax(-1).cpu()
            for actual, predicted in zip(labels, output):
                confusion[actual, predicted] += 1
    true_positive = confusion.diag().float()
    support = confusion.sum(1).float()
    predicted = confusion.sum(0).float()
    recall = true_positive / support.clamp_min(1)
    precision = true_positive / predicted.clamp_min(1)
    f1 = 2 * precision * recall / (precision + recall).clamp_min(1e-12)
    return {
        "accuracy": (true_positive.sum() / support.sum()).item(),
        "macroF1": f1.mean().item(),
        "balancedAccuracy": recall.mean().item(),
        "perClass": {
            label: {"precision": precision[i].item(), "recall": recall[i].item(), "f1": f1[i].item(), "support": int(support[i].item())}
            for i, label in enumerate(LABELS)
        },
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("train_pickle", type=Path)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--epochs", type=int, default=3)
    parser.add_argument("--batch-size", type=int, default=8)
    parser.add_argument("--learning-rate", type=float, default=2e-5)
    parser.add_argument("--validation-fraction", type=float, default=0.1)
    parser.add_argument("--seed", type=int, default=2026)
    parser.add_argument("--workers", type=int, default=0)
    parser.add_argument("--max-train-examples", type=int)
    parser.add_argument("--max-validation-examples", type=int)
    parser.add_argument("--full-finetune", action="store_true", help="Update the full ViT; much slower without a GPU")
    args = parser.parse_args()
    if args.epochs < 1 or args.batch_size < 1:
        parser.error("--epochs and --batch-size must be positive")

    torch.set_num_threads(min(4, torch.get_num_threads()))
    torch.manual_seed(args.seed)
    records = load_records(args.train_pickle)
    train_indices, validation_indices = split_indices(records, args.seed, args.validation_fraction)
    # The split indices are already shuffled. Keep their natural class skew so
    # the computed class weights remain meaningful when a CPU run is capped.
    if args.max_train_examples:
        train_indices = train_indices[:args.max_train_examples]
    validation_indices = stratified_cap(validation_indices, records, args.max_validation_examples)
    counts = Counter(records[i]["labels"] for i in train_indices)
    class_weights = torch.tensor([
        len(train_indices) / (len(LABELS) * max(1, counts[label])) for label in LABELS
    ], dtype=torch.float32)
    print(f"Loaded {len(records)} training-split records; train={len(train_indices)}, validation={len(validation_indices)}")
    print("Training class counts:", json.dumps(dict(counts), sort_keys=True))

    processor = AutoImageProcessor.from_pretrained(MODEL_ID)
    model = AutoModelForImageClassification.from_pretrained(MODEL_ID)
    model.config.id2label = dict(enumerate(LABELS))
    model.config.label2id = {label: i for i, label in enumerate(LABELS)}
    if not args.full_finetune:
        for name, parameter in model.named_parameters():
            parameter.requires_grad = name.startswith("classifier.")
        print("Frozen ViT feature extractor; training the class-weighted classifier head")
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model.to(device)
    mode = "full ViT fine-tuning" if args.full_finetune else "frozen ViT head tuning"
    print(f"Training on {device}; {mode}, class-weighted cross entropy")
    train_loader = DataLoader(FerDataset(records, train_indices, processor), batch_size=args.batch_size, shuffle=True, num_workers=args.workers)
    validation_loader = DataLoader(FerDataset(records, validation_indices, processor), batch_size=args.batch_size, shuffle=False, num_workers=args.workers)
    optimizer = torch.optim.AdamW((p for p in model.parameters() if p.requires_grad), lr=args.learning_rate, weight_decay=0.01)
    criterion = torch.nn.CrossEntropyLoss(weight=class_weights.to(device))
    if not args.full_finetune:
        model.base_model.eval()
    baseline_validation = evaluate(model, validation_loader, device)
    print("Baseline validation:", json.dumps(baseline_validation), flush=True)
    best_f1 = -1
    args.output.mkdir(parents=True, exist_ok=True)
    history = []
    for epoch in range(args.epochs):
        model.train()
        if not args.full_finetune:
            model.base_model.eval()
        total_loss = 0.0
        for step, (pixels, labels) in enumerate(train_loader, 1):
            optimizer.zero_grad(set_to_none=True)
            logits = model(pixel_values=pixels.to(device)).logits
            loss = criterion(logits, labels.to(device))
            loss.backward()
            optimizer.step()
            total_loss += loss.item()
            if step % 10 == 0:
                print(f"epoch={epoch + 1}/{args.epochs} step={step}/{len(train_loader)} loss={total_loss / step:.4f}", flush=True)
        metrics = evaluate(model, validation_loader, device)
        row = {"epoch": epoch + 1, "meanTrainLoss": total_loss / max(1, len(train_loader)), "validation": metrics}
        history.append(row)
        print(json.dumps(row), flush=True)
        if metrics["macroF1"] > best_f1:
            best_f1 = metrics["macroF1"]
            model.save_pretrained(args.output, safe_serialization=True)
            processor.save_pretrained(args.output)
            (args.output / "training-metrics.json").write_text(json.dumps({
                "model": MODEL_ID,
                "seed": args.seed,
                "epochsRequested": args.epochs,
                "batchSize": args.batch_size,
                "trainingSampleCount": len(train_indices),
                "validationSampleCount": len(validation_indices),
                "trainingClassCounts": dict(counts),
                "fullFinetune": args.full_finetune,
                "device": str(device),
                "classWeights": class_weights.tolist(),
                "baselineValidation": baseline_validation,
                "history": history,
            }, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
