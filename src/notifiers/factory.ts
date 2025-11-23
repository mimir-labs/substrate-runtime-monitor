/**
 * Notifier factory for creating notifier instances from configuration
 */

import type { NotifiersConfig } from '../types/index.js';
import type { BaseNotifier } from './base.js';
import { WebhookNotifier } from './webhook.js';

/**
 * Create notifier instances from configuration
 * @param config - Notifiers configuration
 * @returns Array of enabled notifier instances
 */
export function createNotifiers(config: NotifiersConfig): BaseNotifier[] {
  const notifiers: BaseNotifier[] = [];

  // Create webhook notifier
  if (config.webhook?.enabled) {
    notifiers.push(new WebhookNotifier(config.webhook));
  }

  console.log(`Initialized ${notifiers.length} notifier(s)`);

  return notifiers;
}
