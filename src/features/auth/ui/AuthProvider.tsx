import { useEffect, useState, useSyncExternalStore, type PropsWithChildren } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AuthContext } from '../model/context';
import { AuthSession } from '../model/session';
import { authCapabilities } from '../model/capabilities';

export function AuthProvider({ children }: PropsWithChildren) {
  const queryClient = useQueryClient();
  const [session] = useState(() => new AuthSession(() => {
    void queryClient.cancelQueries();
    queryClient.clear();
  }, undefined, undefined, authCapabilities));
  const state = useSyncExternalStore(session.subscribe, session.getSnapshot);
  useEffect(() => {
    const disconnect = session.connect();
    void session.restore();
    return disconnect;
  }, [session]);
  return <AuthContext value={{ session, state }}>{children}</AuthContext>;
}
