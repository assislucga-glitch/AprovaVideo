import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common'
import { PrismaService } from '../../database/prisma.service'
import { CreateCommentDto } from './dto/comment.dto'

@Injectable()
export class CommentsService {
  constructor(private prisma: PrismaService) {}

  async list(projectId: string, versionId?: string) {
    const comments = await this.prisma.comment.findMany({
      where: {
        projectId,
        parentCommentId: null,
        ...(versionId ? { versionId } : {}),
      },
      include: { replies: { orderBy: { createdAt: 'asc' } } },
      orderBy: { createdAt: 'asc' },
    })
    return { data: comments.map(this.format) }
  }

  async create(
    projectId: string,
    dto: CreateCommentDto,
    options: { isEditorComment?: boolean } = {},
  ) {
    const project = await this.prisma.project.findUnique({ where: { id: projectId } })
    if (!project) throw new NotFoundException('Projeto não encontrado')

    const comment = await this.prisma.comment.create({
      data: {
        projectId,
        versionId:        dto.versionId,
        authorName:       dto.authorName,
        authorEmail:      dto.authorEmail,
        isEditorComment:  options.isEditorComment ?? false,
        timestampSeconds: dto.timestampSeconds,
        content:          dto.content,
        parentCommentId:  dto.parentCommentId,
      },
      include: { replies: true },
    })
    return { data: this.format(comment) }
  }

  async resolve(commentId: string, userId: string) {
    const comment = await this.findOrFail(commentId)
    await this.assertProjectAccess(comment.projectId, userId)
    const updated = await this.prisma.comment.update({
      where: { id: commentId },
      data:  { status: 'resolved', resolvedBy: userId, resolvedAt: new Date() },
      include: { replies: true },
    })
    return { data: this.format(updated) }
  }

  async unresolve(commentId: string, userId: string) {
    const comment = await this.findOrFail(commentId)
    await this.assertProjectAccess(comment.projectId, userId)
    const updated = await this.prisma.comment.update({
      where: { id: commentId },
      data:  { status: 'open', resolvedBy: null, resolvedAt: null },
      include: { replies: true },
    })
    return { data: this.format(updated) }
  }

  private async findOrFail(id: string) {
    const c = await this.prisma.comment.findUnique({ where: { id } })
    if (!c) throw new NotFoundException('Comentário não encontrado')
    return c
  }

  private async assertProjectAccess(projectId: string, userId: string) {
    const project = await this.prisma.project.findUnique({
      where:   { id: projectId },
      include: { members: true },
    })
    if (!project) throw new NotFoundException()
    const ok = project.ownerId === userId || project.members.some((m) => m.userId === userId)
    if (!ok) throw new ForbiddenException()
  }

  private format(c: any) {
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
      replies:          (c.replies ?? []).map((r: any) => this.format(r)),
      resolvedBy:       c.resolvedBy ?? null,
      resolvedAt:       c.resolvedAt?.toISOString() ?? null,
      createdAt:        c.createdAt.toISOString(),
    }
  }
}
