"use client"

import { useParams } from "next/navigation"
import { useQuery } from "@tanstack/react-query"
import {
  ShieldCheck, CheckCircle2, AlertTriangle,
  Loader2, Download, ExternalLink,
} from "lucide-react"
import { approvalsApi } from "@/lib/api/client"
import type { Approval } from "@aprovavideo/shared-types"

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit", month: "long", year: "numeric",
    hour: "2-digit", minute: "2-digit", timeZoneName: "short",
  })
}

function Row({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex flex-col sm:flex-row sm:justify-between gap-1 py-3 border-b border-gray-100 last:border-0">
      <span className="text-sm text-gray-500">{label}</span>
      <span className={`text-sm text-gray-900 sm:text-right ${mono ? "font-mono text-xs break-all" : "font-medium"}`}>
        {value}
      </span>
    </div>
  )
}

export default function ComprovantePage() {
  const { code } = useParams<{ code: string }>()

  const { data, isLoading, error } = useQuery<Approval>({
    queryKey: ["certificate", code],
    queryFn:  async () => {
      const res = await approvalsApi.verify(code)
      return res.data.data
    },
    retry: false,
  })

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 size={28} className="animate-spin text-blue-600" />
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-10 max-w-md w-full text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center mx-auto">
            <AlertTriangle size={24} className="text-red-500" />
          </div>
          <h1 className="text-lg font-semibold text-gray-900">Comprovante não encontrado</h1>
          <p className="text-sm text-gray-500">
            O código <span className="font-mono font-semibold text-gray-700">{code}</span> não
            corresponde a nenhuma aprovação registrada. Verifique se digitou corretamente.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4 py-12">
      {/* Marca */}
      <div className="mb-8 text-center">
        <span className="text-xl font-bold text-blue-600">AprovaVídeo</span>
        <p className="text-sm text-gray-400 mt-1">Verificação de comprovante</p>
      </div>

      <div className="w-full max-w-lg space-y-4">
        {/* Selo de validade */}
        <div className="bg-green-600 rounded-2xl px-6 py-5 flex items-center gap-4 shadow-lg">
          <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center shrink-0">
            <ShieldCheck size={26} className="text-white" />
          </div>
          <div>
            <p className="text-white font-semibold text-lg">Aprovação verificada</p>
            <p className="text-green-100 text-sm">
              Este comprovante é autêntico e foi emitido pela plataforma AprovaVídeo.
            </p>
          </div>
          <CheckCircle2 size={24} className="text-white/70 ml-auto shrink-0" />
        </div>

        {/* Detalhes */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          {/* Header do card */}
          <div className="px-6 py-4 border-b border-gray-100 bg-gray-50">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-400 uppercase tracking-wide font-medium">Código</p>
                <p className="font-mono text-xl font-bold text-gray-900 tracking-widest mt-0.5">
                  {data.certificateCode}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-gray-400 uppercase tracking-wide font-medium">Aprovado em</p>
                <p className="text-sm font-medium text-gray-700 mt-0.5">
                  {new Date(data.approvedAt).toLocaleDateString("pt-BR", {
                    day: "2-digit", month: "short", year: "numeric",
                  })}
                </p>
              </div>
            </div>
          </div>

          {/* Linhas de dados */}
          <div className="px-6 divide-y divide-gray-100">
            <Row label="Aprovado por"  value={data.approverName} />
            {data.approverRole && <Row label="Cargo"       value={data.approverRole} />}
            <Row label="E-mail"        value={data.approverEmail} />
            <Row label="Data e hora"   value={formatDate(data.approvedAt)} />
            <Row label="Endereço IP"   value={data.ipAddress}  mono />
            <Row label="Hash do vídeo" value={data.videoHash}  mono />
            <Row label="Dispositivo"   value={data.deviceInfo} />
          </div>
        </div>

        {/* Explicação do hash */}
        <div className="bg-blue-50 border border-blue-100 rounded-xl px-5 py-4 text-sm text-blue-800 leading-relaxed">
          <p className="font-semibold mb-1">O que é o hash do vídeo?</p>
          O hash SHA-256 é uma "impressão digital" única do arquivo de vídeo aprovado.
          Se qualquer byte do vídeo for alterado após a aprovação, o hash muda —
          comprovando que o conteúdo aprovado é exatamente o original.
        </div>

        {/* Ações */}
        <div className="flex gap-3">
          {data.certificateUrl && (
            <a
              href={data.certificateUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700
                text-white text-sm font-medium py-3 rounded-xl transition"
            >
              <Download size={15} />
              Baixar PDF
            </a>
          )}
          <a
            href={`https://emn178.github.io/online-tools/sha256_checksum.html`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 flex items-center justify-center gap-2 border border-gray-300
              text-gray-700 text-sm font-medium py-3 rounded-xl hover:bg-gray-50 transition"
          >
            <ExternalLink size={15} />
            Verificar hash
          </a>
        </div>

        <p className="text-center text-xs text-gray-400 pb-4">
          Este comprovante pode ser apresentado como prova de aprovação em disputas contratuais.
        </p>
      </div>
    </div>
  )
}
