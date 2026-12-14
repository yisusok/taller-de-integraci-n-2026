import { Injectable } from '@nestjs/common';
import { Order } from './entities/order.entity';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatArs(value: number): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
  }).format(value);
}

@Injectable()
export class ReceiptService {
  generateHtmlReceipt(
    order: Order,
    customer: { nombre: string; email: string },
  ): string {
    const issuedDate = (order.paidAt ?? order.createdAt).toLocaleString(
      'es-AR',
      {
        dateStyle: 'medium',
        timeStyle: 'short',
      },
    );

    const addr = order.shippingAddressSnapshot;
    const addressLine = `${addr.calle} ${addr.numero}${addr.pisoDepto ? ` (${addr.pisoDepto})` : ''}, ${addr.ciudad}, ${addr.provincia} (CP ${addr.codigoPostal})`;

    const rowsHtml = order.items
      .map(
        (item) => `
          <tr>
            <td>
              <strong>${escapeHtml(item.nombreProducto)}</strong><br />
              <span class="muted">Talle AR ${escapeHtml(item.talle)} · ${escapeHtml(item.color)}${item.skuVariante ? ` · SKU ${escapeHtml(item.skuVariante)}` : ''}</span>
            </td>
            <td class="num">${item.cantidad}</td>
            <td class="num">${formatArs(Number(item.precioUnitario))}</td>
            <td class="num"><strong>${formatArs(Number(item.subtotal))}</strong></td>
          </tr>
        `,
      )
      .join('');

    return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Comprobante ${escapeHtml(order.codigo)} — SNEACKERS</title>
    <style>
      body { font-family: 'Segoe UI', system-ui, sans-serif; background: #fafbfd; color: #131416; margin: 0; padding: 24px; }
      .sheet { max-width: 760px; margin: 0 auto; background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; padding: 32px; }
      .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #131416; padding-bottom: 16px; margin-bottom: 24px; }
      .brand { font-size: 26px; font-weight: 800; letter-spacing: 1px; margin: 0; }
      .badge { display: inline-block; background: #131416; color: #fff; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; }
      .notice { background: #fff7ed; border: 1px solid #fdba74; color: #9a3412; padding: 12px 16px; border-radius: 8px; font-size: 13px; font-weight: 600; margin-bottom: 24px; }
      .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px; font-size: 14px; }
      .box { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px 14px; }
      .box h3 { margin: 0 0 6px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.8px; color: #6b7280; }
      table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 14px; }
      th, td { text-align: left; padding: 10px 8px; border-bottom: 1px solid #e5e7eb; }
      th { font-size: 12px; text-transform: uppercase; color: #6b7280; }
      .num { text-align: right; white-space: nowrap; }
      .muted { color: #6b7280; font-size: 12px; }
      .totals { max-width: 320px; margin-left: auto; font-size: 14px; }
      .totals-row { display: flex; justify-content: space-between; padding: 6px 0; }
      .totals-row.grand { border-top: 2px solid #131416; margin-top: 6px; padding-top: 10px; font-size: 18px; font-weight: 800; }
      .footer { margin-top: 28px; padding-top: 14px; border-top: 1px dashed #d1d5db; font-size: 12px; color: #6b7280; text-align: center; }
      @media print { body { background: #fff; padding: 0; } .sheet { border: none; } }
    </style>
  </head>
  <body>
    <article class="sheet">
      <header class="header">
        <div>
          <h1 class="brand">SNEACKERS</h1>
          <div class="muted">Tienda Online de Calzado Deportivo</div>
        </div>
        <div style="text-align:right">
          <span class="badge">COMPROBANTE NO FISCAL</span>
          <div style="margin-top:6px;font-weight:700">${escapeHtml(order.codigo)}</div>
          <div class="muted">${escapeHtml(issuedDate)}</div>
        </div>
      </header>

      <div class="notice">
        DOCUMENTO NO VÁLIDO COMO FACTURA — Comprobante de compra simple de carácter no impositivo emitido únicamente como respaldo del pedido.
      </div>

      <section class="grid">
        <div class="box">
          <h3>Cliente</h3>
          <div><strong>${escapeHtml(customer.nombre)}</strong></div>
          <div class="muted">${escapeHtml(customer.email)}</div>
          ${order.mpPaymentId ? `<div class="muted">Operación Mercado Pago: #${escapeHtml(order.mpPaymentId)}</div>` : ''}
        </div>
        <div class="box">
          <h3>Envío (${escapeHtml(order.shippingMethod)})</h3>
          <div><strong>${escapeHtml(addr.alias)}</strong></div>
          <div class="muted">${escapeHtml(addressLine)}</div>
        </div>
      </section>

      <table>
        <thead>
          <tr>
            <th>Producto</th>
            <th class="num">Cant.</th>
            <th class="num">Precio Unit.</th>
            <th class="num">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>

      <div class="totals">
        <div class="totals-row">
          <span>Subtotal productos</span>
          <span>${formatArs(Number(order.subtotal))}</span>
        </div>
        <div class="totals-row">
          <span>Envío (${escapeHtml(order.shippingMethod)})</span>
          <span>${Number(order.shippingCost) === 0 ? 'GRATIS' : formatArs(Number(order.shippingCost))}</span>
        </div>
        <div class="totals-row grand">
          <span>Total</span>
          <span>${formatArs(Number(order.total))}</span>
        </div>
      </div>

      <footer class="footer">
        Estado del pedido: <strong>${escapeHtml(order.status)}</strong> · Gracias por comprar en SNEACKERS.
      </footer>
    </article>
  </body>
</html>`;
  }
}
