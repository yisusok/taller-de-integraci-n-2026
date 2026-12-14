import {
  IsNotEmpty,
  IsNumber,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class CalculateShippingDto {
  @IsString()
  @IsNotEmpty({ message: 'El código postal es obligatorio' })
  @MaxLength(20)
  codigoPostal!: string;

  @IsNumber({}, { message: 'El subtotal debe ser un número válido' })
  @Min(0, { message: 'El subtotal no puede ser negativo' })
  subtotal!: number;
}
