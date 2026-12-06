import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Carrito } from './entities/carrito.entity';
import { ItemCarrito } from './entities/item-carrito.entity';
import { Variante } from '../variantes/entities/variante.entity';
import { StockService } from '../stock/stock.service';
import { AddCartItemDto } from './dto/add-cart-item.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';

export interface CartItemView {
  id: string;
  variante_id: string;
  producto_id: string;
  nombre: string;
  marca: string;
  sku_variante: string;
  talle: string;
  color: string;
  imagen_url: string | null;
  imagenes: string[];
  precio: number;
  cantidad: number;
  stock_actual: number;
  activo: boolean;
  disponible: boolean;
  subtotal_item: number;
}

export interface CartView {
  id: string;
  items: CartItemView[];
  total_items: number;
  subtotal: number;
  has_stock_issues: boolean;
}

export interface CartStockIssue {
  variante_id: string;
  nombre: string;
  talle: string;
  color: string;
  solicitado: number;
  disponible: number;
  motivo: string;
}

export interface CartValidationResult {
  valid: boolean;
  empty: boolean;
  issues: CartStockIssue[];
  cart: CartView;
}

@Injectable()
export class CartService {
  constructor(
    @InjectRepository(Carrito)
    private readonly carritoRepository: Repository<Carrito>,
    @InjectRepository(ItemCarrito)
    private readonly itemRepository: Repository<ItemCarrito>,
    @InjectRepository(Variante)
    private readonly varianteRepository: Repository<Variante>,
    private readonly stockService: StockService,
  ) {}

  /**
   * Obtiene (o inicializa) el carrito persistido del usuario autenticado con stock e importes vigentes.
   */
  async getCart(userId: string): Promise<CartView> {
    const cart = await this.findOrCreateCart(userId);
    return this.hydrateCart(cart.id);
  }

  /**
   * Agrega o incrementa una variante en el carrito validando disponibilidad y existencias reales.
   */
  async addItem(userId: string, dto: AddCartItemDto): Promise<CartView> {
    const variante = await this.findActiveVariantOrThrow(dto.variante_id);
    const cart = await this.findOrCreateCart(userId);

    const existing = await this.itemRepository.findOne({
      where: { carrito_id: cart.id, variante_id: dto.variante_id },
    });

    const currentQty = existing?.cantidad ?? 0;
    const nextQty = currentQty + dto.cantidad;
    await this.ensureStockForQuantity(variante, nextQty, currentQty);

    if (existing) {
      existing.cantidad = nextQty;
      await this.itemRepository.save(existing);
    } else {
      const created = this.itemRepository.create({
        carrito_id: cart.id,
        variante_id: dto.variante_id,
        cantidad: nextQty,
      });
      try {
        await this.itemRepository.save(created);
      } catch (error: unknown) {
        const dbError = error as { code?: string };
        if (dbError?.code !== '23505') {
          throw error;
        }
        const concurrent = await this.itemRepository.findOne({
          where: { carrito_id: cart.id, variante_id: dto.variante_id },
        });
        if (!concurrent) {
          throw error;
        }
        const mergedQty = concurrent.cantidad + dto.cantidad;
        await this.ensureStockForQuantity(
          variante,
          mergedQty,
          concurrent.cantidad,
        );
        concurrent.cantidad = mergedQty;
        await this.itemRepository.save(concurrent);
      }
    }

    return this.hydrateCart(cart.id);
  }

  /**
   * Actualiza la cantidad exacta de un ítem del carrito validando existencias reales en stock.
   */
  async updateItemQuantity(
    userId: string,
    varianteId: string,
    dto: UpdateCartItemDto,
  ): Promise<CartView> {
    const cart = await this.findOrCreateCart(userId);
    const existing = await this.itemRepository.findOne({
      where: { carrito_id: cart.id, variante_id: varianteId },
    });

    if (!existing) {
      throw new NotFoundException(
        'La variante solicitada no se encuentra en tu carrito.',
      );
    }

    const variante = await this.findActiveVariantOrThrow(varianteId);
    await this.ensureStockForQuantity(variante, dto.cantidad);

    existing.cantidad = dto.cantidad;
    await this.itemRepository.save(existing);

    return this.hydrateCart(cart.id);
  }

  /**
   * Elimina una variante específica del carrito del usuario autenticado.
   */
  async removeItem(userId: string, varianteId: string): Promise<CartView> {
    const cart = await this.findOrCreateCart(userId);
    const result = await this.itemRepository.delete({
      carrito_id: cart.id,
      variante_id: varianteId,
    });

    if (!result.affected) {
      throw new NotFoundException(
        'La variante solicitada no se encuentra en tu carrito.',
      );
    }

    return this.hydrateCart(cart.id);
  }

  /**
   * Vacía por completo el carrito persistido del usuario autenticado.
   */
  async clearCart(userId: string): Promise<CartView> {
    const cart = await this.findOrCreateCart(userId);
    await this.itemRepository.delete({ carrito_id: cart.id });
    return this.hydrateCart(cart.id);
  }

  /**
   * Valida en tiempo real que todos los ítems del carrito tengan existencias suficientes antes de pasar al checkout.
   */
  async validateForCheckout(userId: string): Promise<CartValidationResult> {
    const cart = await this.getCart(userId);
    const issues: CartStockIssue[] = [];

    for (const item of cart.items) {
      if (!item.activo) {
        issues.push({
          variante_id: item.variante_id,
          nombre: item.nombre,
          talle: item.talle,
          color: item.color,
          solicitado: item.cantidad,
          disponible: 0,
          motivo: 'El producto o la variante ya no se encuentra disponible.',
        });
        continue;
      }

      if (item.stock_actual <= 0) {
        issues.push({
          variante_id: item.variante_id,
          nombre: item.nombre,
          talle: item.talle,
          color: item.color,
          solicitado: item.cantidad,
          disponible: 0,
          motivo: 'Sin stock disponible actualmente.',
        });
        continue;
      }

      if (item.cantidad > item.stock_actual) {
        issues.push({
          variante_id: item.variante_id,
          nombre: item.nombre,
          talle: item.talle,
          color: item.color,
          solicitado: item.cantidad,
          disponible: item.stock_actual,
          motivo: `Stock insuficiente: solicitaste ${item.cantidad} y quedan ${item.stock_actual} disponibles.`,
        });
      }
    }

    const empty = cart.items.length === 0;
    return {
      valid: !empty && issues.length === 0,
      empty,
      issues,
      cart,
    };
  }

  private async findOrCreateCart(userId: string): Promise<Carrito> {
    const existing = await this.carritoRepository.findOne({
      where: { usuario_id: userId },
    });
    if (existing) {
      return existing;
    }

    const created = this.carritoRepository.create({ usuario_id: userId });
    try {
      return await this.carritoRepository.save(created);
    } catch (error: unknown) {
      const dbError = error as { code?: string };
      if (dbError?.code === '23505') {
        const retried = await this.carritoRepository.findOne({
          where: { usuario_id: userId },
        });
        if (retried) {
          return retried;
        }
      }
      throw error;
    }
  }

  private async findActiveVariantOrThrow(
    varianteId: string,
  ): Promise<Variante> {
    const variante = await this.varianteRepository.findOne({
      where: { id: varianteId },
      relations: { producto: true },
    });

    if (!variante) {
      throw new NotFoundException('La variante seleccionada no existe.');
    }

    if (!variante.activa || !variante.producto?.activo) {
      throw new BadRequestException(
        'La variante o el producto seleccionado no se encuentra disponible para la venta.',
      );
    }

    return variante;
  }

  private async ensureStockForQuantity(
    variante: Variante,
    desiredQty: number,
    existingQty = 0,
  ): Promise<number> {
    const summary = await this.stockService.getStockSummary(variante.id);
    const available = summary.existencias_actuales;

    if (available <= 0) {
      throw new BadRequestException(
        `Sin stock disponible para ${variante.producto?.nombre ?? 'la variante'} (Talle ${variante.talle} · ${variante.color}).`,
      );
    }

    if (desiredQty > available) {
      const prefix =
        existingQty > 0
          ? `Ya tenés ${existingQty} en tu carrito y solicitaste llevar a ${desiredQty}, pero`
          : `Solicitaste ${desiredQty} unidades, pero`;
      throw new BadRequestException(
        `${prefix} solo hay ${available} disponibles para ${variante.producto?.nombre ?? 'esta variante'} (Talle ${variante.talle} · ${variante.color}).`,
      );
    }

    return available;
  }

  private async hydrateCart(cartId: string): Promise<CartView> {
    const rows = await this.itemRepository.find({
      where: { carrito_id: cartId },
      relations: { variante: { producto: true } },
      order: { created_at: 'ASC' },
    });

    const variantIds = rows.map((row) => row.variante_id);
    const stockMap = await this.stockService.getStockByVariants(variantIds);

    let totalItems = 0;
    let subtotal = 0;
    let hasStockIssues = false;

    const items: CartItemView[] = rows.map((row) => {
      const variante = row.variante;
      const producto = variante?.producto;
      const activo = Boolean(variante?.activa && producto?.activo);
      const stockActual = Math.max(0, stockMap.get(row.variante_id) ?? 0);
      const precio = Number(producto?.precio ?? 0);
      const disponible = activo && stockActual >= row.cantidad;

      if (!disponible) {
        hasStockIssues = true;
      }

      const subtotalItem = Number((precio * row.cantidad).toFixed(2));
      totalItems += row.cantidad;
      subtotal = Number((subtotal + subtotalItem).toFixed(2));

      return {
        id: row.id,
        variante_id: row.variante_id,
        producto_id: variante?.producto_id ?? '',
        nombre: producto?.nombre ?? 'Producto no disponible',
        marca: producto?.marca ?? '',
        sku_variante: variante?.sku_variante ?? '',
        talle: variante?.talle ?? '',
        color: variante?.color ?? '',
        imagen_url: producto?.imagen_url ?? null,
        imagenes: Array.isArray(producto?.imagenes) ? producto.imagenes : [],
        precio,
        cantidad: row.cantidad,
        stock_actual: stockActual,
        activo,
        disponible,
        subtotal_item: subtotalItem,
      };
    });

    return {
      id: cartId,
      items,
      total_items: totalItems,
      subtotal,
      has_stock_issues: hasStockIssues,
    };
  }
}
