/* Validates content/ — run with `npm run validate`. Exits 1 on any error. */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

const root = join(import.meta.dirname, "..", "content");
const read = (f: string) => JSON.parse(readFileSync(join(root, f), "utf8"));

const topics = read("topics.json") as { id: string }[];
const facts = read("facts.json") as { id: string }[];
const signs = read("signs.json") as { code: string }[];
const signImages = new Set(read("sign-images.json") as string[]);
const topicIds = new Set(topics.map((t) => t.id));
const factIds = new Set(facts.map((f) => f.id));
const signCodes = new Set(signs.map((s) => s.code));

const Fact = z.object({
  id: z.string().min(1),
  text: z.string().min(5),
  value: z.string().min(1),
  source: z.string().min(3),
  checked: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().optional(),
});

const Sign = z.object({
  code: z.string().regex(/^[PRS]-\d+[a-z]?$/),
  category: z.enum(["warning", "priority", "prohibition", "obligation", "information", "end"]),
  name: z.string().min(2).max(48),
  ru: z.string().min(2),
  meaning: z.string().min(5),
  source: z.string().min(3),
});

const Question = z.object({
  id: z.string().regex(/^[a-z]{3}-\d{3}$/),
  topic: z.string().refine((t) => topicIds.has(t), "unknown topic"),
  status: z.enum(["draft", "verified"]),
  q: z.string().min(10).max(160),
  options: z.tuple([z.string().min(1).max(48), z.string().min(1).max(48), z.string().min(1).max(48)]),
  answer: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  explain: z.string().min(10),
  ru: z.string().min(5),
  source: z.string().min(3),
  facts: z.array(z.string()).optional(),
  fixedOrder: z.boolean().optional(),
  image: z
    .union([
      z.object({ type: z.literal("sign"), code: z.string() }),
      z.object({ type: z.literal("scene"), id: z.string() }),
    ])
    .optional(),
});

const errors: string[] = [];
const err = (where: string, msg: string) => errors.push(`${where}: ${msg}`);

for (const f of facts) {
  const r = Fact.safeParse(f);
  if (!r.success) err(`fact ${f.id}`, r.error.issues.map((i) => i.message).join("; "));
}
if (factIds.size !== facts.length) err("facts.json", "duplicate fact ids");

for (const s of signs) {
  const r = Sign.safeParse(s);
  if (!r.success) err(`sign ${s.code}`, r.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; "));
  if (!signImages.has(s.code)) err(`sign ${s.code}`, "no official image in public/signs");
}
if (signCodes.size !== signs.length) err("signs.json", "duplicate sign codes");

const ids = new Set<string>();
let count = 0;
for (const file of readdirSync(join(root, "questions")).filter((f) => f.endsWith(".json"))) {
  const list = read(join("questions", file)) as Record<string, unknown>[];
  for (const q of list) {
    count++;
    const where = `${file} ${String(q.id)}`;
    const r = Question.safeParse(q);
    if (!r.success) {
      err(where, r.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; "));
      continue;
    }
    const v = r.data;
    if (ids.has(v.id)) err(where, "duplicate id");
    ids.add(v.id);
    if (new Set(v.options.map((o) => o.toLowerCase())).size !== 3) err(where, "options are not distinct");
    for (const f of v.facts ?? []) if (!factIds.has(f)) err(where, `unknown fact ${f}`);
    if (v.image?.type === "sign" && !signImages.has(v.image.code)) err(where, `no image for sign ${v.image.code}`);
    if (!/[а-яё]/i.test(v.ru)) err(where, "ru hint has no Cyrillic text");
  }
}

if (errors.length) {
  console.error(`✗ ${errors.length} content error(s):\n` + errors.map((e) => "  - " + e).join("\n"));
  process.exit(1);
}
console.log(`✓ content ok: ${count} questions, ${facts.length} facts, ${signs.length} signs, ${signImages.size} sign images`);
