import { test, expect, type BrowserContext, type Page } from "@playwright/test";

test("dois perfis sincronizam, revisam edição concorrente e reabrem com a chave local", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(90000);
  const files = new Map<string, string>();
  async function device() {
    const context = await browser.newContext({ baseURL });
    await context.exposeBinding(
      "fileSync",
      (_, op: string, arg: { name: string; text: string }) => {
        if (op === "pick") return { folder: "teste", label: "Rottontina-Sync" };
        if (op === "list") return { names: Array.from(files.keys()) };
        if (op === "read") return { text: files.get(arg.name) };
        files.set(arg.name, arg.text);
      },
    );
    await context.addInitScript(() => {
      const w = window as any;
      w.rottontinaDesktop = {
        syncFiles: Object.fromEntries(
          ["pick", "list", "read", "write"].map((k) => [
            k,
            (arg: unknown) => w.fileSync(k, arg),
          ]),
        ),
      };
    });
    const p = await context.newPage();
    await p.goto("/");
    await settings(p);
    return { context, p };
  }
  async function settings(p: Page) {
    await p.getByTitle("Abrir Configurações").click();
  }
  async function enable(p: Page) {
    await p
      .getByPlaceholder("Pelo menos 12 caracteres")
      .fill("senha fictícia para os testes");
    await p.getByText("Escolher pasta e ativar").click();
    await expect(p.getByText(/Última sincronização:/).first()).toBeVisible();
  }
  async function change(p: Page, value: string) {
    await p.evaluate(async (value) => {
      const req = indexedDB.open("rottontina_local_db");
      const db: IDBDatabase = await new Promise(
        (ok) => (req.onsuccess = () => ok(req.result)),
      );
      const tx = db.transaction("kv", "readwrite");
      tx.objectStore("kv").put({
        key: "teste-compartilhado",
        value,
        updatedAt: new Date().toISOString(),
      });
      await new Promise<void>((ok) => (tx.oncomplete = () => ok()));
      db.close();
    }, value);
  }
  async function read(p: Page) {
    return p.evaluate(async () => {
      const req = indexedDB.open("rottontina_local_db");
      const db: IDBDatabase = await new Promise(
        (ok) => (req.onsuccess = () => ok(req.result)),
      );
      const r = db
        .transaction("kv")
        .objectStore("kv")
        .get("teste-compartilhado");
      return new Promise<string>(
        (ok) =>
          (r.onsuccess = () => {
            db.close();
            ok(r.result?.value);
          }),
      );
    });
  }
  async function sync(p: Page) {
    const btn = p.getByRole("button", { name: "Sincronizar agora" });
    await btn.click();
    await expect(btn).toBeEnabled();
  }
  const contexts: BrowserContext[] = [];
  try {
    const a = await device();
    contexts.push(a.context);
    await change(a.p, "original");
    await enable(a.p);
    const b = await device();
    contexts.push(b.context);
    await enable(b.p);
    expect(await read(b.p)).toBe("original");
    await change(a.p, "versão do PC");
    await change(b.p, "versão do celular");
    await sync(a.p);
    await sync(b.p);
    await b.p.getByRole("button", { name: /Revisar conflitos/ }).click();
    const card = b.p
      .locator("article")
      .filter({ hasText: "teste-compartilhado" });
    const pc = card.locator("details").filter({ hasText: "versão do PC" });
    if (
      !(await pc.getAttribute("open")) &&
      !(await pc.locator("button").isVisible())
    )
      await pc.locator("summary").click();
    await pc.getByRole("button", { name: "Usar esta versão" }).click();
    await expect.poll(() => read(b.p)).toBe("versão do PC");
    await change(b.p, "Após a revisão");
    await sync(b.p);
    await a.p.reload();
    await expect.poll(() => read(a.p)).toBe("Após a revisão");
    await settings(a.p);
    await expect(
      a.p.getByRole("button", { name: "Sincronizar agora" }),
    ).toBeVisible();
    expect([...files.values()].join("")).not.toContain("versão do PC");
  } finally {
    for (const context of contexts) await context.close();
  }
});
