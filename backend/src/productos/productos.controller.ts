import {
  BadRequestException,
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
  Query,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { mkdirSync } from 'fs';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { ProductosService } from './productos.service';
import {
  PaginatedResult,
  ProductoAdmin,
  ProductoPublico,
} from './catalog.types';
import { CreateProductoDto } from './dto/create-producto.dto';
import { UpdateProductoDto } from './dto/update-producto.dto';
import {
  QueryAdminProductosDto,
  QueryPublicProductosDto,
} from './dto/query-productos.dto';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolUsuario } from '../users/entities/user.entity';

interface UploadedImageFile {
  filename: string;
  mimetype: string;
  originalname: string;
}

const PRODUCT_UPLOAD_DIR = join(process.cwd(), 'uploads', 'productos');
const ALLOWED_IMAGE_MIME = /^image\/(jpeg|jpg|png|webp)$/i;
const ALLOWED_IMAGE_EXT = /^\.(jpe?g|png|webp)$/i;

const productImagesInterceptor = FilesInterceptor('fotos', 5, {
  storage: diskStorage({
    destination: (_req, _file, cb) => {
      mkdirSync(PRODUCT_UPLOAD_DIR, { recursive: true });
      cb(null, PRODUCT_UPLOAD_DIR);
    },
    filename: (_req, file, cb) => {
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      const extension = extname(file.originalname).toLowerCase() || '.jpg';
      cb(null, `${uniqueSuffix}${extension}`);
    },
  }),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const extension = extname(file.originalname);
    if (
      !ALLOWED_IMAGE_MIME.test(file.mimetype) ||
      !ALLOWED_IMAGE_EXT.test(extension)
    ) {
      cb(
        new BadRequestException(
          'Solo se permiten imágenes en formato JPG, PNG o WebP.',
        ),
        false,
      );
      return;
    }
    cb(null, true);
  },
});

@Controller('productos')
export class ProductosController {
  constructor(private readonly productosService: ProductosService) {}

  @Post('imagenes')
  @HttpCode(HttpStatus.CREATED)
  @Roles(RolUsuario.ADMINISTRADOR)
  @UseInterceptors(productImagesInterceptor)
  uploadImages(@UploadedFiles() files: UploadedImageFile[] = []): {
    urls: string[];
  } {
    const urls = (files || []).map(
      (file) => `/uploads/productos/${file.filename}`,
    );
    if (urls.length === 0) {
      throw new BadRequestException(
        'Debés adjuntar al menos una imagen en el campo "fotos".',
      );
    }
    return { urls };
  }

  @Post(':id/imagenes')
  @HttpCode(HttpStatus.CREATED)
  @Roles(RolUsuario.ADMINISTRADOR)
  @UseInterceptors(productImagesInterceptor)
  async uploadProductImages(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @UploadedFiles() files: UploadedImageFile[] = [],
  ): Promise<ProductoAdmin> {
    const urls = (files || []).map(
      (file) => `/uploads/productos/${file.filename}`,
    );
    return this.productosService.attachImages(id, urls);
  }

  @Get('admin')
  @Roles(RolUsuario.ADMINISTRADOR)
  async findAllAdmin(
    @Query() query: QueryAdminProductosDto,
  ): Promise<PaginatedResult<ProductoAdmin>> {
    return this.productosService.findAllAdmin(query);
  }

  @Get('admin/:id')
  @Roles(RolUsuario.ADMINISTRADOR)
  async findOneAdmin(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<ProductoAdmin> {
    return this.productosService.findOneAdmin(id);
  }

  @Public()
  @Get()
  async findAllPublic(
    @Query() query: QueryPublicProductosDto,
  ): Promise<PaginatedResult<ProductoPublico>> {
    return this.productosService.findAllPublic(query);
  }

  @Public()
  @Get(':id')
  async findOnePublic(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<ProductoPublico> {
    return this.productosService.findOnePublic(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(RolUsuario.ADMINISTRADOR)
  async create(@Body() dto: CreateProductoDto): Promise<ProductoAdmin> {
    return this.productosService.create(dto);
  }

  @Patch(':id')
  @Roles(RolUsuario.ADMINISTRADOR)
  async update(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: UpdateProductoDto,
  ): Promise<ProductoAdmin> {
    return this.productosService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(RolUsuario.ADMINISTRADOR)
  async remove(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<void> {
    return this.productosService.remove(id);
  }
}
