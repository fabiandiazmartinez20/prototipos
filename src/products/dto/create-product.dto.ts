// src/products/dto/create-product.dto.ts
import {
  IsString,
  IsNumber,
  IsNotEmpty,
  Length,
  IsOptional,
  IsArray,
} from 'class-validator';

export class CreateProductDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsNumber()
  price: number;

  @IsNumber()
  stock: number;

  // UBICACIÓN
  @Length(5, 5)
  cp: string;

  @IsString()
  colonia: string;

  @IsString()
  municipio: string;

  @IsString()
  estado: string;

  @IsNumber()
  lat: number;

  @IsNumber()
  lng: number;

  @IsString()
  @IsNotEmpty()
  category: string; // ←

  @IsArray()
  @IsOptional()
  images?: string[]; //
}
