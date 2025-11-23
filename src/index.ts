#!/usr/bin/env node
/**
 * Substrate Runtime Monitor - Main Entry Point
 *
 * A professional monitoring tool for detecting Substrate blockchain runtime upgrades
 * with support for multiple notification channels and automatic recovery from disconnections.
 */

import type {} from '@polkadot/api-augment/substrate';

import { parseCliArgs } from './cli.js';
import { RuntimeMonitor } from './core/monitor.js';
import { createNotifiers } from './notifiers/factory.js';

/**
 * Main application entry point
 */
async function main(): Promise<void> {
  console.log(
    '\n╔════════════════════════════════════════════════════════════╗',
  );
  console.log('║       Substrate Runtime Monitor v1.0.0                    ║');
  console.log(
    '╚════════════════════════════════════════════════════════════╝\n',
  );

  try {
    // Parse CLI arguments and environment variables
    const config = await parseCliArgs();
    console.log('✓ Configuration parsed successfully\n');

    // Create notifiers
    const notifiers = createNotifiers(config.notifiers);

    // Create and start monitor
    const monitor = new RuntimeMonitor(config, notifiers);

    // Handle graceful shutdown
    const shutdown = async (signal: string): Promise<void> => {
      console.log(`\n\n${signal} received, shutting down gracefully...`);
      await monitor.stop();
      process.exit(0);
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));

    // Handle uncaught errors
    process.on('unhandledRejection', (error) => {
      console.error('Unhandled promise rejection:', error);
      shutdown('ERROR').catch(console.error);
    });

    process.on('uncaughtException', (error) => {
      console.error('Uncaught exception:', error);
      shutdown('ERROR').catch(console.error);
    });

    // Start monitoring
    await monitor.start();

    // Keep process alive
    console.log('Press Ctrl+C to stop\n');
  } catch (error) {
    console.error('\n✗ Fatal error:', (error as Error).message);
    console.error((error as Error).stack);
    process.exit(1);
  }
}

// Run main function
main().catch((error) => {
  console.error('Fatal error in main:', error);
  process.exit(1);
});
