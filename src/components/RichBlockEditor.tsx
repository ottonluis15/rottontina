import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bold,
  CheckSquare,
  Heading1,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  Minus,
  Quote,
  Strikethrough,
  Trash2,
  Type,
  Underline,
  X,
} from 'lucide-react';
import type { ContentBlock, ContentBlockType } from '../types';
import { createId } from '../data/defaults';
import { saveMediaFile } from '../db/storage';
import { useMediaUrl } from '../hooks/useMediaUrl';

interface RichBlockEditorProps {
  blocks: ContentBlock[];
  onChange: (nextBlocks: ContentBlock[]) => void;
  placeholder?: string;
}

const ImageBlockView: React.FC<{
  block: ContentBlock;
  onUpdate: (patch: Partial<ContentBlock>) => void;
}> = ({ block, onUpdate }) => {
  const url = useMediaUrl(block.mediaId);
  const width = block.widthPercent ?? 100;

  return (
    <div className="block-image-card">
      {url ? (
        <div style={{ width: `${width}%`, maxWidth: '100%' }}>
          <img src={url} alt={block.caption || 'Imagem inserida'} />
        </div>
      ) : (
        <div className="empty-state" style={{ padding: 14 }}>
          Carregando imagem local...
        </div>
      )}
      <div className="flex-row flex-wrap">
        <input
          className="table-cell-input"
          style={{ flex: 1, minWidth: 160, fontSize: '0.84rem', color: 'var(--text-muted)' }}
          placeholder="Legenda opcional..."
          value={block.caption || ''}
          onChange={(e) => onUpdate({ caption: e.target.value })}
        />
        <div className="flex-row">
          {[35, 60, 85, 100].map((pct) => (
            <button
              key={pct}
              type="button"
              className={`btn btn-sm ${width === pct ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => onUpdate({ widthPercent: pct })}
              title={`Largura ${pct}%`}
            >
              {pct}%
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

const EditableBlockText: React.FC<{
  block: ContentBlock;
  placeholder: string;
  shouldFocus: boolean;
  onFocused: () => void;
  onActiveChange: (el: HTMLDivElement | null) => void;
  onHtmlChange: (html: string) => void;
  onEnterNewBlock: () => void;
  onBackspaceEmpty: () => void;
  onPasteImage: (file: File) => void;
}> = ({
  block,
  placeholder,
  shouldFocus,
  onFocused,
  onActiveChange,
  onHtmlChange,
  onEnterNewBlock,
  onBackspaceEmpty,
  onPasteImage,
}) => {
  const elRef = useRef<HTMLDivElement>(null);

  // Só sincroniza innerHTML quando o elemento não está em foco (evita o cursor pular para o início)
  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    if (document.activeElement !== el && el.innerHTML !== block.html) {
      el.innerHTML = block.html;
    }
  }, [block.id, block.html]);

  // Garante conteúdo inicial ao montar um bloco novo
  useEffect(() => {
    if (elRef.current) {
      elRef.current.innerHTML = block.html;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [block.id]);

  // Foca automaticamente quando solicitado (ex.: após criar novo bloco com Enter)
  useEffect(() => {
    if (shouldFocus && elRef.current) {
      elRef.current.focus();
      const range = document.createRange();
      range.selectNodeContents(elRef.current);
      range.collapse(false);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      onFocused();
    }
  }, [shouldFocus, onFocused]);

  return (
    <div
      ref={elRef}
      contentEditable
      suppressContentEditableWarning
      className={`block-editable ${block.type}`}
      data-placeholder={placeholder}
      style={
        block.type === 'todo' && block.checked
          ? { textDecoration: 'line-through', opacity: 0.55 }
          : undefined
      }
      onFocus={() => onActiveChange(elRef.current)}
      onInput={(e) => onHtmlChange(e.currentTarget.innerHTML)}
      onBlur={(e) => onHtmlChange(e.currentTarget.innerHTML)}
      onPaste={(e) => {
        const items = e.clipboardData?.items;
        if (!items) return;
        for (const item of Array.from(items)) {
          if (item.type.startsWith('image/')) {
            const file = item.getAsFile();
            if (file) {
              e.preventDefault();
              onPasteImage(file);
              return;
            }
          }
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          onEnterNewBlock();
        } else if (e.key === 'Backspace') {
          const text = e.currentTarget.textContent || '';
          if (text.trim() === '') {
            e.preventDefault();
            onBackspaceEmpty();
          }
        }
      }}
    />
  );
};

/**
 * Editor de texto rico em blocos reutilizável (Diário, VIDA EM RESUMO e Hobbies).
 * Suporta formatação inline, títulos, checklists, citações, divisores e imagens/GIFs locais.
 */
export const RichBlockEditor: React.FC<RichBlockEditorProps> = ({
  blocks,
  onChange,
  placeholder = 'Escreva algo aqui... (você também pode colar imagens ou GIFs com Ctrl+V)',
}) => {
  const imageInputRef = useRef<HTMLInputElement>(null);
  const activeBlockRef = useRef<{ id: string; el: HTMLDivElement } | null>(null);
  const savedRangeRef = useRef<Range | null>(null);

  const [focusBlockId, setFocusBlockId] = useState<string | null>(null);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkDraft, setLinkDraft] = useState('https://');

  const safeBlocks: ContentBlock[] =
    blocks.length > 0 ? blocks : [{ id: createId('blk'), type: 'paragraph', html: '' }];

  const updateBlock = (id: string, patch: Partial<ContentBlock>) => {
    onChange(safeBlocks.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const addBlock = (type: ContentBlockType, afterIndex?: number) => {
    const newId = createId('blk');
    const newBlock: ContentBlock = {
      id: newId,
      type,
      html: '',
      checked: type === 'todo' ? false : undefined,
    };
    const next = [...safeBlocks];
    if (typeof afterIndex === 'number') {
      next.splice(afterIndex + 1, 0, newBlock);
    } else {
      next.push(newBlock);
    }
    onChange(next);
    if (type !== 'divider' && type !== 'image') {
      setFocusBlockId(newId);
    }
  };

  const insertImageFile = async (file: File, afterIndex?: number) => {
    const mediaId = await saveMediaFile(file);
    const imgBlock: ContentBlock = {
      id: createId('blk'),
      type: 'image',
      html: '',
      mediaId,
      caption: '',
      widthPercent: 85,
    };
    const next = [...safeBlocks];
    if (typeof afterIndex === 'number') {
      next.splice(afterIndex + 1, 0, imgBlock);
    } else {
      next.push(imgBlock);
    }
    onChange(next);
  };

  const removeBlock = (id: string, focusPrevious = false) => {
    const idx = safeBlocks.findIndex((b) => b.id === id);
    if (safeBlocks.length <= 1) {
      const replacementId = createId('blk');
      onChange([{ id: replacementId, type: 'paragraph', html: '' }]);
      if (focusPrevious) setFocusBlockId(replacementId);
      return;
    }
    const next = safeBlocks.filter((b) => b.id !== id);
    onChange(next);
    if (focusPrevious && idx > 0) {
      const prev = next[idx - 1];
      if (prev && prev.type !== 'divider' && prev.type !== 'image') {
        setFocusBlockId(prev.id);
      }
    }
  };

  const moveBlock = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= safeBlocks.length) return;
    const next = [...safeBlocks];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    onChange(next);
  };

  const syncActiveBlockHtml = () => {
    const active = activeBlockRef.current;
    if (active && active.el) {
      updateBlock(active.id, { html: active.el.innerHTML });
    }
  };

  const applyInlineFormat = (command: string) => {
    document.execCommand(command, false);
    syncActiveBlockHtml();
  };

  const openLinkPopover = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    }
    setLinkDraft('https://');
    setShowLinkInput(true);
  };

  const confirmInsertLink = (e: React.FormEvent) => {
    e.preventDefault();
    const url = linkDraft.trim();
    if (url && savedRangeRef.current) {
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(savedRangeRef.current);
      document.execCommand('createLink', false, url);
      syncActiveBlockHtml();
    }
    setShowLinkInput(false);
    savedRangeRef.current = null;
  };

  return (
    <div className="block-editor">
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*,.gif"
        multiple
        style={{ display: 'none' }}
        onChange={async (e) => {
          const files = Array.from(e.target.files || []);
          let current = [...safeBlocks];
          for (const file of files) {
            const mediaId = await saveMediaFile(file);
            current = [
              ...current,
              {
                id: createId('blk'),
                type: 'image',
                html: '',
                mediaId,
                caption: '',
                widthPercent: 85,
              },
            ];
          }
          onChange(current);
          e.target.value = '';
        }}
      />

      {/* Barra de formatação inline e inserção de novos blocos */}
      <div className="block-toolbar">
        <button
          type="button"
          className="btn btn-sm btn-ghost"
          title="Negrito (Ctrl+B)"
          onMouseDown={(e) => {
            e.preventDefault();
            applyInlineFormat('bold');
          }}
        >
          <Bold size={15} />
        </button>
        <button
          type="button"
          className="btn btn-sm btn-ghost"
          title="Itálico (Ctrl+I)"
          onMouseDown={(e) => {
            e.preventDefault();
            applyInlineFormat('italic');
          }}
        >
          <Italic size={15} />
        </button>
        <button
          type="button"
          className="btn btn-sm btn-ghost"
          title="Sublinhado (Ctrl+U)"
          onMouseDown={(e) => {
            e.preventDefault();
            applyInlineFormat('underline');
          }}
        >
          <Underline size={15} />
        </button>
        <button
          type="button"
          className="btn btn-sm btn-ghost"
          title="Tachado"
          onMouseDown={(e) => {
            e.preventDefault();
            applyInlineFormat('strikeThrough');
          }}
        >
          <Strikethrough size={15} />
        </button>
        <button
          type="button"
          className="btn btn-sm btn-ghost"
          title="Inserir link no texto selecionado"
          onMouseDown={(e) => {
            e.preventDefault();
            openLinkPopover();
          }}
        >
          <Link2 size={15} />
        </button>

        <span className="toolbar-divider" />

        <button type="button" className="btn btn-sm btn-ghost" onClick={() => addBlock('paragraph')}>
          <Type size={14} /> Texto
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => addBlock('heading1')}>
          <Heading1 size={14} /> H1
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => addBlock('heading2')}>
          <Heading2 size={14} /> H2
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => addBlock('heading3')}>
          <Heading3 size={14} /> H3
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => addBlock('bullet')}>
          <List size={14} /> Lista
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => addBlock('todo')}>
          <CheckSquare size={14} /> Tarefa
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => addBlock('quote')}>
          <Quote size={14} /> Citação
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => addBlock('divider')}>
          <Minus size={14} /> Divisor
        </button>
        <button
          type="button"
          className="btn btn-sm btn-primary"
          onClick={() => imageInputRef.current?.click()}
        >
          <ImagePlus size={14} /> Imagem / GIF
        </button>
      </div>

      {showLinkInput && (
        <form
          onSubmit={confirmInsertLink}
          className="flex-row flex-wrap"
          style={{
            padding: '8px 10px',
            borderRadius: 8,
            background: 'var(--bg-surface-2)',
            border: '1px solid var(--border-strong)',
          }}
        >
          <input
            className="input"
            style={{ flex: 1, minWidth: 200, padding: '6px 9px' }}
            type="url"
            autoFocus
            placeholder="https://..."
            value={linkDraft}
            onChange={(e) => setLinkDraft(e.target.value)}
          />
          <button type="submit" className="btn btn-sm btn-primary">
            Aplicar link
          </button>
          <button
            type="button"
            className="btn btn-sm btn-ghost btn-icon"
            onClick={() => setShowLinkInput(false)}
          >
            <X size={14} />
          </button>
        </form>
      )}

      {/* Lista de blocos editáveis */}
      <div className="stack-sm">
        {safeBlocks.map((block, index) => (
          <div key={block.id} className="block-row">
            <div className="block-controls">
              <div className="flex-row" style={{ gap: 2 }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  style={{ width: 22, height: 22, padding: 2 }}
                  title="Mover para cima"
                  onClick={() => moveBlock(index, -1)}
                >
                  <ArrowUp size={12} />
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  style={{ width: 22, height: 22, padding: 2 }}
                  title="Mover para baixo"
                  onClick={() => moveBlock(index, 1)}
                >
                  <ArrowDown size={12} />
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  style={{ width: 22, height: 22, padding: 2 }}
                  title="Remover bloco"
                  onClick={() => removeBlock(block.id)}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>

            {block.type === 'divider' ? (
              <hr
                style={{
                  flex: 1,
                  border: 'none',
                  borderTop: '1px solid var(--border-strong)',
                  margin: '12px 0',
                }}
              />
            ) : block.type === 'image' ? (
              <ImageBlockView block={block} onUpdate={(patch) => updateBlock(block.id, patch)} />
            ) : (
              <div className="flex-row" style={{ flex: 1, alignItems: 'flex-start' }}>
                {block.type === 'bullet' && (
                  <span style={{ paddingTop: 2, fontWeight: 700, color: 'var(--accent)' }}>•</span>
                )}
                {block.type === 'todo' && (
                  <input
                    type="checkbox"
                    checked={Boolean(block.checked)}
                    onChange={(e) => updateBlock(block.id, { checked: e.target.checked })}
                    style={{ marginTop: 6, width: 16, height: 16, accentColor: 'var(--accent)' }}
                  />
                )}
                <EditableBlockText
                  block={block}
                  placeholder={index === 0 ? placeholder : 'Escreva aqui...'}
                  shouldFocus={focusBlockId === block.id}
                  onFocused={() => setFocusBlockId(null)}
                  onActiveChange={(el) => {
                    activeBlockRef.current = el ? { id: block.id, el } : null;
                  }}
                  onHtmlChange={(html) => updateBlock(block.id, { html })}
                  onEnterNewBlock={() =>
                    addBlock(
                      block.type === 'bullet' || block.type === 'todo' ? block.type : 'paragraph',
                      index
                    )
                  }
                  onBackspaceEmpty={() => {
                    if (safeBlocks.length > 1) removeBlock(block.id, true);
                  }}
                  onPasteImage={(file) => insertImageFile(file, index)}
                />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
