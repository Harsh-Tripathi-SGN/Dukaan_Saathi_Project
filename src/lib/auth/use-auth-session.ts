"use client";

import { useEffect, useState } from "react";
import {
  getAuthSession,
  subscribeAuth,
  type AuthSession,
} from "./client";

export function useAuthSession(): AuthSession | null {
  const [session, setSession] = useState<AuthSession | null>(null);

  useEffect(() => {
    setSession(getAuthSession());
    return subscribeAuth(() => setSession(getAuthSession()));
  }, []);

  return session;
}
