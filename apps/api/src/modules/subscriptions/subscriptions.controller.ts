import {
  Controller, Post, Body, Req, HttpCode, HttpStatus, RawBodyRequest,
} from '@nestjs/common'
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger'
import { Request } from 'express'
import { IsIn } from 'class-validator'
import { Public } from '../../common/decorators/public.decorator'
import { SubscriptionsService } from './subscriptions.service'

class CreateCheckoutDto {
  @IsIn(['pro', 'agency'])
  plan: 'pro' | 'agency'
}

@ApiTags('subscriptions')
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(private svc: SubscriptionsService) {}

  @Post('checkout')
  @ApiBearerAuth()
  createCheckout(@Req() req: Request, @Body() dto: CreateCheckoutDto) {
    return this.svc.createCheckoutSession((req as any).user.id, dto.plan)
  }

  @Post('portal')
  @ApiBearerAuth()
  createPortal(@Req() req: Request) {
    return this.svc.createPortalSession((req as any).user.id)
  }

  @Public()
  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  webhook(@Req() req: RawBodyRequest<Request>) {
    const sig = req.headers['stripe-signature'] as string
    return this.svc.handleWebhook(req.rawBody!, sig)
  }
}
