/** Apenas nomes de coleções atravessam abas. Os dados continuam no IndexedDB local. */
const eventName = 'rottontina:colecoes-atualizadas';
const channel = typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined'
  ? new BroadcastChannel(eventName)
  : null;

export function notifyCollections(...collections: string[]) {
  window.dispatchEvent(new CustomEvent(eventName, { detail: collections }));
  channel?.postMessage(collections);
}

export function subscribeCollections(callback: (collections: string[]) => void) {
  const local = (event: Event) => callback((event as CustomEvent<string[]>).detail);
  const remote = (event: MessageEvent<string[]>) => callback(event.data);
  window.addEventListener(eventName, local);
  channel?.addEventListener('message', remote);
  return () => {
    window.removeEventListener(eventName, local);
    channel?.removeEventListener('message', remote);
  };
}
