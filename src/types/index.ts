/**
 * Core type definitions for Substrate Runtime Monitor
 */

/**
 * Runtime upgrade event information
 */
export interface RuntimeUpgrade {
  /** Block number where upgrade occurred */
  blockNumber: number;
  /** Block hash */
  blockHash: string;
  /** Previous runtime spec version */
  previousVersion: number;
  /** New runtime spec version */
  newVersion: number;
  /** Upgrade timestamp */
  timestamp: number;
  /** Chain name */
  chainName: string;
}

/**
 * Monitor state persisted to disk
 */
export interface MonitorState {
  /** Last processed block number */
  lastBlockNumber: number;
  /** Last known runtime version */
  lastRuntimeVersion: number;
  /** Timestamp of last update */
  lastUpdateTimestamp: number;
  /** Total upgrades detected */
  totalUpgrades: number;
}

/**
 * Chain configuration
 */
export interface ChainConfig {
  /** WebSocket endpoint URL */
  endpoint: string;
}

/**
 * Monitor behavior configuration
 */
export interface MonitorConfig {
  /** Version polling interval in milliseconds (default: 1800000 = 30 min) */
  pollInterval: number;
  /** Maximum blocks to scan during recovery (default: 10000) */
  maxRecoveryBlocks: number;
}

/**
 * Webhook notifier configuration
 */
export interface WebhookConfig {
  enabled: boolean;
  /** Target webhook URL */
  url: string;
  /** Custom HTTP headers (optional) */
  headers?: Record<string, string> | undefined;
  /** Request timeout in milliseconds */
  timeout?: number | undefined;
}

/**
 * All notifier configurations
 */
export interface NotifiersConfig {
  webhook?: WebhookConfig;
}

/**
 * Storage configuration
 */
export interface StorageConfig {
  /** Path to state file */
  statePath: string;
}

/**
 * Complete application configuration
 */
export interface AppConfig {
  chain: ChainConfig;
  monitor: MonitorConfig;
  notifiers: NotifiersConfig;
  storage: StorageConfig;
}

/**
 * Notification message payload
 */
export interface NotificationPayload {
  upgrade: RuntimeUpgrade;
  /** Additional context or metadata */
  metadata?: Record<string, unknown> | undefined;
}
