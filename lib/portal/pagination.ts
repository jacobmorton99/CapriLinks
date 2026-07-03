export const DEFAULT_PORTAL_PAGE_SIZE = 20;
export const MAX_PORTAL_PAGE_SIZE = 50;

export type PortalCursor = {
  timestamp: string;
  id: string;
};

export type PortalPage<T> = {
  items: T[];
  nextCursor: string | null;
  pageSize: number;
};

export function normalizePageSize(value: string | undefined, fallback = DEFAULT_PORTAL_PAGE_SIZE) {
  const parsed = Number.parseInt(value ?? "", 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, MAX_PORTAL_PAGE_SIZE);
}

export function encodePortalCursor(cursor: PortalCursor) {
  return Buffer.from(JSON.stringify(cursor), "utf8").toString("base64url");
}

export function decodePortalCursor(value: string | undefined): PortalCursor | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as Partial<PortalCursor>;
    if (typeof parsed.timestamp !== "string" || Number.isNaN(Date.parse(parsed.timestamp))) return null;
    if (typeof parsed.id !== "string" || !/^[0-9a-f-]{36}$/i.test(parsed.id)) return null;
    return { timestamp: parsed.timestamp, id: parsed.id };
  } catch {
    return null;
  }
}

export function keysetFilter(field: string, cursor: PortalCursor) {
  return `${field}.lt.${cursor.timestamp},and(${field}.eq.${cursor.timestamp},id.lt.${cursor.id})`;
}

export function createPortalPage<T extends { id: string }>(
  rows: T[],
  pageSize: number,
  getTimestamp: (row: T) => string
): PortalPage<T> {
  const hasNextPage = rows.length > pageSize;
  const items = hasNextPage ? rows.slice(0, pageSize) : rows;
  const lastItem = items.at(-1);
  return {
    items,
    pageSize,
    nextCursor: hasNextPage && lastItem
      ? encodePortalCursor({ timestamp: getTimestamp(lastItem), id: lastItem.id })
      : null
  };
}

export function portalPageHref(
  pathname: string,
  nextCursor: string | null,
  pageSize: number,
  preservedParams: Record<string, string | undefined> = {}
) {
  if (!nextCursor) return null;
  const params = new URLSearchParams();
  Object.entries(preservedParams).forEach(([key, value]) => {
    if (value) params.set(key, value);
  });
  params.set("cursor", nextCursor);
  params.set("pageSize", String(pageSize));
  return `${pathname}?${params.toString()}`;
}
