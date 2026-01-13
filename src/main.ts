import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { join } from 'path';
import { ValidationPipe } from '@nestjs/common';

import { NestExpressApplication } from '@nestjs/platform-express';
async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // elimina propiedades no definidas
      forbidNonWhitelisted: true,
      transform: true, // activa @Type()
    }),
  );

  app.enableCors({
    origin: 'http://localhost:4200',
    credentials: true,
  });
  app.useStaticAssets(join(__dirname, '..', 'uploads'), {
    prefix: '/uploads',
  });
  await app.listen(3000, '0.0.0.0');
  console.log('Fotos → http://localhost:3000/uploads/');
}
bootstrap();
