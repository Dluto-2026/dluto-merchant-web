import { useEffect } from "react";

export function allowNavigation() {
  return window.dispatchEvent(new Event("merchant-before-navigate", { cancelable: true }));
}

export function useDraftNavigationGuard(active, saving) {
  useEffect(() => {
    const isActive = () => typeof active === "function" ? active() : active;
    const isSaving = () => typeof saving === "function" ? saving() : saving;
    if (!isActive()) return;
    const beforeUnload = event => {
      if (!isActive()) return;
      event.preventDefault();
      event.returnValue = "";
    };
    const beforeNavigate = event => {
      if (!isActive()) return;
      const message = isSaving()
        ? "This save is not confirmed yet. Leave this page? A completed save can be recovered by reopening the draft."
        : "Leave without saving your item changes?";
      if (!window.confirm(message)) event.preventDefault();
    };
    window.addEventListener("beforeunload", beforeUnload);
    window.addEventListener("merchant-before-navigate", beforeNavigate);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      window.removeEventListener("merchant-before-navigate", beforeNavigate);
    };
  }, [active, saving]);
}
