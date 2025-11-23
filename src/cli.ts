/**
 * Command line interface using yargs
 */

import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';
import type { AppConfig, NotifiersConfig } from './types/index.js';

const DEFAULT_ENDPOINT = 'ws://127.0.0.1:9944';

/**
 * Create yargs parser with all options defined
 */
function createParser() {
  return yargs(hideBin(process.argv))
    .usage('Usage: $0 [options]')
    .option('endpoint', {
      alias: 'e',
      type: 'string',
      description: 'WebSocket RPC endpoint (ws:// or wss://)',
      default: DEFAULT_ENDPOINT,
    })
    .option('poll-interval', {
      type: 'number',
      description: 'Version polling interval in milliseconds',
      default: 1_800_000,
    })
    .option('max-recovery-blocks', {
      type: 'number',
      description: 'Maximum blocks to scan during recovery',
      default: 10_000,
    })
    .option('state-path', {
      type: 'string',
      description: 'Path to state file',
      default: '.state/monitor-state.json',
    })
    .option('webhook-url', {
      type: 'string',
      description: 'Webhook notification URL',
    })
    .example('$0', 'Monitor local node (ws://127.0.0.1:9944)')
    .example('$0 -e wss://rpc.polkadot.io', 'Monitor Polkadot chain')
    .example(
      '$0 --webhook-url https://example.com/hook',
      'With webhook notification',
    )
    .help()
    .alias('help', 'h')
    .version()
    .alias('version', 'v')
    .strict();
}

/**
 * Inferred type from yargs parser
 */
type CliArgs = Awaited<ReturnType<ReturnType<typeof createParser>['parse']>>;

/**
 * Parse command line arguments and environment variables to build config
 * @returns Application configuration
 */
export async function parseCliArgs(): Promise<AppConfig> {
  const argv = await createParser().parse();

  // Validate endpoint
  if (
    !argv.endpoint.startsWith('ws://') &&
    !argv.endpoint.startsWith('wss://')
  ) {
    throw new Error('Endpoint must be a WebSocket URL (ws:// or wss://)');
  }

  // Build notifiers config from args and env vars
  const notifiers = buildNotifiersConfig(argv);

  const config: AppConfig = {
    chain: {
      endpoint: argv.endpoint,
    },
    monitor: {
      pollInterval: argv.pollInterval,
      maxRecoveryBlocks: argv.maxRecoveryBlocks,
    },
    notifiers,
    storage: {
      statePath: argv.statePath,
    },
  };

  return config;
}

/**
 * Build notifiers configuration from CLI args and environment variables
 */
function buildNotifiersConfig(argv: CliArgs): NotifiersConfig {
  const notifiers: NotifiersConfig = {};

  // Webhook notifier
  if (argv.webhookUrl) {
    const headersEnv = process.env.WEBHOOK_HEADERS;
    let headers: Record<string, string> | undefined;

    if (headersEnv) {
      try {
        headers = JSON.parse(headersEnv) as Record<string, string>;
      } catch {
        console.warn('Warning: WEBHOOK_HEADERS is not valid JSON, ignoring');
      }
    }

    notifiers.webhook = {
      enabled: true,
      url: argv.webhookUrl,
      headers,
      timeout: 10000,
    };
  }

  // Check if any notifier is enabled
  if (!notifiers.webhook?.enabled) {
    console.warn(
      'Warning: No notifiers are enabled. Upgrades will only be logged to console.',
    );
  }

  return notifiers;
}
