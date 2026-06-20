"use client"

import { useState } from "react"
import { useParams, useRouter } from "next/navigation"
import Link from "next/link"
import { toast } from "sonner"
import {
  ArrowLeft, Copy, RefreshCw, Archive, ExternalLink,
  Clock, CheckCircle2, MessageSquare, Film, Loader2,
  AlertTriangle,
} from "lucide-react"
import { Header } from "@/components/layout/Header"
import { UploadZone } from "@/components/upload/UploadZone"
import { CommentList } from "@/components/comments/CommentList"
import {
  useProject,
  useProjectVersions,
  useProjectComments,
  useRegenerateLink,
  useArchiveProject,
} from "@/hooks/useProject"
import { ProjectStatus, VideoStatus } from "@aprovavideo/shared-types"

// ─── Status badge ─────────────────────────────────────────────
const statusConfig = {
  [ProjectStatus.EDITING]:   { label: "Editando",   className: "bg-gray-100 text-gray-600" },
  [ProjectStatus.REVIEWING]: { label: "Em revisão", className: "bg-blue-100 text-blue-700" },
  [ProjectStatus.APPROVED]:  { label: "Aprovado",   className: "bg-green-100 text-green-700" },
  [ProjectStatus.LATE]:      { label: "Atrasado",   className: "bg-red-100 text-red-700" },
  [ProjectStatus.ARCHIVED]:  { label: "Arquivado",  className: "bg-gray-100 text-gray-400" },
}

function formatDate(iso?: string) {
  if (!iso) return "—"
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" })
}

function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse bg-gray-100 rounded-lg ${className}`} />
}

// ─── Page ─────────────────────────────────────────────────────
export default function ProjetoDetalhe() {
  const { id } = useParams<{ id: string }>()
  const router  = useRouter()
  const [confirmArchive, setConfirmArchive] = useState(false)

  const { data: project,  isLoading: loadingProject  } = useProject(id)
  const { data: versions, isLoading: loadingVersions } = useProjectVersions(id)
  const { data: comments, isLoading: loadingComments } = useProjectComments(id)

  const { mutate: regenerate, isPending: regenerating } = useRegenerateLink(id)
  const { mutate: archive,    isPending: archiving    } = useArchiveProject(id)

  function copyLink() {
    if (!project) return
    const url = `${process.env.NEXT_PUBLIC_APP_URL}/revisao/${project.reviewLinkToken}`
    navigator.clipboard.writeText(url)
    toast.success("Link copiado!")
  }

  function handleArchive() {
    archive(undefined, {
      onSuccess: () => router.push("/dashboard"),
    })
  }

  if (loadingProject) {
    return (
      <>
        <Header title="Carregando projeto…" />
        <div className="p-8 space-y-4 max-w-5xl">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-40" />
          <Skeleton className="h-60" />
        </div>
      </>
    )
  }

  if (!project) {
    return (
      <>
        <Header title="Projeto não encontrado" />
        <div className="flex flex-col items-center justify-center flex-1 gap-4">
          <AlertTriangle size={40} className="text-gray-300" />
          <p className="text-gray-500">Este projeto não existe ou você não tem acesso.</p>
          <Link href="/dashboard" className="text-blue-600 text-sm hover:underline">
            Voltar ao dashboard
          </Link>
        </div>
      </>
    )
  }

  const cfg         = statusConfig[project.status]
  const reviewUrl   = `${process.env.NEXT_PUBLIC_APP_URL}/revisao/${project.reviewLinkToken}`
  const currentVer  = versions?.find((v) => v.isCurrent)
  const revPercent  = Math.round((project.revisionsUsed / project.maxRevisions) * 100)
  const isApproved  = project.status === ProjectStatus.APPROVED
  const isArchived  = project.status === ProjectStatus.ARCHIVED

  return (
    <>
      <Header
        title={project.name}
        subtitle={`Cliente: ${project.clientName} · ${project.clientEmail}`}
        action={
          <Link
            href="/dashboard"
            className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 transition"
          >
            <ArrowLeft size={16} />
            Dashboard
          </Link>
        }
      />

      <div className="flex-1 p-8">
        <div className="max-w-5xl space-y-6">

          {/* ── Info bar ── */}
          <div className="flex flex-wrap items-center gap-3">
            <span className={`text-xs font-medium px-3 py-1 rounded-full ${cfg.className}`}>
              {cfg.label}
            </span>

            {project.deadline && (
              <span className="flex items-center gap-1.5 text-xs text-gray-500">
                <Clock size={13} />
                Prazo: {formatDate(project.deadline)}
              </span>
            )}

            {/* Revision meter */}
            <div className="flex items-center gap-2 ml-auto">
              <span className="text-xs text-gray-500">
                Revisões: {project.revisionsUsed}/{project.maxRevisions}
              </span>
              <div className="w-24 h-1.5 rounded-full bg-gray-100 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    revPercent >= 100 ? "bg-red-500" : revPercent >= 70 ? "bg-yellow-400" : "bg-blue-500"
                  }`}
                  style={{ width: `${Math.min(revPercent, 100)}%` }}
                />
              </div>
            </div>
          </div>

          {/* ── Link de revisão ── */}
          <div className="bg-white rounded-xl border border-gray-100 p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-gray-900">Link de revisão</h2>
              <div className="flex items-center gap-2">
                <a
                  href={reviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-700 transition"
                >
                  <ExternalLink size={13} />
                  Abrir
                </a>
                <button
                  onClick={() => regenerate()}
                  disabled={regenerating}
                  className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-700 transition"
                >
                  {regenerating
                    ? <Loader2 size={13} className="animate-spin" />
                    : <RefreshCw size={13} />
                  }
                  Regenerar
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex-1 min-w-0 bg-gray-50 border border-gray-200 rounded-lg
                px-3 py-2.5 text-sm text-gray-600 truncate font-mono">
                {reviewUrl}
              </div>
              <button
                onClick={copyLink}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white
                  text-sm font-medium px-4 py-2.5 rounded-lg transition shrink-0"
              >
                <Copy size={14} />
                Copiar
              </button>
            </div>

            {project.linkPassword && (
              <p className="mt-2 text-xs text-gray-400 flex items-center gap-1">
                🔒 Link protegido por senha
              </p>
            )}
          </div>

          {/* ── Grid: upload + comments ── */}
          <div className="grid lg:grid-cols-2 gap-6">

            {/* Upload / versões */}
            <div className="bg-white rounded-xl border border-gray-100 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                  <Film size={15} className="text-gray-400" />
                  Vídeo
                </h2>
                {versions && versions.length > 0 && (
                  <span className="text-xs text-gray-400">{versions.length} versão(ões)</span>
                )}
              </div>

              {!isApproved && !isArchived && <UploadZone projectId={id} />}

              {/* Lista de versões */}
              {loadingVersions ? (
                <div className="space-y-2">
                  <Skeleton className="h-12" />
                  <Skeleton className="h-12" />
                </div>
              ) : versions && versions.length > 0 ? (
                <div className="space-y-2">
                  {[...versions].reverse().map((ver) => (
                    <div
                      key={ver.id}
                      className={`flex items-center gap-3 rounded-lg border px-3 py-2.5
                        ${ver.isCurrent ? "border-blue-200 bg-blue-50" : "border-gray-100"}`}
                    >
                      <Film size={14} className={ver.isCurrent ? "text-blue-600" : "text-gray-400"} />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-gray-900 truncate">
                          {ver.label} · {ver.originalFilename}
                        </p>
                        <p className="text-xs text-gray-400">
                          {ver.status === VideoStatus.PROCESSING && "Processando…"}
                          {ver.status === VideoStatus.READY && ver.durationSeconds
                            ? `${Math.floor(ver.durationSeconds / 60)}m${(ver.durationSeconds % 60).toString().padStart(2, "0")}s`
                            : ""}
                          {ver.status === VideoStatus.FAILED && "Falha no processamento"}
                          {ver.status === VideoStatus.PENDING && "Aguardando…"}
                        </p>
                      </div>
                      {ver.status === VideoStatus.PROCESSING && (
                        <Loader2 size={14} className="animate-spin text-yellow-500 shrink-0" />
                      )}
                      {ver.status === VideoStatus.READY && ver.isCurrent && (
                        <CheckCircle2 size={14} className="text-blue-600 shrink-0" />
                      )}
                    </div>
                  ))}
                </div>
              ) : null}

              {isApproved && (
                <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50
                  border border-green-200 rounded-lg px-4 py-3">
                  <CheckCircle2 size={16} />
                  Projeto aprovado — upload desabilitado
                </div>
              )}
            </div>

            {/* Comentários */}
            <div className="bg-white rounded-xl border border-gray-100 p-5 space-y-4">
              <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                <MessageSquare size={15} className="text-gray-400" />
                Comentários
                {(comments?.filter((c) => c.status === "open").length ?? 0) > 0 && (
                  <span className="bg-blue-600 text-white text-xs font-medium px-1.5 py-0.5 rounded-full">
                    {comments!.filter((c) => c.status === "open").length}
                  </span>
                )}
              </h2>

              {loadingComments ? (
                <div className="space-y-2">
                  <Skeleton className="h-20" />
                  <Skeleton className="h-16" />
                </div>
              ) : (
                <CommentList
                  comments={comments ?? []}
                  projectId={id}
                />
              )}
            </div>
          </div>

          {/* ── Danger zone ── */}
          {!isArchived && (
            <div className="bg-white rounded-xl border border-gray-100 p-5">
              <h2 className="text-sm font-semibold text-gray-900 mb-4">Zona de perigo</h2>
              {!confirmArchive ? (
                <button
                  onClick={() => setConfirmArchive(true)}
                  className="flex items-center gap-2 text-sm text-red-500 hover:text-red-700
                    border border-red-200 hover:border-red-300 px-4 py-2 rounded-lg transition"
                >
                  <Archive size={15} />
                  Arquivar projeto
                </button>
              ) : (
                <div className="flex items-center gap-3">
                  <p className="text-sm text-gray-600">Tem certeza? Esta ação não pode ser desfeita.</p>
                  <button
                    onClick={handleArchive}
                    disabled={archiving}
                    className="flex items-center gap-2 text-sm bg-red-500 hover:bg-red-600
                      text-white px-4 py-2 rounded-lg transition disabled:opacity-60"
                  >
                    {archiving && <Loader2 size={14} className="animate-spin" />}
                    Confirmar
                  </button>
                  <button
                    onClick={() => setConfirmArchive(false)}
                    className="text-sm text-gray-500 hover:text-gray-700"
                  >
                    Cancelar
                  </button>
                </div>
              )}
            </div>
          )}

        </div>
      </div>
    </>
  )
}
