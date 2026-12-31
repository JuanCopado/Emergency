/** Per-tab update consent only. No patient fields, browser storage or automatic reload. */
type UpdateSnapshot = { available: boolean; applying: boolean; failed: boolean; prompt: number };
let state: UpdateSnapshot = { available: false, applying: false, failed: false, prompt: 0 };
const listeners = new Set<() => void>();
let updater: ((reload?: boolean) => Promise<void>) | undefined;
let canReload = () => false;
let reload = () => window.location.reload();
const activationTimeout = 15_000;
type Activation = { target?: ServiceWorker; expires: number; timer: number };
let pending: Activation | undefined;
let registration: Pick<ServiceWorkerRegistration, 'waiting'> | undefined;
let controlledUpdate = false;

/** Only defer background maintenance. Version checks and reload consent are independent. */
export async function checkLocalUpdate(registration: Pick<ServiceWorkerRegistration, 'update'>) {
  if (navigator.onLine === false) return;
  try { await registration.update(); } catch { /* Keep the current version until the next check. */ }
}

function publish(next: UpdateSnapshot) { state = next; for (const listener of listeners) listener(); }
export const localUpdateSnapshot = () => state;
export function subscribeLocalUpdate(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export function configureLocalUpdater(update: (reload?: boolean) => Promise<void>, source?: Pick<ServiceWorkerRegistration, 'waiting'>) {
  updater = update;
  registration = source;
}
export function setLocalReloadGuard(guard: () => boolean) {
  canReload = guard;
  return () => { if (canReload === guard) canReload = () => false; };
}
function clearActivation() {
  if (pending) window.clearTimeout(pending.timer);
  pending = undefined;
}

function promptAgain(failed = false) {
  clearActivation();
  publish({ available: true, applying: false, failed, prompt: state.prompt + 1 });
}

export function markLocalUpdateAvailable() {
  if (pending?.target && registration?.waiting === pending.target) return;
  if (!registration || registration.waiting) controlledUpdate = false;
  promptAgain();
}

// Observe once for the lifetime of the document, regardless of Workbox isUpdate.
export function observeLocalController(container: ServiceWorkerContainer) {
  let previous = container.controller;
  container.addEventListener('controllerchange', () => {
    const current = container.controller;
    const prior = previous;
    previous = current;
    if (prior === current) return;
    if (!current) {
      controlledUpdate = false;
      promptAgain(true);
    } else if (prior || state.available) {
      // Only the initial claim without a prompt is silent. A new claim after
      // controller loss or an external activation lets the tab retry safely.
      localWorkerNeedsReload();
    }
  });
}

/** The activation can originate in another tab, or arrive after consent expired. */
export function localWorkerNeedsReload() {
  const attempt = pending;
  clearActivation();
  controlledUpdate = !registration?.waiting;
  if (attempt && controlledUpdate && Date.now() < attempt.expires &&
      (!attempt.target || navigator.serviceWorker.controller === attempt.target) && canReload()) {
    reload();
  } else promptAgain();
}

export async function requestLocalUpdate(): Promise<boolean> {
  if (!state.available || state.applying || !updater || !canReload()) return false;
  // A newer waiting worker takes precedence over a previous controller change.
  const target = registration?.waiting ?? undefined;
  if (!target && controlledUpdate) {
    reload();
    return true;
  }
  if (registration && !target) {
    promptAgain(true);
    return false;
  }
  const attempt: Activation = {
    target, expires: Date.now() + activationTimeout,
    timer: window.setTimeout(() => { if (pending === attempt) promptAgain(true); }, activationTimeout),
  };
  pending = attempt;
  publish({ ...state, applying: true, failed: false });
  try {
    // Resolving the send does not mean the new worker controls this page.
    await updater(true);
    return true;
  } catch {
    if (pending === attempt) promptAgain(true);
    return false;
  }
}

/** Test harness observer, not an application navigation API. */
export function resetLocalUpdateForTest(reloadObserver?: () => void) {
  clearActivation(); registration = undefined; updater = undefined; controlledUpdate = false; canReload = () => false;
  reload = reloadObserver ?? (() => window.location.reload());
  publish({ available: false, applying: false, failed: false, prompt: 0 });
}
