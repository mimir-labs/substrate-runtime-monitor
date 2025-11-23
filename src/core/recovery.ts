/**
 * Block recovery utilities using binary search algorithm
 */

import type { ApiPromise } from '@polkadot/api';
import type { RuntimeUpgrade } from '../types/index.js';

/**
 * Information about a runtime version at a specific block
 */
interface BlockVersionInfo {
  blockNumber: number;
  specVersion: number;
}

/**
 * Recovery result containing found upgrades
 */
export interface RecoveryResult {
  upgrades: RuntimeUpgrade[];
  blocksScanned: number;
}

/**
 * Recover missed runtime upgrades using binary search algorithm
 *
 * This function efficiently finds runtime upgrades in a block range by:
 * 1. Using binary search to quickly narrow down upgrade locations
 * 2. Comparing runtime versions at different points
 * 3. Recursively searching ranges where versions differ
 *
 * @param api - Connected Polkadot API instance
 * @param startBlock - Start block number (exclusive)
 * @param endBlock - End block number (inclusive)
 * @param maxBlocks - Maximum blocks to scan
 * @param chainName - Chain name for upgrade records
 * @returns Recovery result with found upgrades
 */
export async function recoverMissedUpgrades(
  api: ApiPromise,
  startBlock: number,
  endBlock: number,
  maxBlocks: number,
  chainName: string,
): Promise<RecoveryResult> {
  console.log(
    `Starting recovery scan from block ${startBlock} to ${endBlock}...`,
  );

  const upgrades: RuntimeUpgrade[] = [];
  let blocksScanned = 0;

  // Calculate block range
  const totalBlocks = endBlock - startBlock;

  if (totalBlocks <= 0) {
    console.log('No blocks to scan');
    return { upgrades, blocksScanned };
  }

  if (totalBlocks > maxBlocks) {
    console.warn(
      `Block range (${totalBlocks}) exceeds maxRecoveryBlocks (${maxBlocks}). Limiting scan.`,
    );
    startBlock = endBlock - maxBlocks;
  }

  try {
    // Get version at start and end
    const startVersion = await getRuntimeVersionAtBlock(api, startBlock);
    const endVersion = await getRuntimeVersionAtBlock(api, endBlock);
    blocksScanned += 2;

    console.log(`Start block ${startBlock}: v${startVersion.specVersion}`);
    console.log(`End block ${endBlock}: v${endVersion.specVersion}`);

    if (startVersion.specVersion === endVersion.specVersion) {
      console.log('No version changes detected in range');
      return { upgrades, blocksScanned };
    }

    // Use binary search to find upgrade points
    const found = await binarySearchUpgrades(
      api,
      startVersion,
      endVersion,
      chainName,
      maxBlocks - blocksScanned,
    );

    upgrades.push(...found.upgrades);
    blocksScanned += found.blocksScanned;

    console.log(
      `Recovery complete: found ${upgrades.length} upgrade(s), scanned ${blocksScanned} blocks`,
    );
  } catch (error) {
    console.error(`Recovery failed: ${(error as Error).message}`);
  }

  return { upgrades, blocksScanned };
}

/**
 * Binary search for runtime upgrades between two version points
 *
 * @param api - Connected API instance
 * @param start - Start version info
 * @param end - End version info
 * @param chainName - Chain name
 * @param remainingScans - Remaining allowed block scans
 * @returns Found upgrades and scan count
 */
async function binarySearchUpgrades(
  api: ApiPromise,
  start: BlockVersionInfo,
  end: BlockVersionInfo,
  chainName: string,
  remainingScans: number,
): Promise<RecoveryResult> {
  const upgrades: RuntimeUpgrade[] = [];
  let blocksScanned = 0;

  // Base case: adjacent blocks or scan limit reached
  if (end.blockNumber - start.blockNumber <= 1 || remainingScans <= 0) {
    if (end.specVersion !== start.specVersion) {
      // Found an upgrade at end block
      const upgrade = await createUpgradeRecord(
        api,
        end.blockNumber,
        start.specVersion,
        end.specVersion,
        chainName,
      );
      if (upgrade) {
        upgrades.push(upgrade);
      }
    }
    return { upgrades, blocksScanned };
  }

  // Find midpoint
  const midBlock = Math.floor((start.blockNumber + end.blockNumber) / 2);
  const midVersion = await getRuntimeVersionAtBlock(api, midBlock);
  blocksScanned++;

  // Recursively search left half
  if (
    midVersion.specVersion !== start.specVersion &&
    remainingScans - blocksScanned > 0
  ) {
    const leftResult = await binarySearchUpgrades(
      api,
      start,
      midVersion,
      chainName,
      remainingScans - blocksScanned,
    );
    upgrades.push(...leftResult.upgrades);
    blocksScanned += leftResult.blocksScanned;
  }

  // Recursively search right half
  if (
    midVersion.specVersion !== end.specVersion &&
    remainingScans - blocksScanned > 0
  ) {
    const rightResult = await binarySearchUpgrades(
      api,
      midVersion,
      end,
      chainName,
      remainingScans - blocksScanned,
    );
    upgrades.push(...rightResult.upgrades);
    blocksScanned += rightResult.blocksScanned;
  }

  return { upgrades, blocksScanned };
}

/**
 * Get runtime version at specific block
 *
 * @param api - Connected API instance
 * @param blockNumber - Target block number
 * @returns Version info at block
 */
async function getRuntimeVersionAtBlock(
  api: ApiPromise,
  blockNumber: number,
): Promise<BlockVersionInfo> {
  const blockHash = await api.rpc.chain.getBlockHash(blockNumber);
  const version = await api.rpc.state.getRuntimeVersion(blockHash);

  return {
    blockNumber,
    specVersion: version.specVersion.toNumber(),
  };
}

/**
 * Create runtime upgrade record with full details
 *
 * @param api - Connected API instance
 * @param blockNumber - Upgrade block number
 * @param previousVersion - Previous runtime version
 * @param newVersion - New runtime version
 * @param chainName - Chain name
 * @returns Runtime upgrade record or null if error
 */
async function createUpgradeRecord(
  api: ApiPromise,
  blockNumber: number,
  previousVersion: number,
  newVersion: number,
  chainName: string,
): Promise<RuntimeUpgrade | null> {
  try {
    const blockHash = await api.rpc.chain.getBlockHash(blockNumber);
    const timestamp = await getBlockTimestamp(api, blockHash.toHex());

    const upgrade: RuntimeUpgrade = {
      blockNumber,
      blockHash: blockHash.toHex(),
      previousVersion,
      newVersion,
      timestamp,
      chainName,
    };

    console.log(
      `Found upgrade at block ${blockNumber}: v${previousVersion} → v${newVersion}`,
    );

    return upgrade;
  } catch (error) {
    console.error(
      `Failed to create upgrade record for block ${blockNumber}:`,
      error,
    );
    return null;
  }
}

/**
 * Extract timestamp from block
 *
 * @param api - Connected API instance
 * @param blockHash - Block hash
 * @returns Unix timestamp in milliseconds
 */
async function getBlockTimestamp(
  api: ApiPromise,
  blockHash: string,
): Promise<number> {
  try {
    const timestampQuery = await (
      await api.at(blockHash)
    ).query.timestamp?.now();
    return Number(timestampQuery?.toString() ?? Date.now());
  } catch (error) {
    // Fallback to current time if timestamp query fails
    console.warn(
      'Could not retrieve block timestamp, using current time',
      (error as Error).message,
    );
    return Date.now();
  }
}

/**
 * Check if runtime upgrade occurred in block by examining extrinsics
 *
 * @param api - Connected API instance
 * @param blockHash - Block hash to check
 * @returns True if block contains setCode extrinsic
 */
export async function hasRuntimeUpgrade(
  api: ApiPromise,
  blockHash: string,
): Promise<boolean> {
  try {
    const signedBlock = await api.rpc.chain.getBlock(blockHash);
    const extrinsics = signedBlock.block.extrinsics;

    // Check for system.setCode extrinsic
    for (const extrinsic of extrinsics) {
      const { method } = extrinsic;
      if (method.section === 'system' && method.method === 'setCode') {
        return true;
      }
    }

    return false;
  } catch (error) {
    console.error('Error checking for runtime upgrade:', error);
    return false;
  }
}
