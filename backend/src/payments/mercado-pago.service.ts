import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { MercadoPagoConfig, Payment, Preference } from 'mercadopago';
import { Order } from './entities/order.entity';

export interface PreferenceResult {
  preferenceId: string;
  initPoint: string;
  sandboxMode: boolean;
}

export interface MercadoPagoPaymentDetails {
  id: string;
  status: string;
  externalReference: string | null;
}

@Injectable()
export class MercadoPagoService {
  private readonly logger = new Logger(MercadoPagoService.name);

  constructor(private readonly configService: ConfigService) {}

  private getAccessToken(): string {
    return (this.configService.get<string>('MP_ACCESS_TOKEN') || '').trim();
  }

  private getFrontendUrl(): string {
    return (
      this.configService.get<string>('FRONTEND_URL') || 'http://localhost:5173'
    ).replace(/\/+$/, '');
  }

  private getNotificationUrl(): string | undefined {
    const publicBackend = (
      this.configService.get<string>('BACKEND_PUBLIC_URL') || ''
    )
      .trim()
      .replace(/\/+$/, '');
    if (!publicBackend || !publicBackend.startsWith('https://')) {
      return undefined;
    }
    return `${publicBackend}/api/payments/webhook`;
  }

  async createPreference(
    order: Order,
    payer: { nombre: string; email: string },
  ): Promise<PreferenceResult> {
    const accessToken = this.getAccessToken();
    const frontendUrl = this.getFrontendUrl();

    if (!accessToken) {
      this.logger.warn(
        'MP_ACCESS_TOKEN no configurado. Generando preferencia en modo simulación local.',
      );
      const preferenceId = `sim-pref-${order.id.slice(0, 8)}`;
      return {
        preferenceId,
        initPoint: `${frontendUrl}/?payment_sim=1&order_id=${encodeURIComponent(order.id)}`,
        sandboxMode: true,
      };
    }

    const client = new MercadoPagoConfig({ accessToken });
    const preference = new Preference(client);

    const mpItems = order.items.map((item) => ({
      id: item.varianteId,
      title: `${item.nombreProducto} (Talle ${item.talle} · ${item.color})`,
      quantity: item.cantidad,
      unit_price: Number(item.precioUnitario),
      currency_id: 'ARS',
    }));

    if (Number(order.shippingCost) > 0) {
      mpItems.push({
        id: 'shipping-andreani',
        title: order.shippingMethod || 'Envío Andreani Estándar',
        quantity: 1,
        unit_price: Number(order.shippingCost),
        currency_id: 'ARS',
      });
    }

    const notificationUrl = this.getNotificationUrl();
    const response = await preference.create({
      body: {
        items: mpItems,
        payer: {
          name: payer.nombre,
          email: payer.email,
        },
        external_reference: order.id,
        back_urls: {
          success: `${frontendUrl}/?payment_status=success&order_id=${encodeURIComponent(order.id)}`,
          failure: `${frontendUrl}/?payment_status=failure&order_id=${encodeURIComponent(order.id)}`,
          pending: `${frontendUrl}/?payment_status=pending&order_id=${encodeURIComponent(order.id)}`,
        },
        auto_return: 'approved',
        ...(notificationUrl ? { notification_url: notificationUrl } : {}),
        ...(order.reservationExpiresAt
          ? {
              expires: true,
              expiration_date_to: order.reservationExpiresAt.toISOString(),
            }
          : {}),
      },
    });

    const preferenceId = response.id || `mp-pref-${order.id.slice(0, 8)}`;
    const initPoint =
      response.init_point ||
      response.sandbox_init_point ||
      `${frontendUrl}/?payment_status=pending&order_id=${encodeURIComponent(order.id)}`;

    return {
      preferenceId,
      initPoint,
      sandboxMode: false,
    };
  }

  verifyWebhookSignature(
    xSignature: string | undefined,
    xRequestId: string | undefined,
    dataId: string | undefined,
  ): boolean {
    const secret = (
      this.configService.get<string>('MP_WEBHOOK_SECRET') || ''
    ).trim();

    if (!secret) {
      return true;
    }

    if (!xSignature || !dataId) {
      return false;
    }

    const parts = Object.fromEntries(
      xSignature.split(',').map((segment) => {
        const [k, ...rest] = segment.trim().split('=');
        return [k, rest.join('=')];
      }),
    );

    const ts = parts.ts;
    const v1 = parts.v1;
    if (!ts || !v1) {
      return false;
    }

    const manifest = `id:${dataId};request-id:${xRequestId ?? ''};ts:${ts};`;
    const computed = crypto
      .createHmac('sha256', secret)
      .update(manifest)
      .digest('hex');

    try {
      return crypto.timingSafeEqual(
        Buffer.from(computed, 'utf8'),
        Buffer.from(v1, 'utf8'),
      );
    } catch {
      return false;
    }
  }

  async getPaymentDetails(
    paymentId: string,
  ): Promise<MercadoPagoPaymentDetails | null> {
    const accessToken = this.getAccessToken();
    if (!accessToken) {
      return null;
    }

    const client = new MercadoPagoConfig({ accessToken });
    const paymentApi = new Payment(client);
    const payment = await paymentApi.get({ id: paymentId });

    return {
      id: String(payment.id ?? paymentId),
      status: String(payment.status ?? 'pending'),
      externalReference: payment.external_reference ?? null,
    };
  }
}
