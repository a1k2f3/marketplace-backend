
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  // Security
  app.use(helmet());

  // API prefix
  app.setGlobalPrefix('api');

  // CORS configuration
  // const corsOrigins = (
  //   config.get<string>('CORS_ORIGINS') 
  //   ??
  //   ''
  // )
  //   .split(',')
  //   .map((origin) => origin.trim())
  //   .filter(Boolean);

  app.enableCors({
    origin: [
      'http://localhost:3000',
      'http://localhost:3001','https://indu-x-marketplace-frontend.vercel.app',
      'https://admin-indus-x.vercel.app',
      'https://indusxtech.com'
    ],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-guest-session'],
  });

  // Global validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Swagger
  const swaggerConfig = new DocumentBuilder()
    .setTitle('IndusX Marketplace API')
    .setDescription('Multi-vendor service marketplace API')
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  const swaggerDocument = SwaggerModule.createDocument(
    app,
    swaggerConfig,
  );

  SwaggerModule.setup('docs', app, swaggerDocument);

  // Server port
  const port = config.get<number>('PORT') ?? 4000;

  await app.listen(port, '0.0.0.0');

  console.log(`Application running on port ${port}`);
  console.log(`Swagger: /docs`);
}

bootstrap();
