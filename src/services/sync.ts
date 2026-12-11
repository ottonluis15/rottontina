import { Capacitor, registerPlugin } from "@capacitor/core";
import { useSyncExternalStore, useEffect } from "react";
import { revokeAllMediaUrls } from "./mediaService";
import { getDatabase } from "../db/database";
import { notifyCollections, subscribeCollections } from "../db/changes";
import {
  contents,
  allowed,
  base64,
  bytes,
  derive,
  envelope,
  openBatch,
  seal,
  tips,
  token,
  uid,
  type Batch,
  type Change,
  type Revision,
  type StoreName,
} from "./syncFormat";

export interface SyncFiles {
  pick(): Promise<{ folder?: string; label?: string }>;
  list(a: { folder: string }): Promise<{ names: string[] }>;
  read(a: { folder: string; name: string }): Promise<{ text: string }>;
  write(a: { folder: string; name: string; text: string }): Promise<void>;
  onClose?(fn: () => Promise<void>): () => void;
}
const android = registerPlugin<SyncFiles>("SyncFiles");
export const nativeFiles = () =>
  window.rottontinaDesktop?.syncFiles ??
  (Capacitor.getPlatform() === "android" ? android : null);
interface Config {
  folder: string;
  label: string;
  device: string;
  salt: string;
  keys: Record<string, CryptoKey>;
}
interface Base {
  hash: string;
  parents: string[];
}
interface Cursor {
  base: Record<string, Base>;
  seen: string[];
  last: string;
}
interface Choice {
  item: string;
  ids: string[];
  winner: string;
}
const stores: StoreName[] = ["entities", "kv", "trash", "media"];
let config: Config | undefined;
let state = {
  label: "",
  message: "Desativada",
  last: "",
  busy: false,
  conflicts: [] as Revision[][],
};
const listeners = new Set<() => void>();
function update(p: Partial<typeof state>) {
  state = { ...state, ...p };
  listeners.forEach((fn) => fn());
}
export const useSyncStatus = () =>
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    () => state,
  );
let queue = Promise.resolve();
function schedule(work: () => Promise<void>) {
  queue = queue.then(async () => {
    update({ busy: true });
    try {
      await work();
    } catch (e) {
      update({
        message: e instanceof Error ? e.message : "Falha ao sincronizar.",
      });
    } finally {
      update({ busy: false });
    }
  });
  return queue;
}
async function fingerprint(v: Change["value"]) {
  return base64(
    new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(contents(v)),
      ),
    ),
  );
}
function stamp(rows: Record<string, any>[][]) {
  return JSON.stringify(rows, (_, v) =>
    v instanceof Blob ? [v.size, v.type] : v,
  );
}
async function readRows() {
  const db = await getDatabase(),
    tx = db.transaction(stores);
  return Promise.all(stores.map((s) => tx.objectStore(s).getAll()));
}
async function synchronize(c: Config, choice?: Choice) {
  const fs = nativeFiles()!,
    db = await getDatabase(),
    folder = c.folder;
  const slot = "cursor:" + folder;
  const prev = ((await db.get("sync", slot)) as Cursor | undefined) ?? {
    base: {},
    seen: [],
    last: "",
  };
  update({ message: "Sincronizando…" });
  const { names } = await fs.list({ folder });
  if (prev.seen.some((n) => !names.includes(n)))
    throw Error("Histórico incompleto. Aguarde o provedor terminar a cópia.");
  const batches: Batch[] = [];
  for (const name of names) {
    const { text } = await fs.read({ folder, name });
    const salt = envelope(text).salt;
    const key = c.keys[salt];
    if (!key)
      throw Error(
        "Outro dispositivo iniciou esta pasta separadamente. Desative e conecte de novo com a mesma senha para unir os históricos.",
      );
    batches.push(await openBatch(text, key, salt, name));
  }
  const remote = tips(batches);
  const rows = await readRows(),
    before = stamp(rows);
  const local = new Map<string, Change>();
  const now = new Date().toISOString();
  for (const [i, group] of rows.entries())
    for (const row of group) {
      const store = stores[i],
        v = { ...row } as Record<string, any>,
        key = v.key ?? v.id;
      if (!allowed(store, key)) continue;
      if (store === "media") {
        v.blob64 = base64(new Uint8Array(await v.blob.arrayBuffer()));
        delete v.blob;
      }
      const date = v.updatedAt ?? v.deletedAt ?? v.createdAt;
      const ch = {
        store,
        key,
        value: v,
        parents: [],
        time: Number.isFinite(Date.parse(date)) ? date : now,
      };
      local.set(token(ch), ch);
    }
  const changes: Change[] = [];
  for (const id of new Set([...local.keys(), ...Object.keys(prev.base)])) {
    const [store, key] = JSON.parse(id);
    const ch = local.get(id) ?? {
      store,
      key,
      value: null,
      time: now,
      parents: [],
    };
    const base = prev.base[id];
    if (choice?.item === id) {
      const live = remote.get(id) ?? [];
      if (
        live
          .map((r) => r.id)
          .sort()
          .join() !== choice.ids.slice().sort().join() ||
        (await fingerprint(ch.value)) !== base?.hash
      )
        throw Error("O item mudou. Sincronize e revise novamente.");
      const picked = live.find((r) => r.id === choice.winner)!;
      changes.push({
        ...ch,
        value: picked.value,
        time: now,
        parents: choice.ids,
      });
      continue;
    }
    if ((await fingerprint(ch.value)) === base?.hash) continue;
    // Repetir uma publicação interrompida não precisa gerar outra versão idêntica.
    if (
      remote
        .get(id)
        ?.some(
          (r) =>
            contents(r.value) === contents(ch.value) &&
            r.device === c.device &&
            r.parents.slice().sort().join() ===
              (base?.parents ?? []).slice().sort().join(),
        )
    )
      continue;
    changes.push({ ...ch, parents: base?.parents ?? [] });
  }
  if (changes.length || !names.length) {
    const batch: Batch = {
      version: 1,
      schemaVersion: 1,
      id: uid(),
      device: c.device,
      time: now,
      changes,
    };
    const name = batch.id + ".rot";
    await fs.write({
      folder,
      name,
      text: await seal(batch, c.keys[c.salt], c.salt),
    });
    names.push(name);
    batches.push(batch);
  }
  const base: Record<string, Base> = {},
    conflicts: Revision[][] = [],
    edits: Revision[] = [];
  for (const [id, live] of tips(batches)) {
    const win = live[0],
      same = live.filter((r) => contents(r.value) === contents(win.value));
    if (same.length !== live.length) conflicts.push(live);
    base[id] = {
      hash: await fingerprint(win.value),
      parents: same.map((r) => r.id),
    };
    if (contents(local.get(id)?.value ?? null) !== contents(win.value))
      edits.push(win);
  }
  // Confere novamente dentro da transação para preservar edições feitas durante a criptografia.
  const tx = db.transaction([...stores, "sync"], "readwrite");
  const current = await Promise.all(
    stores.map((s) => tx.objectStore(s).getAll()),
  );
  if (stamp(current) !== before) {
    await tx.done;
    throw Error("Dados editados durante a sincronização. Tente novamente.");
  }
  for (const e of edits) {
    const store = tx.objectStore(e.store);
    if (e.value === null) await store.delete(e.key);
    else {
      const v = { ...e.value };
      if (e.store === "media") {
        v.blob = new Blob([bytes(v.blob64)], { type: v.mimeType });
        delete v.blob64;
      }
      await store.put(v as never);
    }
  }
  const last = new Date().toISOString();
  await tx.objectStore("sync").put({ base, seen: names, last }, slot);
  await tx.objectStore("sync").put(c, "config");
  await tx.done;
  config = c;
  update({
    label: c.label,
    last,
    message: conflicts.length ? "Há conflitos para revisar." : "Sincronizado",
    conflicts,
  });
  if (edits.some((e) => e.store === "media")) revokeAllMediaUrls();
  if (edits.length) {
    notifyCollections("*");
    window.dispatchEvent(new Event("rottontina-sync-applied"));
  }
}
export const syncNow = (choice?: Choice) =>
  schedule(async () => {
    if (config) await synchronize(config, choice);
  });
export const connectSync = (password: string) =>
  schedule(async () => {
    const fs = nativeFiles();
    if (!fs) throw Error("Use o aplicativo instalado.");
    const picked = await fs.pick();
    if (!picked.folder) return;
    const folder = picked.folder,
      { names } = await fs.list({ folder });
    const salts = new Set<string>();
    for (const name of names)
      salts.add(envelope((await fs.read({ folder, name })).text).salt);
    if (!salts.size)
      salts.add(base64(crypto.getRandomValues(new Uint8Array(16))));
    const keys: Record<string, CryptoKey> = {};
    for (const s of salts) keys[s] = await derive(password, s);
    const salt = Array.from(salts).sort()[0];
    const db = await getDatabase();
    let device = (await db.get("sync", "device")) as string | undefined;
    if (!device) {
      device =
        (Capacitor.getPlatform() === "android" ? "Android-" : "PC-") + uid();
      await db.put("sync", device, "device");
    }
    await synchronize({
      folder,
      label: picked.label ?? folder,
      keys,
      salt,
      device,
    });
  });
export const disconnectSync = () =>
  schedule(async () => {
    await (await getDatabase()).delete("sync", "config");
    config = undefined;
    update({ label: "", last: "", conflicts: [], message: "Desativada" });
  });
export function useFileSync(ready: boolean, reload: () => void) {
  useEffect(() => {
    if (!ready || !nativeFiles()) return;
    void schedule(async () => {
      const db = await getDatabase();
      config = (await db.get("sync", "config")) as Config | undefined;
      if (config) {
        const cursor = (await db.get("sync", "cursor:" + config.folder)) as
          | Cursor
          | undefined;
        update({ label: config.label, last: cursor?.last ?? "" });
        await synchronize(config);
      }
    });
    let timer: ReturnType<typeof setTimeout>;
    const changed = () => {
      clearTimeout(timer);
      if (config) timer = setTimeout(() => syncNow(), 1500);
    };
    const off = subscribeCollections(changed);
    window.addEventListener("rottontina-sync-applied", reload);
    const visible = () => {
      if (config) void syncNow();
    };
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("rottontina-sync-pause", visible);
    const close = window.rottontinaDesktop?.syncFiles?.onClose?.(() =>
      syncNow(),
    );
    return () => {
      window.removeEventListener("rottontina-sync-pause", visible);
      window.removeEventListener("rottontina-sync-applied", reload);
      off();
      close?.();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [ready, reload]);
}
