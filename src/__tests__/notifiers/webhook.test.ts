import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WebhookNotifier } from '../../notifiers/webhook.js';
import type {
  NotificationPayload,
  RuntimeUpgrade,
  WebhookConfig,
} from '../../types/index.js';

describe('WebhookNotifier', () => {
  const mockUpgrade: RuntimeUpgrade = {
    blockNumber: 12345678,
    blockHash: '0xabcdef1234567890',
    previousVersion: 9420,
    newVersion: 9430,
    timestamp: 1700000000000,
    chainName: 'Polkadot',
  };

  const mockPayload: NotificationPayload = {
    upgrade: mockUpgrade,
    metadata: { totalUpgrades: 42 },
  };

  const mockConfig: WebhookConfig = {
    enabled: true,
    url: 'https://example.com/webhook',
    headers: { Authorization: 'Bearer test-token' },
    timeout: 5000,
  };

  let originalFetch: typeof global.fetch;

  beforeEach(() => {
    originalFetch = global.fetch;
    vi.useFakeTimers();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.useRealTimers();
  });

  it('should send POST request with correct payload', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
    });
    global.fetch = mockFetch;

    const notifier = new WebhookNotifier(mockConfig);
    await notifier.notify(mockPayload);

    expect(mockFetch).toHaveBeenCalledWith(
      'https://example.com/webhook',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'Content-Type': 'application/json',
          Authorization: 'Bearer test-token',
        }),
      }),
    );

    const callArgs = mockFetch.mock.calls[0];
    const body = JSON.parse(callArgs?.[1]?.body as string);
    expect(body.event).toBe('runtime_upgrade');
    expect(body.upgrade).toEqual(mockUpgrade);
    expect(body.metadata).toEqual({ totalUpgrades: 42 });
  });

  it('should throw error when response is not ok', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
    });
    global.fetch = mockFetch;

    const notifier = new WebhookNotifier(mockConfig);

    await expect(notifier.notify(mockPayload)).rejects.toThrow(
      'Webhook request failed: 500 Internal Server Error',
    );
  });

  it('should throw error when fetch fails', async () => {
    const mockFetch = vi.fn().mockRejectedValue(new Error('Network error'));
    global.fetch = mockFetch;

    const notifier = new WebhookNotifier(mockConfig);

    await expect(notifier.notify(mockPayload)).rejects.toThrow(
      'Webhook notification failed: Network error',
    );
  });

  it('should throw timeout error when request times out', async () => {
    const abortError = new Error('Aborted');
    abortError.name = 'AbortError';

    const mockFetch = vi.fn().mockRejectedValue(abortError);
    global.fetch = mockFetch;

    const notifier = new WebhookNotifier(mockConfig);

    await expect(notifier.notify(mockPayload)).rejects.toThrow(
      'Webhook request timed out after 5000ms',
    );
  });

  it('should use default timeout when not specified', async () => {
    const configWithoutTimeout: WebhookConfig = {
      enabled: true,
      url: 'https://example.com/webhook',
    };

    const abortError = new Error('Aborted');
    abortError.name = 'AbortError';

    const mockFetch = vi.fn().mockRejectedValue(abortError);
    global.fetch = mockFetch;

    const notifier = new WebhookNotifier(configWithoutTimeout);

    await expect(notifier.notify(mockPayload)).rejects.toThrow(
      'Webhook request timed out after 10000ms',
    );
  });

  it('should not send notification when disabled', async () => {
    const mockFetch = vi.fn();
    global.fetch = mockFetch;

    const disabledConfig: WebhookConfig = {
      ...mockConfig,
      enabled: false,
    };

    const notifier = new WebhookNotifier(disabledConfig);

    await expect(notifier.notify(mockPayload)).rejects.toThrow(
      'Notifier is not enabled',
    );
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
