import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { pipeline, RawImage } from '@huggingface/transformers';

const MODEL_ID = 'onnx-community/face-emotion-detection-ONNX';
const MODEL_REVISION = '905691b2f5f19e65b2dc909b01f0451a2e81d963';
// FER2013 label IDs: angry, disgust, fear, happy, sad, surprise, neutral.
const LABELS = ['angry', 'disgust', 'fear', 'happy', 'sad', 'surprise', 'neutral'];
const BATCH_SIZE = 8;

function parseArgs(args) {
  const options = { csv: undefined, split: 'PrivateTest', output: undefined, limit: undefined };
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--split') options.split = args[++i];
    else if (arg === '--output') options.output = args[++i];
    else if (arg === '--limit') options.limit = Number(args[++i]);
    else if (!options.csv) options.csv = arg;
    else throw new Error(`Unexpected argument: ${arg}`);
  }
  if (!options.csv) throw new Error('Usage: node scripts/evaluate-fer2013.mjs <fer2013.csv> [--split PrivateTest] [--output report.json] [--limit N]');
  if (!['PrivateTest', 'PublicTest', 'Training'].includes(options.split)) {
    throw new Error('--split must be PrivateTest, PublicTest, or Training. Use PrivateTest for the held-out evaluation.');
  }
  if (options.limit !== undefined && (!Number.isInteger(options.limit) || options.limit < 1)) {
    throw new Error('--limit must be a positive integer.');
  }
  return options;
}

async function readExamples(filePath, split, limit) {
  if (filePath.toLowerCase().endsWith('.jsonl')) {
    const lines = (await readFile(filePath, 'utf8')).split(/\r?\n/);
    const examples = [];
    for (let index = 0; index < lines.length; index += 1) {
      if (!lines[index].trim()) continue;
      const row = JSON.parse(lines[index]);
      const label = String(row.label ?? '').toLowerCase();
      if (!LABELS.includes(label) || typeof row.image !== 'string') {
        throw new Error(`Invalid JSONL example at line ${index + 1}.`);
      }
      const bytes = Buffer.from(row.image, 'base64');
      const decoded = await RawImage.read(new Blob([bytes], { type: 'image/jpeg' }));
      examples.push({ label, image: decoded.rgb() });
      if (limit && examples.length >= limit) break;
    }
    if (!examples.length) throw new Error('No examples found in the JSONL manifest.');
    return examples;
  }

  const csv = await readFile(filePath, 'utf8');
  const lines = csv.split(/\r?\n/);
  const examples = [];
  for (let lineNumber = 1; lineNumber < lines.length; lineNumber += 1) {
    const line = lines[lineNumber].trim();
    if (!line) continue;
    const match = /^(\d+),"?([\d\s]+)"?,(Training|PublicTest|PrivateTest)$/.exec(line);
    if (!match) throw new Error(`Could not parse FER2013 CSV row ${lineNumber + 1}. Expected emotion,pixels,Usage.`);
    if (match[3] !== split) continue;
    const labelId = Number(match[1]);
    const values = match[2].trim().split(/\s+/).map(Number);
    if (!Number.isInteger(labelId) || labelId < 0 || labelId >= LABELS.length || values.length !== 48 * 48 || values.some(value => !Number.isInteger(value) || value < 0 || value > 255)) {
      throw new Error(`Invalid label or 48x48 pixel data at CSV row ${lineNumber + 1}.`);
    }
    const rgb = new Uint8Array(48 * 48 * 3);
    for (let pixel = 0; pixel < values.length; pixel += 1) {
      const offset = pixel * 3;
      rgb[offset] = values[pixel];
      rgb[offset + 1] = values[pixel];
      rgb[offset + 2] = values[pixel];
    }
    examples.push({ label: LABELS[labelId], image: new RawImage(rgb, 48, 48, 3) });
    if (limit && examples.length >= limit) break;
  }
  if (!examples.length) throw new Error(`No rows found for split ${split}.`);
  return examples;
}

function normalizePredictionLabel(label) {
  const genericId = /^label_(\d+)$/i.exec(label);
  return genericId ? LABELS[Number(genericId[1])] : label.toLowerCase();
}

function summarize(examples, predictions) {
  const confusion = Object.fromEntries(LABELS.map(label => [label, Object.fromEntries(LABELS.map(other => [other, 0]))]));
  examples.forEach((example, index) => {
    const predicted = normalizePredictionLabel(predictions[index]?.label ?? '');
    if (!Object.hasOwn(confusion[example.label], predicted)) throw new Error(`Unexpected model label: ${predictions[index]?.label}`);
    confusion[example.label][predicted] += 1;
  });

  const classes = LABELS.map(label => {
    const truePositive = confusion[label][label];
    const support = Object.values(confusion[label]).reduce((sum, count) => sum + count, 0);
    const predictedCount = LABELS.reduce((sum, actual) => sum + confusion[actual][label], 0);
    const precision = predictedCount ? truePositive / predictedCount : 0;
    const recall = support ? truePositive / support : 0;
    const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
    return { label, support, precision, recall, f1 };
  });
  const correct = classes.reduce((sum, item) => sum + confusion[item.label][item.label], 0);
  return {
    sampleCount: examples.length,
    accuracy: correct / examples.length,
    macroF1: classes.reduce((sum, item) => sum + item.f1, 0) / classes.length,
    balancedAccuracy: classes.reduce((sum, item) => sum + item.recall, 0) / classes.length,
    perClass: classes,
    confusionMatrix: confusion,
  };
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const csvPath = resolve(options.csv);
  const examples = await readExamples(csvPath, options.split, options.limit);
  const split = csvPath.toLowerCase().endsWith('.jsonl') ? 'FER2013 test mirror' : options.split;
  console.log(`Evaluating ${examples.length} ${split} examples using ${MODEL_ID}@${MODEL_REVISION}`);
  console.log('The model and ONNX Runtime may download on first run.');

  const classifier = await pipeline('image-classification', MODEL_ID, { dtype: 'uint8', revision: MODEL_REVISION });
  const predictions = [];
  for (let start = 0; start < examples.length; start += BATCH_SIZE) {
    const batch = examples.slice(start, start + BATCH_SIZE);
    const output = await classifier(batch.map(example => example.image), { top_k: 1 });
    predictions.push(...output.map(result => result[0]));
    const completed = Math.min(start + batch.length, examples.length);
    console.log(`Processed ${completed}/${examples.length}`);
  }

  const report = {
    model: { id: MODEL_ID, revision: MODEL_REVISION, dtype: 'uint8' },
    dataset: 'FER2013',
    datasetSource: csvPath.toLowerCase().endsWith('.jsonl') ? 'Jeneral/fer-2013 test mirror' : 'Provided FER2013 CSV',
    split,
    preprocessing: csvPath.toLowerCase().endsWith('.jsonl')
      ? 'JPEG images from the FER2013 test mirror decoded to RGB; model processor resizes and normalizes to 224x224'
      : '48x48 grayscale CSV pixels expanded to RGB; model processor resizes and normalizes to 224x224',
    evaluationScope: 'Classifier-only evaluation on pre-cropped FER2013 faces; does not measure MediaPipe face detection, real-photo cropping, or performance outside FER2013.',
    metrics: summarize(examples, predictions),
  };
  const json = `${JSON.stringify(report, null, 2)}\n`;
  if (options.output) {
    const outputPath = resolve(options.output);
    await mkdir(dirname(outputPath), { recursive: true });
    await writeFile(outputPath, json, 'utf8');
    console.log(`Wrote report: ${outputPath}`);
  }
  console.log(json);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
