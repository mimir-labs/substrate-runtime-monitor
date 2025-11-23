/**
 * Webhook notifier for sending HTTP POST notifications
 */

import type { NotificationPayload, WebhookConfig } from '../types/index.js';
import { BaseNotifier } from './base.js';

/**
 * Sends notifications via HTTP webhook
 */
export class WebhookNotifier extends BaseNotifier {
  private config: WebhookConfig;

  /**
   * Create a new webhook notifier
   * @param config - Webhook configuration
   */
  constructor(config: WebhookConfig) {
    super(config.enabled);
    this.config = config;
  }

  /**
   * Send notification via webhook
   * @param payload - Notification payload
   */
  protected async sendNotification(
    payload: NotificationPayload,
  ): Promise<void> {
    const timeout = this.config.timeout || 10_000;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);

      const response = await fetch(this.config.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...this.config.headers,
        },
        body: JSON.stringify({
          event: 'runtime_upgrade',
          upgrade: payload.upgrade,
          metadata: payload.metadata,
          timestamp: Date.now(),
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(
          `Webhook request failed: ${response.status} ${response.statusText}`,
        );
      }
    } catch (error) {
      if ((error as Error).name === 'AbortError') {
        throw new Error(`Webhook request timed out after ${timeout}ms`);
      }
      throw new Error(
        `Webhook notification failed: ${(error as Error).message}`,
      );
    }
  }
}
