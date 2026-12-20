"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { TOAST_EVENT } from "@/lib/toast";

const DURATION = { error: 7000, success: 6000, info: 6000, loading: 0 };
const MAX_TOASTS = 4;
const ICON = { error: "!", success: "✓", info: "i" };

// Shows toasts sent with toast.error / .success / .info / .loading (lib/toast.js), top centre of the screen.
export function Toaster() {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((item) => item.id !== id));
    window.clearTimeout(timers.current.get(id));
    timers.current.delete(id);
  }, []);

  useEffect(() => {
    const active = timers.current;
    const onToast = (event) => {
      const item = event.detail;
      // A toast with the same key, or the same text, replaces the earlier one instead of stacking.
      const same = (entry) => (item.key && entry.key === item.key) || (entry.title === item.title && entry.message === item.message);
      setToasts((current) => {
        current.filter(same).forEach((entry) => { window.clearTimeout(active.get(entry.id)); active.delete(entry.id); });
        return [...current.filter((entry) => !same(entry)), item].slice(-MAX_TOASTS);
      });
      const duration = item.duration ?? DURATION[item.type] ?? 5000;
      if (duration > 0) active.set(item.id, window.setTimeout(() => dismiss(item.id), duration));
    };
    window.addEventListener(TOAST_EVENT, onToast);
    return () => { window.removeEventListener(TOAST_EVENT, onToast); active.forEach((timer) => window.clearTimeout(timer)); active.clear(); };
  }, [dismiss]);

  return <div className="app-toasts" aria-live="assertive" aria-atomic="false">
    {toasts.map((item) => <div key={item.id} className={`app-toast is-${item.type}`} role={item.type === "error" ? "alert" : "status"}>
      <span className="app-toast-icon" aria-hidden="true">{ICON[item.type]}</span>
      <p>
        {item.title && <b className="app-toast-title">{item.title}</b>}
        {item.message}{item.action && <> <a href={item.action.href}>{item.action.label}</a></>}
      </p>
      <button type="button" aria-label="Close" onClick={() => dismiss(item.id)}>×</button>
    </div>)}
  </div>;
}
