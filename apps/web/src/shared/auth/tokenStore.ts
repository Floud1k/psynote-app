/**
 * The access JWT lives only in tab memory (never localStorage): XSS cannot carry it away for long.
 * After a reload it is restored through the httpOnly refresh cookie.
 * An impersonation token (admin viewing a user) overrides the own token until dropped.
 */
type Listener = (token: string | null) => void;

let own: string | null = null;
let impersonation: string | null = null;
const listeners = new Set<Listener>();
const notify = () => listeners.forEach((l) => l(tokenStore.get()));

export const tokenStore = {
  get(): string | null {
    return impersonation ?? own;
  },
  set(token: string): void {
    own = token;
    notify();
  },
  setImpersonation(token: string | null): void {
    impersonation = token;
    notify();
  },
  isImpersonating(): boolean {
    return impersonation !== null;
  },
  clear(): void {
    own = null;
    impersonation = null;
    notify();
  },
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
