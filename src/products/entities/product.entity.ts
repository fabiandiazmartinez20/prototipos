// src/products/entities/product.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, ManyToOne } from 'typeorm';
import { User } from '../../users/entities/user.entity';

@Entity('products')
export class Product {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  seller_id: number;

  @Column()
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column('decimal', { precision: 10, scale: 2 })
  price: number;

  // UBICACIÓN
  @Column({ length: 5 })
  cp: string;

  @Column()
  colonia: string;

  // src/products/entities/product.entity.ts
  @Column({ type: 'int', default: 1 })
  stock: number;

  @Column({ type: 'varchar', length: 50, default: 'pieza' })
  unit: string; // pieza, kilo, bulto, caja, docena, litro, etc.

  @Column()
  municipio: string;

  @Column()
  estado: string;

  @Column('decimal', { precision: 10, scale: 8 })
  lat: number;

  @Column('decimal', { precision: 11, scale: 8 })
  lng: number;

  @Column('json', { nullable: true })
  images: string[];

  @Column({ default: true })
  is_active: boolean;

  @Column({ default: 0 })
  views: number;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  created_at: Date;
  @Column({ type: 'varchar', length: 100, nullable: true })
  category: string; // ← NUEVA COLUMNA

  @Column({
    type: 'timestamp',
    default: () => 'CURRENT_TIMESTAMP',
    onUpdate: 'CURRENT_TIMESTAMP',
  })
  updated_at: Date;
}
