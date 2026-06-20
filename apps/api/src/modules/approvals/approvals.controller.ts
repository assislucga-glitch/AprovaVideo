import { Controller, Get, Post, Param, Body, Req } from '@nestjs/common'
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger'
import { Request } from 'express'
import { ApprovalsService } from './approvals.service'
import { CreateApprovalDto } from './dto/approval.dto'
import { Public } from '../../common/decorators/public.decorator'

@ApiTags('approvals')
@Controller()
export class ApprovalsController {
  constructor(private approvals: ApprovalsService) {}

  @Post('projects/:projectId/approve')
  @ApiBearerAuth()
  create(
    @Param('projectId') projectId: string,
    @Body() dto: CreateApprovalDto,
    @Req() req: Request,
  ) {
    return this.approvals.create(projectId, dto, {
      ip:         req.ip ?? req.socket.remoteAddress ?? 'unknown',
      userAgent:  req.headers['user-agent'] ?? 'unknown',
      deviceInfo: req.headers['user-agent'] ?? 'unknown',
    })
  }

  @Get('projects/:projectId/approval')
  @ApiBearerAuth()
  getByProject(@Param('projectId') projectId: string) {
    return this.approvals.getByProject(projectId)
  }

  @Public()
  @Get('approvals/verify/:code')
  verify(@Param('code') code: string) {
    return this.approvals.verify(code)
  }

  @Get('approvals/:id/certificate')
  @ApiBearerAuth()
  getCertificateUrl(@Param('id') id: string) {
    return this.approvals.getCertificateUrl(id)
  }
}
