import { Module } from '@nestjs/common';
import { IaService } from './ia.service';
import { HttpModule } from '@nestjs/axios';
import { IaController } from './ia.controller';
import { ProductsModule } from '../products/products.module';
import { LocationModule } from '../location/location.module';

@Module({
  imports: [ProductsModule, LocationModule, HttpModule],
  providers: [IaService],
  controllers: [IaController],
  exports: [IaService],
})
export class IaModule {}
