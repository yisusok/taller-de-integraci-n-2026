import { useEffect, useState } from 'react';
import { formatArs } from '../Catalog/api';
import { paymentsApi } from './payments.api';
import type { OrderDto } from './payments.api';
import './Checkout.css';

interface PaymentResultViewProps {
  orderId: string;
  status: 'success' | 'failure' | 'pending';
  paymentId?: string;
  onOrderPaid: () => void;
  onReturnToCart: () => void;
  onContinueShopping: () => void;
}

export function PaymentResultView({
  orderId,
  status,
  paymentId,
  onOrderPaid,
  onReturnToCart,
  onContinueShopping,
}: PaymentResultViewProps) {
  const [order, setOrder] = useState<OrderDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openingReceipt, setOpeningReceipt] = useState(false);

  useEffect(() => {
    let cancelled = false;

    void paymentsApi
      .confirmReturn(orderId, status, paymentId)
      .then((updatedOrder) => {
        if (cancelled) return;
        setOrder(updatedOrder);
        if (status === 'success' && updatedOrder.status === 'PAID') {
          onOrderPaid();
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : 'No se pudo verificar el estado del pago.',
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [orderId, status, paymentId, onOrderPaid]);

  const handleOpenReceipt = async () => {
    setOpeningReceipt(true);
    try {
      const html = await paymentsApi.fetchReceiptHtml(orderId);
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo abrir el comprobante del pedido.',
      );
    } finally {
      setOpeningReceipt(false);
    }
  };

  return (
    <div className="sf-container ck-page">
      <div className="ck-card ck-result-card">
        {loading ? (
          <p>Verificando resultado de tu operación...</p>
        ) : error ? (
          <>
            <div className="ck-alert ck-alert--error">{error}</div>
            <button
              type="button"
              className="sf-btn sf-btn--outline"
              onClick={onContinueShopping}
            >
              VOLVER A LA TIENDA
            </button>
          </>
        ) : status === 'success' ? (
          <>
            <div className="ck-alert ck-alert--success">
              <strong>¡Pago aprobado!</strong> Tu compra fue confirmada y el
              stock ya fue asignado a tu pedido.
            </div>
            <p className="sf-eyebrow">PEDIDO CONFIRMADO</p>
            <h2 style={{ marginTop: 4 }}>
              Código de pedido: {order?.codigo ?? orderId}
            </h2>
            {order && (
              <div style={{ marginTop: 14, fontSize: 14 }}>
                <p>
                  <strong>Total abonado:</strong> {formatArs(order.total)}{' '}
                  (incluye {order.shippingMethod})
                </p>
                <p style={{ color: 'var(--s-body)', marginTop: 4 }}>
                  Envío a: {order.shippingAddressSnapshot.calle}{' '}
                  {order.shippingAddressSnapshot.numero},{' '}
                  {order.shippingAddressSnapshot.ciudad} (CP{' '}
                  {order.shippingAddressSnapshot.codigoPostal})
                </p>
              </div>
            )}
            <div className="ck-result-actions">
              <button
                type="button"
                className="sf-btn sf-btn--primary"
                disabled={openingReceipt}
                onClick={() => void handleOpenReceipt()}
              >
                {openingReceipt
                  ? 'GENERANDO COMPROBANTE...'
                  : 'VER / IMPRIMIR COMPROBANTE (NO FISCAL)'}
              </button>
              <button
                type="button"
                className="sf-btn sf-btn--outline"
                onClick={onContinueShopping}
              >
                SEGUIR COMPRANDO
              </button>
            </div>
          </>
        ) : status === 'failure' ? (
          <>
            <div className="ck-alert ck-alert--error">
              <strong>El pago fue rechazado o cancelado.</strong> Liberamos la
              reserva temporal de stock y conservamos tus productos en el
              carrito para que puedas reintentar con otro medio de pago.
            </div>
            <p className="sf-eyebrow">PAGO NO COMPLETADO</p>
            <h2 style={{ marginTop: 4 }}>
              Pedido {order?.codigo ?? orderId} cancelado
            </h2>
            <div className="ck-result-actions">
              <button
                type="button"
                className="sf-btn sf-btn--primary"
                onClick={onReturnToCart}
              >
                VOLVER AL CARRITO Y REINTENTAR
              </button>
              <button
                type="button"
                className="sf-btn sf-btn--outline"
                onClick={onContinueShopping}
              >
                VOLVER AL CATÁLOGO
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="ck-alert ck-alert--warning">
              <strong>Tu pago está pendiente de acreditación.</strong> Apenas
              Mercado Pago confirme la operación, actualizaremos tu pedido
              automáticamente.
            </div>
            <p className="sf-eyebrow">PAGO PENDIENTE</p>
            <h2 style={{ marginTop: 4 }}>
              Pedido {order?.codigo ?? orderId}
            </h2>
            <div className="ck-result-actions">
              <button
                type="button"
                className="sf-btn sf-btn--primary"
                onClick={onContinueShopping}
              >
                VOLVER A LA TIENDA
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
