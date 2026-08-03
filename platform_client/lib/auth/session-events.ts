"use client";

const CHANNEL = "imp-session";

export type SessionBroadcast =
  | { type: "logout" }
  | { type: "session-expired" }
  | { type: "security-change" };

export function broadcastSession(event: SessionBroadcast) {
  if (typeof window === "undefined") return;
  try {
    const bc = new BroadcastChannel(CHANNEL);
    bc.postMessage(event);
    bc.close();
  } catch {
    /* Safari private etc. */
  }
  try {
    localStorage.setItem(
      CHANNEL,
      JSON.stringify({ ...event, t: Date.now() }),
    );
  } catch {
    /* ignore */
  }
}

export function subscribeSession(
  handler: (event: SessionBroadcast) => void,
): () => void {
  let bc: BroadcastChannel | null = null;
  try {
    bc = new BroadcastChannel(CHANNEL);
    bc.onmessage = (m) => {
      if (m.data && typeof m.data === "object" && "type" in m.data) {
        handler(m.data as SessionBroadcast);
      }
    };
  } catch {
    /* ignore */
  }

  const onStorage = (e: StorageEvent) => {
    if (e.key !== CHANNEL || !e.newValue) return;
    try {
      const data = JSON.parse(e.newValue) as SessionBroadcast;
      handler(data);
    } catch {
      /* ignore */
    }
  };
  window.addEventListener("storage", onStorage);

  return () => {
    bc?.close();
    window.removeEventListener("storage", onStorage);
  };
}
