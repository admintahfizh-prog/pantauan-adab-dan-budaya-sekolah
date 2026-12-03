/**
 * MySQL / Postgres Compatibility Adapter
 * Routes all synchronization calls to Hostinger MySQL API (mysqlSync.ts)
 * Firebase is fully disconnected.
 */

export * from './mysqlSync.ts';
