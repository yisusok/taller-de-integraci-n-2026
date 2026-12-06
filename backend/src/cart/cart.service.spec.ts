import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DeepPartial, Repository } from 'typeorm';
import { CartService } from './cart.service';
import { Carrito } from './entities/carrito.entity';
import { ItemCarrito } from './entities/item-carrito.entity';
import { Variante } from '../variantes/entities/variante.entity';
import { StockService } from '../stock/stock.service';
import { Producto } from '../productos/entities/producto.entity';

describe('CartService', () => {
  let service: CartService;
  let carritoRepo: jest.Mocked<Partial<Repository<Carrito>>>;
  let itemRepo: jest.Mocked<Partial<Repository<ItemCarrito>>>;
  let varianteRepo: jest.Mocked<Partial<Repository<Variante>>>;
  let stockService: {
    getStockSummary: jest.Mock;
    getStockByVariants: jest.Mock;
  };

  const USER_ID = '11111111-1111-4111-8111-111111111111';
  const CART_ID = '22222222-2222-4222-8222-222222222222';
  const PRODUCT_ID = '33333333-3333-4333-8333-333333333333';
  const VARIANT_ID = '44444444-4444-4444-8444-444444444444';

  const activeProducto = {
    id: PRODUCT_ID,
    nombre: 'Air Velocity Runner',
    marca: 'Nike',
    precio: 120000,
    imagen_url: '/uploads/productos/air.jpg',
    imagenes: ['/uploads/productos/air.jpg'],
    activo: true,
  } as Producto;

  const activeVariante = {
    id: VARIANT_ID,
    producto_id: PRODUCT_ID,
    talle: '42',
    color: 'Negro',
    sku_variante: 'AIR-42-NEG',
    activa: true,
    producto: activeProducto,
  } as Variante;

  beforeEach(async () => {
    carritoRepo = {
      findOne: jest.fn(),
      create: jest.fn(
        (data: DeepPartial<Carrito>) =>
          ({
            id: CART_ID,
            ...data,
          }) as Carrito,
      ),
      save: jest.fn((cart: Carrito) => Promise.resolve(cart)),
    };

    itemRepo = {
      findOne: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
      create: jest.fn(
        (data: DeepPartial<ItemCarrito>) =>
          ({
            id: '55555555-5555-4555-8555-555555555555',
            ...data,
          }) as ItemCarrito,
      ),
      save: jest.fn((item: ItemCarrito) => Promise.resolve(item)),
      delete: jest.fn().mockResolvedValue({ affected: 1 }),
    };

    varianteRepo = {
      findOne: jest.fn().mockResolvedValue(activeVariante),
    };

    stockService = {
      getStockSummary: jest.fn().mockResolvedValue({
        variante_id: VARIANT_ID,
        existencias_actuales: 5,
        total_ingresos: 5,
        total_ventas: 0,
        total_extracciones_manuales: 0,
      }),
      getStockByVariants: jest
        .fn()
        .mockResolvedValue(new Map([[VARIANT_ID, 5]])),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CartService,
        { provide: getRepositoryToken(Carrito), useValue: carritoRepo },
        { provide: getRepositoryToken(ItemCarrito), useValue: itemRepo },
        { provide: getRepositoryToken(Variante), useValue: varianteRepo },
        { provide: StockService, useValue: stockService },
      ],
    }).compile();

    service = module.get<CartService>(CartService);
  });

  it('crea y retorna un carrito vacío para un usuario autenticado nuevo', async () => {
    (carritoRepo.findOne as jest.Mock).mockResolvedValue(null);

    const cart = await service.getCart(USER_ID);

    expect(carritoRepo.create).toHaveBeenCalledWith({ usuario_id: USER_ID });
    expect(cart).toEqual({
      id: CART_ID,
      items: [],
      total_items: 0,
      subtotal: 0,
      has_stock_issues: false,
    });
  });

  it('agrega una variante al carrito cuando hay stock suficiente', async () => {
    const existingCart = { id: CART_ID, usuario_id: USER_ID } as Carrito;
    (carritoRepo.findOne as jest.Mock).mockResolvedValue(existingCart);
    (itemRepo.findOne as jest.Mock).mockResolvedValue(null);

    const savedRow = {
      id: '55555555-5555-4555-8555-555555555555',
      carrito_id: CART_ID,
      variante_id: VARIANT_ID,
      cantidad: 2,
      variante: activeVariante,
    } as ItemCarrito;
    (itemRepo.find as jest.Mock).mockResolvedValue([savedRow]);

    const result = await service.addItem(USER_ID, {
      variante_id: VARIANT_ID,
      cantidad: 2,
    });

    expect(itemRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        carrito_id: CART_ID,
        variante_id: VARIANT_ID,
        cantidad: 2,
      }),
    );
    expect(result.total_items).toBe(2);
    expect(result.subtotal).toBe(240000);
    expect(result.has_stock_issues).toBe(false);
    expect(result.items[0]).toMatchObject({
      variante_id: VARIANT_ID,
      cantidad: 2,
      stock_actual: 5,
      disponible: true,
    });
  });

  it('rechaza agregar si la cantidad acumulada supera el stock disponible', async () => {
    const existingCart = { id: CART_ID, usuario_id: USER_ID } as Carrito;
    (carritoRepo.findOne as jest.Mock).mockResolvedValue(existingCart);
    (itemRepo.findOne as jest.Mock).mockResolvedValue({
      id: 'item-1',
      carrito_id: CART_ID,
      variante_id: VARIANT_ID,
      cantidad: 4,
    });

    await expect(
      service.addItem(USER_ID, { variante_id: VARIANT_ID, cantidad: 2 }),
    ).rejects.toThrow(BadRequestException);
    expect(itemRepo.save).not.toHaveBeenCalled();
  });

  it('rechaza agregar variantes inactivas o de productos inactivos', async () => {
    (varianteRepo.findOne as jest.Mock).mockResolvedValue({
      ...activeVariante,
      activa: false,
    });

    await expect(
      service.addItem(USER_ID, { variante_id: VARIANT_ID, cantidad: 1 }),
    ).rejects.toThrow(BadRequestException);
  });

  it('actualiza la cantidad de un ítem existente validando existencias', async () => {
    const existingCart = { id: CART_ID, usuario_id: USER_ID } as Carrito;
    const item = {
      id: 'item-1',
      carrito_id: CART_ID,
      variante_id: VARIANT_ID,
      cantidad: 1,
      variante: activeVariante,
    } as ItemCarrito;

    (carritoRepo.findOne as jest.Mock).mockResolvedValue(existingCart);
    (itemRepo.findOne as jest.Mock).mockResolvedValue(item);
    (itemRepo.find as jest.Mock).mockResolvedValue([{ ...item, cantidad: 3 }]);

    const updated = await service.updateItemQuantity(USER_ID, VARIANT_ID, {
      cantidad: 3,
    });

    expect(item.cantidad).toBe(3);
    expect(updated.total_items).toBe(3);
  });

  it('lanza NotFoundException al actualizar o quitar una variante ausente del carrito', async () => {
    (carritoRepo.findOne as jest.Mock).mockResolvedValue({
      id: CART_ID,
      usuario_id: USER_ID,
    });
    (itemRepo.findOne as jest.Mock).mockResolvedValue(null);
    (itemRepo.delete as jest.Mock).mockResolvedValue({ affected: 0 });

    await expect(
      service.updateItemQuantity(USER_ID, VARIANT_ID, { cantidad: 2 }),
    ).rejects.toThrow(NotFoundException);

    await expect(service.removeItem(USER_ID, VARIANT_ID)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('valida existencias al abrir checkout y reporta ítems cuyo stock bajó en BD', async () => {
    (carritoRepo.findOne as jest.Mock).mockResolvedValue({
      id: CART_ID,
      usuario_id: USER_ID,
    });
    (itemRepo.find as jest.Mock).mockResolvedValue([
      {
        id: 'item-1',
        carrito_id: CART_ID,
        variante_id: VARIANT_ID,
        cantidad: 4,
        variante: activeVariante,
      } as ItemCarrito,
    ]);
    stockService.getStockByVariants.mockResolvedValue(
      new Map([[VARIANT_ID, 2]]),
    );

    const validation = await service.validateForCheckout(USER_ID);

    expect(validation.valid).toBe(false);
    expect(validation.empty).toBe(false);
    expect(validation.cart.has_stock_issues).toBe(true);
    expect(validation.issues).toEqual([
      expect.objectContaining({
        variante_id: VARIANT_ID,
        solicitado: 4,
        disponible: 2,
      }),
    ]);
  });
});
