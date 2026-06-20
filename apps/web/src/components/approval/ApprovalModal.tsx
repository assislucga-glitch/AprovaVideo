"use client"

import { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import {
  CheckCircle2, Loader2, ShieldCheck, X,
  Download, Copy, ExternalLink,
} from "lucide-react"
import { toast } from "sonner"
import type { Approval } from "@aprovavideo/shared-types"

const schema = z.object({
  approverName:  z.string().min(2, "Informe seu nome"),
  approverEmail: z.string().email("E-mail inválido"),
  approverRole:  z.string().optional(),
  consentGiven:  z.literal(true, {
    errorMap: () => ({ message: "Você precisa concordar para aprovar" }),
  }),
})

type FormData = z.infer<typeof schema>

interface Props {
  projectName: string
  videoLabel:  string
  onApprove:   (name: string, email: string, role?: string) => Promise<Approval>
  onClose:     () => void
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit", month: "long", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  })
}

// ─── Tela do comprovante ─────────────────────────────────────
function CertificateScreen({
  approval,
  projectName,
  videoLabel,
  onClose,
}: {
  approval:    Approval
  projectName: string
  videoLabel:  string
  onClose:     () => void
}) {
  function copyCode() {
    navigator.clipboard.writeText(approval.certificateCode)
    toast.success("Código copiado!")
  }

  return (
    <div className="p-6 space-y-5">
      {/* Ícone de sucesso */}
      <div className="flex flex-col items-center text-center gap-2 pt-2">
        <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
          <CheckCircle2 size={32} className="text-green-600" />
        </div>
        <h2 className="text-xl font-semibold text-gray-900">Vídeo aprovado!</h2>
        <p className="text-sm text-gray-500">
          A aprovação foi registrada com sucesso. O comprovante foi enviado para{" "}
          <span className="font-medium text-gray-700">{approval.approverEmail}</span>.
        </p>
      </div>

      {/* Card do comprovante */}
      <div className="rounded-xl border border-green-200 bg-green-50 overflow-hidden">
        {/* Header verde */}
        <div className="bg-green-600 px-5 py-3 flex items-center gap-2">
          <ShieldCheck size={16} className="text-white" />
          <span className="text-sm font-semibold text-white">Comprovante de Aprovação</span>
        </div>

        {/* Dados */}
        <div className="px-5 py-4 space-y-3">
          <Row label="Projeto"   value={projectName} />
          <Row label="Versão"    value={videoLabel} />
          <Row label="Aprovado por" value={`${approval.approverName}${approval.approverRole ? ` · ${approval.approverRole}` : ""}`} />
          <Row label="E-mail"    value={approval.approverEmail} />
          <Row label="Data/hora" value={formatDate(approval.approvedAt)} />
          <Row label="IP"        value={approval.ipAddress} mono />

          {/* Código */}
          <div className="pt-2 border-t border-green-200">
            <p className="text-xs text-gray-500 mb-1.5">Código do comprovante</p>
            <div className="flex items-center gap-2">
              <span className="flex-1 font-mono text-base font-bold text-green-800 tracking-widest">
                {approval.certificateCode}
              </span>
              <button
                onClick={copyCode}
                className="p-1.5 rounded-lg hover:bg-green-200 text-green-700 transition"
                title="Copiar código"
              >
                <Copy size={14} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Ações */}
      <div className="flex flex-col gap-2">
        {approval.certificateUrl && (
          <a
            href={approval.certificateUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700
              text-white text-sm font-medium py-2.5 rounded-lg transition"
          >
            <Download size={15} />
            Baixar comprovante PDF
          </a>
        )}
        <a
          href={`/comprovante/${approval.certificateCode}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 border border-gray-300
            text-gray-700 text-sm font-medium py-2.5 rounded-lg hover:bg-gray-50 transition"
        >
          <ExternalLink size={15} />
          Verificar comprovante online
        </a>
        <button
          onClick={onClose}
          className="text-sm text-gray-400 hover:text-gray-600 py-1 transition"
        >
          Fechar
        </button>
      </div>
    </div>
  )
}

function Row({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex justify-between gap-3 text-sm">
      <span className="text-gray-500 shrink-0">{label}</span>
      <span className={`text-gray-900 text-right ${mono ? "font-mono text-xs" : ""}`}>{value}</span>
    </div>
  )
}

// ─── Modal principal ──────────────────────────────────────────
export function ApprovalModal({ projectName, videoLabel, onApprove, onClose }: Props) {
  const [approval, setApproval] = useState<Approval | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) })

  async function onSubmit(data: FormData) {
    const result = await onApprove(data.approverName, data.approverEmail, data.approverRole)
    setApproval(result)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={!approval ? onClose : undefined}
      />

      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md z-10 max-h-[90vh] overflow-y-auto">
        {!approval && (
          <button
            onClick={onClose}
            className="absolute right-4 top-4 p-1.5 text-gray-400 hover:text-gray-600
              rounded-lg hover:bg-gray-100 transition z-10"
          >
            <X size={16} />
          </button>
        )}

        {approval ? (
          <CertificateScreen
            approval={approval}
            projectName={projectName}
            videoLabel={videoLabel}
            onClose={onClose}
          />
        ) : (
          <div className="p-6 space-y-4">
            {/* Header */}
            <div className="flex items-center gap-3 pr-8">
              <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center shrink-0">
                <ShieldCheck size={20} className="text-green-600" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-gray-900">Aprovar vídeo</h2>
                <p className="text-xs text-gray-500">{projectName} · {videoLabel}</p>
              </div>
            </div>

            {/* Aviso legal */}
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-800 leading-relaxed">
              Esta aprovação é <strong>juridicamente vinculante</strong>. Ao confirmar, você autoriza
              a veiculação do vídeo e um comprovante com seu IP, dispositivo e horário será gerado.
            </div>

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Seu nome completo</label>
                <input
                  type="text"
                  placeholder="João Silva"
                  autoFocus
                  className={`w-full rounded-lg border px-3 py-2.5 text-sm outline-none transition
                    focus:ring-2 focus:ring-green-500 focus:border-green-500
                    ${errors.approverName ? "border-red-400" : "border-gray-300"}`}
                  {...register("approverName")}
                />
                {errors.approverName && (
                  <p className="mt-1 text-xs text-red-500">{errors.approverName.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Seu e-mail</label>
                <input
                  type="email"
                  placeholder="joao@empresa.com"
                  className={`w-full rounded-lg border px-3 py-2.5 text-sm outline-none transition
                    focus:ring-2 focus:ring-green-500 focus:border-green-500
                    ${errors.approverEmail ? "border-red-400" : "border-gray-300"}`}
                  {...register("approverEmail")}
                />
                {errors.approverEmail && (
                  <p className="mt-1 text-xs text-red-500">{errors.approverEmail.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Cargo <span className="text-gray-400 font-normal">(opcional)</span>
                </label>
                <input
                  type="text"
                  placeholder="Gerente de Marketing"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none transition
                    focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  {...register("approverRole")}
                />
              </div>

              {/* Checkbox de consentimento */}
              <label className={`flex items-start gap-3 rounded-xl border p-4 cursor-pointer transition
                ${errors.consentGiven
                  ? "border-red-300 bg-red-50"
                  : "border-gray-200 hover:border-green-300 hover:bg-green-50"
                }`}
              >
                <input
                  type="checkbox"
                  className="mt-0.5 accent-green-600 w-4 h-4 shrink-0"
                  {...register("consentGiven")}
                />
                <p className="text-xs text-gray-600 leading-relaxed">
                  Declaro que assisti ao vídeo <strong className="text-gray-800">{videoLabel}</strong>{" "}
                  na íntegra e aprovo seu conteúdo para veiculação. Estou ciente de que esta ação
                  registra meu endereço IP, dispositivo e horário como prova de aprovação.
                </p>
              </label>
              {errors.consentGiven && (
                <p className="text-xs text-red-500">{errors.consentGiven.message}</p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white
                  font-semibold py-3 rounded-xl text-sm transition flex items-center justify-center gap-2"
              >
                {isSubmitting
                  ? <><Loader2 size={16} className="animate-spin" />Registrando aprovação…</>
                  : <><CheckCircle2 size={16} />Confirmar aprovação</>
                }
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  )
}
