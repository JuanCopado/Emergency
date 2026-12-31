import { beforeEach, describe, expect, it, vi } from 'vitest';
import { checkLocalUpdate, configureLocalUpdater, localUpdateSnapshot, localWorkerNeedsReload, markLocalUpdateAvailable, observeLocalController,
  requestLocalUpdate, resetLocalUpdateForTest, setLocalReloadGuard, subscribeLocalUpdate } from '../lib/localUpdate';
import { localRevisionHeaders } from '../lib/individualTransport';

describe('individual update consent and transport identity', () => {
  const reload = vi.fn();
  beforeEach(() => { reload.mockClear(); resetLocalUpdateForTest(reload); });

  it('defers background checks offline, retries online and never grants reload consent', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const update = vi.fn().mockRejectedValueOnce(new TypeError('Unreachable')).mockResolvedValue(undefined);
    try {
      markLocalUpdateAvailable();
      const before = localUpdateSnapshot();
      await checkLocalUpdate({ update });
      await checkLocalUpdate({ update });
      expect(update).not.toHaveBeenCalled();
      online.mockReturnValue(true);
      await checkLocalUpdate({ update });
      expect(update).toHaveBeenCalledTimes(1);
      await checkLocalUpdate({ update });
      expect(update).toHaveBeenCalledTimes(2);
      expect(localUpdateSnapshot()).toEqual(before);
      expect(reload).not.toHaveBeenCalled();
    } finally { online.mockRestore(); }
  });

  it('does not add a local revision contract to ordinary builds', () => {
    expect(localRevisionHeaders('0', 'a'.repeat(40))).toEqual({});
    expect(localRevisionHeaders('1', 'a'.repeat(40))).toEqual({ 'X-Emergency-Revision': 'a'.repeat(40) });
    expect(localRevisionHeaders('1', '')).toEqual({ 'X-Emergency-Revision': '' });
  });
  it('never applies an update without an available prompt and explicit current-tab guard', async () => {
    const update = vi.fn().mockResolvedValue(undefined); configureLocalUpdater(update);
    expect(await requestLocalUpdate()).toBe(false);
    markLocalUpdateAvailable(); expect(await requestLocalUpdate()).toBe(false);
    expect(update).not.toHaveBeenCalled(); expect(reload).not.toHaveBeenCalled();
  });
  it('waits for worker control after consent instead of forcing an early page reload', async () => {
    const update = vi.fn().mockResolvedValue(undefined); configureLocalUpdater(update);
    setLocalReloadGuard(() => true); markLocalUpdateAvailable();
    expect(await requestLocalUpdate()).toBe(true); expect(update).toHaveBeenCalledWith(true);
    expect(reload).not.toHaveBeenCalled(); localWorkerNeedsReload(); expect(reload).toHaveBeenCalledTimes(1);
  });
  it('does not reload a tab merely because another tab activates a new worker', () => {
    setLocalReloadGuard(() => true); markLocalUpdateAvailable(); localWorkerNeedsReload();
    expect(reload).not.toHaveBeenCalled(); expect(localUpdateSnapshot().available).toBe(true);
  });
  it('rechecks episode safety when the worker changes after a click', async () => {
    let safe = true; configureLocalUpdater(vi.fn().mockResolvedValue(undefined));
    setLocalReloadGuard(() => safe); markLocalUpdateAvailable(); await requestLocalUpdate();
    safe = false; localWorkerNeedsReload();
    expect(reload).not.toHaveBeenCalled(); expect(localUpdateSnapshot().applying).toBe(false);
  });
  it('requires fresh per-tab consent even after an external update controls the tab', async () => {
    configureLocalUpdater(vi.fn().mockResolvedValue(undefined));
    markLocalUpdateAvailable(); localWorkerNeedsReload();
    expect(await requestLocalUpdate()).toBe(false); expect(reload).not.toHaveBeenCalled();
    setLocalReloadGuard(() => true); expect(await requestLocalUpdate()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
  });
  it('keeps preferences and reports failure without clearing storage or reloading', async () => {
    localStorage.setItem('emergency.theme', 'dark');
    const set = vi.spyOn(Storage.prototype, 'setItem'); const remove = vi.spyOn(Storage.prototype, 'removeItem');
    configureLocalUpdater(vi.fn().mockRejectedValue(new Error('worker unavailable')));
    setLocalReloadGuard(() => true); markLocalUpdateAvailable();
    expect(await requestLocalUpdate()).toBe(false); expect(localUpdateSnapshot().failed).toBe(true);
    expect(reload).not.toHaveBeenCalled(); expect(localStorage.getItem('emergency.theme')).toBe('dark');
    expect(set).not.toHaveBeenCalled(); expect(remove).not.toHaveBeenCalled();
    set.mockRestore(); remove.mockRestore();
  });
  it('drops the guard when the owning component unmounts', async () => {
    configureLocalUpdater(vi.fn().mockResolvedValue(undefined)); markLocalUpdateAvailable();
    const dispose = setLocalReloadGuard(() => true); dispose();
    expect(await requestLocalUpdate()).toBe(false);
  });
  it('notifies subscribers and stops notifying after unsubscribe', () => {
    const listener = vi.fn(); const stop = subscribeLocalUpdate(listener);
    markLocalUpdateAvailable(); expect(listener).toHaveBeenCalledTimes(1);
    stop(); markLocalUpdateAvailable(); expect(listener).toHaveBeenCalledTimes(1);
  });
  it('does not issue duplicate worker activation messages while applying', async () => {
    const update = vi.fn().mockResolvedValue(undefined); configureLocalUpdater(update);
    setLocalReloadGuard(() => true); markLocalUpdateAvailable();
    expect(await requestLocalUpdate()).toBe(true); expect(await requestLocalUpdate()).toBe(false);
    expect(update).toHaveBeenCalledTimes(1);
  });
  it('activates a new waiting version after an earlier external takeover', async () => {
    const update = vi.fn().mockResolvedValue(undefined);
    configureLocalUpdater(update); setLocalReloadGuard(() => true);
    markLocalUpdateAvailable(); localWorkerNeedsReload();
    markLocalUpdateAvailable();
    expect(await requestLocalUpdate()).toBe(true);
    expect(update).toHaveBeenCalledExactlyOnceWith(true);
    expect(reload).not.toHaveBeenCalled();
    localWorkerNeedsReload();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('expires a missing acknowledgement and ignores late control without fresh consent', async () => {
    vi.useFakeTimers();
    try {
      configureLocalUpdater(vi.fn().mockResolvedValue(undefined));
      setLocalReloadGuard(() => true); markLocalUpdateAvailable();
      await requestLocalUpdate();
      vi.advanceTimersByTime(15_000);
      expect(localUpdateSnapshot()).toMatchObject({ applying: false, failed: true, available: true });
      localWorkerNeedsReload();
      expect(reload).not.toHaveBeenCalled();
      expect(await requestLocalUpdate()).toBe(true);
      expect(reload).toHaveBeenCalledTimes(1);
    } finally { vi.useRealTimers(); }
  });

  it('ignores a stale rejection after a retry and cancels the successful deadline', async () => {
    vi.useFakeTimers();
    try {
      let reject!: () => void;
      const first = new Promise<void>((_, fail) => { reject = () => fail(new Error('old')); });
      const update = vi.fn().mockReturnValueOnce(first).mockResolvedValue(undefined);
      configureLocalUpdater(update); setLocalReloadGuard(() => true); markLocalUpdateAvailable();
      const result = requestLocalUpdate();
      vi.advanceTimersByTime(15_000);
      expect(await requestLocalUpdate()).toBe(true);
      reject(); expect(await result).toBe(false);
      expect(localUpdateSnapshot().applying).toBe(true);
      localWorkerNeedsReload();
      vi.advanceTimersByTime(30_000);
      expect(reload).toHaveBeenCalledTimes(1);
      expect(localUpdateSnapshot().failed).toBe(false);
    } finally { vi.useRealTimers(); }
  });

  function workerHarness() {
    const container = Object.assign(new EventTarget(), { controller: null as ServiceWorker | null });
    const source = { waiting: null as ServiceWorker | null };
    const update = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { serviceWorker: container });
    observeLocalController(container as ServiceWorkerContainer);
    configureLocalUpdater(update, source);
    setLocalReloadGuard(() => true);
    const takeOver = (worker: ServiceWorker | null) => {
      container.controller = worker;
      if (source.waiting === worker) source.waiting = null;
      container.dispatchEvent(new Event('controllerchange'));
    };
    return { update, takeOver, source };
  }

  it('ignores the initial claim, activates the latest waiting worker and reloads once', async () => {
    const { source, takeOver, update } = workerHarness();
    try {
      takeOver({} as ServiceWorker);
      expect(localUpdateSnapshot().available).toBe(false);
      takeOver({} as ServiceWorker);
      const latest = {} as ServiceWorker;
      source.waiting = latest;
      expect(await requestLocalUpdate()).toBe(true);
      markLocalUpdateAvailable(); // Duplicate plugin notification for the same worker
      expect(update).toHaveBeenCalledExactlyOnceWith(true);
      expect(reload).not.toHaveBeenCalled();
      takeOver(latest); takeOver(latest);
      expect(reload).toHaveBeenCalledTimes(1);
    } finally { vi.unstubAllGlobals(); }
  });

  it('refuses a missing target, a different controller and a lost controller', async () => {
    const { source, takeOver, update } = workerHarness();
    try {
      takeOver({} as ServiceWorker); markLocalUpdateAvailable();
      expect(await requestLocalUpdate()).toBe(false);
      expect(update).not.toHaveBeenCalled();
      source.waiting = {} as ServiceWorker;
      await requestLocalUpdate();
      source.waiting = null;
      takeOver({} as ServiceWorker);
      expect(reload).not.toHaveBeenCalled();
      expect(localUpdateSnapshot().applying).toBe(false);
      takeOver(null);
      expect(await requestLocalUpdate()).toBe(false);
      expect(reload).not.toHaveBeenCalled();
    } finally { vi.unstubAllGlobals(); }
  });

  it('does not trust a suspended timer when the deadline has already passed', async () => {
    vi.useFakeTimers();
    try {
      configureLocalUpdater(vi.fn().mockResolvedValue(undefined));
      setLocalReloadGuard(() => true); markLocalUpdateAvailable();
      await requestLocalUpdate();
      vi.setSystemTime(Date.now() + 16_000);
      localWorkerNeedsReload();
      expect(reload).not.toHaveBeenCalled();
      expect(localUpdateSnapshot().applying).toBe(false);
    } finally { vi.useRealTimers(); }
  });

  it('acknowledges external control when the first controller arrives after a prompt', async () => {
    const { source, takeOver, update } = workerHarness();
    try {
      const next = {} as ServiceWorker;
      source.waiting = next; markLocalUpdateAvailable();
      takeOver(next);
      expect(reload).not.toHaveBeenCalled();
      expect(await requestLocalUpdate()).toBe(true);
      expect(update).not.toHaveBeenCalled();
      expect(reload).toHaveBeenCalledTimes(1);
    } finally { vi.unstubAllGlobals(); }
  });

  it('accepts a confirmed activation without an initial controller', async () => {
    const { source, takeOver } = workerHarness();
    try {
      const next = {} as ServiceWorker;
      source.waiting = next; markLocalUpdateAvailable();
      await requestLocalUpdate();
      takeOver(next);
      expect(reload).toHaveBeenCalledTimes(1);
    } finally { vi.unstubAllGlobals(); }
  });

  it('revokes consent on loss and permits explicit retry when control returns', async () => {
    const { source, takeOver } = workerHarness();
    try {
      takeOver({} as ServiceWorker);
      const next = {} as ServiceWorker;
      source.waiting = next; markLocalUpdateAvailable();
      await requestLocalUpdate();
      source.waiting = null;
      takeOver(null);
      expect(await requestLocalUpdate()).toBe(false);
      expect(localUpdateSnapshot()).toMatchObject({ failed: true, applying: false });
      takeOver(next);
      expect(reload).not.toHaveBeenCalled();
      expect(localUpdateSnapshot()).toMatchObject({ failed: false, applying: false });
      expect(await requestLocalUpdate()).toBe(true);
      expect(reload).toHaveBeenCalledTimes(1);
    } finally { vi.unstubAllGlobals(); }
  });
});
