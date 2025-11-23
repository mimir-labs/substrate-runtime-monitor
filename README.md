# Substrate Runtime Monitor

A monitoring tool for Substrate blockchain runtime upgrades with webhook notification and automatic recovery.

## Features

- **Real-time Monitoring** - Subscribe to block headers for runtime version change detection
- **Smart Recovery** - Binary search algorithm to recover missed upgrades during disconnections
- **Fallback Polling** - Periodic runtime version polling as backup mechanism
- **Webhook Notification** - HTTP POST webhook for flexible integration
- **State Persistence** - JSON file storage with automatic recovery on restart

## Requirements

- Node.js >= 22.0.0
- pnpm (via corepack)

## Usage

```bash
# Setup
corepack enable
pnpm install
pnpm build

# Run
pnpm cli -e wss://rpc.polkadot.io

# With webhook
pnpm cli -e wss://rpc.polkadot.io --webhook-url https://your-endpoint.com/notify

# Development (hot reload)
pnpm dev -e wss://rpc.polkadot.io
```

## CLI Options

| Option | Alias | Default | Description |
|--------|-------|---------|-------------|
| `--endpoint` | `-e` | ws://127.0.0.1:9944 | WebSocket RPC endpoint |
| `--poll-interval` | | 1800000 | Polling interval in ms (30 min) |
| `--max-recovery-blocks` | | 10000 | Max blocks to scan during recovery |
| `--state-path` | | .state/monitor-state.json | State file path |
| `--webhook-url` | | | Webhook URL |

## Webhook

```bash
# With custom headers
WEBHOOK_HEADERS='{"Authorization": "Bearer token"}' \
  pnpm cli -e wss://rpc.polkadot.io --webhook-url https://example.com/notify
```

**Payload:**

```json
{
  "event": "runtime_upgrade",
  "upgrade": {
    "chainName": "Polkadot",
    "blockNumber": 12345678,
    "blockHash": "0x...",
    "previousVersion": 9420,
    "newVersion": 9430,
    "timestamp": 1234567890000
  },
  "metadata": { "totalUpgrades": 42 },
  "timestamp": 1234567890123
}
```

## Multi-chain Monitoring

```bash
# Polkadot
pnpm cli -e wss://rpc.polkadot.io --state-path .state/polkadot.json

# Kusama
pnpm cli -e wss://kusama-rpc.polkadot.io --state-path .state/kusama.json
```

## License

Apache License 2.0
