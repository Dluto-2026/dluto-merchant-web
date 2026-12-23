// A short two-tone chime for a new order. It only plays after the vendor has turned sound on (a click), because browsers refuse
// sound before a person has interacted with the page. Any failure is silent: a missing chime must never break the Orders page.

const KEY = "dluto.vendor.orderSound";

export function soundWasOn() {
  try { return window.localStorage.getItem(KEY) === "on"; } catch { return false; }
}

export function rememberSound(on) {
  try { window.localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* the choice just is not kept */ }
}

export function playChime() {
  try {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    const context = new Context();
    const start = context.currentTime;
    [[880, 0], [1175, 0.18]].forEach(([frequency, delay]) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start + delay);
      gain.gain.exponentialRampToValueAtTime(0.25, start + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + delay + 0.32);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start + delay);
      oscillator.stop(start + delay + 0.35);
    });
    window.setTimeout(() => context.close?.(), 900);
  } catch { /* silent */ }
}
