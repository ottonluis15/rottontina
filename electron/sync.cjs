const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { pathToFileURL } = require("node:url");
const { writeAtomic } = require("./exchange.cjs");
const filePattern = /^[a-f0-9-]{36}\.rot$/;
const limit = 128 * 1024 * 1024;

exports.registerSync = function ({ app, ipcMain, dialog }, windowFor, dev) {
  const config = app.getPath("userData");
  const registry = "pastas-sync.json";
  async function folders() {
    try {
      return JSON.parse(await fs.readFile(path.join(config, registry), "utf8"));
    } catch (e) {
      if (e.code === "ENOENT") return {};
      throw e;
    }
  }
  const operations = {
    async pick() {
      const result = await dialog.showOpenDialog(windowFor(), {
        properties: ["openDirectory", "createDirectory"],
      });
      if (result.canceled) return {};
      const parent = await fs.realpath(result.filePaths[0]);
      const dir = path.join(parent, "Rottontina-Sync");
      await fs.mkdir(dir, { recursive: true });
      if ((await fs.lstat(dir)).isSymbolicLink())
        throw Error("Selecione uma pasta local.");
      const map = await folders();
      const folder =
        Object.keys(map).find((k) => map[k] === dir) || randomUUID();
      map[folder] = dir;
      await writeAtomic(config, registry, JSON.stringify(map));
      return { folder, label: dir };
    },
    async list(dir) {
      return {
        names: (await fs.readdir(dir)).filter((n) => filePattern.test(n)),
      };
    },
    async read(dir, { name }) {
      const file = path.join(dir, name);
      const stat = await fs.lstat(file);
      if (!stat.isFile() || stat.size > limit)
        throw Error("Arquivo inválido ou maior que 128 MiB.");
      return { text: await fs.readFile(file, "utf8") };
    },
    async write(dir, { name, text }) {
      if (typeof text !== "string" || text.length > limit)
        throw Error("Alterações excedem 128 MiB.");
      await writeAtomic(dir, name, text);
    },
  };
  for (const [op, fn] of Object.entries(operations))
    ipcMain.handle("sync:" + op, async (e, arg = {}) => {
      const win = windowFor();
      const frame = e.senderFrame;
      if (
        !win ||
        frame !== win.webContents.mainFrame ||
        e.sender !== win.webContents ||
        (dev
          ? new URL(frame.url).origin !== "http://localhost:5173"
          : frame.url.split("#")[0] !==
            pathToFileURL(path.join(__dirname, "../dist/index.html")).href)
      )
        throw Error("Janela inválida.");
      if (op === "pick") return fn();
      const dir = (await folders())[arg.folder];
      if (typeof dir !== "string" || (await fs.realpath(dir)) !== dir)
        throw Error("Pasta indisponível.");
      if (op !== "list" && !filePattern.test(arg.name))
        throw Error("Arquivo inválido.");
      return fn(dir, arg);
    });
};
