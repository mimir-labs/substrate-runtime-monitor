/**
 * Substrate chain client using WsProvider's built-in auto-reconnection
 */

import { ApiPromise, WsProvider } from '@polkadot/api';
import type { ProviderInterface } from '@polkadot/rpc-provider/types';
import type { ChainConfig } from '../types/index.js';

/**
 * Manages connection to Substrate chain
 */
export class ChainClient {
  private config: ChainConfig;
  private api: ApiPromise | null = null;
  private _chainName: string | null = null;

  constructor(config: ChainConfig) {
    this.config = config;
  }

  /**
   * Connect to the chain
   * @returns Connected API instance
   */
  public async connect(): Promise<ApiPromise> {
    if (this.api?.isConnected) {
      return this.api;
    }

    console.log(`Connecting to ${this.config.endpoint}...`);

    // WsProvider with default auto-reconnect (2500ms interval)
    const provider = new WsProvider(this.config.endpoint);

    // Create API instance
    this.api = await ApiPromise.create({
      provider: provider as ProviderInterface,
      noInitWarn: true,
    });
    await this.api.isReady;

    // Get chain info
    this._chainName = (await this.api.rpc.system.chain()).toString();
    const version = this.api.runtimeVersion;

    console.log(
      `✓ Connected to ${this._chainName} (runtime version: ${version.specVersion})`,
    );

    return this.api;
  }

  /**
   * Disconnect from the chain
   */
  public async disconnect(): Promise<void> {
    if (this.api) {
      await this.api.disconnect();
      this.api = null;
    }
    console.log('Disconnected from chain');
  }

  /**
   * Get current API instance
   */
  public getApi(): ApiPromise | null {
    return this.api;
  }

  /**
   * Check if currently connected
   */
  public isConnected(): boolean {
    return this.api?.isConnected ?? false;
  }

  /**
   * Get chain name (available after connection)
   */
  public getChainName(): string | null {
    return this._chainName;
  }
}
