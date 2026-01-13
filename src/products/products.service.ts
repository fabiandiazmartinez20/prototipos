// src/products/products.service.ts
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Raw } from 'typeorm'; // ← MoreThan ya no lo necesitas
import { Product } from './entities/product.entity';

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product)
    private productsRepository: Repository<Product>,
  ) {}

  // ==================== TUS MÉTODOS ORIGINALES ====================
  async create(createProductDto: any) {
    const product = this.productsRepository.create({
      seller_id: createProductDto.seller_id,
      title: createProductDto.title,
      description: createProductDto.description || null,
      price: createProductDto.price,
      cp: createProductDto.cp,
      colonia: createProductDto.colonia || null,
      municipio: createProductDto.municipio,
      category: createProductDto.category,
      estado: createProductDto.estado,
      lat: createProductDto.lat,
      lng: createProductDto.lng,
      stock: createProductDto.stock || 1,
      unit: createProductDto.unit || 'pieza',
      images: createProductDto.images,
      is_active: true,
      views: 0,
    });

    return await this.productsRepository.save(product);
  }

  async findAll() {
    return await this.productsRepository.find({
      where: { is_active: true },
      order: { created_at: 'DESC' },
    });
  }

  async findBySeller(seller_id: number) {
    return await this.productsRepository.find({
      where: { seller_id, is_active: true },
      order: { created_at: 'DESC' },
    });
  }

  // ==================== NUEVOS MÉTODOS PARA MCP ====================

  // 1. Categorías con productos en stock
  async getCategoriasDisponibles(): Promise<string[]> {
    const productos = await this.productsRepository.find({
      where: {
        is_active: true,
        stock: Raw((alias) => `${alias} > 0`),
      },
      select: ['category'],
    });

    const categorias = [
      ...new Set(productos.map((p) => p.category).filter(Boolean)),
    ];
    return categorias.sort();
  }

  // 2. Productos por categoría (solo con stock)
  async findByCategory(categoria: string) {
    return await this.productsRepository.find({
      where: {
        category: categoria,
        is_active: true,
        stock: Raw((alias) => `${alias} > 0`),
      },
      order: { created_at: 'DESC' },
    });
  }

  // 3. Productos cercanos (radio 50 km por defecto)
  async findNearby(lat: number, lng: number, radioKm: number = 50) {
    const todos = await this.productsRepository.find({
      where: {
        is_active: true,
        stock: Raw((alias) => `${alias} > 0`),
      },
    });

    const conDistancia = todos.map((product) => {
      const distancia = this.calcularDistancia(
        lat,
        lng,
        Number(product.lat),
        Number(product.lng),
      );
      return { ...product, distancia };
    });

    return conDistancia
      .filter((p) => p.distancia <= radioKm)
      .sort((a, b) => a.distancia - b.distancia);
  }

  // Función para calcular distancia (Haversine)
  private calcularDistancia(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
  ): number {
    const R = 6371; // Radio de la Tierra en km
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Number((R * c).toFixed(2)); // redondeamos a 2 decimales
  }
}
