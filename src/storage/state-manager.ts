/**
 * State persistence manager using JSON file storage
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { MonitorState } from '../types/index.js';

/**
 * Default initial state
 */
const DEFAULT_STATE: MonitorState = {
  lastBlockNumber: 0,
  lastRuntimeVersion: 0,
  lastUpdateTimestamp: Date.now(),
  totalUpgrades: 0,
};

/**
 * Load state from file or create default state
 * @returns Loaded or default state
 */
function loadState(statePath: string): MonitorState {
  if (!existsSync(statePath)) {
    console.log(`State file not found, creating new state at: ${statePath}`);
    return { ...DEFAULT_STATE };
  }

  try {
    const content = readFileSync(statePath, 'utf-8');
    const loaded = JSON.parse(content) as MonitorState;
    console.log(
      `State loaded: block ${loaded.lastBlockNumber}, version ${loaded.lastRuntimeVersion}`,
    );
    return loaded;
  } catch (error) {
    console.error(
      `Failed to load state file, using default state: ${(error as Error).message}`,
    );
    return { ...DEFAULT_STATE };
  }
}

/**
 * Manages monitor state persistence to JSON file
 */
export class StateManager {
  private statePath: string;
  private state: MonitorState;

  /**
   * Create a new state manager
   * @param statePath - Path to state file
   */
  constructor(statePath: string) {
    this.statePath = resolve(statePath);
    this.state = loadState(statePath);
  }

  /**
   * Save current state to file
   * @throws Error if save fails
   */
  private saveState(): void {
    try {
      // Ensure directory exists
      const dir = dirname(this.statePath);
      if (!existsSync(dir)) {
        mkdirSync(dir, { recursive: true });
      }

      const content = JSON.stringify(this.state, null, 2);
      writeFileSync(this.statePath, content, 'utf-8');
    } catch (error) {
      throw new Error(`Failed to save state: ${(error as Error).message}`);
    }
  }

  /**
   * Get current state (read-only copy)
   * @returns Current monitor state
   */
  public getState(): Readonly<MonitorState> {
    return { ...this.state };
  }

  /**
   * Update last processed block number
   * @param blockNumber - Block number to record
   */
  public updateLastBlock(blockNumber: number): void {
    this.state.lastBlockNumber = blockNumber;
    this.state.lastUpdateTimestamp = Date.now();
    this.saveState();
  }

  /**
   * Update last known runtime version
   * @param version - Runtime spec version
   */
  public updateRuntimeVersion(version: number): void {
    this.state.lastRuntimeVersion = version;
    this.state.lastUpdateTimestamp = Date.now();
    this.saveState();
  }

  /**
   * Record a new runtime upgrade
   * @param blockNumber - Block number of upgrade
   * @param version - New runtime version
   */
  public recordUpgrade(blockNumber: number, version: number): void {
    this.state.lastBlockNumber = blockNumber;
    this.state.lastRuntimeVersion = version;
    this.state.totalUpgrades += 1;
    this.state.lastUpdateTimestamp = Date.now();
    this.saveState();
  }

  /**
   * Get last processed block number
   * @returns Last block number or 0 if not set
   */
  public getLastBlock(): number {
    return this.state.lastBlockNumber;
  }

  /**
   * Get last known runtime version
   * @returns Last runtime version or 0 if not set
   */
  public getLastRuntimeVersion(): number {
    return this.state.lastRuntimeVersion;
  }

  /**
   * Get total number of upgrades detected
   * @returns Total upgrades count
   */
  public getTotalUpgrades(): number {
    return this.state.totalUpgrades;
  }

  /**
   * Reset state to default values
   */
  public reset(): void {
    this.state = { ...DEFAULT_STATE };
    this.saveState();
    console.log('State has been reset to default');
  }
}
