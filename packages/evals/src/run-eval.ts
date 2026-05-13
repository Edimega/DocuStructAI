import { readFile } from "node:fs/promises";
import { scoreRecord, type GroundTruthRecord } from "@docustruct/core";

const datasetPath = "datasets/ground-truth.json";

const raw = await readFile(datasetPath, "utf8");
const records = JSON.parse(raw) as GroundTruthRecord[];
const scores = records.map(scoreRecord);
const summary = scores.reduce(
  (acc, score) => {
    acc.fields += score.fieldCount;
    acc.exact += score.exact;
    acc.missing += score.missing;
    acc.invented += score.invented;
    return acc;
  },
  { fields: 0, exact: 0, missing: 0, invented: 0 }
);

const accuracy = summary.fields === 0 ? 0 : summary.exact / summary.fields;
console.log(
  JSON.stringify(
    {
      records: records.length,
      fields: summary.fields,
      exact: summary.exact,
      missing: summary.missing,
      invented: summary.invented,
      accuracy
    },
    null,
    2
  )
);
