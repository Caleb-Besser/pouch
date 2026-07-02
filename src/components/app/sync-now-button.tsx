"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { RefreshCw } from "lucide-react";
import { syncSimpleFinAction, type FinanceActionState } from "@/actions/finance-actions";
import { Button } from "@/components/ui/button";

const AUTO_SYNC_INTERVAL_MS = 15 * 60 * 1000;

export function SyncNowButton({ connected, lastSyncedAt }: { connected: boolean; lastSyncedAt: Date | null }) {
  const [state, action, pending] = useActionState(syncSimpleFinAction, { status: "idle" } as FinanceActionState);
  const autoSyncStarted = useRef(false);

  useEffect(() => {
    if (!connected || autoSyncStarted.current) return;
    const lastSyncTime = lastSyncedAt?.getTime() ?? 0;
    if (Date.now() - lastSyncTime < AUTO_SYNC_INTERVAL_MS) return;
    autoSyncStarted.current = true;
    startTransition(() => action());
  }, [action, connected, lastSyncedAt]);

  if (!connected) return null;
  return <form action={action} className="relative"><Button variant="secondary" disabled={pending} title={state.message}><RefreshCw className={`size-4 ${pending ? "animate-spin" : ""}`} />{pending ? "Syncing…" : "Sync now"}</Button>{state.status === "error" ? <span className="absolute right-0 top-12 z-20 w-64 rounded-xl border bg-[color:var(--card)] p-2 text-xs text-[color:var(--danger)] shadow-lg">{state.message}</span> : null}</form>;
}
