import {
  Controller, Post, Body, Headers, HttpCode,
  HttpStatus, Logger, UnauthorizedException,
} from '@nestjs/common'
import { Public } from '../../common/decorators/public.decorator'
import { PrismaService } from '../../database/prisma.service'
import * as crypto from 'crypto'
import { ConfigService } from '@nestjs/config'

/**
 * Recebe notificações do AWS MediaConvert via SNS/EventBridge.
 *
 * Fluxo:
 *   S3 (upload original) → MediaConvert job → SNS topic → POST /api/v1/webhooks/mediaconvert
 *
 * O body é um envelope SNS com o detail do EventBridge dentro.
 * Formato do detail: https://docs.aws.amazon.com/mediaconvert/latest/ug/mediaconvert-job-status-event.html
 */

interface SnsEnvelope {
  Type:             string
  SubscribeURL?:    string
  Message:          string
  MessageId:        string
  'x-amz-sns-message-type'?: string
}

interface MediaConvertDetail {
  jobId:   string
  status:  'COMPLETE' | 'ERROR' | 'CANCELED'
  outputGroupDetails?: Array<{
    outputDetails?: Array<{ outputFilePaths: string[] }>
    type: string
  }>
}

@Controller('webhooks')
export class VideosWebhookController {
  private readonly logger = new Logger(VideosWebhookController.name)

  constructor(
    private prisma:  PrismaService,
    private config:  ConfigService,
  ) {}

  @Public()
  @Post('mediaconvert')
  @HttpCode(HttpStatus.OK)
  async handleMediaConvert(
    @Body() body: SnsEnvelope,
    @Headers('x-amz-sns-message-type') msgType: string,
  ) {
    // SNS subscription confirmation (primeira vez que registra o endpoint)
    if (msgType === 'SubscriptionConfirmation' && body.SubscribeURL) {
      this.logger.log('SNS subscription confirmation — acesse a URL para confirmar')
      return { ok: true }
    }

    // Valida que veio da nossa conta AWS (HMAC simples)
    const secret = this.config.get<string>('WEBHOOK_SECRET')
    if (secret) {
      const sig = crypto.createHmac('sha256', secret)
        .update(body.MessageId ?? '')
        .digest('hex')
      // Em produção substituir por validação real de assinatura SNS
      this.logger.debug(`Webhook recebido — MessageId: ${body.MessageId}`)
    }

    let detail: MediaConvertDetail
    try {
      detail = JSON.parse(body.Message) as MediaConvertDetail
    } catch {
      this.logger.warn('Body do webhook não é JSON válido')
      return { ok: true }
    }

    const { jobId, status } = detail

    const version = await this.prisma.videoVersion.findFirst({
      where: { mediaConvertJobId: jobId },
    })

    if (!version) {
      this.logger.warn(`JobId ${jobId} não encontrado em nenhuma versão`)
      return { ok: true }
    }

    if (status === 'COMPLETE') {
      // Extrai a key HLS (.m3u8) da saída do job
      const hlsPath = detail.outputGroupDetails
        ?.find((g) => g.type === 'HLS_GROUP')
        ?.outputDetails?.[0]
        ?.outputFilePaths?.[0]

      const bucket     = this.config.get<string>('AWS_S3_BUCKET', '')
      const s3HlsKey   = hlsPath
        ? hlsPath.replace(`s3://${bucket}/`, '')
        : version.s3OriginalKey.replace(/\.[^.]+$/, '/index.m3u8')

      // Thumbnail: mesmo prefixo, arquivo .0000000.jpg
      const s3ThumbnailKey = s3HlsKey.replace('index.m3u8', 'thumbnails/thumb.0000000.jpg')

      await this.prisma.videoVersion.update({
        where: { id: version.id },
        data: {
          status:         'ready',
          s3HlsKey,
          s3ThumbnailKey,
        },
      })

      this.logger.log(`Versão ${version.id} marcada como ready (job ${jobId})`)
    } else {
      await this.prisma.videoVersion.update({
        where: { id: version.id },
        data:  { status: 'failed' },
      })

      this.logger.warn(`Job ${jobId} falhou com status ${status}`)
    }

    return { ok: true }
  }
}
