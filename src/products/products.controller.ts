// src/products/products.controller.ts → LA QUE FUNCIONA YA
import {
  Controller,
  Post,
  Get,
  UseGuards,
  Request,
  UseInterceptors,
  UploadedFiles,
} from '@nestjs/common';
import { ProductsService } from './products.service';
import { JwtAuthGuard } from '../auth/auth.guard';
import { FilesInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FilesInterceptor('photos', 6, {
      storage: diskStorage({
        destination: './uploads',
        filename: (req, file, cb) => {
          const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
          cb(null, `artesania-${unique}${extname(file.originalname)}`);
        },
      }),
    }),
  )
  async create(
    @UploadedFiles() files: Express.Multer.File[],
    // ← usamos any
    @Request() req,
  ) {
    const body = req.body;
    console.log(
      'Fotos:',
      files?.map((f) => f.filename),
    );

    const imageUrls = files?.map((f) => `/uploads/${f.filename}`) || [];

    const productData = {
      seller_id: req.user.userId,
      title: body.title?.toString().trim(),
      description: body.description?.toString() || null,
      price: Number(body.price) || 0,
      cp: body.cp?.toString(),
      colonia: body.colonia?.toString() || null,
      category: body.category?.toString().trim(), // ← ESTA LÍNEA ES LA QUE FALTABA
      stock: Number(body.stock) || 1,
      unit: body.unit?.toString() || 'pieza',
      municipio: body.municipio?.toString(),
      estado: body.estado?.toString(),
      lat: Number(body.lat),
      lng: Number(body.lng),
      images: imageUrls.length > 0 ? imageUrls : null,
    };

    const producto = await this.productsService.create(productData);

    return {
      mensaje: '¡Artesanía publicada con éxito!',
      producto,
    };
  }

  @Get()
  findAll() {
    return this.productsService.findAll();
  }

  @Get('my')
  @UseGuards(JwtAuthGuard)
  findMy(@Request() req) {
    return this.productsService.findBySeller(req.user.userId);
  }
}
