/** Só aceita endereço web de verdade; células como "Ver no mapa" (texto do link) não servem. */
export function validMapsUrl(value: string | null | undefined): string | null {
  const text = value?.trim();
  return text && /^https?:\/\/\S+$/i.test(text) ? text : null;
}

interface PlaceInfo {
  mapsUrl: string | null;
  name: string;
  address: string | null;
  city: string | null;
  state: string | null;
}

/**
 * Link que abre o local no Google Maps: o do próprio lead quando existe;
 * senão uma busca pelo nome + endereço + cidade, que leva ao mesmo lugar.
 */
export function mapsLink(place: PlaceInfo): string {
  const url = validMapsUrl(place.mapsUrl);
  if (url) return url;
  const query = [place.name, place.address, place.city, place.state].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
