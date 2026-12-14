# Guía de Pruebas — Checkout, Envíos y Mercado Pago (PAY-01 a PAY-07)

Esta guía detalla paso a paso cómo configurar el entorno local (`.env`) y cómo probar de extremo a extremo el módulo de pagos, reservas de stock, envíos simulados Andreani, integración con **Mercado Pago Checkout Pro**, webhook IPN y generación de comprobante no fiscal.

---

## 1. Requisitos previos y levantamiento local

1. **Base de datos PostgreSQL:**
   Asegúrate de tener corriendo tu instancia local de PostgreSQL con la base de datos configurada en `.env` (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`). En desarrollo (`NODE_ENV=development`), TypeORM sincroniza automáticamente las tablas (`orders`, `order_items`, `stock_reservations`) al iniciar el backend.

2. **Variables de entorno (`.env`):**
   Copia `.env.example` a `.env` en la raíz del repositorio (el backend lee automáticamente `.env` y `../.env`):
   ```bash
   cp .env.example .env
   ```

3. **Instalar dependencias y levantar servicios:**
   ```bash
   # Terminal 1 — Backend (puerto 3000)
   cd backend
   npm ci
   npm run start:dev

   # Terminal 2 — Frontend (puerto 5173)
   cd frontend
   npm ci
   npm run dev
   ```

---

## 2. Dos modos de prueba según tus credenciales `.env`

El módulo soporta **dos modos de operación** controlados por la variable `MP_ACCESS_TOKEN` en `.env`:

### Modo A: Pruebas en local SIN credenciales de Mercado Pago (Sandbox local)

Ideal para probar rápidamente el flujo completo de `PAY-01` a `PAY-07` sin crear cuentas ni túneles HTTPS.

1. En `.env`, deja vacías las variables de Mercado Pago:
   ```env
   FRONTEND_URL=http://localhost:5173
   MP_ACCESS_TOKEN=
   MP_WEBHOOK_SECRET=
   BACKEND_PUBLIC_URL=
   ```
2. Al hacer clic en **"PAGAR CON MERCADO PAGO"** en el Checkout:
   * El backend igualmente crea el pedido real en PostgreSQL (`orders`, `order_items`) y bloquea el stock real por **15 minutos** (`stock_reservations`).
   * En pantalla aparecerá el panel **CHECKOUT PRO · MODO SANDBOX LOCAL** con 3 botones:
     * **`SIMULAR PAGO APROBADO`**: marca el pedido `PAID`, descuenta el stock con movimiento `VENTA`, consume la reserva, vacía el carrito y habilita el comprobante no fiscal.
     * **`SIMULAR PAGO RECHAZADO`**: marca el pedido `REJECTED`, libera la reserva de stock, conserva el carrito y muestra la alerta explicativa.
     * **`SIMULAR PAGO PENDIENTE`**: deja el pedido en estado pendiente.

---

### Modo B: Pruebas con credenciales REALES de prueba de Mercado Pago (Checkout Pro)

Para probar contra la pasarela real de Mercado Pago (tarjetas de prueba, cuentas vendedor/comprador y webhook):

#### Paso 1: Obtener credenciales de prueba en Mercado Pago
1. Ingresa a [Mercado Pago Developers](https://www.mercadopago.com.ar/developers/panel) con tu cuenta **Vendedor**.
2. Crea una aplicación seleccionando **Pagos online → Checkout Pro**.
3. Ve a **Credenciales de prueba** y copia el **Access Token** (empieza con `TEST-...` o `APP_USR-...`).
4. *(Recomendado)* Crea una **Cuenta de prueba Comprador** en la sección *Cuentas de prueba* para iniciar sesión al momento de pagar (Mercado Pago no permite pagar con la misma cuenta del vendedor).

#### Paso 2: Configurar `.env`
```env
FRONTEND_URL=http://localhost:5173

# Access Token de PRUEBA de tu aplicación en Mercado Pago
MP_ACCESS_TOKEN=TEST-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx-xxxxxx-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx-xxxxxxxxx

# Opcional: Clave secreta configurada en Webhooks de Mercado Pago (si está vacía, omite validación HMAC)
MP_WEBHOOK_SECRET=

# Opcional: URL HTTPS pública hacia tu backend local (ej. ngrok) para recibir Webhooks reales
# Ejemplo: https://abcd-1234.ngrok-free.app
BACKEND_PUBLIC_URL=
```
> **Importante:** Reinicia el backend (`npm run start:dev`) después de modificar `.env`.

#### Paso 3: Probar Webhooks reales en local (opcional con ngrok)
Mercado Pago exige HTTPS público para `notification_url`. Si quieres probar el disparo automático del webhook `POST /api/payments/webhook`:
1. Expón el puerto 3000 con ngrok:
   ```bash
   ngrok http 3000
   ```
2. Copia la URL `https://....ngrok-free.app` en `BACKEND_PUBLIC_URL` dentro de `.env` y reinicia el backend.
3. El backend enviará automáticamente `notification_url: "${BACKEND_PUBLIC_URL}/api/payments/webhook"` al crear cada preferencia.
4. Si además configuras el Webhook en el panel de Mercado Pago y copias su clave secreta en `MP_WEBHOOK_SECRET`, el endpoint validará la firma criptográfica `x-signature` (HMAC-SHA256).

#### Paso 4: Tarjetas de prueba de Mercado Pago (Argentina)
Al ser redirigido a Checkout Pro, inicia sesión con tu **cuenta Comprador de prueba** (o paga como invitado) y usa una tarjeta de prueba de Mercado Pago, cambiando el **Nombre del titular** para forzar cada escenario:

| Escenario a probar | Nombre del titular en la tarjeta | Resultado esperado en Sneackers |
|---|---|---|
| **Pago aprobado (`PAY-04`, `PAY-05`, `PAY-07`)** | `APRO` | Redirige a `?payment_status=success&order_id=...`, descuenta stock (`VENTA`), vacía el carrito y muestra botón de comprobante no fiscal. |
| **Pago rechazado (`PAY-06`)** | `OTHE` (error general) o `FUND` (fondos insuficientes) | Redirige a `?payment_status=failure&order_id=...`, libera la reserva de stock, conserva los ítems en el carrito y muestra alerta explicativa. |
| **Pago pendiente** | `CONT` | Redirige a `?payment_status=pending&order_id=...` y muestra estado pendiente de acreditación. |

*(Consulta los números de tarjeta vigentes en la [documentación oficial de tarjetas de prueba de Mercado Pago](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro/additional-content/your-integrations/test/cards)).*

---

## 3. Checklist de Casos de Prueba (QA Manual)

Antes de empezar, asegúrate de tener:
* Un usuario cliente registrado e iniciado sesión.
* Al menos 1 producto activo con 1 variante activa que tenga stock cargado (puedes cargar stock desde el **Backoffice → Stock → Ingreso** con una cuenta `administrador`).

| Ticket | Caso de prueba | Cómo verificarlo |
|---|---|---|
| **PAY-01** | Selector y edición de dirección en Checkout | Agregar producto al carrito → **INICIAR CHECKOUT**. Verificar que lista las direcciones guardadas con la predeterminada seleccionada. Probar botón *"Agregar o editar direcciones"* y confirmar que la lista se actualiza. |
| **PAY-02** | Cotización simulada Andreani y envío gratis | Cambiar entre direcciones con distinto Código Postal (ej. `1425` AMBA `$6.500`, `3260` Litoral `$8.200`, `8400` Patagonia `$12.500`). Superar `$120.000` de subtotal y verificar que aparece el badge **ENVÍO GRATIS** (`$0`). |
| **PAY-03** | Reserva temporal de stock (15 min) | Con una variante que tenga stock = 1, iniciar checkout con 1 unidad (queda reservada por 15 min). Intentar iniciar un segundo checkout con la misma variante → el backend debe rechazarlo con `400 Bad Request` (*Stock insuficiente... Disponible para reserva: 0*). |
| **PAY-04** | Preferencia Checkout Pro | Hacer clic en **PAGAR CON MERCADO PAGO**. Con `MP_ACCESS_TOKEN` configurado, debe redirigir a `mercadopago.com.ar` con el detalle de ítems + costo de envío. Sin token, debe mostrar el simulador local. |
| **PAY-05** | Impacto automático en stock (idempotente) | Completar un pago aprobado. Verificar en **Backoffice → Stock → Movimientos** que se registró un movimiento `VENTA` por la cantidad comprada con motivo `Venta confirmada — Pedido SNK-...`. Recargar la página de éxito y verificar que **no** se descuenta stock dos veces. |
| **PAY-06** | Pago rechazado y retorno al carrito | Simular/ejecutar un pago rechazado (`OTHE` o botón *SIMULAR PAGO RECHAZADO*). Verificar: 1) alerta roja explicativa, 2) al volver al carrito los productos siguen ahí, 3) la reserva fue liberada y se puede volver a intentar el checkout. |
| **PAY-07** | Comprobante de compra simple (No fiscal) | En la pantalla de pago aprobado, hacer clic en **VER / IMPRIMIR COMPROBANTE (NO FISCAL)**. Verificar que abre el comprobante HTML con código `SNK-...`, dirección, tabla de ítems, envío, total y la leyenda **"DOCUMENTO NO VÁLIDO COMO FACTURA"**. Probar `Ctrl+P` → Guardar como PDF. |

---

## 4. Pruebas Automatizadas (Unit Tests y CI)

Para ejecutar las pruebas unitarias del módulo de pagos y verificar que todo el proyecto compila sin errores:

```bash
# Backend — solo tests de pagos y envíos
cd backend
npm run test -- src/payments/

# Backend — suite completa + lint + build
npm run lint
npm run test
npm run build

# Frontend — lint + typecheck + build
cd ../frontend
npm run lint
npm run build
```

---

## 5. Endpoints disponibles del módulo `/api/payments`

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| `POST` | `/api/payments/shipping/quote` | Pública | Cotiza envío simulado Andreani (`{ codigoPostal, subtotal }`). |
| `POST` | `/api/payments/checkout` | JWT | Crea pedido, reserva stock por 15 min y genera preferencia Checkout Pro. |
| `GET` | `/api/payments/orders` | JWT | Lista los pedidos del usuario autenticado. |
| `GET` | `/api/payments/orders/:id` | JWT | Obtiene detalle de un pedido propio. |
| `POST` | `/api/payments/orders/:id/confirm-return` | JWT | Procesa el retorno `success`, `failure` o `pending` desde Mercado Pago o sandbox. |
| `GET` | `/api/payments/orders/:id/receipt` | JWT | Devuelve el comprobante HTML no fiscal del pedido. |
| `POST` | `/api/payments/webhook` | Pública (HMAC) | Recibe notificaciones IPN/Webhook de Mercado Pago y actualiza pedido + stock. |

