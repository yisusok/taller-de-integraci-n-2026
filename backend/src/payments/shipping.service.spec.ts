import { FREE_SHIPPING_THRESHOLD, ShippingService } from './shipping.service';

describe('ShippingService (PAY-02)', () => {
  let service: ShippingService;

  beforeEach(() => {
    service = new ShippingService();
  });

  it('debe cobrar tarifa de AMBA para CP 1000-1999 por debajo del umbral', () => {
    const quote = service.calculateShipping('1425', 85000);
    expect(quote.zona).toBe('AMBA / CABA / GBA');
    expect(quote.costo).toBe(6500);
    expect(quote.esGratis).toBe(false);
    expect(quote.faltanteEnvioGratis).toBe(FREE_SHIPPING_THRESHOLD - 85000);
  });

  it('debe cobrar tarifa de Centro y Litoral para CP 3260 (Concepción del Uruguay)', () => {
    const quote = service.calculateShipping('3260', 50000);
    expect(quote.zona).toBe('Centro y Litoral');
    expect(quote.costo).toBe(8200);
    expect(quote.esGratis).toBe(false);
  });

  it('debe cobrar tarifa de Patagonia para CP 8400', () => {
    const quote = service.calculateShipping('8400', 70000);
    expect(quote.zona).toBe('Patagonia y Sur');
    expect(quote.costo).toBe(12500);
    expect(quote.esGratis).toBe(false);
  });

  it('debe bonificar el envío gratis cuando el subtotal supera el umbral mínimo', () => {
    const quote = service.calculateShipping('8400', FREE_SHIPPING_THRESHOLD);
    expect(quote.costo).toBe(0);
    expect(quote.esGratis).toBe(true);
    expect(quote.faltanteEnvioGratis).toBe(0);
  });
});
