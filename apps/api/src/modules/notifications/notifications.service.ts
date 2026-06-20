import { Injectable, Logger } from '@nestjs/common'
import sgMail from '@sendgrid/mail'

export interface ApprovalEmailData {
  approverName:    string
  approverEmail:   string
  editorEmail:     string
  editorName:      string
  projectName:     string
  versionLabel:    string
  certificateCode: string
  certificateUrl:  string | null
  approvedAt:      string
  ipAddress:       string
  verifyUrl:       string
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name)
  private readonly from = {
    email: process.env.SENDGRID_FROM_EMAIL ?? 'noreply@aprovavideo.com.br',
    name:  process.env.SENDGRID_FROM_NAME  ?? 'AprovaVídeo',
  }

  constructor() {
    const key = process.env.SENDGRID_API_KEY
    if (key) sgMail.setApiKey(key)
  }

  async sendApprovalConfirmation(data: ApprovalEmailData): Promise<void> {
    if (!process.env.SENDGRID_API_KEY) {
      this.logger.warn('SENDGRID_API_KEY not set — skipping approval email')
      return
    }

    const date = new Date(data.approvedAt).toLocaleString('pt-BR', {
      day: '2-digit', month: 'long', year: 'numeric',
      hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo',
    })

    const html = this.buildApprovalHtml({ ...data, formattedDate: date })

    const messages = [
      // Para o aprovador (cliente)
      {
        to:      data.approverEmail,
        from:    this.from,
        subject: `✅ Aprovação confirmada — ${data.projectName}`,
        html,
      },
      // Para o editor
      {
        to:      data.editorEmail,
        from:    this.from,
        subject: `🎉 ${data.approverName} aprovou "${data.projectName}"`,
        html,
      },
    ]

    try {
      await sgMail.send(messages as any)
      this.logger.log(`Approval emails sent for cert ${data.certificateCode}`)
    } catch (err: any) {
      this.logger.error('Failed to send approval emails', err?.response?.body ?? err)
    }
  }

  private buildApprovalHtml(d: ApprovalEmailData & { formattedDate: string }): string {
    return `<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:system-ui,-apple-system,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:40px 16px">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,.08)">
        <!-- Header -->
        <tr>
          <td style="background:#16a34a;padding:28px 32px;text-align:center">
            <p style="margin:0;color:#fff;font-size:22px;font-weight:700">✅ Vídeo Aprovado</p>
            <p style="margin:8px 0 0;color:#bbf7d0;font-size:14px">${d.projectName}</p>
          </td>
        </tr>
        <!-- Body -->
        <tr>
          <td style="padding:32px">
            <p style="margin:0 0 24px;color:#374151;font-size:15px">
              Olá! <strong>${d.approverName}</strong> aprovou o vídeo <strong>${d.versionLabel}</strong>
              do projeto <strong>${d.projectName}</strong>.
            </p>
            <!-- Certificate card -->
            <table width="100%" cellpadding="0" cellspacing="0" style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;overflow:hidden;margin-bottom:24px">
              <tr>
                <td style="background:#16a34a;padding:12px 20px">
                  <p style="margin:0;color:#fff;font-size:13px;font-weight:600">🛡️ Comprovante de Aprovação</p>
                </td>
              </tr>
              <tr>
                <td style="padding:20px">
                  ${this.row('Aprovado por', `${d.approverName}${d.approverEmail ? ` &lt;${d.approverEmail}&gt;` : ''}`)}
                  ${this.row('Data e hora', d.formattedDate)}
                  ${this.row('Endereço IP', d.ipAddress)}
                  ${this.row('Código', `<span style="font-family:monospace;font-weight:700;color:#166534;letter-spacing:.08em">${d.certificateCode}</span>`)}
                </td>
              </tr>
            </table>
            <!-- CTA -->
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr>
                ${d.certificateUrl ? `<td style="padding-right:8px">
                  <a href="${d.certificateUrl}" style="display:block;background:#2563eb;color:#fff;text-align:center;padding:12px 20px;border-radius:8px;text-decoration:none;font-size:14px;font-weight:600">
                    📄 Baixar comprovante PDF
                  </a>
                </td>` : ''}
                <td>
                  <a href="${d.verifyUrl}" style="display:block;background:#f3f4f6;color:#374151;text-align:center;padding:12px 20px;border-radius:8px;text-decoration:none;font-size:14px;font-weight:500;border:1px solid #e5e7eb">
                    🔍 Verificar comprovante
                  </a>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <!-- Footer -->
        <tr>
          <td style="padding:20px 32px;border-top:1px solid #f3f4f6;text-align:center">
            <p style="margin:0;color:#9ca3af;font-size:12px">
              Powered by <strong style="color:#2563eb">AprovaVídeo</strong> · Aprovação profissional de vídeos
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
  }

  private row(label: string, value: string): string {
    return `<table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:12px">
      <tr>
        <td style="color:#6b7280;font-size:13px;width:120px">${label}</td>
        <td style="color:#111827;font-size:13px">${value}</td>
      </tr>
    </table>`
  }
}
