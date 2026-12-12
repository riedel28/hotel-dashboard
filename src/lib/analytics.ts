const ID_SEGMENT =
  /\/(?:\d+|[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12})(?=\/|$)/gi;

/**
 * The page address as it may leave for the analytics service: no query or
 * hash (reset and invitation links carry their token there) and no record IDs.
 */
export function redactUrl(url: string): string {
  const { origin, pathname } = new URL(url);
  return origin + pathname.replace(ID_SEGMENT, '/[id]');
}
