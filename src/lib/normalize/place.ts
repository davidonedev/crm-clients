function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Extrai o identificador do Google Maps:
 * - place_id (ChIJ...) de ?q=place_id:, query_place_id=, place_id= ou !19s
 * - CID como "cid:<decimal>" de ?cid= ou do par hexadecimal 0x...:0x... (ftid)
 */
export function extractPlaceId(mapsUrl: string): string | null {
  if (!mapsUrl) return null;
  const url = safeDecode(mapsUrl.trim());

  const placeId = url.match(/(?:place_id[:=]|!19s)(ChIJ[\w-]+)/)?.[1];
  if (placeId) return placeId;

  const cid = url.match(/[?&]cid=(\d+)/)?.[1];
  if (cid) return `cid:${cid}`;

  const hexCid = url.match(/0x[0-9a-f]+:0x([0-9a-f]+)/i)?.[1];
  if (hexCid) return `cid:${BigInt(`0x${hexCid}`).toString()}`;

  return null;
}
