import { test, expect } from "vitest";
import {
  base64,
  derive,
  seal,
  openBatch,
  tips,
  contents,
  type Batch,
} from "../../src/services/syncFormat";
function batch(
  id: string,
  parents: string[],
  value: string | null,
  day: number,
): Batch {
  return {
    version: 1,
    schemaVersion: 1,
    id,
    device: id,
    time: "2026-12-01T00:00:00Z",
    changes: [
      {
        store: "kv",
        key: "meta",
        value: value === null ? null : { key: "meta", value },
        parents,
        time: new Date(Date.UTC(2026, 11, day)).toISOString(),
      },
    ],
  };
}
test("criptografia autenticada abre só com a chave correta e rejeita adulteração", async () => {
  const salt = base64(crypto.getRandomValues(new Uint8Array(16)));
  const key = await derive("teste longo A", salt),
    wrong = await derive("teste longo B", salt);
  const b = batch("pc", [], "conteúdo privado", 1);
  const a = await seal(b, key, salt),
    other = await seal(b, key, salt);
  expect(a).not.toContain("privado");
  expect(a).not.toEqual(other);
  expect(await openBatch(a, key, salt, "pc.rot")).toEqual(b);
  await expect(openBatch(a, wrong, salt, "pc.rot")).rejects.toThrow();
  const e = JSON.parse(a);
  e.data = (e.data[0] === "A" ? "B" : "A") + e.data.slice(1);
  await expect(
    openBatch(JSON.stringify(e), key, salt, "pc.rot"),
  ).rejects.toThrow();
});
test("dois descendentes concorrentes entram em revisão, inclusive exclusão; decisão converge", () => {
  const a = batch("a", [], "inicial", 1),
    b = batch("b", ["a"], "edição", 2),
    c = batch("c", ["a"], null, 3);
  const heads = (files: Batch[]) =>
    Array.from(tips(files).values())[0].map((x) => x.id);
  expect(heads([c, b, a])).toEqual(["c", "b"]);
  expect(heads([b, c, a, batch("d", ["b", "c"], "edição", 4)])).toEqual(["d"]);
  expect(() => tips([b])).toThrow();
  expect(contents({ key: "x", updatedAt: "a", value: 1 })).toBe(
    contents({ updatedAt: "b", value: 1, key: "x" }),
  );
});
