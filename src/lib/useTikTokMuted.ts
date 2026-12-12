"use client";

import * as React from "react";

/**
 * Filmy z TikToka w sklepie grają ZAWSZE bez dźwięku.
 * Gdy odtwarzacz (Player v1) zgłosi gotowość, start odtwarzania albo włączenie
 * dźwięku — od razu wysyłamy mu polecenie „mute”.
 */
export function useTikTokMuted(ref: React.RefObject<HTMLIFrameElement>, enabled = true) {
  React.useEffect(() => {
    if (!enabled) return;
    const mute = () =>
      ref.current?.contentWindow?.postMessage({ type: "mute", "x-tiktok-player": true }, "*");
    function onMsg(e: MessageEvent) {
      if (!String(e.origin).includes("tiktok.com")) return;
      if (e.source !== ref.current?.contentWindow) return;
      const d = e.data as { type?: string; value?: unknown } | null;
      if (d?.type === "onPlayerReady" || d?.type === "onStateChange") mute();
      if (d?.type === "onMute" && d.value === false) mute();
    }
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [ref, enabled]);
}
