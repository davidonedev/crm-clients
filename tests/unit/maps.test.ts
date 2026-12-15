import { describe, expect, it } from 'vitest';
import { mapsLink, validMapsUrl } from '@/lib/maps';

describe('validMapsUrl', () => {
  it('aceita links http(s) e recusa texto solto', () => {
    expect(validMapsUrl(' https://maps.app.goo.gl/abc ')).toBe('https://maps.app.goo.gl/abc');
    expect(validMapsUrl('Ver no mapa')).toBeNull();
    expect(validMapsUrl('')).toBeNull();
    expect(validMapsUrl(null)).toBeNull();
  });
});

describe('mapsLink', () => {
  const place = { name: 'Clima Frio', address: 'Rua A, 10', city: 'Sumaré', state: 'SP' };
  it('usa o link do lead quando é válido', () => {
    expect(mapsLink({ ...place, mapsUrl: 'https://www.google.com/maps/place/x' })).toBe(
      'https://www.google.com/maps/place/x',
    );
  });
  it('sem link válido, busca pelo nome, endereço e cidade', () => {
    const link = mapsLink({ ...place, mapsUrl: 'Ver no mapa' });
    expect(link).toBe(
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Clima Frio, Rua A, 10, Sumaré, SP')}`,
    );
  });
  it('ignora partes ausentes', () => {
    expect(
      mapsLink({ name: 'X', mapsUrl: null, address: null, city: 'Recife', state: null }),
    ).toContain(encodeURIComponent('X, Recife'));
  });
});
