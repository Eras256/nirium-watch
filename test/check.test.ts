import { describe, it, expect, vi, afterEach } from 'vitest';
import { isPaused, ourWalletIsEmpty } from '../src/check.js';
import { alertOnStateChange } from '../src/pullcord.js';
import type { CheckState, HistoryRecord } from '../src/types.js';

const rec = (state: CheckState): HistoryRecord => ({
  ts: '2026-12-25T20:16:38Z', endpoint: 'https://example.test/paid', facilitator: 'test', http402: true,
  paid: state === 'ok', tx: null, verified: state === 'ok', state, latencyMs: 1, error: null, cid: null,
});

afterEach(() => { vi.unstubAllGlobals(); delete process.env.PULLCORD_ALERT_SECRET; });

describe('when our own wallet cannot pay', () => {
  it('knows the USDC contract error for a balance that is too low', () => {
    expect(ourWalletIsEmpty('Failed to create payment payload: Stellar simulation failed with error message: HostError: Error(Contract, #10)')).toBe(true);
  });

  it('does not hide other failures', () => {
    for (const e of [null, '', 'expected 200 after payment, got 402', 'HostError: Error(Contract, #100)', 'HostError: Error(Auth, #10)']) {
      expect(ourWalletIsEmpty(e)).toBe(false);
    }
  });

  it('sends no alert about the seller', async () => {
    process.env.PULLCORD_ALERT_SECRET = 'test-only';
    const fetchMock = vi.fn(async () => new Response('{}'));
    vi.stubGlobal('fetch', fetchMock);
    await alertOnStateChange(rec('ok'), rec('unchecked'));
    expect(fetchMock).not.toHaveBeenCalled();
    await alertOnStateChange(rec('ok'), rec('degraded'));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('pause', () => {
  it('stops the Fly worker and nothing else', () => {
    expect(isPaused({ FLY_APP_NAME: 'nirium-watch' })).toBe(true);
    expect(isPaused({})).toBe(false);
  });
});
