import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';

export class CheckoutItemDto {
  @IsUUID('4', { message: 'varianteId debe ser un UUID válido' })
  varianteId!: string;

  @IsInt({ message: 'La cantidad debe ser un entero positivo' })
  @Min(1, { message: 'La cantidad mínima por ítem es 1' })
  cantidad!: number;
}

export class CreateCheckoutDto {
  @IsUUID('4', { message: 'Debe seleccionar una dirección de entrega válida' })
  addressId!: string;

  @IsArray({ message: 'Debe incluir al menos un ítem en el carrito' })
  @ArrayMinSize(1, { message: 'El carrito no puede estar vacío' })
  @ValidateNested({ each: true })
  @Type(() => CheckoutItemDto)
  items!: CheckoutItemDto[];
}
