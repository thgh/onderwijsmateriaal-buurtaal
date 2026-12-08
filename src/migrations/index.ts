import * as migration_20261208_105500_baseline from './20261208_105500_baseline'

export const migrations = [
  {
    up: migration_20261208_105500_baseline.up,
    down: migration_20261208_105500_baseline.down,
    name: '20261208_105500_baseline',
  },
]
