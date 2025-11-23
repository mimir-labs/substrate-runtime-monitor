import { describe, expect, it, vi } from 'vitest';
import { BaseNotifier } from '../../notifiers/base.js';
import type { NotificationPayload, RuntimeUpgrade } from '../../types/index.js';

class TestNotifier extends BaseNotifier {
  public sendNotificationMock = vi.fn();

  protected async sendNotification(
    payload: NotificationPayload,
  ): Promise<void> {
    this.sendNotificationMock(payload);
  }

  public testFormatPlainText(upgrade: RuntimeUpgrade): string {
    return this.formatPlainText(upgrade);
  }

  public testFormatMarkdown(upgrade: RuntimeUpgrade): string {
    return this.formatMarkdown(upgrade);
  }

  public testFormatHtml(upgrade: RuntimeUpgrade): string {
    return this.formatHtml(upgrade);
  }
}

describe('BaseNotifier', () => {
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

  describe('notify', () => {
    it('should call sendNotification when enabled', async () => {
      const notifier = new TestNotifier(true);

      await notifier.notify(mockPayload);

      expect(notifier.sendNotificationMock).toHaveBeenCalledWith(mockPayload);
    });

    it('should throw error when disabled', async () => {
      const notifier = new TestNotifier(false);

      await expect(notifier.notify(mockPayload)).rejects.toThrow(
        'Notifier is not enabled',
      );
      expect(notifier.sendNotificationMock).not.toHaveBeenCalled();
    });
  });

  describe('isEnabled', () => {
    it('should return true when enabled', () => {
      const notifier = new TestNotifier(true);
      expect(notifier.isEnabled()).toBe(true);
    });

    it('should return false when disabled', () => {
      const notifier = new TestNotifier(false);
      expect(notifier.isEnabled()).toBe(false);
    });
  });

  describe('formatPlainText', () => {
    it('should format upgrade as plain text', () => {
      const notifier = new TestNotifier(true);
      const text = notifier.testFormatPlainText(mockUpgrade);

      expect(text).toContain('Runtime Upgrade Detected');
      expect(text).toContain('Chain: Polkadot');
      expect(text).toContain('Block: 12345678');
      expect(text).toContain('Hash: 0xabcdef1234567890');
      expect(text).toContain('Version: 9420 → 9430');
      expect(text).toContain('2023-11-14');
    });
  });

  describe('formatMarkdown', () => {
    it('should format upgrade as Markdown', () => {
      const notifier = new TestNotifier(true);
      const markdown = notifier.testFormatMarkdown(mockUpgrade);

      expect(markdown).toContain('## ');
      expect(markdown).toContain('**Chain:** Polkadot');
      expect(markdown).toContain('**Block:** 12345678');
      expect(markdown).toContain('`0xabcdef1234567890`');
      expect(markdown).toContain('**Version:** 9420 → 9430');
    });
  });

  describe('formatHtml', () => {
    it('should format upgrade as HTML', () => {
      const notifier = new TestNotifier(true);
      const html = notifier.testFormatHtml(mockUpgrade);

      expect(html).toContain('<h2>');
      expect(html).toContain('<table>');
      expect(html).toContain('<strong>Chain:</strong>');
      expect(html).toContain('Polkadot');
      expect(html).toContain('<code>0xabcdef1234567890</code>');
      expect(html).toContain('9420 → 9430');
    });
  });
});
