import { useEffect, useState } from 'react';
import { useApp } from '../store/AppContext';

export function TraySettings() {
  const tray = window.rottontinaDesktop?.tray;
  const { toast } = useApp();
  const [status, setStatus] = useState<{ available: boolean; minimized: boolean }>();
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    tray
      ?.settings()
      .then(setStatus)
      .catch(() => setStatus({ available: false, minimized: false }));
  }, [tray]);
  if (!tray || !status) return null;
  return (
    <section className="card stack-sm">
      <h2>Bandeja do sistema</h2>
      {status.available ? (
        <>
          <label className="flex-row">
            <input
              type="checkbox"
              disabled={saving}
              checked={status.minimized}
              onChange={async (e) => {
                setSaving(true);
                try {
                  setStatus(await tray.settings(e.target.checked));
                } catch {
                  toast('Não foi possível salvar a preferência da bandeja.', 'warning');
                } finally {
                  setSaving(false);
                }
              }}
            />
            Iniciar minimizado na bandeja
          </label>
          <p className="muted">
            Minimize a janela para usar os controles da bandeja. Com a opção ligada, fechar a janela
            também mantém o app ativo. Para encerrar, escolha Sair no menu do ícone.
          </p>
        </>
      ) : (
        <p>A bandeja está indisponível neste ambiente.</p>
      )}
    </section>
  );
}
