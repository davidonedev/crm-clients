import { describe, expect, it } from 'vitest';
import { extractPlaceId } from '@/lib/normalize';

describe('extractPlaceId', () => {
  it('lê place_id em vários formatos', () => {
    expect(
      extractPlaceId('https://www.google.com/maps/place/?q=place_id:ChIJN1t_tDeuEmsRUsoyG83frY4'),
    ).toBe('ChIJN1t_tDeuEmsRUsoyG83frY4');
    expect(
      extractPlaceId(
        'https://www.google.com/maps/search/?api=1&query=x&query_place_id=ChIJabc-123_x',
      ),
    ).toBe('ChIJabc-123_x');
    expect(
      extractPlaceId('https://www.google.com/maps/place/Foo/data=!4m2!3m1!19sChIJabc123xyz?hl=pt'),
    ).toBe('ChIJabc123xyz');
  });

  it('lê CID da query e do par hexadecimal', () => {
    expect(extractPlaceId('https://maps.google.com/?cid=12345678901234567890')).toBe(
      'cid:12345678901234567890',
    );
    expect(
      extractPlaceId(
        'https://www.google.com/maps/place/Foo/@-23.5,-46.6,17z/data=!4m5!3m4!1s0x94ce5:0xff!8m2',
      ),
    ).toBe('cid:255');
  });

  it('decodifica URL com percent-encoding', () => {
    expect(extractPlaceId('https://x/?q=place_id%3AChIJabc123')).toBe('ChIJabc123');
  });

  it('tolera percent-encoding malformado', () => {
    expect(extractPlaceId('https://x/?q=place_id:ChIJabc123&z=%E0%A4%A')).toBe('ChIJabc123');
  });

  it('retorna null quando não há identificador', () => {
    expect(extractPlaceId('')).toBeNull();
    expect(extractPlaceId('https://www.google.com/maps/place/Foo')).toBeNull();
  });
});
