import {
  Injectable, NotFoundException,
  ForbiddenException, BadRequestException,
} from '@nestjs/common'
import { PrismaService } from '../../database/prisma.service'
import { CreateProjectDto, UpdateProjectDto, ProjectQueryDto } from './dto/project.dto'
import { v4 as uuid } from 'uuid'

@Injectable()
export class ProjectsService {
  constructor(private prisma: PrismaService) {}

  async list(userId: string, query: ProjectQueryDto) {
    const page  = query.page  ?? 1
    const limit = query.limit ?? 12
    const skip  = (page - 1) * limit

    const where = {
      ownerId: userId,
      ...(query.status ? { status: query.status as any } : {}),
    }

    const [data, total] = await Promise.all([
      this.prisma.project.findMany({
        where,
        skip,
        take:    limit,
        orderBy: { updatedAt: 'desc' },
        include: {
          members:  { include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } } },
          _count:   { select: { versions: true } },
          comments: { where: { status: 'open', parentCommentId: null }, select: { id: true } },
        },
      }),
      this.prisma.project.count({ where }),
    ])

    return {
      data:       data.map(this.format),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    }
  }

  async get(userId: string, projectId: string) {
    const project = await this.findOrFail(projectId)
    this.assertAccess(project, userId)
    return this.format(project)
  }

  async create(userId: string, dto: CreateProjectDto) {
    const project = await this.prisma.project.create({
      data: {
        ownerId:      userId,
        name:         dto.name,
        clientName:   dto.clientName,
        clientEmail:  dto.clientEmail,
        deadline:     dto.deadline     ? new Date(dto.deadline)     : undefined,
        maxRevisions: dto.maxRevisions ?? 3,
        linkPassword: dto.linkPassword,
        linkExpiresAt: dto.linkExpiresAt ? new Date(dto.linkExpiresAt) : undefined,
      },
      include: { members: true, _count: { select: { versions: true } }, comments: { select: { id: true } } },
    })
    return { data: this.format(project) }
  }

  async update(userId: string, projectId: string, dto: UpdateProjectDto) {
    const project = await this.findOrFail(projectId)
    this.assertAccess(project, userId)

    const updated = await this.prisma.project.update({
      where: { id: projectId },
      data: {
        ...(dto.name         ? { name: dto.name }                       : {}),
        ...(dto.clientName   ? { clientName: dto.clientName }           : {}),
        ...(dto.clientEmail  ? { clientEmail: dto.clientEmail }         : {}),
        ...(dto.deadline     ? { deadline: new Date(dto.deadline) }     : {}),
        ...(dto.maxRevisions ? { maxRevisions: dto.maxRevisions }       : {}),
        ...(dto.linkPassword !== undefined ? { linkPassword: dto.linkPassword } : {}),
        ...(dto.linkExpiresAt ? { linkExpiresAt: new Date(dto.linkExpiresAt) } : {}),
        ...(dto.status        ? { status: dto.status as any }           : {}),
      },
      include: { members: true, _count: { select: { versions: true } }, comments: { select: { id: true } } },
    })
    return { data: this.format(updated) }
  }

  async archive(userId: string, projectId: string) {
    const project = await this.findOrFail(projectId)
    this.assertAccess(project, userId)
    await this.prisma.project.update({
      where: { id: projectId },
      data:  { status: 'archived' },
    })
  }

  async delete(userId: string, projectId: string) {
    const project = await this.findOrFail(projectId)
    if (project.ownerId !== userId) throw new ForbiddenException()
    await this.prisma.project.delete({ where: { id: projectId } })
  }

  async stats(userId: string) {
    const [inReview, approved, late, openComments, user] = await Promise.all([
      this.prisma.project.count({ where: { ownerId: userId, status: 'reviewing' } }),
      this.prisma.project.count({
        where: {
          ownerId: userId,
          status:  'approved',
          updatedAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) },
        },
      }),
      this.prisma.project.count({ where: { ownerId: userId, status: 'late' } }),
      this.prisma.comment.count({
        where: { project: { ownerId: userId }, status: 'open' },
      }),
      this.prisma.user.findUnique({ where: { id: userId }, select: { storageUsedBytes: true, plan: true } }),
    ])

    const storageMap: Record<string, number> = {
      starter: 5  * 1024 ** 3,
      pro:     50 * 1024 ** 3,
      agency:  200 * 1024 ** 3,
      enterprise: Infinity,
    }
    const storageTotal = storageMap[user?.plan ?? 'starter']
    const storageUsed  = Number(user?.storageUsedBytes ?? 0)

    return {
      data: {
        projectsInReview:  inReview,
        approvedThisMonth: approved,
        lateProjects:      late,
        openComments,
        storageUsedBytes:  storageUsed,
        storagePercent:    storageTotal === Infinity ? 0 : Math.round((storageUsed / storageTotal) * 100),
      },
    }
  }

  async regenerateLink(userId: string, projectId: string) {
    const project = await this.findOrFail(projectId)
    this.assertAccess(project, userId)
    const updated = await this.prisma.project.update({
      where: { id: projectId },
      data:  { reviewLinkToken: uuid() },
    })
    return { data: { token: updated.reviewLinkToken } }
  }

  // ─── Helpers ─────────────────────────────────────────────
  private async findOrFail(id: string) {
    const p = await this.prisma.project.findUnique({
      where:   { id },
      include: {
        members:  { include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } } },
        _count:   { select: { versions: true } },
        comments: { where: { status: 'open', parentCommentId: null }, select: { id: true } },
      },
    })
    if (!p) throw new NotFoundException('Projeto não encontrado')
    return p
  }

  private assertAccess(project: { ownerId: string; members: { userId: string }[] }, userId: string) {
    const isMember = project.members.some((m) => m.userId === userId)
    if (project.ownerId !== userId && !isMember) throw new ForbiddenException()
  }

  private format(p: any) {
    return {
      id:               p.id,
      ownerId:          p.ownerId,
      name:             p.name,
      clientName:       p.clientName,
      clientEmail:      p.clientEmail,
      deadline:         p.deadline?.toISOString() ?? null,
      status:           p.status,
      maxRevisions:     p.maxRevisions,
      revisionsUsed:    p.revisionsUsed,
      reviewLinkToken:  p.reviewLinkToken,
      linkPassword:     p.linkPassword ? '••••' : null,
      linkExpiresAt:    p.linkExpiresAt?.toISOString() ?? null,
      currentVersionId: p.currentVersionId ?? null,
      openCommentsCount: p.comments?.length ?? 0,
      versionsCount:    p._count?.versions ?? 0,
      members:          p.members?.map((m: any) => ({
        userId: m.userId,
        user:   m.user,
        role:   m.role,
      })) ?? [],
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
    }
  }
}
