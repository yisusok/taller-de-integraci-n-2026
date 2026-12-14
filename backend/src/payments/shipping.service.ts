import { Injectable } from '@nestjs/common';

export interface ShippingQuote {
  carrier: string;
  metodo: string;
  codigoPostal: string;
  zona: string;
  costo: number;
  esGratis: boolean;
  umbralEnvioGratis: number;
  faltanteEnvioGratis: number;
  plazoEstimado: string;
}

export const FREE_SHIPPING_THRESHOLD = 120000;

@Injectable()
export class ShippingService {
  calculateShipping(codigoPostal: string, subtotal: number): ShippingQuote {
    const cleanCp = codigoPostal.trim().toUpperCase();
    const numericMatch = cleanCp.match(/\d{4}/);
    const cpNum = numericMatch ? Number.parseInt(numericMatch[0], 10) : 0;

    let zona = 'Interior Nacional';
    let costoBase = 9500;
    let plazoEstimado = '4 a 6 días hábiles';

    if (cpNum >= 1000 && cpNum <= 1999) {
      zona = 'AMBA / CABA / GBA';
      costoBase = 6500;
      plazoEstimado = '2 a 4 días hábiles';
    } else if (cpNum >= 2000 && cpNum <= 3999) {
      zona = 'Centro y Litoral';
      costoBase = 8200;
      plazoEstimado = '3 a 5 días hábiles';
    } else if (cpNum >= 4000 && cpNum <= 6999) {
      zona = 'Norte y Cuyo';
      costoBase = 9800;
      plazoEstimado = '4 a 6 días hábiles';
    } else if (cpNum >= 7000 && cpNum <= 9999) {
      zona = 'Patagonia y Sur';
      costoBase = 12500;
      plazoEstimado = '5 a 8 días hábiles';
    }

    const safeSubtotal = Math.max(0, Number(subtotal) || 0);
    const esGratis = safeSubtotal >= FREE_SHIPPING_THRESHOLD;
    const costo = esGratis ? 0 : costoBase;
    const faltanteEnvioGratis = esGratis
      ? 0
      : Math.max(0, FREE_SHIPPING_THRESHOLD - safeSubtotal);

    return {
      carrier: 'Andreani (Simulado)',
      metodo: esGratis
        ? 'Andreani Estándar — Envío Gratis'
        : 'Andreani Estándar a Domicilio',
      codigoPostal: cleanCp,
      zona,
      costo,
      esGratis,
      umbralEnvioGratis: FREE_SHIPPING_THRESHOLD,
      faltanteEnvioGratis,
      plazoEstimado,
    };
  }
}
