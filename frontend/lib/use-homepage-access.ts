"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "./api";

export type HomepageAccess = { canConfigure: boolean; canPublish: boolean };

/** Pilot eligibility and effective privileges are resolved by the server. */
export function useHomepageAccess(churchId: string) {
  const [access, setAccess] = useState<HomepageAccess | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => setAttempt(value => value + 1), []);
  useEffect(() => {
    let current = true;
    setLoading(true); setAccess(null); setError("");
    api<HomepageAccess>(`/churches/${encodeURIComponent(churchId)}/member-v2/homepage/access`)
      .then(result => { if (current) setAccess(result.data); })
      .catch(failure => { if (current) setError(failure instanceof Error ? failure.message : "Homepage access could not be checked."); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [churchId, attempt]);
  return { access, loading, error, reload };
}
