import { useEffect, useState } from 'react';
import { formatArs } from '../Catalog/api';
import { AddressBook } from '../AddressBook/AddressBook';
import type { CartItem, UserSession } from '../Storefront/storefront.types';
import { paymentsApi } from './payments.api';
import type {
  CheckoutResponseDto,
  SavedAddress,
  ShippingQuote,
} from './payments.api';
import './Checkout.css';

interface CheckoutViewProps {
  activeUser: UserSession | null;
  cartItems: CartItem[];
  onRequireLogin: () => void;
  onBackToStore: () => void;
  onSimulatedResult: (
    orderId: string,
    status: 'success' | 'failure' | 'pending',
  ) => void;
}

export function CheckoutView({
  activeUser,
  cartItems,
  onRequireLogin,
  onBackToStore,
  onSimulatedResult,
}: CheckoutViewProps) {
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [showAddressManager, setShowAddressManager] = useState(false);
  const [shippingQuote, setShippingQuote] = useState<ShippingQuote | null>(
    null,
  );
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkoutCreated, setCheckoutCreated] =
    useState<CheckoutResponseDto | null>(null);

  const [addressesReloadNonce, setAddressesReloadNonce] = useState(0);
  const subtotal = cartItems.reduce(
    (sum, item) => sum + item.precio * item.quantity,
    0,
  );

  useEffect(() => {
    if (!activeUser) return;
    let cancelled = false;
    void paymentsApi
      .getAddresses()
      .then((list) => {
        if (cancelled) return;
        setAddresses(list);
        if (list.length > 0) {
          const preferred = list.find((a) => a.esPredeterminada) ?? list[0];
          setSelectedAddressId((prev) =>
            list.some((a) => a.id === prev) ? prev : preferred.id,
          );
        } else {
          setSelectedAddressId('');
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : 'No se pudieron cargar tus direcciones guardadas.',
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingAddresses(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeUser, addressesReloadNonce]);

  const selectedAddress = addresses.find((a) => a.id === selectedAddressId);

  useEffect(() => {
    if (!selectedAddress) {
      return;
    }
    let cancelled = false;
    void paymentsApi
      .quoteShipping(selectedAddress.codigoPostal, subtotal)
      .then((quote) => {
        if (!cancelled) setShippingQuote(quote);
      })
      .catch(() => {
        if (!cancelled) setShippingQuote(null);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedAddress, subtotal]);

  if (!activeUser) {
    return (
      <div className="sf-container ck-page">
        <div className="ck-card ck-result-card">
          <p className="sf-eyebrow">CHECKOUT SEGURO</p>
          <h2>Inicia sesión para finalizar tu compra</h2>
          <p style={{ marginTop: 8, color: 'var(--s-body)' }}>
            Necesitamos tu cuenta para seleccionar tu dirección de entrega y
            emitir el comprobante de tu pedido.
          </p>
          <div className="ck-result-actions">
            <button
              type="button"
              className="sf-btn sf-btn--primary"
              onClick={onRequireLogin}
            >
              INICIAR SESIÓN
            </button>
            <button
              type="button"
              className="sf-btn sf-btn--outline"
              onClick={onBackToStore}
            >
              VOLVER A LA TIENDA
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (cartItems.length === 0 && !checkoutCreated) {
    return (
      <div className="sf-container ck-page">
        <div className="ck-card ck-result-card">
          <p className="sf-eyebrow">CHECKOUT</p>
          <h2>Tu carrito está vacío</h2>
          <p style={{ marginTop: 8, color: 'var(--s-body)' }}>
            Agrega productos al carrito antes de continuar al pago.
          </p>
          <div className="ck-result-actions">
            <button
              type="button"
              className="sf-btn sf-btn--primary"
              onClick={onBackToStore}
            >
              EXPLORAR CATÁLOGO
            </button>
          </div>
        </div>
      </div>
    );
  }

  const shippingCost = shippingQuote?.costo ?? 0;
  const grandTotal = subtotal + shippingCost;

  const handlePayWithMercadoPago = async () => {
    if (!selectedAddressId) {
      setError('Selecciona o agrega una dirección de entrega para continuar.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const response = await paymentsApi.createCheckout(
        selectedAddressId,
        cartItems.map((item) => ({
          varianteId: item.variantId,
          cantidad: item.quantity,
        })),
      );
      setCheckoutCreated(response);
      if (!response.sandboxMode && response.initPoint) {
        window.location.href = response.initPoint;
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo iniciar el checkout con Mercado Pago.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="sf-container ck-page">
      <p className="sf-eyebrow">FINALIZAR COMPRA</p>
      <h1 style={{ fontSize: 30, marginTop: 4 }}>Checkout y Pago Seguro</h1>

      {error && <div className="ck-alert ck-alert--error">{error}</div>}

      <div className="ck-grid">
        <div>
          <section className="ck-card">
            <h2 className="ck-section-title">
              <span>1. Dirección de entrega</span>
              <button
                type="button"
                className="sf-text-link"
                onClick={() => {
                  const next = !showAddressManager;
                  setShowAddressManager(next);
                  if (!next) {
                    setLoadingAddresses(true);
                    setAddressesReloadNonce((n) => n + 1);
                  }
                }}
              >
                {showAddressManager
                  ? 'Listo, volver a seleccionar'
                  : 'Agregar o editar direcciones'}
              </button>
            </h2>

            {showAddressManager ? (
              <div>
                <AddressBook />
                <button
                  type="button"
                  className="sf-btn sf-btn--outline"
                  style={{ marginTop: 12 }}
                  onClick={() => {
                    setShowAddressManager(false);
                    setLoadingAddresses(true);
                    setAddressesReloadNonce((n) => n + 1);
                  }}
                >
                  ACTUALIZAR LISTA DE DIRECCIONES
                </button>
              </div>
            ) : loadingAddresses ? (
              <p>Cargando tus direcciones guardadas...</p>
            ) : addresses.length === 0 ? (
              <div>
                <p style={{ color: 'var(--s-body)', marginBottom: 12 }}>
                  Todavía no tienes direcciones guardadas en tu libreta.
                </p>
                <button
                  type="button"
                  className="sf-btn sf-btn--primary"
                  onClick={() => setShowAddressManager(true)}
                >
                  AGREGAR DIRECCIÓN DE ENTREGA
                </button>
              </div>
            ) : (
              <div className="ck-address-list">
                {addresses.map((addr) => (
                  <label
                    key={addr.id}
                    className={`ck-address-option ${selectedAddressId === addr.id ? 'is-selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="checkout-address"
                      checked={selectedAddressId === addr.id}
                      onChange={() => setSelectedAddressId(addr.id)}
                    />
                    <div>
                      <div className="ck-address-alias">
                        {addr.alias}
                        {addr.esPredeterminada ? ' · Predeterminada' : ''}
                      </div>
                      <div className="ck-address-detail">
                        {addr.calle} {addr.numero}
                        {addr.pisoDepto ? ` (${addr.pisoDepto})` : ''} —{' '}
                        {addr.ciudad}, {addr.provincia} (CP {addr.codigoPostal})
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            )}
          </section>

          <section className="ck-card">
            <h2 className="ck-section-title">
              <span>2. Envío a domicilio (Andreani)</span>
            </h2>
            {shippingQuote ? (
              <div className="ck-shipping-box">
                <div className="ck-shipping-row">
                  <div>
                    <strong>{shippingQuote.metodo}</strong>
                    <div className="ck-address-detail">
                      Zona: {shippingQuote.zona} · CP{' '}
                      {shippingQuote.codigoPostal} · Plazo estimado:{' '}
                      {shippingQuote.plazoEstimado}
                    </div>
                  </div>
                  {shippingQuote.esGratis ? (
                    <span className="ck-badge-free">ENVÍO GRATIS</span>
                  ) : (
                    <strong>{formatArs(shippingQuote.costo)}</strong>
                  )}
                </div>
                {!shippingQuote.esGratis && (
                  <p className="ck-address-detail" style={{ marginTop: 10 }}>
                    Te faltan{' '}
                    <strong>
                      {formatArs(shippingQuote.faltanteEnvioGratis)}
                    </strong>{' '}
                    para obtener envío gratis (compras desde{' '}
                    {formatArs(shippingQuote.umbralEnvioGratis)}).
                  </p>
                )}
              </div>
            ) : (
              <p className="ck-address-detail">
                Selecciona una dirección para calcular el costo de envío según
                tu código postal.
              </p>
            )}
          </section>

          {checkoutCreated && checkoutCreated.sandboxMode && (
            <section className="ck-sim-panel">
              <p className="sf-eyebrow" style={{ color: '#0369a1' }}>
                CHECKOUT PRO · MODO SANDBOX LOCAL
              </p>
              <h3 style={{ marginTop: 4 }}>
                Pedido {checkoutCreated.order.codigo} reservado por 15 minutos
              </h3>
              <p className="ck-address-detail" style={{ marginTop: 6 }}>
                Tu stock quedó bloqueado temporalmente hasta{' '}
                <strong>
                  {new Date(
                    checkoutCreated.reservationExpiresAt,
                  ).toLocaleTimeString('es-AR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </strong>
                . Como <code>MP_ACCESS_TOKEN</code> no está configurado en el
                servidor, puedes simular la respuesta de Mercado Pago:
              </p>
              <div className="ck-sim-actions">
                <button
                  type="button"
                  className="sf-btn sf-btn--primary"
                  onClick={() =>
                    onSimulatedResult(checkoutCreated.order.id, 'success')
                  }
                >
                  SIMULAR PAGO APROBADO
                </button>
                <button
                  type="button"
                  className="sf-btn sf-btn--outline"
                  onClick={() =>
                    onSimulatedResult(checkoutCreated.order.id, 'failure')
                  }
                >
                  SIMULAR PAGO RECHAZADO
                </button>
                <button
                  type="button"
                  className="sf-btn sf-btn--outline"
                  onClick={() =>
                    onSimulatedResult(checkoutCreated.order.id, 'pending')
                  }
                >
                  SIMULAR PAGO PENDIENTE
                </button>
              </div>
            </section>
          )}
        </div>

        <aside className="ck-card">
          <h2 className="ck-section-title">Resumen de compra</h2>
          <ul className="ck-summary-items">
            {cartItems.map((item) => (
              <li key={item.key} className="ck-summary-item">
                <img src={item.imagenUrl} alt={item.nombre} />
                <div className="ck-summary-item__meta">
                  <strong>{item.nombre}</strong>
                  <span>
                    Talle AR {item.talle} · {item.color} · x{item.quantity}
                  </span>
                </div>
                <strong>{formatArs(item.precio * item.quantity)}</strong>
              </li>
            ))}
          </ul>

          <div className="ck-totals">
            <div className="ck-totals-row">
              <span>Subtotal</span>
              <span>{formatArs(subtotal)}</span>
            </div>
            <div className="ck-totals-row">
              <span>Envío Andreani</span>
              <span>
                {shippingQuote
                  ? shippingQuote.esGratis
                    ? 'GRATIS'
                    : formatArs(shippingCost)
                  : 'A calcular'}
              </span>
            </div>
            <div className="ck-totals-row is-total">
              <span>Total</span>
              <span>{formatArs(grandTotal)}</span>
            </div>
          </div>

          <button
            type="button"
            className="sf-btn sf-btn--primary sf-btn--block"
            disabled={submitting || !selectedAddressId}
            onClick={() => void handlePayWithMercadoPago()}
          >
            {submitting
              ? 'RESERVANDO STOCK Y GENERANDO PAGO...'
              : 'PAGAR CON MERCADO PAGO'}
          </button>

          <p
            className="ck-address-detail"
            style={{ marginTop: 10, textAlign: 'center' }}
          >
            Al continuar, tus unidades se reservan por 15 minutos mientras
            completas el pago en Checkout Pro.
          </p>
        </aside>
      </div>
    </div>
  );
}
