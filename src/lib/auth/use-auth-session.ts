"use client";

import { useEffect, useState } from "react";
import {
  getAuthSession,
  hasLoadedSession,
  refreshAuthSession,
  subscribeAuth,
  type AuthSession,
} from "./client";

export function useAuthSession(
  initialSession?: AuthSession | null
): AuthSession | null {
  const [session, setSession] = useState<AuthSession | null>(
    () => getAuthSession() ?? initialSession ?? null
  );

  useEffect(() => {
    const unsub = subscribeAuth(() => setSession(getAuthSession()));
    if (!hasLoadedSession() && !initialSession) {
      void refreshAuthSession();
    }
    return unsub;
  }, [initialSession]);

  return session;
}
