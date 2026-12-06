import { Test, TestingModule } from '@nestjs/testing';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CartController } from './cart.controller';
import { CartService, CartView, CartValidationResult } from './cart.service';
import { AddCartItemDto } from './dto/add-cart-item.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';
import { UserFromToken } from '../auth/decorators/current-user.decorator';
import { RolUsuario } from '../users/entities/user.entity';

describe('CartController', () => {
  let controller: CartController;
  let cartService: {
    getCart: jest.Mock;
    addItem: jest.Mock;
    updateItemQuantity: jest.Mock;
    removeItem: jest.Mock;
    clearCart: jest.Mock;
    validateForCheckout: jest.Mock;
  };

  const mockUser: UserFromToken = {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'cliente@example.com',
    rol: RolUsuario.CLIENTE,
  };

  const VARIANT_ID = '44444444-4444-4444-8444-444444444444';

  const mockCart: CartView = {
    id: '22222222-2222-4222-8222-222222222222',
    items: [],
    total_items: 0,
    subtotal: 0,
    has_stock_issues: false,
  };

  const mockValidation: CartValidationResult = {
    valid: true,
    empty: false,
    issues: [],
    cart: mockCart,
  };

  beforeEach(async () => {
    cartService = {
      getCart: jest.fn().mockResolvedValue(mockCart),
      addItem: jest.fn().mockResolvedValue(mockCart),
      updateItemQuantity: jest.fn().mockResolvedValue(mockCart),
      removeItem: jest.fn().mockResolvedValue(mockCart),
      clearCart: jest.fn().mockResolvedValue(mockCart),
      validateForCheckout: jest.fn().mockResolvedValue(mockValidation),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [CartController],
      providers: [{ provide: CartService, useValue: cartService }],
    }).compile();

    controller = module.get<CartController>(CartController);
  });

  it('delega getCart, addItem, updateItem, removeItem, clearCart y validateCart con user.id del token', async () => {
    await controller.getCart(mockUser);
    expect(cartService.getCart).toHaveBeenCalledWith(mockUser.id);

    const addDto: AddCartItemDto = { variante_id: VARIANT_ID, cantidad: 2 };
    await controller.addItem(mockUser, addDto);
    expect(cartService.addItem).toHaveBeenCalledWith(mockUser.id, addDto);

    const updateDto: UpdateCartItemDto = { cantidad: 3 };
    await controller.updateItem(mockUser, VARIANT_ID, updateDto);
    expect(cartService.updateItemQuantity).toHaveBeenCalledWith(
      mockUser.id,
      VARIANT_ID,
      updateDto,
    );

    await controller.removeItem(mockUser, VARIANT_ID);
    expect(cartService.removeItem).toHaveBeenCalledWith(
      mockUser.id,
      VARIANT_ID,
    );

    await controller.clearCart(mockUser);
    expect(cartService.clearCart).toHaveBeenCalledWith(mockUser.id);

    await controller.validateCart(mockUser);
    expect(cartService.validateForCheckout).toHaveBeenCalledWith(mockUser.id);
  });

  it('AddCartItemDto y UpdateCartItemDto rechazan cantidades inválidas o UUID inválido', async () => {
    const invalidAdd = plainToInstance(AddCartItemDto, {
      variante_id: 'no-es-uuid',
      cantidad: 0,
    });
    const addErrors = await validate(invalidAdd);
    expect(addErrors.length).toBeGreaterThanOrEqual(2);

    const invalidUpdate = plainToInstance(UpdateCartItemDto, { cantidad: -3 });
    const updateErrors = await validate(invalidUpdate);
    expect(updateErrors.length).toBeGreaterThan(0);
  });
});
