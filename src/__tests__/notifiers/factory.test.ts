import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createNotifiers } from '../../notifiers/factory.js';
import type { NotifiersConfig } from '../../types/index.js';

describe('createNotifiers', () => {
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  it('should return empty array when no notifiers are configured', () => {
    const config: NotifiersConfig = {};
    const notifiers = createNotifiers(config);

    expect(notifiers).toHaveLength(0);
  });

  it('should create webhook notifier when enabled', () => {
    const config: NotifiersConfig = {
      webhook: {
        enabled: true,
        url: 'https://example.com/webhook',
      },
    };

    const notifiers = createNotifiers(config);

    expect(notifiers).toHaveLength(1);
    expect(notifiers[0]?.constructor.name).toBe('WebhookNotifier');
  });

  it('should not create webhook notifier when disabled', () => {
    const config: NotifiersConfig = {
      webhook: {
        enabled: false,
        url: 'https://example.com/webhook',
      },
    };

    const notifiers = createNotifiers(config);

    expect(notifiers).toHaveLength(0);
  });

  it('should log the number of initialized notifiers', () => {
    const consoleSpy = vi.spyOn(console, 'log');
    const config: NotifiersConfig = {
      webhook: {
        enabled: true,
        url: 'https://example.com/webhook',
      },
    };

    createNotifiers(config);

    expect(consoleSpy).toHaveBeenCalledWith('Initialized 1 notifier(s)');
  });
});
