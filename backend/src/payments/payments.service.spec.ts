jest.mock('./mercado-pago.service', () => ({
  MercadoPagoService: jest.fn(),
}));

import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { OrderStatus } from './enums/order-status.enum';
import { TipoMovimiento } from '../stock/enums/tipo-movimiento.enum';
import { ShippingService } from './shipping.service';
import { ReceiptService } from './receipt.service';

describe('PaymentsService (PAY-01 a PAY-07)', () => {
  const user = {
    id: 'user-1',
    nombre: 'Sofía Pérez',
    email: 'sofia@example.com',
  };

  let orderRepo: {
    create: jest.Mock;
    save: jest.Mock;
    findOne: jest.Mock;
    find: jest.Mock;
  };
  let addressRepo: { findOne: jest.Mock };
  let varianteRepo: { find: jest.Mock };
  let stockService: { recordMovement: jest.Mock };
  let reservationService: {
    reserveForOrder: jest.Mock;
    consumeReservations: jest.Mock;
    releaseReservations: jest.Mock;
    expireStaleReservations: jest.Mock;
  };
  let mercadoPagoService: {
    createPreference: jest.Mock;
    verifyWebhookSignature: jest.Mock;
    getPaymentDetails: jest.Mock;
  };
  let service: PaymentsService;

  beforeEach(() => {
    orderRepo = {
      create: jest.fn((data: Record<string, unknown>) => ({
        id: 'order-1',
        createdAt: new Date('2026-12-14T15:00:00Z'),
        ...data,
      })),
      save: jest.fn((entity: Record<string, unknown>) =>
        Promise.resolve({ id: 'order-1', ...entity }),
      ),
      findOne: jest.fn(),
      find: jest.fn(),
    };
    addressRepo = {
      findOne: jest.fn().mockResolvedValue({
        id: 'addr-1',
        userId: 'user-1',
        alias: 'Casa',
        calle: 'Urquiza',
        numero: '450',
        pisoDepto: null,
        ciudad: 'Concepción del Uruguay',
        provincia: 'Entre Ríos',
        codigoPostal: '3260',
      }),
    };
    varianteRepo = {
      find: jest.fn().mockResolvedValue([
        {
          id: 'var-1',
          talle: '41',
          color: 'Negro',
          sku_variante: 'RUN-NEG-41',
          activa: true,
          producto: {
            id: 'prod-1',
            nombre: 'Runner Pro',
            marca: 'Sneackers',
            precio: 90000,
            activo: true,
          },
        },
      ]),
    };
    stockService = {
      recordMovement: jest.fn().mockResolvedValue({ id: 'mov-1' }),
    };
    reservationService = {
      reserveForOrder: jest.fn().mockResolvedValue({
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        reservations: [],
      }),
      consumeReservations: jest.fn().mockResolvedValue(undefined),
      releaseReservations: jest.fn().mockResolvedValue(undefined),
      expireStaleReservations: jest.fn().mockResolvedValue(0),
    };
    mercadoPagoService = {
      createPreference: jest.fn().mockResolvedValue({
        preferenceId: 'pref-123',
        initPoint:
          'https://www.mercadopago.com.ar/checkout/v1/redirect?pref_id=pref-123',
        sandboxMode: false,
      }),
      verifyWebhookSignature: jest.fn().mockReturnValue(true),
      getPaymentDetails: jest.fn(),
    };

    service = new PaymentsService(
      orderRepo as never,
      addressRepo as never,
      varianteRepo as never,
      stockService as never,
      new ShippingService(),
      reservationService as never,
      mercadoPagoService as never,
      new ReceiptService(),
    );
  });

  it('crea checkout con envío Andreani, reserva de stock 15 min y preferencia MP', async () => {
    const result = await service.createCheckout(user, {
      addressId: 'addr-1',
      items: [{ varianteId: 'var-1', cantidad: 1 }],
    });

    expect(result.order.subtotal).toBe(90000);
    expect(result.order.shippingCost).toBe(8200);
    expect(result.order.total).toBe(98200);
    expect(result.preferenceId).toBe('pref-123');
    expect(reservationService.reserveForOrder).toHaveBeenCalledTimes(1);
    expect(mercadoPagoService.createPreference).toHaveBeenCalledTimes(1);
  });

  it('cancela el pedido si la reserva de stock falla por falta de disponibilidad', async () => {
    reservationService.reserveForOrder.mockRejectedValueOnce(
      new BadRequestException('Stock insuficiente'),
    );

    await expect(
      service.createCheckout(user, {
        addressId: 'addr-1',
        items: [{ varianteId: 'var-1', cantidad: 5 }],
      }),
    ).rejects.toThrow(BadRequestException);

    expect(orderRepo.save).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: OrderStatus.CANCELLED }),
    );
  });

  it('webhook aprobado marca el pedido PAID, descuenta stock (VENTA) y consume reserva', async () => {
    orderRepo.findOne.mockResolvedValue({
      id: 'order-1',
      codigo: 'SNK-20261214-ABC123',
      userId: 'user-1',
      status: OrderStatus.PENDING_PAYMENT,
      items: [{ varianteId: 'var-1', cantidad: 2 }],
    });
    mercadoPagoService.getPaymentDetails.mockResolvedValue({
      id: 'mp-999',
      status: 'approved',
      externalReference: 'order-1',
    });

    const res = await service.processWebhook(
      { type: 'payment', data: { id: 'mp-999' } },
      'ts=123,v1=ok',
      'req-1',
    );

    expect(res).toEqual({ received: true, processed: true, status: 'PAID' });
    expect(stockService.recordMovement).toHaveBeenCalledWith(
      expect.objectContaining({
        variante_id: 'var-1',
        tipo_movimiento: TipoMovimiento.VENTA,
        cantidad: 2,
      }),
    );
    expect(reservationService.consumeReservations).toHaveBeenCalledWith(
      'order-1',
    );
  });

  it('webhook rechazado libera la reserva de stock y marca pedido REJECTED (PAY-06)', async () => {
    orderRepo.findOne.mockResolvedValue({
      id: 'order-1',
      codigo: 'SNK-20261214-ABC123',
      userId: 'user-1',
      status: OrderStatus.PENDING_PAYMENT,
      items: [{ varianteId: 'var-1', cantidad: 1 }],
    });
    mercadoPagoService.getPaymentDetails.mockResolvedValue({
      id: 'mp-888',
      status: 'rejected',
      externalReference: 'order-1',
    });

    const res = await service.processWebhook({
      type: 'payment',
      data: { id: 'mp-888' },
    });

    expect(res).toEqual({
      received: true,
      processed: true,
      status: 'REJECTED',
    });
    expect(reservationService.releaseReservations).toHaveBeenCalledWith(
      'order-1',
    );
    expect(stockService.recordMovement).not.toHaveBeenCalled();
  });

  it('rechaza webhooks con firma HMAC inválida', async () => {
    mercadoPagoService.verifyWebhookSignature.mockReturnValueOnce(false);

    await expect(
      service.processWebhook(
        { type: 'payment', data: { id: 'mp-777' } },
        'ts=1,v1=bad',
      ),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('genera comprobante HTML no fiscal con código de pedido y aclaración legal (PAY-07)', async () => {
    orderRepo.findOne.mockResolvedValue({
      id: 'order-1',
      codigo: 'SNK-20261214-ABC123',
      userId: 'user-1',
      status: OrderStatus.PAID,
      subtotal: 90000,
      shippingCost: 8200,
      total: 98200,
      shippingMethod: 'Andreani Estándar a Domicilio',
      shippingAddressSnapshot: {
        alias: 'Casa',
        calle: 'Urquiza',
        numero: '450',
        ciudad: 'Concepción del Uruguay',
        provincia: 'Entre Ríos',
        codigoPostal: '3260',
      },
      mpPaymentId: 'mp-999',
      paidAt: new Date('2026-12-14T16:00:00Z'),
      createdAt: new Date('2026-12-14T15:50:00Z'),
      items: [
        {
          nombreProducto: 'Runner Pro',
          talle: '41',
          color: 'Negro',
          sku_variante: 'RUN-NEG-41',
          cantidad: 1,
          precioUnitario: 90000,
          subtotal: 90000,
        },
      ],
    });

    const html = await service.getOrderReceiptHtml(user, 'order-1');
    expect(html).toContain('SNK-20261214-ABC123');
    expect(html).toContain('DOCUMENTO NO VÁLIDO COMO FACTURA');
    expect(html).toContain('Runner Pro');
  });
});
