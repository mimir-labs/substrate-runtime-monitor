import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StateManager } from '../../storage/state-manager.js';

vi.mock('node:fs', () => ({
  existsSync: vi.fn(),
  mkdirSync: vi.fn(),
  readFileSync: vi.fn(),
  writeFileSync: vi.fn(),
}));

describe('StateManager', () => {
  const mockExistsSync = vi.mocked(existsSync);
  const mockMkdirSync = vi.mocked(mkdirSync);
  const mockReadFileSync = vi.mocked(readFileSync);
  const mockWriteFileSync = vi.mocked(writeFileSync);

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('constructor', () => {
    it('should create default state when file does not exist', () => {
      mockExistsSync.mockReturnValue(false);

      const manager = new StateManager('.state/test.json');
      const state = manager.getState();

      expect(state.lastBlockNumber).toBe(0);
      expect(state.lastRuntimeVersion).toBe(0);
      expect(state.totalUpgrades).toBe(0);
    });

    it('should load existing state from file', () => {
      const existingState = {
        lastBlockNumber: 12345,
        lastRuntimeVersion: 9420,
        lastUpdateTimestamp: 1700000000000,
        totalUpgrades: 5,
      };

      mockExistsSync.mockReturnValue(true);
      mockReadFileSync.mockReturnValue(JSON.stringify(existingState));

      const manager = new StateManager('.state/test.json');
      const state = manager.getState();

      expect(state.lastBlockNumber).toBe(12345);
      expect(state.lastRuntimeVersion).toBe(9420);
      expect(state.totalUpgrades).toBe(5);
    });

    it('should use default state when file is corrupted', () => {
      mockExistsSync.mockReturnValue(true);
      mockReadFileSync.mockReturnValue('invalid json {{{');

      const manager = new StateManager('.state/test.json');
      const state = manager.getState();

      expect(state.lastBlockNumber).toBe(0);
      expect(state.lastRuntimeVersion).toBe(0);
    });
  });

  describe('updateLastBlock', () => {
    it('should update block number and save state', () => {
      mockExistsSync.mockReturnValue(false);

      const manager = new StateManager('.state/test.json');
      manager.updateLastBlock(54321);

      expect(manager.getLastBlock()).toBe(54321);
      expect(mockWriteFileSync).toHaveBeenCalled();
    });
  });

  describe('updateRuntimeVersion', () => {
    it('should update runtime version and save state', () => {
      mockExistsSync.mockReturnValue(false);

      const manager = new StateManager('.state/test.json');
      manager.updateRuntimeVersion(9430);

      expect(manager.getLastRuntimeVersion()).toBe(9430);
      expect(mockWriteFileSync).toHaveBeenCalled();
    });
  });

  describe('recordUpgrade', () => {
    it('should record upgrade and increment counter', () => {
      mockExistsSync.mockReturnValue(false);

      const manager = new StateManager('.state/test.json');
      expect(manager.getTotalUpgrades()).toBe(0);

      manager.recordUpgrade(100000, 9430);

      expect(manager.getLastBlock()).toBe(100000);
      expect(manager.getLastRuntimeVersion()).toBe(9430);
      expect(manager.getTotalUpgrades()).toBe(1);
    });

    it('should increment upgrade counter on multiple upgrades', () => {
      mockExistsSync.mockReturnValue(false);

      const manager = new StateManager('.state/test.json');

      manager.recordUpgrade(100000, 9430);
      manager.recordUpgrade(200000, 9440);
      manager.recordUpgrade(300000, 9450);

      expect(manager.getTotalUpgrades()).toBe(3);
      expect(manager.getLastRuntimeVersion()).toBe(9450);
    });
  });

  describe('reset', () => {
    it('should reset state to default values', () => {
      const existingState = {
        lastBlockNumber: 12345,
        lastRuntimeVersion: 9420,
        lastUpdateTimestamp: 1700000000000,
        totalUpgrades: 5,
      };

      mockExistsSync.mockReturnValue(true);
      mockReadFileSync.mockReturnValue(JSON.stringify(existingState));

      const manager = new StateManager('.state/test.json');
      expect(manager.getTotalUpgrades()).toBe(5);

      manager.reset();

      expect(manager.getLastBlock()).toBe(0);
      expect(manager.getLastRuntimeVersion()).toBe(0);
      expect(manager.getTotalUpgrades()).toBe(0);
    });
  });

  describe('getState', () => {
    it('should return a read-only copy of state', () => {
      mockExistsSync.mockReturnValue(false);

      const manager = new StateManager('.state/test.json');
      const state1 = manager.getState();
      const state2 = manager.getState();

      expect(state1).not.toBe(state2);
      expect(state1).toEqual(state2);
    });
  });

  describe('saveState', () => {
    it('should create directory if it does not exist', () => {
      mockExistsSync.mockImplementation((path) => {
        if (typeof path === 'string' && path.includes('.state')) {
          return false;
        }
        return false;
      });

      const manager = new StateManager('.state/test.json');
      manager.updateLastBlock(100);

      expect(mockMkdirSync).toHaveBeenCalledWith(
        expect.stringContaining('.state'),
        { recursive: true },
      );
    });

    it('should throw error when save fails', () => {
      mockExistsSync.mockReturnValue(false);
      mockWriteFileSync.mockImplementation(() => {
        throw new Error('Permission denied');
      });

      const manager = new StateManager('.state/test.json');

      expect(() => manager.updateLastBlock(100)).toThrow(
        'Failed to save state',
      );
    });
  });
});
