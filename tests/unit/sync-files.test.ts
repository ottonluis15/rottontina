import { test, expect } from "vitest";
import {
  mkdtemp,
  mkdir,
  readFile,
  writeFile,
  readdir,
  rm,
  realpath,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { registerSync } from "../../electron/sync.cjs";
import {
  base64,
  derive,
  seal,
  openBatch,
  uid,
  type Batch,
} from "../../src/services/syncFormat";

test("ponte desktop publica arquivo cifrado na subpasta e mantém o arquivo financeiro intacto", async () => {
  const dir = await realpath(await mkdtemp(join(tmpdir(), "rot-pasta-")));
  try {
    const nativeConfig = join(dir, "config"),
      shared = join(dir, "compartilhada");
    await mkdir(nativeConfig);
    await mkdir(shared);
    await writeFile(join(shared, "chaoscontrol-export.json"), "preservar");
    const handlers = new Map(),
      frame = { url: "http://localhost:5173/" },
      webContents = { mainFrame: frame };
    registerSync(
      {
        app: { getPath: () => nativeConfig },
        ipcMain: { handle: (op: string, fn: Function) => handlers.set(op, fn) },
        dialog: { showOpenDialog: async () => ({ filePaths: [shared] }) },
      },
      () => ({ webContents }),
      true,
    );
    const call = (op: string, arg?: unknown) =>
      handlers.get("sync:" + op)(
        { senderFrame: frame, sender: webContents },
        arg,
      );
    const { folder } = await call("pick");
    const salt = base64(crypto.getRandomValues(new Uint8Array(16)));
    const key = await derive("exemplo de senha longa", salt);
    const batch: Batch = {
      version: 1,
      schemaVersion: 1,
      id: uid(),
      device: uid(),
      time: new Date().toISOString(),
      changes: [],
    };
    const name = batch.id + ".rot",
      text = await seal(batch, key, salt);
    await call("write", { folder, name, text });
    expect(await call("list", { folder })).toEqual({ names: [name] });
    expect(
      await openBatch(
        (await call("read", { folder, name })).text,
        key,
        salt,
        name,
      ),
    ).toEqual(batch);
    expect(
      await readFile(join(shared, "chaoscontrol-export.json"), "utf8"),
    ).toBe("preservar");
    expect(await readdir(join(shared, "Rottontina-Sync"))).toEqual([name]);
    await expect(
      call("read", { folder, name: "../chaoscontrol-export.json" }),
    ).rejects.toThrow();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
