export interface TimestampedRecord {
  updatedAt?: string;
}

export function parseTimestampMs(val: unknown): number {
  if (!val) return 0;
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? 0 : val.getTime();
  }
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : 0;
  }
  if (typeof val === 'string') {
    const ms = Date.parse(val);
    return Number.isNaN(ms) ? 0 : ms;
  }
  return 0;
}

export function stampUpdatedAt<T extends Record<string, any>>(
  item: T,
  explicitIso?: string
): T & { updatedAt: string } {
  const iso =
    explicitIso && parseTimestampMs(explicitIso) > 0
      ? new Date(parseTimestampMs(explicitIso)).toISOString()
      : new Date().toISOString();
  return {
    ...item,
    updatedAt: iso,
  };
}

export function resolveLwwRecord<T extends TimestampedRecord>(
  localItem: T,
  serverItem: T
): { record: T; winner: 'firebase' | 'supabase' | 'local'; hadConflict: boolean } {
  const localTs = parseTimestampMs(localItem?.updatedAt);
  const serverTs = parseTimestampMs(serverItem?.updatedAt);

  if (localTs > serverTs) {
    return {
      record: localItem,
      winner: 'local',
      hadConflict: serverTs > 0,
    };
  }

  return {
    record: serverItem,
    winner: 'firebase',
    hadConflict: localTs > 0 && serverTs > localTs,
  };
}

export interface LwwMergeResult<T> {
  merged: T[];
  supabaseWonCount: number;
  serverWonCount: number;
  localPendingItems: T[];
}

/**
 * Merges a Firebase Firestore server snapshot with current local state using Last-Write-Wins (LWW).
 * - When a record exists on both sides, the one with the latest timestamp wins (ties go to Firebase Firestore).
 * - When a record was deleted on Firebase Firestore (missing from serverItems), it is removed locally
 *   UNLESS it is an un-synced/offline-pending local edit newer than the snapshot fetch start time.
 */
export function mergeArraysWithLww<T extends TimestampedRecord>({
  localItems,
  serverItems,
  getId,
  snapshotStartedAtMs = Date.now(),
  isLocalUnsyncedPending,
  deletedIds,
}: {
  localItems: T[];
  serverItems: T[];
  getId: (item: T) => string;
  snapshotStartedAtMs?: number;
  isLocalUnsyncedPending?: (item: T) => boolean;
  deletedIds?: Set<string>;
}): LwwMergeResult<T> {
  const localMap = new Map<string, T>();
  for (const item of localItems) {
    const id = getId(item);
    if (id) localMap.set(id, item);
  }

  const serverMap = new Map<string, T>();
  for (const item of serverItems) {
    const id = getId(item);
    if (id) serverMap.set(id, item);
  }

  const merged: T[] = [];
  const localPendingItems: T[] = [];
  let serverWonCount = 0;

  for (const [id, serverItem] of serverMap.entries()) {
    if (deletedIds?.has(id)) continue;
    const localItem = localMap.get(id);
    if (!localItem) {
      merged.push(serverItem);
      continue;
    }

    const localTs = parseTimestampMs(localItem.updatedAt);
    const serverTs = parseTimestampMs(serverItem.updatedAt);
    const localIsPending = Boolean(isLocalUnsyncedPending?.(localItem));
    const localIsNewerInFlight = localTs > snapshotStartedAtMs && localTs > serverTs;

    if ((localIsPending || localIsNewerInFlight) && localTs > serverTs) {
      merged.push(localItem);
      localPendingItems.push(localItem);
    } else {
      if (localIsPending && serverTs >= localTs) {
        serverWonCount++;
      }
      merged.push(serverItem);
    }
  }

  // Preserve locally-created unsynced/offline items or items created after snapshot fetch started
  for (const [id, localItem] of localMap.entries()) {
    if (serverMap.has(id)) continue;
    if (deletedIds?.has(id)) continue;
    const localTs = parseTimestampMs(localItem.updatedAt);
    const localIsPending = Boolean(isLocalUnsyncedPending?.(localItem));
    if (localIsPending || localTs > snapshotStartedAtMs) {
      merged.push(localItem);
      if (localIsPending) {
        localPendingItems.push(localItem);
      }
    }
  }

  return {
    merged,
    supabaseWonCount: serverWonCount,
    serverWonCount,
    localPendingItems,
  };
}
