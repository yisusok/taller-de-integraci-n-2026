import { IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class SyncOauthDto {
  @IsNotEmpty({ message: 'El token de Auth0 es obligatorio' })
  @IsString()
  idToken!: string;

  @IsOptional()
  @IsEmail({}, { message: 'El formato de correo no es válido' })
  email?: string;

  @IsOptional()
  @IsString()
  nombre?: string;

  @IsOptional()
  @IsString()
  avatar?: string;

  @IsOptional()
  @IsString()
  providerId?: string;
}
