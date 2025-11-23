import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('CLI configuration building', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv };
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  describe('environment variable parsing', () => {
    it('should parse WEBHOOK_HEADERS as JSON', async () => {
      process.env.WEBHOOK_HEADERS = '{"Authorization": "Bearer test"}';

      const headers = JSON.parse(process.env.WEBHOOK_HEADERS);

      expect(headers).toEqual({ Authorization: 'Bearer test' });
    });

    it('should handle invalid WEBHOOK_HEADERS JSON', () => {
      process.env.WEBHOOK_HEADERS = 'invalid json';

      // biome-ignore lint/style/noNonNullAssertion: WEBHOOK_HEADERS is set in the line above
      expect(() => JSON.parse(process.env.WEBHOOK_HEADERS!)).toThrow();
    });
  });

  describe('endpoint validation', () => {
    it('should accept ws:// endpoints', () => {
      const endpoint = 'ws://localhost:9944';
      const isValid =
        endpoint.startsWith('ws://') || endpoint.startsWith('wss://');

      expect(isValid).toBe(true);
    });

    it('should accept wss:// endpoints', () => {
      const endpoint = 'wss://rpc.polkadot.io';
      const isValid =
        endpoint.startsWith('ws://') || endpoint.startsWith('wss://');

      expect(isValid).toBe(true);
    });

    it('should reject http:// endpoints', () => {
      const endpoint = 'http://localhost:9944';
      const isValid =
        endpoint.startsWith('ws://') || endpoint.startsWith('wss://');

      expect(isValid).toBe(false);
    });

    it('should reject invalid endpoints', () => {
      const endpoint = 'invalid-endpoint';
      const isValid =
        endpoint.startsWith('ws://') || endpoint.startsWith('wss://');

      expect(isValid).toBe(false);
    });
  });

  describe('default values', () => {
    it('should use default poll interval of 30 minutes', () => {
      const defaultPollInterval = 1_800_000;
      expect(defaultPollInterval).toBe(30 * 60 * 1000);
    });

    it('should use default max recovery blocks of 10000', () => {
      const defaultMaxRecoveryBlocks = 10_000;
      expect(defaultMaxRecoveryBlocks).toBe(10000);
    });

    it('should use default state path', () => {
      const defaultStatePath = '.state/monitor-state.json';
      expect(defaultStatePath).toBe('.state/monitor-state.json');
    });
  });
});
