// config is read at import time, so choose the offline embedder BEFORE loading app modules
process.env.EMBEDDING_PROVIDER = "hash";
process.env.JWT_SECRET ??= "unit-test-secret-unit-test-secret";
process.env.DB_NAME ??= "unit";

import assert from "node:assert/strict";
import { chunkPages } from "../src/services/rag/chunker";
import { similarity } from "../src/services/interviewService";
import { getEmbedder } from "../src/services/rag/embeddings";
import { toList } from "../src/utils/json";

let n = 0;
const t = (name: string, fn: () => void | Promise<void>) =>
  Promise.resolve(fn()).then(
    () => { n++; console.log(`  PASS  ${name}`); },
    (e) => { console.log(`  FAIL  ${name}\n        ${e.message}`); process.exitCode = 1; }
  );

const para = (i: number) =>
  `Sentence number ${i} talks about topic ${i % 7} in some detail so that it has a reasonable length for chunking tests.`;
const longText = Array.from({ length: 80 }, (_, i) => para(i)).join(" ");

(async () => {
  console.log("== chunker");
  await t("splits long text into multiple chunks within the size limit", () => {
    const chunks = chunkPages([{ page: 1, text: longText }], { chunkSize: 500, chunkOverlap: 100 });
    assert.ok(chunks.length > 5);
    for (const c of chunks) assert.ok(c.text.length <= 500 + 20, `chunk too long: ${c.text.length}`);
  });
  await t("consecutive chunks overlap", () => {
    const chunks = chunkPages([{ page: 1, text: longText }], { chunkSize: 500, chunkOverlap: 120 });
    let overlaps = 0;
    for (let i = 1; i < chunks.length; i++) {
      const lastSentence = chunks[i - 1].text.split(/(?<=\.)\s/).pop()!;
      if (chunks[i].text.startsWith(lastSentence.slice(0, 30))) overlaps++;
    }
    assert.ok(overlaps >= chunks.length - 2, `only ${overlaps}/${chunks.length - 1} overlapped`);
  });
  await t("nothing is lost: every sentence appears in some chunk", () => {
    const chunks = chunkPages([{ page: 1, text: longText }], { chunkSize: 500, chunkOverlap: 100 });
    const joined = chunks.map((c) => c.text).join(" ");
    for (let i = 0; i < 80; i++) assert.ok(joined.includes(`Sentence number ${i} talks`), `missing sentence ${i}`);
  });
  await t("chunks never span pages and keep page numbers", () => {
    const chunks = chunkPages(
      [{ page: 1, text: longText.slice(0, 1500) }, { page: 2, text: longText.slice(1500, 3000) }],
      { chunkSize: 600, chunkOverlap: 100 }
    );
    assert.deepEqual([...new Set(chunks.map((c) => c.page))], [1, 2]);
    assert.deepEqual(chunks.map((c) => c.chunkIndex), chunks.map((_, i) => i));
  });
  await t("page-less documents get null page", () => {
    const chunks = chunkPages([{ page: null, text: longText }], { chunkSize: 500, chunkOverlap: 50 });
    assert.ok(chunks.every((c) => c.page === null));
  });
  await t("a single huge unpunctuated token run is hard-split", () => {
    const chunks = chunkPages([{ page: 1, text: "word ".repeat(1000) }], { chunkSize: 300, chunkOverlap: 30 });
    assert.ok(chunks.length > 5 && chunks.every((c) => c.text.length <= 320));
  });
  await t("short document -> one chunk; empty page -> none", () => {
    assert.equal(chunkPages([{ page: 1, text: "Just one short sentence." }], { chunkSize: 500, chunkOverlap: 50 }).length, 1);
    assert.equal(chunkPages([{ page: 1, text: "   " }], { chunkSize: 500, chunkOverlap: 50 }).length, 0);
  });
  await t("rejects absurd chunk size", () => assert.throws(() => chunkPages([], { chunkSize: 10, chunkOverlap: 0 })));

  console.log("== helpers");
  await t("similarity: identical ~1, unrelated ~0", () => {
    assert.ok(similarity("Explain database indexing strategies", "Explain database indexing strategies") > 0.99);
    assert.ok(similarity("Explain database indexing strategies", "Describe websocket scaling approach") < 0.1);
  });
  await t("toList trims, de-duplicates, accepts arrays", () => {
    assert.deepEqual(toList("a, b ;a\nc"), ["a", "b", "c"]);
    assert.deepEqual(toList([" x ", "X", "y"]), ["x", "y"]);
  });

  console.log("== hash embedder (offline provider)");
  await t("deterministic, normalised, 384-d, related > unrelated", async () => {
    const e = getEmbedder();
    const [a, a2, b, c] = await e.embed([
      "L2 regularization penalises large weights",
      "L2 regularization penalises large weights",
      "weight penalty regularization L2 loss",
      "the quarterly marketing budget for sneakers",
    ]);
    assert.equal(a.length, 384);
    assert.deepEqual(a, a2);
    assert.ok(Math.abs(a.reduce((s, v) => s + v * v, 0) - 1) < 1e-6);
    const dot = (x: number[], y: number[]) => x.reduce((s, v, i) => s + v * y[i], 0);
    assert.ok(dot(a, b) > dot(a, c) + 0.1);
  });

  console.log(`\n${n} unit tests passed`);
})();
