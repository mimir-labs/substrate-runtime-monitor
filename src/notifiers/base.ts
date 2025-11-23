/**
 * Base notifier interface and utilities
 */

import type { NotificationPayload, RuntimeUpgrade } from '../types/index.js';

/**
 * Abstract base class for all notifiers
 */
export abstract class BaseNotifier {
  protected enabled: boolean;

  /**
   * Create a new notifier
   * @param enabled - Whether notifier is enabled
   */
  constructor(enabled: boolean) {
    this.enabled = enabled;
  }

  /**
   * Send notification
   * @param payload - Notification payload
   * @throws Error if notification fails
   */
  public async notify(payload: NotificationPayload): Promise<void> {
    if (!this.enabled) {
      throw new Error('Notifier is not enabled');
    }

    await this.sendNotification(payload);
  }

  /**
   * Implementation-specific notification sending
   * @param payload - Notification payload
   */
  protected abstract sendNotification(
    payload: NotificationPayload,
  ): Promise<void>;

  /**
   * Check if notifier is enabled
   * @returns True if enabled
   */
  public isEnabled(): boolean {
    return this.enabled;
  }

  /**
   * Format upgrade information as plain text
   * @param upgrade - Runtime upgrade data
   * @returns Formatted text message
   */
  protected formatPlainText(upgrade: RuntimeUpgrade): string {
    return [
      '🔄 Runtime Upgrade Detected',
      '',
      `Chain: ${upgrade.chainName}`,
      `Block: ${upgrade.blockNumber}`,
      `Hash: ${upgrade.blockHash}`,
      `Version: ${upgrade.previousVersion} → ${upgrade.newVersion}`,
      `Time: ${new Date(upgrade.timestamp).toISOString()}`,
    ].join('\n');
  }

  /**
   * Format upgrade information as Markdown
   * @param upgrade - Runtime upgrade data
   * @returns Formatted Markdown message
   */
  protected formatMarkdown(upgrade: RuntimeUpgrade): string {
    return [
      '## 🔄 Runtime Upgrade Detected',
      '',
      `**Chain:** ${upgrade.chainName}`,
      `**Block:** ${upgrade.blockNumber}`,
      `**Hash:** \`${upgrade.blockHash}\``,
      `**Version:** ${upgrade.previousVersion} → ${upgrade.newVersion}`,
      `**Time:** ${new Date(upgrade.timestamp).toISOString()}`,
    ].join('\n');
  }

  /**
   * Format upgrade information as HTML
   * @param upgrade - Runtime upgrade data
   * @returns Formatted HTML message
   */
  protected formatHtml(upgrade: RuntimeUpgrade): string {
    return `
      <h2>🔄 Runtime Upgrade Detected</h2>
      <table>
        <tr><td><strong>Chain:</strong></td><td>${upgrade.chainName}</td></tr>
        <tr><td><strong>Block:</strong></td><td>${upgrade.blockNumber}</td></tr>
        <tr><td><strong>Hash:</strong></td><td><code>${upgrade.blockHash}</code></td></tr>
        <tr><td><strong>Version:</strong></td><td>${upgrade.previousVersion} → ${upgrade.newVersion}</td></tr>
        <tr><td><strong>Time:</strong></td><td>${new Date(upgrade.timestamp).toISOString()}</td></tr>
      </table>
    `;
  }
}
