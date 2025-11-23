/**
 * Core runtime upgrade monitor
 */

import type { Header } from '@polkadot/types/interfaces';
import type { BaseNotifier } from '../notifiers/base.js';
import { StateManager } from '../storage/state-manager.js';
import type {
  AppConfig,
  NotificationPayload,
  RuntimeUpgrade,
} from '../types/index.js';
import { ChainClient } from './chain-client.js';
import { recoverMissedUpgrades } from './recovery.js';

/**
 * Main monitor orchestrating runtime upgrade detection
 */
export class RuntimeMonitor {
  private config: AppConfig;
  private chainClient: ChainClient;
  private stateManager: StateManager;
  private notifiers: BaseNotifier[] = [];
  private isRunning = false;
  private pollTimer: NodeJS.Timeout | null = null;
  private lastPollVersion: number | null = null;

  /**
   * Create a new runtime monitor
   * @param config - Application configuration
   * @param notifiers - Array of notifier instances
   */
  constructor(config: AppConfig, notifiers: BaseNotifier[] = []) {
    this.config = config;
    this.notifiers = notifiers;

    this.chainClient = new ChainClient(config.chain);

    this.stateManager = new StateManager(config.storage.statePath);
  }

  /**
   * Start monitoring the chain
   */
  public async start(): Promise<void> {
    if (this.isRunning) {
      console.warn('Monitor is already running');
      return;
    }

    console.log('='.repeat(60));
    console.log('Substrate Runtime Monitor Starting');
    console.log('='.repeat(60));
    console.log(`Endpoint: ${this.config.chain.endpoint}`);
    console.log(`Poll Interval: ${this.config.monitor.pollInterval / 1000}s`);
    console.log(
      `Max Recovery Blocks: ${this.config.monitor.maxRecoveryBlocks}`,
    );
    console.log('='.repeat(60));

    try {
      // Connect to chain
      const api = await this.chainClient.connect();
      const chainName = this.chainClient.getChainName() ?? 'Unknown';
      console.log(`Chain: ${chainName}`);

      // Get current chain state
      const currentBlock = (await api.rpc.chain.getHeader()).number.toNumber();
      const currentVersion = api.runtimeVersion.specVersion.toNumber();

      console.log(`Current block: ${currentBlock}`);
      console.log(`Current runtime version: ${currentVersion}`);

      const state = this.stateManager.getState();
      console.log(`Last tracked block: ${state.lastBlockNumber || 'none'}`);
      console.log(
        `Last tracked version: ${state.lastRuntimeVersion || 'none'}`,
      );
      console.log(`Total upgrades detected: ${state.totalUpgrades}`);
      console.log('='.repeat(60));

      // Perform recovery if needed
      await this.performRecoveryIfNeeded(currentBlock, currentVersion);

      // Start block subscription
      await this.subscribeToBlocks();

      // Start periodic version polling
      this.startVersionPolling();

      this.isRunning = true;
      console.log('✓ Monitor is now running\n');
    } catch (error) {
      console.error('Failed to start monitor:', error);
      throw error;
    }
  }

  /**
   * Stop monitoring
   */
  public async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    console.log('\nStopping monitor...');

    // Clear polling timer
    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }

    // Disconnect from chain (automatically cleans up subscriptions)
    await this.chainClient.disconnect();

    this.isRunning = false;
    console.log('✓ Monitor stopped');
  }

  /**
   * Perform recovery scan if gap detected
   */
  private async performRecoveryIfNeeded(
    currentBlock: number,
    currentVersion: number,
  ): Promise<void> {
    const lastBlock = this.stateManager.getLastBlock();
    const lastVersion = this.stateManager.getLastRuntimeVersion();

    // First run - initialize state
    if (lastBlock === 0) {
      console.log('First run - initializing state');
      this.stateManager.updateLastBlock(currentBlock);
      this.stateManager.updateRuntimeVersion(currentVersion);
      return;
    }

    // Check for block gap
    const blockGap = currentBlock - lastBlock;

    if (blockGap <= 1) {
      console.log('No block gap detected, continuing normal operation');
      return;
    }

    console.log(`Block gap detected: ${blockGap} blocks`);

    // Check if version changed
    if (currentVersion === lastVersion) {
      console.log('Runtime version unchanged, updating last block');
      this.stateManager.updateLastBlock(currentBlock);
      return;
    }

    console.log(`Version change detected: ${lastVersion} → ${currentVersion}`);
    console.log('Starting recovery process...');

    const api = this.chainClient.getApi();
    if (!api) {
      throw new Error('API not connected');
    }

    const chainName = this.chainClient.getChainName() ?? 'Unknown';
    const result = await recoverMissedUpgrades(
      api,
      lastBlock,
      currentBlock,
      this.config.monitor.maxRecoveryBlocks,
      chainName,
    );

    console.log(`Recovery found ${result.upgrades.length} upgrade(s)`);

    // Process recovered upgrades
    for (const upgrade of result.upgrades) {
      await this.processUpgrade(upgrade);
    }

    // Update state to current block
    this.stateManager.updateLastBlock(currentBlock);
    this.stateManager.updateRuntimeVersion(currentVersion);
  }

  /**
   * Subscribe to new blocks
   */
  private async subscribeToBlocks(): Promise<void> {
    const api = this.chainClient.getApi();
    if (!api) {
      throw new Error('API not connected');
    }

    console.log('Subscribing to new blocks...');

    await api.rpc.chain.subscribeNewHeads(async (header) => {
      await this.handleNewBlock(header);
    });
  }

  /**
   * Handle new block header
   */
  private async handleNewBlock(header: Header): Promise<void> {
    const blockNumber = header.number.toNumber();
    const blockHash = header.hash.toHex();

    const api = this.chainClient.getApi();
    if (!api) {
      console.error('API not available');
      return;
    }

    try {
      // Get runtime version at this block
      const version = await api.rpc.state.getRuntimeVersion(blockHash);
      const specVersion = version.specVersion.toNumber();

      const lastVersion = this.stateManager.getLastRuntimeVersion();

      // Check for version change
      if (specVersion !== lastVersion) {
        console.log(`\n🔄 Runtime upgrade detected at block ${blockNumber}!`);

        const timestamp = await this.getBlockTimestamp(blockHash);

        const upgrade: RuntimeUpgrade = {
          blockNumber,
          blockHash,
          previousVersion: lastVersion,
          newVersion: specVersion,
          timestamp,
          chainName: this.chainClient.getChainName() ?? 'Unknown',
        };

        await this.processUpgrade(upgrade);
      }

      // Update state
      this.stateManager.updateLastBlock(blockNumber);
      this.stateManager.updateRuntimeVersion(specVersion);

      // Log progress periodically
      if (blockNumber % 100 === 0) {
        console.log(
          `[${new Date().toISOString()}] Processed block ${blockNumber}, version ${specVersion}`,
        );
      }
    } catch (error) {
      console.error(`Error processing block ${blockNumber}:`, error);
    }
  }

  /**
   * Start periodic version polling as fallback
   */
  private startVersionPolling(): void {
    const interval = this.config.monitor.pollInterval;

    console.log(`Starting version polling every ${interval / 1000}s\n`);

    const poll = async (): Promise<void> => {
      try {
        const api = this.chainClient.getApi();
        if (!(api && this.chainClient.isConnected())) {
          console.warn('Skipping poll - not connected');
          return;
        }

        const currentVersion = api.runtimeVersion.specVersion.toNumber();

        if (
          this.lastPollVersion !== null &&
          currentVersion !== this.lastPollVersion
        ) {
          console.log(
            `\n🔔 Version change detected via polling: ${this.lastPollVersion} → ${currentVersion}`,
          );
          console.log(
            'Note: This indicates the subscription may have missed the upgrade event',
          );
        }

        this.lastPollVersion = currentVersion;
      } catch (error) {
        console.error('Error during version polling:', error);
      }

      // Schedule next poll
      this.pollTimer = setTimeout(poll, interval);
    };

    // Start first poll
    this.pollTimer = setTimeout(poll, interval);
  }

  /**
   * Process detected runtime upgrade
   */
  private async processUpgrade(upgrade: RuntimeUpgrade): Promise<void> {
    console.log('='.repeat(60));
    console.log('RUNTIME UPGRADE DETECTED');
    console.log('='.repeat(60));
    console.log(`Chain:            ${upgrade.chainName}`);
    console.log(`Block Number:     ${upgrade.blockNumber}`);
    console.log(`Block Hash:       ${upgrade.blockHash}`);
    console.log(`Previous Version: ${upgrade.previousVersion}`);
    console.log(`New Version:      ${upgrade.newVersion}`);
    console.log(
      `Timestamp:        ${new Date(upgrade.timestamp).toISOString()}`,
    );
    console.log('='.repeat(60));

    // Record in state
    this.stateManager.recordUpgrade(upgrade.blockNumber, upgrade.newVersion);

    // Send notifications
    await this.sendNotifications(upgrade);
  }

  /**
   * Send notifications through all configured notifiers
   */
  private async sendNotifications(upgrade: RuntimeUpgrade): Promise<void> {
    if (this.notifiers.length === 0) {
      console.log('No notifiers configured');
      return;
    }

    const payload: NotificationPayload = {
      upgrade,
      metadata: {
        totalUpgrades: this.stateManager.getTotalUpgrades(),
      },
    };

    console.log(
      `\nSending notifications via ${this.notifiers.length} channel(s)...`,
    );

    const results = await Promise.allSettled(
      this.notifiers.map((notifier) => notifier.notify(payload)),
    );

    let successCount = 0;
    let failureCount = 0;

    results.forEach((result, index) => {
      const notifierName = this.notifiers[index]?.constructor.name;

      if (result.status === 'fulfilled') {
        console.log(`  ✓ ${notifierName}: Success`);
        successCount++;
      } else {
        console.error(`  ✗ ${notifierName}: Failed - ${result.reason}`);
        failureCount++;
      }
    });

    console.log(
      `Notification summary: ${successCount} sent, ${failureCount} failed\n`,
    );
  }

  /**
   * Get block timestamp
   */
  private async getBlockTimestamp(blockHash: string): Promise<number> {
    const api = this.chainClient.getApi();
    if (!api) {
      return Date.now();
    }

    try {
      const timestampQuery = await api.query.timestamp?.now.at(blockHash);
      return Number(timestampQuery?.toString() ?? Date.now());
    } catch (error) {
      console.warn(
        'Could not retrieve block timestamp, using current time',
        (error as Error).message,
      );
      return Date.now();
    }
  }

  /**
   * Get current monitor statistics
   */
  public getStats(): {
    isRunning: boolean;
    state: ReturnType<StateManager['getState']>;
    isConnected: boolean;
  } {
    return {
      isRunning: this.isRunning,
      state: this.stateManager.getState(),
      isConnected: this.chainClient.isConnected(),
    };
  }
}
