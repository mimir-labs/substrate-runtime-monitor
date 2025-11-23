import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  hasRuntimeUpgrade,
  recoverMissedUpgrades,
} from '../../core/recovery.js';

type MockApi = {
  rpc: {
    chain: {
      getBlockHash: ReturnType<typeof vi.fn>;
      getBlock: ReturnType<typeof vi.fn>;
    };
    state: {
      getRuntimeVersion: ReturnType<typeof vi.fn>;
    };
  };
  at: ReturnType<typeof vi.fn>;
};

function createMockApi(versionMap: Record<number, number>): MockApi {
  const blockHashToNumber = new Map<string, number>();

  return {
    rpc: {
      chain: {
        getBlockHash: vi.fn((blockNumber: number) => {
          const hash = `0x${blockNumber.toString(16).padStart(64, '0')}`;
          blockHashToNumber.set(hash, blockNumber);
          return {
            toHex: () => hash,
          };
        }),
        getBlock: vi.fn(),
      },
      state: {
        getRuntimeVersion: vi.fn((blockHashObj: { toHex?: () => string }) => {
          const hash =
            typeof blockHashObj === 'string'
              ? blockHashObj
              : (blockHashObj?.toHex?.() ?? '');
          const blockNum = blockHashToNumber.get(hash) ?? 0;
          const version = versionMap[blockNum] ?? 9420;
          return {
            specVersion: {
              toNumber: () => version,
            },
          };
        }),
      },
    },
    at: vi.fn(async () => ({
      query: {
        timestamp: {
          now: vi.fn(async () => ({
            toString: (): string => '1700000000000',
          })),
        },
      },
    })),
  };
}

describe('recoverMissedUpgrades', () => {
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('should return empty result when no blocks to scan', async () => {
    const mockApi = createMockApi({});

    const result = await recoverMissedUpgrades(
      mockApi as unknown as Parameters<typeof recoverMissedUpgrades>[0],
      100,
      100,
      10000,
      'Polkadot',
    );

    expect(result.upgrades).toHaveLength(0);
    expect(result.blocksScanned).toBe(0);
  });

  it('should return empty result when start block is greater than end block', async () => {
    const mockApi = createMockApi({});

    const result = await recoverMissedUpgrades(
      mockApi as unknown as Parameters<typeof recoverMissedUpgrades>[0],
      200,
      100,
      10000,
      'Polkadot',
    );

    expect(result.upgrades).toHaveLength(0);
    expect(result.blocksScanned).toBe(0);
  });

  it('should return empty result when no version changes in range', async () => {
    const versionMap: Record<number, number> = {
      100: 9420,
      200: 9420,
    };
    const mockApi = createMockApi(versionMap);

    const result = await recoverMissedUpgrades(
      mockApi as unknown as Parameters<typeof recoverMissedUpgrades>[0],
      100,
      200,
      10000,
      'Polkadot',
    );

    expect(result.upgrades).toHaveLength(0);
    expect(result.blocksScanned).toBe(2);
  });

  it('should find single upgrade using binary search', async () => {
    const versionMap: Record<number, number> = {
      100: 9420,
      150: 9430,
      200: 9430,
    };
    const mockApi = createMockApi(versionMap);

    const result = await recoverMissedUpgrades(
      mockApi as unknown as Parameters<typeof recoverMissedUpgrades>[0],
      100,
      200,
      10000,
      'Polkadot',
    );

    expect(result.upgrades.length).toBeGreaterThanOrEqual(1);
    const upgrade = result.upgrades[0];
    expect(upgrade?.previousVersion).toBe(9420);
    expect(upgrade?.newVersion).toBe(9430);
  });

  it('should limit scan when range exceeds maxBlocks', async () => {
    const warnSpy = vi.spyOn(console, 'warn');
    const versionMap: Record<number, number> = {
      9900: 9420,
      10000: 9420,
    };
    const mockApi = createMockApi(versionMap);

    await recoverMissedUpgrades(
      mockApi as unknown as Parameters<typeof recoverMissedUpgrades>[0],
      0,
      10000,
      100,
      'Polkadot',
    );

    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('exceeds maxRecoveryBlocks'),
    );
  });
});

describe('hasRuntimeUpgrade', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('should return true when block contains setCode extrinsic', async () => {
    const mockApi = {
      rpc: {
        chain: {
          getBlock: vi.fn().mockResolvedValue({
            block: {
              extrinsics: [
                {
                  method: {
                    section: 'system',
                    method: 'setCode',
                  },
                },
              ],
            },
          }),
        },
      },
    };

    const result = await hasRuntimeUpgrade(
      mockApi as unknown as Parameters<typeof hasRuntimeUpgrade>[0],
      '0x123',
    );

    expect(result).toBe(true);
  });

  it('should return false when block does not contain setCode extrinsic', async () => {
    const mockApi = {
      rpc: {
        chain: {
          getBlock: vi.fn().mockResolvedValue({
            block: {
              extrinsics: [
                {
                  method: {
                    section: 'balances',
                    method: 'transfer',
                  },
                },
              ],
            },
          }),
        },
      },
    };

    const result = await hasRuntimeUpgrade(
      mockApi as unknown as Parameters<typeof hasRuntimeUpgrade>[0],
      '0x123',
    );

    expect(result).toBe(false);
  });

  it('should return false when getBlock fails', async () => {
    const mockApi = {
      rpc: {
        chain: {
          getBlock: vi.fn().mockRejectedValue(new Error('RPC error')),
        },
      },
    };

    const result = await hasRuntimeUpgrade(
      mockApi as unknown as Parameters<typeof hasRuntimeUpgrade>[0],
      '0x123',
    );

    expect(result).toBe(false);
  });
});
