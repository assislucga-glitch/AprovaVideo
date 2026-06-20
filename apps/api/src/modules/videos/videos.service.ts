import {
  Injectable, NotFoundException, ForbiddenException,
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { PrismaService } from '../../database/prisma.service'
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { InitUploadDto } from './dto/video.dto'
import { v4 as uuid } from 'uuid'
import * as crypto from 'crypto'

@Injectable()
export class VideosService {
  private s3: S3Client

  constructor(
    private prisma:  PrismaService,
    private config:  ConfigService,
  ) {
    this.s3 = new S3Client({
      region:      config.get('AWS_REGION', 'us-east-1'),
      credentials: {
        accessKeyId:     config.get('AWS_ACCESS_KEY_ID', ''),
        secretAccessKey: config.get('AWS_SECRET_ACCESS_KEY', ''),
      },
    })
  }

  async listVersions(projectId: string, userId: string) {
    await this.assertProjectAccess(projectId, userId)
    const versions = await this.prisma.videoVersion.findMany({
      where:   { projectId },
      orderBy: { versionNumber: 'asc' },
    })
    return { data: versions.map(this.format) }
  }

  async initUpload(dto: InitUploadDto, userId: string) {
    const project = await this.assertProjectAccess(dto.projectId, userId)

    // Próximo número de versão
    const lastVersion = await this.prisma.videoVersion.findFirst({
      where:   { projectId: dto.projectId },
      orderBy: { versionNumber: 'desc' },
    })
    const versionNumber = (lastVersion?.versionNumber ?? 0) + 1
    const label         = `v${versionNumber}`

    // Marca versões anteriores como não-atual
    if (lastVersion) {
      await this.prisma.videoVersion.updateMany({
        where: { projectId: dto.projectId },
        data:  { isCurrent: false },
      })
    }

    const s3Key     = `uploads/${dto.projectId}/${uuid()}-${dto.filename}`
    const fileHash  = dto.fileHash ?? crypto.randomBytes(32).toString('hex') // será recalculado no worker

    const version = await this.prisma.videoVersion.create({
      data: {
        projectId:       dto.projectId,
        versionNumber,
        label,
        originalFilename: dto.filename,
        s3OriginalKey:   s3Key,
        fileSizeBytes:   dto.fileSizeBytes,
        status:          'pending',
        fileHash,
        isCurrent:       true,
      },
    })

    // Atualiza currentVersionId no projeto
    await this.prisma.project.update({
      where: { id: dto.projectId },
      data:  {
        currentVersionId: version.id,
        revisionsUsed:    { increment: versionNumber > 1 ? 1 : 0 },
        status:           'reviewing',
      },
    })

    // Gera presigned URL para upload direto ao S3 (válida 1 hora)
    const bucket = this.config.get<string>('S3_BUCKET', '')
    let presignedUrl: string | undefined

    if (bucket) {
      const cmd = new PutObjectCommand({
        Bucket:      bucket,
        Key:         s3Key,
        ContentType: dto.mimeType,
      })
      presignedUrl = await getSignedUrl(this.s3, cmd, { expiresIn: 3600 })
    }

    // Atualiza tamanho de storage do usuário
    await this.prisma.user.update({
      where: { id: userId },
      data:  { storageUsedBytes: { increment: dto.fileSizeBytes } },
    })

    return {
      data: {
        versionId:    version.id,
        uploadId:     uuid(),
        presignedUrl,
        tusEndpoint:  undefined, // habilitar se usar TUS server separado
      },
    }
  }

  async getStatus(versionId: string) {
    const version = await this.prisma.videoVersion.findUnique({ where: { id: versionId } })
    if (!version) throw new NotFoundException()
    return { data: this.format(version) }
  }

  async setCurrentVersion(projectId: string, versionId: string, userId: string) {
    await this.assertProjectAccess(projectId, userId)
    await this.prisma.videoVersion.updateMany({
      where: { projectId },
      data:  { isCurrent: false },
    })
    await this.prisma.videoVersion.update({
      where: { id: versionId },
      data:  { isCurrent: true },
    })
    await this.prisma.project.update({
      where: { id: projectId },
      data:  { currentVersionId: versionId },
    })
    return { data: { ok: true } }
  }

  private async assertProjectAccess(projectId: string, userId: string) {
    const project = await this.prisma.project.findUnique({
      where:   { id: projectId },
      include: { members: true },
    })
    if (!project) throw new NotFoundException('Projeto não encontrado')
    const ok = project.ownerId === userId || project.members.some((m) => m.userId === userId)
    if (!ok) throw new ForbiddenException()
    return project
  }

  private format(v: any) {
    const cdn = process.env.CLOUDFRONT_DOMAIN
    return {
      id:               v.id,
      projectId:        v.projectId,
      versionNumber:    v.versionNumber,
      label:            v.label,
      originalFilename: v.originalFilename,
      fileSizeBytes:    Number(v.fileSizeBytes),
      durationSeconds:  v.durationSeconds ?? 0,
      status:           v.status,
      hlsUrl:           v.s3HlsKey && cdn ? `https://${cdn}/${v.s3HlsKey}` : null,
      thumbnailUrl:     v.s3ThumbnailKey && cdn ? `https://${cdn}/${v.s3ThumbnailKey}` : null,
      fileHash:         v.fileHash,
      isCurrent:        v.isCurrent,
      uploadedAt:       v.uploadedAt.toISOString(),
    }
  }
}
