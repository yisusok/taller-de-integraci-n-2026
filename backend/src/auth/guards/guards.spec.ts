import {
  ExecutionContext,
  ForbiddenException,
  INestApplication,
} from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { RolesGuard } from './roles.guard';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RolUsuario } from '../../users/entities/user.entity';
import { ProductosController } from '../../productos/productos.controller';
import { ProductosService } from '../../productos/productos.service';
import { CategoriasController } from '../../categorias/categorias.controller';
import { CategoriasService } from '../../categorias/categorias.service';

interface MockUser {
  id?: string;
  email?: string;
  rol?: RolUsuario;
}

describe('Guards de Control de Acceso y Middleware (AUTH-5)', () => {
  let reflector: Reflector;
  let rolesGuard: RolesGuard;
  let jwtAuthGuard: JwtAuthGuard;

  beforeEach(() => {
    reflector = new Reflector();
    rolesGuard = new RolesGuard(reflector);
    jwtAuthGuard = new JwtAuthGuard(reflector);
  });

  const createMockContext = (user?: MockUser): ExecutionContext => {
    return {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: jest.fn().mockReturnValue({
        getRequest: jest.fn().mockReturnValue({ user }),
      }),
    } as unknown as ExecutionContext;
  };

  describe('JwtAuthGuard', () => {
    it('debe permitir acceso si la ruta está marcada con @Public()', () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);
      const context = createMockContext();

      const result = jwtAuthGuard.canActivate(context);
      expect(result).toBe(true);
    });

    it('debe delegar a Passport AuthGuard si la ruta no es @Public()', () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      const context = createMockContext();

      expect(() => jwtAuthGuard.canActivate(context)).not.toThrow();
    });
  });

  describe('RolesGuard (RBAC y Protección de Backoffice)', () => {
    it('debe permitir acceso si la ruta no define roles requeridos', () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
      const context = createMockContext({ rol: RolUsuario.CLIENTE });

      expect(rolesGuard.canActivate(context)).toBe(true);
    });

    it('debe permitir acceso a backoffice si el usuario es administrador', () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([RolUsuario.ADMINISTRADOR]);
      const context = createMockContext({
        id: 'u1',
        email: 'admin@ecommerce.com',
        rol: RolUsuario.ADMINISTRADOR,
      });

      expect(rolesGuard.canActivate(context)).toBe(true);
    });

    it('debe BLOQUEAR con ForbiddenException si el usuario es cliente (no autorizado en backoffice)', () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([RolUsuario.ADMINISTRADOR]);
      const context = createMockContext({
        id: 'u2',
        email: 'cliente@ecommerce.com',
        rol: RolUsuario.CLIENTE,
      });

      expect(() => rolesGuard.canActivate(context)).toThrow(ForbiddenException);
    });

    it('debe BLOQUEAR con ForbiddenException si el usuario es visitante (no autorizado en backoffice)', () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([RolUsuario.ADMINISTRADOR]);
      const context = createMockContext({
        id: 'u3',
        email: 'visitante@ecommerce.com',
        rol: RolUsuario.VISITANTE,
      });

      expect(() => rolesGuard.canActivate(context)).toThrow(ForbiddenException);
    });

    it('debe BLOQUEAR con ForbiddenException si el request no tiene usuario autenticado', () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([RolUsuario.ADMINISTRADOR]);
      const context = createMockContext(undefined);

      expect(() => rolesGuard.canActivate(context)).toThrow(ForbiddenException);
    });
  });

  describe('Acceso público HTTP para visitantes sin sesión', () => {
    let app: INestApplication<App>;

    beforeEach(async () => {
      const moduleRef = await Test.createTestingModule({
        controllers: [ProductosController, CategoriasController],
        providers: [
          { provide: APP_GUARD, useClass: JwtAuthGuard },
          { provide: APP_GUARD, useClass: RolesGuard },
          {
            provide: ProductosService,
            useValue: {
              findAllPublic: jest.fn().mockResolvedValue({
                items: [],
                total: 0,
                limit: 24,
                offset: 0,
              }),
              findAllAdmin: jest.fn(),
            },
          },
          {
            provide: CategoriasService,
            useValue: {
              findAll: jest.fn().mockResolvedValue([]),
            },
          },
        ],
      }).compile();

      app = moduleRef.createNestApplication();
      await app.init();
    });

    afterEach(async () => {
      await app.close();
    });

    it('permite GET /productos y GET /categorias a visitantes sin token JWT', async () => {
      await request(app.getHttpServer()).get('/productos').expect(200);
      await request(app.getHttpServer()).get('/categorias').expect(200);
    });

    it('permite rutas públicas incluso si llega un Authorization inválido en el navegador', async () => {
      await request(app.getHttpServer())
        .get('/productos')
        .set('Authorization', 'Bearer token-expirado-o-invalido')
        .expect(200);
    });

    it('bloquea rutas administrativas cuando no hay usuario autenticado', async () => {
      await request(app.getHttpServer()).get('/productos/admin').expect(403);
      await request(app.getHttpServer()).get('/categorias/admin').expect(403);
    });
  });
});
