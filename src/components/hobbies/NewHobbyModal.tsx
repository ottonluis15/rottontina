import React, { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { createHobbyFromTemplate, HOBBY_TEMPLATES } from '../../services/hobbiesService';
import type { HobbyEntity, HobbyTemplateKey } from '../../types';

interface NewHobbyModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (hobby: HobbyEntity) => void;
}

/** Modal de criação de novo hobby com 6 templates prontos (Livros, Filmes/Séries, Jogos, Treino, Estudos e Em branco) */
export const NewHobbyModal: React.FC<NewHobbyModalProps> = ({ open, onClose, onCreated }) => {
  const [selectedKey, setSelectedKey] = useState<HobbyTemplateKey>('livros');
  const [customName, setCustomName] = useState('');
  const [customIcon, setCustomIcon] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSelectedKey('livros');
    setCustomName('');
    setCustomIcon('');
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const selectedSpec =
    HOBBY_TEMPLATES.find((t) => t.key === selectedKey) || HOBBY_TEMPLATES[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setCreating(true);
      const created = await createHobbyFromTemplate({
        templateKey: selectedKey,
        customName: customName.trim() || undefined,
        customIcon: customIcon.trim() || undefined,
      });
      onCreated(created);
      onClose();
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-box modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="flex-between" style={{ marginBottom: 14 }}>
          <h3 className="modal-title" style={{ margin: 0 }}>
            Adicionar novo hobby
          </h3>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            aria-label="Fechar"
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="stack-md">
          <div>
            <label className="field-label">Escolha um template pronto</label>
            <div className="hobby-templates-grid">
              {HOBBY_TEMPLATES.map((tpl) => {
                const active = tpl.key === selectedKey;
                return (
                  <button
                    key={tpl.key}
                    type="button"
                    className={`hobby-template-card ${active ? 'active' : ''}`}
                    onClick={() => setSelectedKey(tpl.key)}
                  >
                    <span className="hobby-template-icon">{tpl.icon}</span>
                    <strong style={{ fontSize: '0.92rem' }}>{tpl.title}</strong>
                    <span className="muted" style={{ fontSize: '0.76rem', lineHeight: 1.35 }}>
                      {tpl.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-row flex-wrap">
            <div style={{ width: 84 }}>
              <label className="field-label">Ícone</label>
              <input
                className="input"
                style={{ textAlign: 'center', fontSize: '1.15rem' }}
                placeholder={selectedSpec.icon}
                value={customIcon}
                onChange={(e) => setCustomIcon(e.target.value.slice(0, 4))}
              />
            </div>
            <div style={{ flex: 1, minWidth: 200 }}>
              <label className="field-label">Nome da página (opcional)</label>
              <input
                className="input"
                placeholder={
                  selectedSpec.key === 'em-branco' ? 'Ex.: Fotografia, Música...' : selectedSpec.title
                }
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
              />
            </div>
          </div>

          <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={creating}>
              <Plus size={15} /> Criar hobby
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
