import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { CartService } from './cart.service';
import { AddCartItemDto } from './dto/add-cart-item.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';
import {
  CurrentUser,
  UserFromToken,
} from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolUsuario } from '../users/entities/user.entity';

/**
 * Controlador de Carrito persistente por usuario autenticado con validación de stock en backend.
 */
@Controller('cart')
@Roles(RolUsuario.CLIENTE, RolUsuario.ADMINISTRADOR)
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  getCart(@CurrentUser() user: UserFromToken) {
    return this.cartService.getCart(user.id);
  }

  @Post('items')
  @HttpCode(HttpStatus.OK)
  addItem(@CurrentUser() user: UserFromToken, @Body() dto: AddCartItemDto) {
    return this.cartService.addItem(user.id, dto);
  }

  @Patch('items/:varianteId')
  updateItem(
    @CurrentUser() user: UserFromToken,
    @Param('varianteId', new ParseUUIDPipe({ version: '4' }))
    varianteId: string,
    @Body() dto: UpdateCartItemDto,
  ) {
    return this.cartService.updateItemQuantity(user.id, varianteId, dto);
  }

  @Delete('items/:varianteId')
  removeItem(
    @CurrentUser() user: UserFromToken,
    @Param('varianteId', new ParseUUIDPipe({ version: '4' }))
    varianteId: string,
  ) {
    return this.cartService.removeItem(user.id, varianteId);
  }

  @Delete()
  clearCart(@CurrentUser() user: UserFromToken) {
    return this.cartService.clearCart(user.id);
  }

  @Post('validate')
  @HttpCode(HttpStatus.OK)
  validateCart(@CurrentUser() user: UserFromToken) {
    return this.cartService.validateForCheckout(user.id);
  }
}
