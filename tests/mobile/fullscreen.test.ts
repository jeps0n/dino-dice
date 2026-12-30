import { afterEach, describe, expect, it, vi } from 'vitest';
import { leaveFullscreen, lockLandscape, requestFullscreen, supportsFullscreen, unlockOrientation } from '../../src/mobile/fullscreen';

afterEach(() => vi.unstubAllGlobals());

describe('Optional fullscreen and orientation capabilities', () => {
  it('requires both enabled fullscreen and an actual request method', () => {
    vi.stubGlobal('document', { fullscreenEnabled: true, documentElement: {} });
    expect(supportsFullscreen()).toBe(false);
    vi.stubGlobal('document', { fullscreenEnabled: true, documentElement: { requestFullscreen: vi.fn() } });
    expect(supportsFullscreen()).toBe(true);
  });

  it('does not request fullscreen when unavailable', async () => {
    const request = vi.fn();
    vi.stubGlobal('document', { fullscreenEnabled: false, documentElement: { requestFullscreen: request } });
    expect(await requestFullscreen()).toBe(false);
    expect(request).not.toHaveBeenCalled();
  });

  it('requests the document root and recognizes successful entry', async () => {
    const doc = { fullscreenEnabled: true, fullscreenElement: null as unknown, documentElement: { requestFullscreen: vi.fn() } };
    doc.documentElement.requestFullscreen.mockImplementation(async () => {
      doc.fullscreenElement = doc.documentElement;
    });
    vi.stubGlobal('document', doc);
    expect(await requestFullscreen()).toBe(true);
    expect(doc.documentElement.requestFullscreen).toHaveBeenCalledOnce();
    expect(doc.documentElement.requestFullscreen).toHaveBeenCalledWith({ navigationUI: 'hide' });
  });

  it('falls back after a rejected request', async () => {
    vi.stubGlobal('document', {
      fullscreenEnabled: true,
      documentElement: { requestFullscreen: vi.fn().mockRejectedValue(new Error('Denied')) },
    });
    expect(await requestFullscreen()).toBe(false);
  });

  it('falls back when the request completes without fullscreen', async () => {
    vi.stubGlobal('document', {
      fullscreenEnabled: true, fullscreenElement: null,
      documentElement: { requestFullscreen: vi.fn().mockResolvedValue(undefined) },
    });
    expect(await requestFullscreen()).toBe(false);
  });

  it('requests landscape only when locking is available', async () => {
    const lock = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('screen', { orientation: { lock } });
    await lockLandscape();
    expect(lock).toHaveBeenCalledWith('landscape');
  });

  it('accepts manual rotation when locking fails', async () => {
    vi.stubGlobal('screen', { orientation: { lock: vi.fn().mockRejectedValue(new Error('Unsupported')) } });
    await expect(lockLandscape()).resolves.toBeUndefined();
  });

  it('tolerates missing orientation APIs', async () => {
    vi.stubGlobal('screen', {});
    await expect(lockLandscape()).resolves.toBeUndefined();
    expect(unlockOrientation).not.toThrow();
  });

  it('releases orientation and exits document fullscreen', async () => {
    const unlock = vi.fn();
    const exit = vi.fn().mockResolvedValue(undefined);
    const root = {};
    vi.stubGlobal('screen', { orientation: { unlock } });
    vi.stubGlobal('document', { fullscreenElement: root, documentElement: root, exitFullscreen: exit });
    await leaveFullscreen();
    expect(unlock).toHaveBeenCalledOnce();
    expect(exit).toHaveBeenCalledOnce();
  });

  it('does not exit unrelated fullscreen elements', async () => {
    const exit = vi.fn();
    vi.stubGlobal('screen', {});
    vi.stubGlobal('document', { fullscreenElement: {}, documentElement: {}, exitFullscreen: exit });
    await leaveFullscreen();
    expect(exit).not.toHaveBeenCalled();
  });

  it('keeps the launch flow usable if exit is rejected', async () => {
    const root = {};
    vi.stubGlobal('screen', { orientation: { unlock: vi.fn().mockImplementation(() => { throw Error(); }) } });
    vi.stubGlobal('document', { fullscreenElement: root, documentElement: root, exitFullscreen: vi.fn().mockRejectedValue(new Error()) });
    await expect(leaveFullscreen()).resolves.toBeUndefined();
  });
});
