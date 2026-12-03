/*
 * After a new version is deployed, the old screen files (named with a
 * fingerprint, e.g. messages-ChL7Yfp5.js) no longer exist on the server. A tab
 * that was already open still asks for them, the request fails, and the screen
 * cannot load. Reloading once fetches the new version, so we do that
 * automatically, and only once, so a real outage can never cause a reload loop.
 */

const KEY = "pas:stale-build-reload";
/** A second failure within this time is a real problem, not a stale tab. */
const WINDOW_MS = 60_000;

let reloading = false;

/** Whether this error is the browser failing to load one of the app's own screen files. */
export function isStaleBuildError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";
  return /dynamically imported module|importing a module script failed|unable to preload css/i.test(
    message,
  );
}

/**
 * Reloads the page, at most once a minute. Returns `true` when a reload has
 * started (or already had), and `false` when it was refused, in which case the
 * caller should show a message instead.
 */
export function reloadOnce(): boolean {
  if (reloading) return true;
  try {
    const last = Number(window.sessionStorage.getItem(KEY));
    if (last && Date.now() - last < WINDOW_MS) return false;
    window.sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    // Without session storage we cannot guard against a loop, so never reload.
    return false;
  }
  reloading = true;
  window.location.reload();
  return true;
}
