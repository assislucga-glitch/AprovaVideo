import { NestFactory } from '@nestjs/core'
import { ValidationPipe, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import helmet from 'helmet'
import compression from 'compression'
import { AppModule } from './app.module'

async function bootstrap() {
  const logger = new Logger('Bootstrap')
  const app = await NestFactory.create(AppModule, {
    logger:  ['error', 'warn', 'log', 'debug'],
    rawBody: true,  // necessário para validação de assinatura do webhook Stripe
  })

  const config = app.get(ConfigService)
  const port    = config.get<number>('API_PORT', 3001)
  const origins = config.get<string>('CORS_ORIGINS', 'http://localhost:3000')

  // ─── Segurança ──────────────────────────────────────────
  app.use(helmet({
    crossOriginEmbedderPolicy: false, // necessário para player de vídeo
    contentSecurityPolicy: false,
  }))
  app.use(compression())

  // ─── CORS ───────────────────────────────────────────────
  app.enableCors({
    origin:      origins.split(',').map(o => o.trim()),
    credentials: true,
    methods:     ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Upload-Length', 'X-Upload-Offset', 'Tus-Resumable'],
  })

  // ─── Prefixo global ─────────────────────────────────────
  app.setGlobalPrefix('api/v1')

  // ─── Validação automática com class-validator ───────────
  app.useGlobalPipes(new ValidationPipe({
    whitelist:            true,   // remove campos não declarados
    forbidNonWhitelisted: true,   // erro se campo inesperado
    transform:            true,   // transforma tipos automaticamente
    transformOptions: {
      enableImplicitConversion: true,
    },
  }))

  // ─── Swagger (apenas em dev/staging) ────────────────────
  if (config.get('NODE_ENV') !== 'production') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('AprovaVídeo API')
      .setDescription('Plataforma SaaS de aprovação de vídeos — Documentação da API')
      .setVersion('1.0')
      .addBearerAuth()
      .addTag('auth',          'Autenticação e sessão')
      .addTag('users',         'Usuários')
      .addTag('projects',      'Projetos')
      .addTag('videos',        'Versões de vídeo')
      .addTag('comments',      'Comentários')
      .addTag('approvals',     'Aprovações e comprovantes')
      .addTag('notifications', 'Notificações')
      .addTag('review',         'Página pública de revisão (sem auth)')
      .addTag('subscriptions',  'Planos e pagamentos (Stripe)')
      .build()

    const document = SwaggerModule.createDocument(app, swaggerConfig)
    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: { persistAuthorization: true },
    })

    logger.log(`📖 Swagger disponível em: http://localhost:${port}/api/docs`)
  }

  await app.listen(port)
  logger.log(`🚀 API rodando em: http://localhost:${port}/api/v1`)
  logger.log(`🌍 Ambiente: ${config.get('NODE_ENV')}`)
}

bootstrap()
