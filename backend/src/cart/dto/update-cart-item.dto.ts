import { IsInt, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateCartItemDto {
  @Type(() => Number)
  @IsInt({ message: 'La cantidad debe ser un número entero.' })
  @Min(1, { message: 'La cantidad mínima es 1 unidad.' })
  @Max(99, { message: 'La cantidad máxima permitida por variante es 99.' })
  cantidad!: number;
}
