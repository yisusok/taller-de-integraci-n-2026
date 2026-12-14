import { getStoredToken } from '../Auth/auth.api';

const API_BASE =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') ||
  'http://localhost:3000/api';

export interface SavedAddress {
  id: string;
  alias: string;
  calle: string;
  numero: string;
  pisoDepto?: string | null;
  ciudad: string;
  provincia: string;
  codigoPostal: string;
  esPredeterminada: boolean;
}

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

export interface OrderItemDto {
  id: string;
  productoId: string;
  varianteId: string;
  nombreProducto: string;
  marca?: string | null;
  talle: string;
  color: string;
  skuVariante?: string | null;
  precioUnitario: number;
  cantidad: number;
  subtotal: number;
}

export interface OrderDto {
  id: string;
  codigo: string;
  status: 'PENDING_PAYMENT' | 'PAID' | 'REJECTED' | 'CANCELLED' | 'EXPIRED';
  shippingMethod: string;
  shippingCost: number;
  subtotal: number;
  total: number;
  mpPreferenceId?: string | null;
  mpInitPoint?: string | null;
  mpPaymentId?: string | null;
  mpPaymentStatus?: string | null;
  paidAt?: string | null;
  reservationExpiresAt?: string | null;
  createdAt: string;
  shippingAddressSnapshot: {
    alias: string;
    calle: string;
    numero: string;
    pisoDepto?: string | null;
    ciudad: string;
    provincia: string;
    codigoPostal: string;
  };
  items: OrderItemDto[];
}

export interface CheckoutResponseDto {
  order: OrderDto;
  initPoint: string;
  preferenceId: string;
  sandboxMode: boolean;
  shippingQuote: ShippingQuote;
  reservationExpiresAt: string;
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...((options.headers as Record<string, string> | undefined) ?? {}),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `Error ${res.status}`;
    try {
      const data = (await res.json()) as { message?: string | string[] };
      if (Array.isArray(data.message)) {
        message = data.message.join(' · ');
      } else if (typeof data.message === 'string') {
        message = data.message;
      }
    } catch {
      // ignore parse error
    }
    throw new Error(message);
  }

  return (await res.json()) as T;
}

export const paymentsApi = {
  getAddresses: () => requestJson<SavedAddress[]>('/addresses'),

  quoteShipping: (codigoPostal: string, subtotal: number) =>
    requestJson<ShippingQuote>('/payments/shipping/quote', {
      method: 'POST',
      body: JSON.stringify({ codigoPostal, subtotal }),
    }),

  createCheckout: (
    addressId: string,
    items: { varianteId: string; cantidad: number }[],
  ) =>
    requestJson<CheckoutResponseDto>('/payments/checkout', {
      method: 'POST',
      body: JSON.stringify({ addressId, items }),
    }),

  getOrder: (orderId: string) =>
    requestJson<OrderDto>(`/payments/orders/${encodeURIComponent(orderId)}`),

  confirmReturn: (
    orderId: string,
    status: 'success' | 'failure' | 'pending',
    paymentId?: string,
  ) =>
    requestJson<OrderDto>(
      `/payments/orders/${encodeURIComponent(orderId)}/confirm-return`,
      {
        method: 'POST',
        body: JSON.stringify({ status, paymentId }),
      },
    ),

  fetchReceiptHtml: async (orderId: string): Promise<string> => {
    const token = getStoredToken();
    const res = await fetch(
      `${API_BASE}/payments/orders/${encodeURIComponent(orderId)}/receipt`,
      {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      },
    );
    if (!res.ok) {
      throw new Error('No se pudo generar el comprobante del pedido.');
    }
    return res.text();
  },
};

