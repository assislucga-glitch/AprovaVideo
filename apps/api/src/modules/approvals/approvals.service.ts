import {
  Injectable, NotFoundException, ConflictException, Logger,
} from '@nestjs/common'
import { PrismaService } from '../../database/prisma.service'
import { NotificationsService } from '../notifications/notifications.service'
import { CreateApprovalDto } from './dto/approval.dto'
import * as PDFDocument from 'pdfkit'
import * as QRCode from 'qrcode'
import * as crypto from 'crypto'
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3'

@Injectable()
export class ApprovalsService {
  private readonly logger = new Logger(ApprovalsService.name)
  private readonly s3 = new S3Client({ region: process.env.AWS_REGION ?? 'us-east-1' })

  constructor(
    private prisma:         PrismaService,
    private notifications:  NotificationsService,
  ) {}

  async create(
    projectId: string,
    dto: CreateApprovalDto,
    meta: { ip: string; userAgent: string; deviceInfo: string },
  ) {
    const project = await this.prisma.project.findUnique({
      where:   { id: projectId },
      include: {
        versions: { where: { id: dto.versionId } },
        owner:    { select: { name: true, email: true } },
      },
    })
    if (!project) throw new NotFoundException('Projeto não encontrado')
    if (project.status === 'approved') throw new ConflictException('Projeto já aprovado')

    const version = project.versions[0]
    if (!version) throw new NotFoundException('Versão não encontrada')

    const existing = await this.prisma.approval.findUnique({ where: { versionId: dto.versionId } })
    if (existing) throw new ConflictException('Esta versão já foi aprovada')

    const certificateCode = await this.generateCertificateCode()

    const approval = await this.prisma.$transaction(async (tx) => {
      const a = await tx.approval.create({
        data: {
          projectId,
          versionId:       dto.versionId,
          approverName:    dto.approverName,
          approverEmail:   dto.approverEmail,
          approverRole:    dto.approverRole,
          ipAddress:       meta.ip,
          userAgent:       meta.userAgent,
          deviceInfo:      meta.deviceInfo,
          videoHash:       version.fileHash,
          certificateCode,
          consentGiven:    dto.consentGiven,
        },
      })

      await tx.project.update({
        where: { id: projectId },
        data:  { status: 'approved' },
      })

      return a
    })

    // Gera PDF e faz upload para S3 de forma assíncrona (não bloqueia a resposta)
    const verifyUrl = `${process.env.APP_URL}/comprovante/${certificateCode}`

    this.generateAndUploadPdf(approval, project, version, verifyUrl)
      .then(async (s3Key) => {
        if (s3Key) {
          await this.prisma.approval.update({
            where: { id: approval.id },
            data:  { s3CertificateKey: s3Key },
          })
          const certificateUrl = `https://${process.env.AWS_CLOUDFRONT_DOMAIN}/${s3Key}`
          await this.notifications.sendApprovalConfirmation({
            approverName:    dto.approverName,
            approverEmail:   dto.approverEmail,
            editorEmail:     project.owner.email,
            editorName:      project.owner.name ?? 'Editor',
            projectName:     project.name,
            versionLabel:    version.label,
            certificateCode,
            certificateUrl,
            approvedAt:      approval.approvedAt.toISOString(),
            ipAddress:       meta.ip,
            verifyUrl,
          })
        } else {
          // Sem S3 configurado — ainda envia email sem PDF
          await this.notifications.sendApprovalConfirmation({
            approverName:    dto.approverName,
            approverEmail:   dto.approverEmail,
            editorEmail:     project.owner.email,
            editorName:      project.owner.name ?? 'Editor',
            projectName:     project.name,
            versionLabel:    version.label,
            certificateCode,
            certificateUrl:  null,
            approvedAt:      approval.approvedAt.toISOString(),
            ipAddress:       meta.ip,
            verifyUrl,
          })
        }
      })
      .catch((err) => this.logger.error('PDF/email pipeline failed', err))

    return { data: this.format(approval) }
  }

  async getByProject(projectId: string) {
    const approval = await this.prisma.approval.findFirst({ where: { projectId } })
    if (!approval) throw new NotFoundException()
    return { data: this.format(approval) }
  }

  async verify(certificateCode: string) {
    const approval = await this.prisma.approval.findUnique({ where: { certificateCode } })
    if (!approval) throw new NotFoundException('Comprovante não encontrado')
    return { data: this.format(approval) }
  }

  async getCertificateUrl(approvalId: string) {
    const approval = await this.prisma.approval.findUnique({ where: { id: approvalId } })
    if (!approval) throw new NotFoundException()
    const url = approval.s3CertificateKey
      ? `https://${process.env.AWS_CLOUDFRONT_DOMAIN}/${approval.s3CertificateKey}`
      : null
    return { data: { url } }
  }

  // ─── PDF generation ─────────────────────────────────────────

  private async generateAndUploadPdf(
    approval: any,
    project:  any,
    version:  any,
    verifyUrl: string,
  ): Promise<string | null> {
    const bucket = process.env.AWS_S3_BUCKET
    if (!bucket) return null

    const pdfBuffer = await this.buildPdf(approval, project, version, verifyUrl)
    const s3Key     = `certificates/${approval.certificateCode}.pdf`

    await this.s3.send(new PutObjectCommand({
      Bucket:      bucket,
      Key:         s3Key,
      Body:        pdfBuffer,
      ContentType: 'application/pdf',
    }))

    this.logger.log(`Certificate PDF uploaded: ${s3Key}`)
    return s3Key
  }

  private buildPdf(
    approval: any,
    project:  any,
    version:  any,
    verifyUrl: string,
  ): Promise<Buffer> {
    return new Promise(async (resolve, reject) => {
      const doc    = new PDFDocument({ size: 'A4', margin: 60 })
      const chunks: Buffer[] = []

      doc.on('data',  (chunk) => chunks.push(chunk))
      doc.on('end',   () => resolve(Buffer.concat(chunks)))
      doc.on('error', reject)

      const green  = '#16a34a'
      const blue   = '#2563eb'
      const gray   = '#6b7280'
      const dark   = '#111827'
      const light  = '#f0fdf4'

      const date = new Date(approval.approvedAt).toLocaleString('pt-BR', {
        day: '2-digit', month: 'long', year: 'numeric',
        hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo',
      })

      // ── Header ──────────────────────────────────────
      doc.rect(0, 0, doc.page.width, 110).fill(green)
      doc.fillColor('#fff').fontSize(22).font('Helvetica-Bold')
        .text('AprovaVídeo', 60, 30)
      doc.fontSize(13).font('Helvetica').fillColor('#bbf7d0')
        .text('Comprovante Oficial de Aprovação de Vídeo', 60, 58)
      doc.fontSize(11).fillColor('#fff')
        .text(`Código: ${approval.certificateCode}`, 60, 82, { align: 'left' })

      // ── Seal icon area ───────────────────────────────
      doc.rect(60, 130, doc.page.width - 120, 70).fill(light).stroke('#bbf7d0')
      doc.fillColor(green).fontSize(28).text('✅', 75, 145)
      doc.fillColor(dark).fontSize(15).font('Helvetica-Bold')
        .text('Aprovação verificada e registrada', 120, 145)
      doc.fillColor(gray).fontSize(11).font('Helvetica')
        .text('Este documento comprova legalmente que o vídeo foi aprovado.', 120, 165)

      // ── Details ──────────────────────────────────────
      const startY = 225
      const fields: [string, string][] = [
        ['Projeto',        project.name],
        ['Versão',         version.label],
        ['Aprovado por',   `${approval.approverName}${approval.approverRole ? ` · ${approval.approverRole}` : ''}`],
        ['E-mail',         approval.approverEmail],
        ['Data e hora',    date],
        ['Endereço IP',    approval.ipAddress],
        ['Dispositivo',    (approval.deviceInfo ?? 'Desconhecido').substring(0, 70)],
      ]

      fields.forEach(([label, value], i) => {
        const y = startY + i * 32
        doc.fillColor(gray).fontSize(10).font('Helvetica').text(label, 60, y)
        doc.fillColor(dark).fontSize(11).font('Helvetica-Bold').text(value, 200, y)
        doc.moveTo(60, y + 24).lineTo(doc.page.width - 60, y + 24).stroke('#e5e7eb')
      })

      // ── Video hash ───────────────────────────────────
      const hashY = startY + fields.length * 32 + 10
      doc.rect(60, hashY, doc.page.width - 120, 60).fill('#f9fafb').stroke('#e5e7eb')
      doc.fillColor(gray).fontSize(9).font('Helvetica')
        .text('Hash SHA-256 do vídeo (impressão digital imutável):', 70, hashY + 8)
      doc.fillColor(dark).fontSize(8.5).font('Courier')
        .text(approval.videoHash ?? '—', 70, hashY + 24, { width: doc.page.width - 160 })

      // ── QR Code ──────────────────────────────────────
      const qrY = hashY + 80
      try {
        const qrDataUrl = await QRCode.toDataURL(verifyUrl, { width: 100, margin: 1 })
        const qrBase64  = qrDataUrl.replace('data:image/png;base64,', '')
        const qrBuf     = Buffer.from(qrBase64, 'base64')
        doc.image(qrBuf, 60, qrY, { width: 90 })
      } catch {
        // QR code generation failed — skip
      }
      doc.fillColor(gray).fontSize(10).font('Helvetica')
        .text('Escaneie para verificar', 160, qrY + 10)
      doc.fillColor(blue).fontSize(10)
        .text(verifyUrl, 160, qrY + 28, { link: verifyUrl })

      // ── Footer ───────────────────────────────────────
      const footerY = doc.page.height - 80
      doc.moveTo(60, footerY).lineTo(doc.page.width - 60, footerY).stroke('#e5e7eb')
      doc.fillColor(gray).fontSize(9).font('Helvetica')
        .text(
          'Este comprovante foi gerado automaticamente pela plataforma AprovaVídeo e possui validade jurídica. ' +
          'O hash SHA-256 garante a imutabilidade do vídeo aprovado.',
          60, footerY + 12, { width: doc.page.width - 120, align: 'center' },
        )

      doc.end()
    })
  }

  // ─── Helpers ─────────────────────────────────────────────────

  private async generateCertificateCode(): Promise<string> {
    const year  = new Date().getFullYear()
    const count = await this.prisma.approval.count()
    const seq   = String(count + 1).padStart(6, '0')
    return `AV-${year}-${seq}`
  }

  private format(a: any) {
    return {
      id:              a.id,
      projectId:       a.projectId,
      versionId:       a.versionId,
      approverName:    a.approverName,
      approverEmail:   a.approverEmail,
      approverRole:    a.approverRole ?? null,
      ipAddress:       a.ipAddress,
      userAgent:       a.userAgent,
      deviceInfo:      a.deviceInfo,
      videoHash:       a.videoHash,
      certificateCode: a.certificateCode,
      certificateUrl:  a.s3CertificateKey
        ? `https://${process.env.AWS_CLOUDFRONT_DOMAIN}/${a.s3CertificateKey}`
        : null,
      consentGiven: a.consentGiven,
      approvedAt:   a.approvedAt.toISOString(),
    }
  }
}
