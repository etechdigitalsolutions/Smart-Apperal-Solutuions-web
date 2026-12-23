export interface OrderStatusHistoryEntry {
  history_id?: string;
  status?: string;
  message?: string;
  created_at?: string;
}

export function getCurrentOrderStatusHistory(
  entries: OrderStatusHistoryEntry[],
  currentStatus?: string,
): OrderStatusHistoryEntry[] {
  const authoritativeStatus = currentStatus?.trim();
  const normalizedStatus = authoritativeStatus?.toLowerCase();
  const candidates = normalizedStatus
    ? entries.filter(
        (entry) => entry.status?.trim().toLowerCase() === normalizedStatus,
      )
    : entries;
  const timestampedEntries = candidates
    .map((entry) => ({ entry, timestamp: Date.parse(entry.created_at ?? "") }))
    .filter(({ timestamp }) => Number.isFinite(timestamp));

  if (!timestampedEntries.length) {
    return authoritativeStatus ? [{ status: authoritativeStatus }] : [];
  }

  const latestTimestamp = Math.max(
    ...timestampedEntries.map(({ timestamp }) => timestamp),
  );
  const latestEntries = timestampedEntries.filter(
    ({ timestamp }) => timestamp === latestTimestamp,
  );
  const latestStatuses = new Set(
    latestEntries
      .map(({ entry }) => entry.status?.trim().toLowerCase())
      .filter((status): status is string => Boolean(status)),
  );

  if (!normalizedStatus && latestStatuses.size !== 1) return [];

  const messages = new Set(latestEntries.map(({ entry }) => entry.message));
  const message = messages.size === 1 ? latestEntries[0].entry.message : undefined;

  return [
    {
      status: authoritativeStatus ?? [...latestStatuses][0],
      created_at: new Date(latestTimestamp).toISOString(),
      ...(message ? { message } : {}),
    },
  ];
}
