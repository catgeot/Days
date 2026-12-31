import { useSyncExternalStore } from 'react';

function getMooniChatChromeOpen() {
  if (typeof document === 'undefined') return false;
  return Boolean(document.querySelector('[data-testid="mooni-chat-close"]'));
}

function subscribeMooniChatChromeOpen(onStoreChange) {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') {
    return () => {};
  }
  const observer = new MutationObserver(() => onStoreChange());
  observer.observe(document.body, { childList: true, subtree: true });
  return () => observer.disconnect();
}

export function useMooniChatChromeOpen() {
  return useSyncExternalStore(subscribeMooniChatChromeOpen, getMooniChatChromeOpen, () => false);
}