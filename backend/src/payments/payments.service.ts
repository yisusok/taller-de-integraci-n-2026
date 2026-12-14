import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import * as crypto from 'crypto';
import { Order } from './entities/order.entity';
import { OrderItem } from './entities/order-item.entity';
import { OrderStatus } from './enums/order-status.enum';
import { CreateCheckoutDto } from './dto/create-checkout.dto';
import { Address } from '../addresses/entities/address.entity';
import { Variante } from '../variantes/entities/variante.entity';
import { StockService } from '../stock/stock.service';
import { TipoMovimiento } from '../stock/enums/tipo-movimiento.enum';
import { ShippingQuote, ShippingService } from './shipping.service';
import { StockReservationService } from './stock-reservation.service';
import { MercadoPagoService } from './mercado-pago.service';
import { ReceiptService } from './receipt.service';

export interface CheckoutUser {
  id: string;
  nombre: string;
  email: string;
}

export interface CheckoutResponse {
  order: Order;
  initPoint: string;
  preferenceId: string;
  sandboxMode: boolean;
  shippingQuote: ShippingQuote;
  reservationExpiresAt: Date;
}

export interface WebhookPayload {
  type?: string;
  topic?: string;
  action?: string;
  data?: { id?: string | number };
  id?: string | number;
}

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    @InjectRepository(Order)
    private readonly orderRepo: Repository<Order>,
    @InjectRepository(Address)
    private readonly addressRepo: Repository<Address>,
    @InjectRepository(Variante)
    private readonly varianteRepo: Repository<Variante>,
    private readonly stockService: StockService,
    private readonly shippingService: ShippingService,
    private readonly reservationService: StockReservationService,
    private readonly mercadoPagoService: MercadoPagoService,
    private readonly receiptService: ReceiptService,
  ) {}

  calculateShipping(codigoPostal: string, subtotal: number): ShippingQuote {
    return this.shippingService.calculateShipping(codigoPostal, subtotal);
  }

  private generateOrderCode(): string {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
    return `SNK-${y}${m}${d}-${rand}`;
  }

  async createCheckout(
    user: CheckoutUser,
    dto: CreateCheckoutDto,
  ): Promise<CheckoutResponse> {
    const address = await this.addressRepo.findOne({
      where: { id: dto.addressId, userId: user.id },
    });

    if (!address) {
      throw new NotFoundException(
        'La dirección seleccionada no existe o no pertenece al usuario.',
      );
    }

    // Consolidar cantidades si el cliente envió la misma variante repetida
    const quantityByVariant = new Map<string, number>();
    for (const item of dto.items) {
      quantityByVariant.set(
        item.varianteId,
        (quantityByVariant.get(item.varianteId) ?? 0) + item.cantidad,
      );
    }

    const varianteIds = Array.from(quantityByVariant.keys());
    const variantes = await this.varianteRepo.find({
      where: { id: In(varianteIds) },
      relations: { producto: true },
    });

    if (variantes.length !== varianteIds.length) {
      throw new NotFoundException(
        'Una o más variantes del carrito ya no existen.',
      );
    }

    let subtotal = 0;
    const orderItems: OrderItem[] = [];
    const reserveInputs: {
      varianteId: string;
      cantidad: number;
      label: string;
    }[] = [];

    for (const variante of variantes) {
      const producto = variante.producto;
      if (!variante.activa || !producto || !producto.activo) {
        throw new BadRequestException(
          `El producto "${producto?.nombre ?? variante.id}" no se encuentra disponible para la venta.`,
        );
      }

      const cantidad = quantityByVariant.get(variante.id) ?? 0;
      const precioUnitario = Number(producto.precio);
      const itemSubtotal = Number((precioUnitario * cantidad).toFixed(2));
      subtotal = Number((subtotal + itemSubtotal).toFixed(2));

      const orderItem = new OrderItem();
      orderItem.productoId = producto.id;
      orderItem.varianteId = variante.id;
      orderItem.nombreProducto = producto.nombre;
      orderItem.marca = producto.marca ?? null;
      orderItem.talle = variante.talle;
      orderItem.color = variante.color;
      orderItem.skuVariante = variante.sku_variante ?? null;
      orderItem.precioUnitario = precioUnitario;
      orderItem.cantidad = cantidad;
      orderItem.subtotal = itemSubtotal;
      orderItems.push(orderItem);

      reserveInputs.push({
        varianteId: variante.id,
        cantidad,
        label: `${producto.nombre} (Talle ${variante.talle} · ${variante.color})`,
      });
    }

    const shippingQuote = this.shippingService.calculateShipping(
      address.codigoPostal,
      subtotal,
    );
    const total = Number((subtotal + shippingQuote.costo).toFixed(2));

    const order = this.orderRepo.create({
      codigo: this.generateOrderCode(),
      userId: user.id,
      addressId: address.id,
      shippingAddressSnapshot: {
        alias: address.alias,
        calle: address.calle,
        numero: address.numero,
        pisoDepto: address.pisoDepto ?? null,
        ciudad: address.ciudad,
        provincia: address.provincia,
        codigoPostal: address.codigoPostal,
      },
      shippingMethod: shippingQuote.metodo,
      shippingCost: shippingQuote.costo,
      subtotal,
      total,
      status: OrderStatus.PENDING_PAYMENT,
      items: orderItems,
    });

    const savedOrder = await this.orderRepo.save(order);

    let reservationExpiresAt: Date;
    try {
      const reservation = await this.reservationService.reserveForOrder(
        savedOrder.id,
        reserveInputs,
      );
      reservationExpiresAt = reservation.expiresAt;
    } catch (error) {
      savedOrder.status = OrderStatus.CANCELLED;
      await this.orderRepo.save(savedOrder);
      throw error;
    }

    savedOrder.reservationExpiresAt = reservationExpiresAt;

    const preference = await this.mercadoPagoService.createPreference(
      savedOrder,
      {
        nombre: user.nombre,
        email: user.email,
      },
    );

    savedOrder.mpPreferenceId = preference.preferenceId;
    savedOrder.mpInitPoint = preference.initPoint;
    const finalOrder = await this.orderRepo.save(savedOrder);

    return {
      order: finalOrder,
      initPoint: preference.initPoint,
      preferenceId: preference.preferenceId,
      sandboxMode: preference.sandboxMode,
      shippingQuote,
      reservationExpiresAt,
    };
  }

  async markOrderPaid(
    orderId: string,
    mpPaymentId?: string | null,
    mpPaymentStatus = 'approved',
  ): Promise<Order> {
    const order = await this.orderRepo.findOne({
      where: { id: orderId },
      relations: { items: true },
    });
    if (!order) {
      throw new NotFoundException('Pedido no encontrado.');
    }

    if (order.status === OrderStatus.PAID) {
      return order;
    }

    for (const item of order.items) {
      await this.stockService.recordMovement({
        variante_id: item.varianteId,
        tipo_movimiento: TipoMovimiento.VENTA,
        cantidad: item.cantidad,
        motivo: `Venta confirmada — Pedido ${order.codigo}`,
        usuario_id: order.userId,
      });
    }

    await this.reservationService.consumeReservations(order.id);

    order.status = OrderStatus.PAID;
    order.mpPaymentId = mpPaymentId ?? order.mpPaymentId ?? `SIM-${Date.now()}`;
    order.mpPaymentStatus = mpPaymentStatus;
    order.paidAt = new Date();

    return this.orderRepo.save(order);
  }

  async handlePaymentRejected(
    orderId: string,
    mpPaymentId?: string | null,
    mpPaymentStatus = 'rejected',
  ): Promise<Order> {
    const order = await this.orderRepo.findOne({
      where: { id: orderId },
      relations: { items: true },
    });
    if (!order) {
      throw new NotFoundException('Pedido no encontrado.');
    }

    if (order.status === OrderStatus.PAID) {
      return order;
    }

    await this.reservationService.releaseReservations(order.id);

    order.status = OrderStatus.REJECTED;
    order.mpPaymentId = mpPaymentId ?? order.mpPaymentId ?? null;
    order.mpPaymentStatus = mpPaymentStatus;

    return this.orderRepo.save(order);
  }

  async processWebhook(
    payload: WebhookPayload,
    xSignature?: string,
    xRequestId?: string,
  ): Promise<{ received: boolean; processed: boolean; status?: string }> {
    const dataId =
      payload.data?.id !== undefined
        ? String(payload.data.id)
        : payload.id !== undefined
          ? String(payload.id)
          : undefined;

    const validSignature = this.mercadoPagoService.verifyWebhookSignature(
      xSignature,
      xRequestId,
      dataId,
    );

    if (!validSignature) {
      throw new UnauthorizedException(
        'Firma de webhook de Mercado Pago inválida.',
      );
    }

    const topic = payload.type || payload.topic;
    if (topic && topic !== 'payment') {
      return { received: true, processed: false };
    }

    if (!dataId) {
      return { received: true, processed: false };
    }

    const paymentInfo = await this.mercadoPagoService.getPaymentDetails(dataId);
    if (!paymentInfo || !paymentInfo.externalReference) {
      this.logger.warn(
        `Webhook recibido para paymentId=${dataId}, sin external_reference o sin credenciales MP.`,
      );
      return { received: true, processed: false };
    }

    if (paymentInfo.status === 'approved') {
      await this.markOrderPaid(
        paymentInfo.externalReference,
        paymentInfo.id,
        paymentInfo.status,
      );
      return { received: true, processed: true, status: 'PAID' };
    }

    if (
      paymentInfo.status === 'rejected' ||
      paymentInfo.status === 'cancelled'
    ) {
      await this.handlePaymentRejected(
        paymentInfo.externalReference,
        paymentInfo.id,
        paymentInfo.status,
      );
      return { received: true, processed: true, status: 'REJECTED' };
    }

    return { received: true, processed: true, status: paymentInfo.status };
  }

  async confirmOrderReturn(
    userId: string,
    orderId: string,
    status: 'success' | 'failure' | 'pending',
    paymentId?: string,
  ): Promise<Order> {
    const order = await this.getOrderById(userId, orderId);

    if (status === 'success') {
      return this.markOrderPaid(order.id, paymentId, 'approved');
    }

    if (status === 'failure') {
      return this.handlePaymentRejected(order.id, paymentId, 'rejected');
    }

    if (paymentId) {
      order.mpPaymentId = paymentId;
      order.mpPaymentStatus = 'pending';
      return this.orderRepo.save(order);
    }

    return order;
  }

  async getMyOrders(userId: string): Promise<Order[]> {
    await this.reservationService.expireStaleReservations();
    return this.orderRepo.find({
      where: { userId },
      relations: { items: true },
      order: { createdAt: 'DESC' },
    });
  }

  async getOrderById(userId: string, orderId: string): Promise<Order> {
    const order = await this.orderRepo.findOne({
      where: { id: orderId },
      relations: { items: true },
    });
    if (!order) {
      throw new NotFoundException('Pedido no encontrado.');
    }
    if (order.userId !== userId) {
      throw new ForbiddenException('No tienes permiso para ver este pedido.');
    }
    return order;
  }

  async getOrderReceiptHtml(
    user: CheckoutUser,
    orderId: string,
  ): Promise<string> {
    const order = await this.getOrderById(user.id, orderId);
    return this.receiptService.generateHtmlReceipt(order, {
      nombre: user.nombre,
      email: user.email,
    });
  }
}
