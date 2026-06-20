import { Controller, Get, Post, Param, Body, Query, Req, UnauthorizedException } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { Request } from 'express'
import { Public } from '../../common/decorators/public.decorator'
import { PrismaService } from '../../database/prisma.service'
import { CommentsService } from '../comments/comments.service'
import { ApprovalsService } from '../approvals/approvals.service'
import { CreateCommentDto } from '../comments/dto/comment.dto'
import { CreateApprovalDto } from '../approvals/dto/approval.dto'
import * as bcrypt from 'bcryptjs'

@ApiTags('review')
@Public()
@Controller('review')
export class ReviewController {
  constructor(
    private prisma:    PrismaService,
    private comments:  CommentsService,
    private approvals: ApprovalsService,
  ) {}

  @Get(':token')
  async getPageData(
    @Param('token') token: string,
    @Query('password') password?: string,
  ) {
    const project = await this.prisma.project.findUnique({
      where:   { reviewLinkToken: token },
      include: {
        owner:    { select: { name: true } },
        versions: {
          orderBy: { versionNumber: 'asc' },
          include: { approval: true },
        },
        comments: {
          where:   { parentCommentId: null },
          include: { replies: { orderBy: { createdAt: 'asc' } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    })

    if (!project) throw new UnauthorizedException('Link inválido ou expirado')

    // Verifica expiração do link
    if (project.linkExpiresAt && project.linkExpiresAt < new Date()) {
      throw new UnauthorizedException('Link expirado')
    }

    // Verifica senha
    if (project.linkPassword) {
      if (!password) throw new UnauthorizedException('Senha necessária')
      const valid = await bcrypt.compare(password, project.linkPassword)
      if (!valid) throw new UnauthorizedException('Senha incorreta')
    }

    const currentVersion = project.versions.find((v) => v.isCurrent) ?? project.versions.at(-1)
    const cdn = process.env.CLOUDFRONT_DOMAIN

    return {
      data: {
        project: {
          id:            project.id,
          name:          project.name,
          clientName:    project.clientName,
          deadline:      project.deadline?.toISOString() ?? null,
          status:        project.status,
          revisionsUsed: project.revisionsUsed,
          maxRevisions:  project.maxRevisions,
        },
        currentVersion: currentVersion ? {
          id:               currentVersion.id,
          versionNumber:    currentVersion.versionNumber,
          label:            currentVersion.label,
          originalFilename: currentVersion.originalFilename,
          fileSizeBytes:    Number(currentVersion.fileSizeBytes),
          durationSeconds:  currentVersion.durationSeconds ?? 0,
          status:           currentVersion.status,
          hlsUrl:           currentVersion.s3HlsKey && cdn
            ? `https://${cdn}/${currentVersion.s3HlsKey}`
            : null,
          thumbnailUrl:     currentVersion.s3ThumbnailKey && cdn
            ? `https://${cdn}/${currentVersion.s3ThumbnailKey}`
            : null,
          fileHash:         currentVersion.fileHash,
          isCurrent:        true,
          uploadedAt:       currentVersion.uploadedAt.toISOString(),
        } : null,
        versions: project.versions.map((v) => ({
          id:            v.id,
          versionNumber: v.versionNumber,
          label:         v.label,
          isCurrent:     v.isCurrent,
          uploadedAt:    v.uploadedAt.toISOString(),
        })),
        comments: project.comments.map((c) => this.formatComment(c)),
        approval: currentVersion?.approval ? {
          id:              currentVersion.approval.id,
          approverName:    currentVersion.approval.approverName,
          approvedAt:      currentVersion.approval.approvedAt.toISOString(),
          certificateCode: currentVersion.approval.certificateCode,
        } : null,
        editorName: project.owner.name,
      },
    }
  }

  @Post(':token/comments')
  async createComment(
    @Param('token') token: string,
    @Body() dto: CreateCommentDto,
  ) {
    const project = await this.prisma.project.findUnique({ where: { reviewLinkToken: token } })
    if (!project) throw new UnauthorizedException('Link inválido')
    return this.comments.create(project.id, dto, { isEditorComment: false })
  }

  @Post(':token/approve')
  async approve(
    @Param('token') token: string,
    @Body() dto: CreateApprovalDto,
    @Req() req: Request,
  ) {
    const project = await this.prisma.project.findUnique({ where: { reviewLinkToken: token } })
    if (!project) throw new UnauthorizedException('Link inválido')
    return this.approvals.create(project.id, dto, {
      ip:         req.ip ?? 'unknown',
      userAgent:  req.headers['user-agent'] ?? 'unknown',
      deviceInfo: req.headers['user-agent'] ?? 'unknown',
    })
  }

  private formatComment(c: any): any {
    return {
      id:               c.id,
      projectId:        c.projectId,
      versionId:        c.versionId,
      authorName:       c.authorName,
      authorEmail:      c.authorEmail,
      isEditorComment:  c.isEditorComment,
      timestampSeconds: c.timestampSeconds,
      content:          c.content,
      status:           c.status,
      parentCommentId:  c.parentCommentId ?? null,
      replies:          (c.replies ?? []).map((r: any) => this.formatComment(r)),
      resolvedBy:       c.resolvedBy ?? null,
      resolvedAt:       c.resolvedAt?.toISOString() ?? null,
      createdAt:        c.createdAt.toISOString(),
    }
  }
}
