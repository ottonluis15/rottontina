import { useEffect, useState } from "react";
import {
  connectSync,
  disconnectSync,
  nativeFiles,
  syncNow,
  useSyncStatus,
} from "../services/sync";
import { token, type Revision } from "../services/syncFormat";
import { useApp } from "../store/AppContext";

function preview(r: Revision) {
  if (!r.value) return "Item excluído";
  if (r.store === "media") return "Mídia: " + r.value.name;
  if (r.value.collection === "time_capsules")
    return "Cápsula: " + (r.value.data?.title ?? "Sem título");
  return JSON.stringify(r.value.data ?? r.value.value ?? r.value, null, 2);
}

export function SyncPanel() {
  const state = useSyncStatus();
  const { isDiaryLocked, confirm } = useApp();
  const [password, setPassword] = useState("");
  const [review, setReview] = useState(false);
  useEffect(() => {
    if (!review) return;
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') setReview(false); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [review]);
  return (
    <section className="card stack-sm">
      <h2>Sincronização entre dispositivos</h2>
      <p>
        Escolha nos dois aparelhos uma pasta que seu serviço já sincroniza. O
        Rottontina usará a subpasta Rottontina-Sync.
      </p>
      <strong>
        Se perder a senha, você perde o acesso aos dados sincronizados em uma
        nova instalação.
      </strong>
      <small>
        O dispositivo autorizado guarda uma chave local para sincronizar
        automaticamente.
      </small>
      {nativeFiles() ? (
        <>
          {!state.label && (
            <form
              className="stack-sm"
              onSubmit={(e) => {
                e.preventDefault();
                void connectSync(password);
                setPassword("");
              }}
            >
              <label>
                Senha da sincronização{" "}
                <input
                  className="input"
                  type="password"
                  minLength={12}
                  required
                  autoComplete="off"
                  placeholder="Pelo menos 12 caracteres"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              <button className="btn" disabled={state.busy}>
                Escolher pasta e ativar
              </button>
            </form>
          )}
          {state.label && (
            <>
              <small style={{ overflowWrap: "anywhere" }}>{state.label}</small>
              <div className="flex-row flex-wrap">
                <button
                  className="btn btn-primary"
                  disabled={state.busy}
                  onClick={() => syncNow()}
                >
                  Sincronizar agora
                </button>
                <button
                  className="btn"
                  disabled={state.busy}
                  onClick={disconnectSync}
                >
                  Desativar sincronização
                </button>
              </div>
            </>
          )}
          <p role="status">
            {state.message}
            {state.last &&
              " · Última sincronização: " +
                new Date(state.last).toLocaleString("pt-BR")}
          </p>
          {state.conflicts.length > 0 && (
            <button className="btn" onClick={() => setReview(!review)}>
              Revisar conflitos ({state.conflicts.length})
            </button>
          )}
          {review && state.conflicts.length > 0 && (
            <div className="modal-backdrop">
            <section className="modal-box modal-wide stack-sm" role="dialog" aria-modal="true" aria-label="Revisão de conflitos" style={{maxHeight:'88dvh',overflowY:'auto'}}>
              <div className="flex-between"><h3>Revisão de conflitos</h3>
                <button autoFocus className="btn btn-sm" onClick={()=>setReview(false)}>Fechar revisão</button></div>
              {isDiaryLocked ? (
                <p>Desbloqueie o Diário para consultar as versões.</p>
              ) : (
                state.conflicts.map((group) => (
                  <article className="card stack-sm" key={token(group[0])}>
                    <strong>{group[0].key}</strong>
                    {group.map((r, i) => (
                      <details key={r.id} open={i === 0}>
                        <summary>
                          {i === 0 ? "Versão aplicada" : "Outra versão"} ·{" "}
                          {new Date(r.time).toLocaleString("pt-BR")} ·
                          dispositivo {r.device.slice(0, 16)}
                        </summary>
                        {r.store === "media" &&
                          r.value &&
                          /^image\/(png|jpe?g|webp|gif|avif)$/.test(
                            r.value.mimeType,
                          ) && (
                            <img
                              alt="Prévia da versão"
                              style={{ maxWidth: "100%", maxHeight: 160 }}
                              src={
                                "data:" +
                                r.value.mimeType +
                                ";base64," +
                                r.value.blob64
                              }
                            />
                          )}
                        <pre
                          style={{
                            whiteSpace: "pre-wrap",
                            overflowWrap: "anywhere",
                            maxHeight: 200,
                            overflow: "auto",
                          }}
                        >
                          {preview(r)}
                        </pre>
                        <button
                          className="btn"
                          disabled={state.busy}
                          onClick={async () => {
                            if (
                              !r.value &&
                              !(await confirm({
                                title: "Aplicar a exclusão deste item?",
                                description:
                                  "A escolha será enviada aos dispositivos sincronizados.",
                                confirmLabel: "Aplicar exclusão",
                                danger: true,
                              }))
                            )
                              return;
                            setReview(false);
                            void syncNow({
                              item: token(r),
                              ids: group.map((x) => x.id),
                              winner: r.id,
                            });
                          }}
                        >
                          Usar esta versão
                        </button>
                      </details>
                    ))}
                  </article>
                ))
              )}
            </section></div>
          )}
        </>
      ) : (
        <p>
          Abra o aplicativo instalado no PC ou Android para escolher uma pasta.
        </p>
      )}
    </section>
  );
}
