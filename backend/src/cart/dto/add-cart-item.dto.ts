import { IsInt, IsNotEmpty, IsUUID, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class AddCartItemDto {
  @IsNotEmpty({ message: 'La variante es obligatoria.' })
  @IsUUID('4', { message: 'El identificador de variante debe ser un UUID v4.' })
  variante_id!: string;

  @Type(() => Number)
  @IsInt({ message: 'La cantidad debe ser un número entero.' })
  @Min(1, { message: 'La cantidad mínima es 1 unidad.' })
  @Max(99, {
    message: 'No podés agregar más de 99 unidades en una misma operación.',
  })
  cantidad!: number;
}
