// Cada revisão aponta para as versões do mesmo item que o dispositivo já conhecia.
export type StoreName = "entities" | "kv" | "trash" | "media";
export interface Change {
  store: StoreName;
  key: string;
  value: Record<string, any> | null;
  parents: string[];
  time: string;
}
export interface Batch {
  version: 1;
  schemaVersion: 1;
  id: string;
  device: string;
  time: string;
  changes: Change[];
}
export interface Revision extends Change {
  id: string;
  device: string;
}
export const token = (c: Pick<Change, "store" | "key">) =>
  JSON.stringify([c.store, c.key]);
// Datas técnicas e ordem das propriedades não representam edições de conteúdo.
export function contents(r: Record<string, any> | null) {
  if (!r) return "null";
  const value = { ...r };
  delete value.updatedAt;
  delete value.createdAt;
  if (value.data && typeof value.data === "object") {
    value.data = { ...value.data };
    delete value.data.updatedAt;
    delete value.data.createdAt;
  }
  return JSON.stringify(value, (_, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, v[k]]),
        )
      : v,
  );
}
export const uid = () => crypto.randomUUID();
export function base64(bytes: Uint8Array) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 16384)
    binary += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(binary);
}
export const bytes = (s: string) =>
  Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export async function derive(password: string, salt: string) {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: bytes(salt), iterations: 600000 },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function seal(batch: Batch, key: CryptoKey, salt: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(JSON.stringify(batch)),
  );
  return JSON.stringify({
    v: 1,
    salt,
    iv: base64(iv),
    data: base64(new Uint8Array(data)),
  });
}
export function envelope(text: string) {
  const e = JSON.parse(text);
  if (
    e.v !== 1 ||
    typeof e.salt !== "string" ||
    bytes(e.salt).length !== 16 ||
    bytes(e.iv).length !== 12 ||
    typeof e.data !== "string"
  )
    throw Error("Arquivo de sincronização inválido ou incompatível.");
  return e as { salt: string; iv: string; data: string };
}
export function allowed(store: StoreName, key: string) {
  return (
    ["entities", "kv", "media", "trash"].includes(store) &&
    !!key &&
    !(
      store === "kv" &&
      /^(security_|exchange_|chaos_control_config|backup_reminder)/.test(key)
    )
  );
}
export async function openBatch(
  text: string,
  key: CryptoKey,
  salt: string,
  name: string,
): Promise<Batch> {
  const e = envelope(text);
  if (e.salt !== salt)
    throw Error("A pasta contém conjuntos de sincronização diferentes.");
  let plain;
  try {
    plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: bytes(e.iv) },
      key,
      bytes(e.data),
    );
  } catch {
    throw Error("Senha incorreta ou arquivo corrompido.");
  }
  const b = JSON.parse(new TextDecoder().decode(plain)) as Batch;
  if (
    b.version !== 1 ||
    b.schemaVersion !== 1 ||
    b.id + ".rot" !== name ||
    !Array.isArray(b.changes) ||
    typeof b.device !== "string"
  )
    throw Error("Formato de alterações inválido.");
  const keys = new Set<string>();
  for (const c of b.changes) {
    if (
      !allowed(c.store, c.key) ||
      keys.has(token(c)) ||
      !Array.isArray(c.parents) ||
      !Number.isFinite(Date.parse(c.time)) ||
      (c.value !== null &&
        c.value[c.store === "entities" || c.store === "kv" ? "key" : "id"] !==
          c.key)
    )
      throw Error("Item de sincronização inválido.");
    keys.add(token(c));
  }
  return b;
}
export function tips(batches: Batch[]) {
  const grouped = new Map<string, Revision[]>();
  for (const b of batches)
    for (const change of b.changes) {
      const k = token(change);
      const rows = grouped.get(k) ?? [];
      rows.push({ ...change, id: b.id, device: b.device });
      grouped.set(k, rows);
    }
  for (const [k, rows] of grouped) {
    const ids = new Set(rows.map((r) => r.id)),
      parents = new Set(rows.flatMap((r) => r.parents));
    if ([...parents].some((p) => !ids.has(p)))
      throw Error("Aguardando arquivos anteriores do outro dispositivo.");
    const candidates = rows
      .filter((r) => !parents.has(r.id))
      .sort(
        (a, b) =>
          Date.parse(b.time) - Date.parse(a.time) || b.id.localeCompare(a.id),
      );
    if (!candidates.length) throw Error("Histórico de alterações inválido.");
    grouped.set(k, candidates);
  }
  return grouped;
}
