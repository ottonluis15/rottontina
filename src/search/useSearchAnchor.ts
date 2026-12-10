import { useCallback, useRef } from 'react';
import { useApp } from '../store/AppContext';

/** Foca o registro quando a página termina de carregá-lo, inclusive nas listas longas. */
export function useSearchAnchor() {
  const { searchTarget } = useApp();
  const focused = useRef(false);
  const focus = useCallback((node: HTMLElement | null) => {
    if (!node || focused.current) return;
    focused.current = true;
    node.focus({ preventScroll: true });
    node.scrollIntoView({ block: 'center', inline: 'nearest' });
  }, []);
  return (id: string) => searchTarget?.id === id
    ? { ref: focus, tabIndex: -1, 'data-search-anchor': true }
    : {};
}
