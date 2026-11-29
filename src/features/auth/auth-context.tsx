import { createContext, type ReactNode, use, useEffect, useState } from 'react';
import { getSession, onSessionChange, type Session } from '@/data/auth';

export type AuthState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'signed-in'; session: Session };

const AuthContext = createContext<AuthState | null>(null);

const toState = (session: Session | null): AuthState =>
  session ? { status: 'signed-in', session } : { status: 'signed-out' };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    getSession()
      .then((session) => active && setState(toState(session)))
      .catch(() => active && setState({ status: 'signed-out' }));
    const unsubscribe = onSessionChange((session) => setState(toState(session)));
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return <AuthContext value={state}>{children}</AuthContext>;
}

export function useAuth(): AuthState {
  const state = use(AuthContext);
  if (!state) throw new Error('useAuth must be used inside <AuthProvider>');
  return state;
}
