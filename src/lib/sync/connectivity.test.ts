import { describe, expect, test, vi } from 'vitest';
import { createConnectivityMonitor } from './connectivity';

describe('createConnectivityMonitor', () => {
  test('reports online/offline based on navigator and browser events', async () => {
    let navOnline = true;
    const target = new EventTarget();
    const monitor = createConnectivityMonitor({
      eventTarget: target,
      getNavigatorOnline: () => navOnline,
    });

    const events: string[] = [];
    const unsub = monitor.subscribe((s) => events.push(s));
    monitor.start();

    expect(monitor.isOnline()).toBe(true);
    expect(await monitor.check()).toBe(true);

    navOnline = false;
    target.dispatchEvent(new Event('offline'));
    expect(monitor.isOnline()).toBe(false);
    expect(await monitor.check()).toBe(false);

    navOnline = true;
    target.dispatchEvent(new Event('online'));
    expect(monitor.isOnline()).toBe(true);
    expect(events).toEqual(['offline', 'online']);

    unsub();
    monitor.stop();
  });

  test('supports simulated offline override independently of navigator.onLine', async () => {
    const probe = vi.fn(async () => true);
    const monitor = createConnectivityMonitor({
      getNavigatorOnline: () => true,
      probe,
    });

    expect(await monitor.check()).toBe(true);
    expect(probe).toHaveBeenCalledTimes(1);

    monitor.setSimulatedOffline(true);
    expect(monitor.isSimulatedOffline()).toBe(true);
    expect(monitor.isOnline()).toBe(false);
    expect(await monitor.check()).toBe(false);
    // Probe should NOT run when simulated offline
    expect(probe).toHaveBeenCalledTimes(1);

    monitor.setSimulatedOffline(false);
    expect(monitor.isOnline()).toBe(true);
    expect(await monitor.check()).toBe(true);
    expect(probe).toHaveBeenCalledTimes(2);
  });

  test('treats failing reachability probe as offline', async () => {
    const monitor = createConnectivityMonitor({
      getNavigatorOnline: () => true,
      probe: async () => {
        throw new Error('network timeout');
      },
    });

    expect(await monitor.check()).toBe(false);
    expect(monitor.getState()).toBe('offline');
  });
});
