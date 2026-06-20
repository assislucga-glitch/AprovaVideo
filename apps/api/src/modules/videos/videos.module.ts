import { Module } from '@nestjs/common'
import { VideosService } from './videos.service'
import { VideosController } from './videos.controller'
import { VideosWebhookController } from './videos.webhook'

@Module({
  providers:   [VideosService],
  controllers: [VideosController, VideosWebhookController],
  exports:     [VideosService],
})
export class VideosModule {}
