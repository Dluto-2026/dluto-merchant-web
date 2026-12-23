// What a failed request means for a shopkeeper. The server's own sentence is kept where it explains what to fix.
export function errorText(error) {
  if (typeof error === "string") return { title: "We couldn’t complete that action", detail: error };
  const status = error?.status;
  const message = error?.message || "";
  if (status === 401) return { title: "Please sign in again", detail: "Your sign-in has ended." };
  if (status === 403) return { title: "You can’t do this", detail: message || "Ask the shop Owner to do this." };
  if (status === 404) return { title: "We couldn’t find that", detail: "It may have been removed. Go back and try again." };
  if (status === 409) return { title: "This changed while you were working", detail: message || "Refresh the page and try again." };
  if (status === 429) return { title: "Too many tries", detail: "Wait a minute and try again." };
  if (status === 400 || status === 422) return { title: "Please check this", detail: message };
  if (!status || status >= 500) return { title: "Something went wrong", detail: "Please try again in a moment. If it keeps happening, use Help." };
  return { title: "We couldn’t complete that action", detail: message };
}
