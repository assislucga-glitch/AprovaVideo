"use client"

import { useState, useCallback, useRef } from "react"
import { useParams } from "next/navigation"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import {
  MessageSquare, CheckCircle2, Clock, ChevronDown,
  ShieldCheck, AlertTriangle, Loader2, Send,
} from "lucide-react"
import { VideoPlayer } from "@/components/player/VideoPlayer"
import { ApprovalModal } from "@/components/approval/ApprovalModal"
import { reviewApi } from "@/lib/api/client"
import { ProjectStatus, CommentStatus } from "@aprovavideo/shared-types"
import type { ReviewPageData, Comment } from "@aprovavideo/shared-types"

// ─── Helpers ─────────────────────────────────────────────────
function formatTime(s: number) {
  const m = Math.floor(s / 60)
  return `${m}:${Math.floor(s % 60).toString().padStart(2, "0")}`
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  })
}

// ─── Password gate ────────────────────────────────────────────
function PasswordGate({ onUnlock }: { onUnlock: (pw: string) => void }) {
  const [pw, setPw] = useState("")
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 w-full max-w-sm text-center">
        <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center mx-auto mb-4">
          <ShieldCheck size={22} className="text-blue-600" />
        </div>
        <h1 className="text-lg font-semibold text-gray-900 mb-1">Link protegido</h1>
        <p className="text-sm text-gray-500 mb-6">Digite a senha para acessar o vídeo</p>
        <input
          type="password"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && pw && onUnlock(pw)}
          placeholder="Senha"
          className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm outline-none
            focus:ring-2 focus:ring-blue-500 focus:border-blue-500 mb-3"
          autoFocus
        />
        <button
          onClick={() => pw && onUnlock(pw)}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5 rounded-lg text-sm transition"
        >
          Acessar
        </button>
      </div>
    </div>
  )
}

// ─── Comment form ─────────────────────────────────────────────
function CommentForm({
  currentTime,
  onSubmit,
}: {
  currentTime: number
  onSubmit: (name: string, email: string, content: string, ts: number) => Promise<void>
}) {
  const [open,    setOpen]    = useState(false)
  const [name,    setName]    = useState("")
  const [email,   setEmail]   = useState("")
  const [content, setContent] = useState("")
  const [ts,      setTs]      = useState(0)
  const [loading, setLoading] = useState(false)

  function openForm() {
    setTs(Math.floor(currentTime))
    setOpen(true)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name || !email || !content) return
    setLoading(true)
    try {
      await onSubmit(name, email, content, ts)
      setContent("")
      setOpen(false)
      toast.success("Comentário enviado!")
    } catch {
      toast.error("Erro ao enviar comentário")
    } finally {
      setLoading(false)
    }
  }

  if (!open) {
    return (
      <button
        onClick={openForm}
        className="w-full flex items-center gap-2 border-2 border-dashed border-gray-200
          rounded-xl px-4 py-3 text-sm text-gray-400 hover:border-blue-300 hover:text-blue-600
          hover:bg-blue-50 transition"
      >
        <MessageSquare size={16} />
        Comentar no tempo {formatTime(currentTime)}
      </button>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-blue-200 p-4 space-y-3">
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs font-medium text-blue-700 flex items-center gap-1">
          <Clock size={12} />
          Comentário em {formatTime(ts)}
        </span>
        <button type="button" onClick={() => setOpen(false)} className="text-xs text-gray-400 hover:text-gray-600">
          Cancelar
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Seu nome *"
          required
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none
            focus:ring-2 focus:ring-blue-400 focus:border-blue-400"
        />
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Seu e-mail *"
          required
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none
            focus:ring-2 focus:ring-blue-400 focus:border-blue-400"
        />
      </div>

      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Descreva o ajuste ou comentário…"
        required
        rows={3}
        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none resize-none
          focus:ring-2 focus:ring-blue-400 focus:border-blue-400"
      />

      <button
        type="submit"
        disabled={loading || !name || !email || !content}
        className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50
          text-white text-sm font-medium px-4 py-2 rounded-lg transition"
      >
        {loading ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
        {loading ? "Enviando…" : "Enviar comentário"}
      </button>
    </form>
  )
}

// ─── Page ─────────────────────────────────────────────────────
export default function RevisaoPage() {
  const { token } = useParams<{ token: string }>()
  const qc        = useQueryClient()

  const [password,     setPassword]     = useState<string | undefined>()
  const [needPassword, setNeedPassword] = useState(false)
  const [currentTime,  setCurrentTime]  = useState(0)
  const [seekTo,       setSeekTo]       = useState<number | null>(null)
  const [showApproval, setShowApproval] = useState(false)
  const [showVersions, setShowVersions] = useState(false)
  const seekClearRef = useRef<ReturnType<typeof setTimeout>>()

  const { data, isLoading, error, refetch } = useQuery<ReviewPageData>({
    queryKey: ["review", token, password],
    queryFn:  async () => {
      const res = await reviewApi.getPageData(token, password)
      return res.data.data
    },
    retry: false,
    onError: (err: unknown) => {
      const status = (err as { response?: { status?: number } })?.response?.status
      if (status === 401) setNeedPassword(true)
    },
  } as Parameters<typeof useQuery>[0])

  // ── Comentar ──────────────────────────────────────────────
  const { mutateAsync: sendComment } = useMutation({
    mutationFn: (vars: { name: string; email: string; content: string; ts: number }) =>
      reviewApi.createComment(token, {
        versionId:        data!.currentVersion.id,
        authorName:       vars.name,
        authorEmail:      vars.email,
        timestampSeconds: vars.ts,
        content:          vars.content,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["review", token] }),
  })

  // ── Aprovar ───────────────────────────────────────────────
  const { mutateAsync: approve } = useMutation({
    mutationFn: async (vars: { name: string; email: string; role?: string }) => {
      const res = await reviewApi.approve(token, {
        versionId:     data!.currentVersion.id,
        approverName:  vars.name,
        approverEmail: vars.email,
        approverRole:  vars.role,
        consentGiven:  true,
      })
      return res.data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["review", token] })
      refetch()
    },
  })

  function handleSeek(seconds: number) {
    setSeekTo(seconds)
    clearTimeout(seekClearRef.current)
    seekClearRef.current = setTimeout(() => setSeekTo(null), 300)
  }

  // ── Guards ─────────────────────────────────────────────────
  if (needPassword && !password) {
    return <PasswordGate onUnlock={(pw) => { setPassword(pw); setNeedPassword(false) }} />
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 size={28} className="text-blue-600 animate-spin" />
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 gap-3 text-center px-4">
        <AlertTriangle size={36} className="text-gray-300" />
        <p className="text-gray-600 font-medium">Link inválido ou expirado</p>
        <p className="text-sm text-gray-400">Solicite um novo link ao editor do vídeo.</p>
      </div>
    )
  }

  const { project, currentVersion, versions, comments, approval, editorName } = data
  const isApproved = project.status === ProjectStatus.APPROVED
  const openCount  = comments.filter((c) => c.status === CommentStatus.OPEN).length

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      {/* ── Top bar ── */}
      <header className="bg-gray-900 border-b border-gray-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-sm font-bold text-blue-400">AprovaVídeo</span>
          <span className="text-gray-600">·</span>
          <span className="text-sm text-gray-300 font-medium truncate max-w-xs">
            {project.name}
          </span>
        </div>
        <div className="flex items-center gap-3">
          {project.deadline && (
            <span className="hidden sm:flex items-center gap-1.5 text-xs text-gray-400">
              <Clock size={12} />
              Prazo: {new Date(project.deadline).toLocaleDateString("pt-BR")}
            </span>
          )}
          {isApproved ? (
            <span className="flex items-center gap-1.5 text-xs font-medium bg-green-900 text-green-400
              px-3 py-1.5 rounded-full">
              <CheckCircle2 size={13} />
              Aprovado
            </span>
          ) : (
            <button
              onClick={() => setShowApproval(true)}
              className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white
                text-xs font-semibold px-4 py-2 rounded-lg transition"
            >
              <CheckCircle2 size={14} />
              Aprovar vídeo
            </button>
          )}
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 py-6 space-y-4">

        {/* ── Player ── */}
        {currentVersion.hlsUrl ? (
          <VideoPlayer
            src={currentVersion.hlsUrl}
            onTimeUpdate={setCurrentTime}
            seekTo={seekTo}
          />
        ) : (
          <div className="w-full aspect-video bg-gray-900 rounded-xl flex items-center justify-center">
            <div className="text-center text-gray-500">
              <Loader2 size={28} className="animate-spin mx-auto mb-2" />
              <p className="text-sm">Vídeo sendo processado…</p>
            </div>
          </div>
        )}

        {/* ── Meta: versão + revisões ── */}
        <div className="flex items-center justify-between text-xs text-gray-400 px-1">
          <div className="flex items-center gap-3">
            <span className="bg-gray-800 px-2 py-1 rounded font-mono">
              {currentVersion.label}
            </span>
            {versions.length > 1 && (
              <button
                onClick={() => setShowVersions((v) => !v)}
                className="flex items-center gap-1 hover:text-gray-200 transition"
              >
                {versions.length} versões
                <ChevronDown size={13} className={`transition-transform ${showVersions ? "rotate-180" : ""}`} />
              </button>
            )}
          </div>
          <span>por {editorName}</span>
        </div>

        {/* ── Version list ── */}
        {showVersions && (
          <div className="bg-gray-900 rounded-xl border border-gray-800 p-3 space-y-1">
            {versions.map((v) => (
              <div
                key={v.id}
                className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm
                  ${v.isCurrent ? "bg-blue-900/50 text-blue-300" : "text-gray-400"}`}
              >
                <span className="font-mono">{v.label}</span>
                <span className="text-xs">
                  {new Date(v.uploadedAt).toLocaleDateString("pt-BR")}
                  {v.isCurrent && " · atual"}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* ── Approved banner ── */}
        {isApproved && approval && (
          <div className="bg-green-950 border border-green-800 rounded-xl px-5 py-4 flex items-start gap-3">
            <ShieldCheck size={20} className="text-green-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-green-300">Vídeo aprovado</p>
              <p className="text-xs text-green-500 mt-0.5">
                Por {approval.approverName} em {formatDate(approval.approvedAt)} ·
                Código: <span className="font-mono">{approval.certificateCode}</span>
              </p>
            </div>
          </div>
        )}

        {/* ── Revisão bar ── */}
        <div className="bg-gray-900 rounded-xl px-5 py-4 flex items-center gap-4 flex-wrap">
          <div className="flex-1 min-w-0">
            <p className="text-xs text-gray-400 mb-1">
              Rodadas de revisão: {project.revisionsUsed}/{project.maxRevisions}
            </p>
            <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  project.revisionsUsed >= project.maxRevisions ? "bg-red-500" : "bg-blue-500"
                }`}
                style={{ width: `${(project.revisionsUsed / project.maxRevisions) * 100}%` }}
              />
            </div>
          </div>
          {openCount > 0 && (
            <span className="flex items-center gap-1.5 text-xs text-yellow-400 bg-yellow-950 px-3 py-1.5 rounded-full">
              <MessageSquare size={12} />
              {openCount} comentário{openCount > 1 ? "s" : ""} aberto{openCount > 1 ? "s" : ""}
            </span>
          )}
        </div>

        {/* ── Comentários ── */}
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-gray-300 flex items-center gap-2">
            <MessageSquare size={15} className="text-gray-500" />
            Comentários ({comments.length})
          </h2>

          {!isApproved && (
            <CommentForm
              currentTime={currentTime}
              onSubmit={async (name, email, content, ts) => {
                await sendComment({ name, email, content, ts })
              }}
            />
          )}

          {comments.length === 0 ? (
            <p className="text-sm text-gray-600 py-4 text-center">
              Nenhum comentário ainda. Pause o vídeo e clique em "Comentar" para deixar um feedback.
            </p>
          ) : (
            <div className="space-y-2">
              {comments.map((c: Comment) => (
                <div
                  key={c.id}
                  className={`bg-gray-900 border rounded-xl p-4 space-y-2 transition
                    ${c.status === CommentStatus.RESOLVED
                      ? "border-gray-800 opacity-50"
                      : "border-gray-700"
                    }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-blue-900 flex items-center justify-center shrink-0">
                        <span className="text-xs font-semibold text-blue-400">
                          {c.authorName.charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <span className="text-xs font-medium text-gray-300">{c.authorName}</span>
                      <span className="text-xs text-gray-600">{formatDate(c.createdAt)}</span>
                    </div>
                    <button
                      onClick={() => handleSeek(c.timestampSeconds)}
                      className="flex items-center gap-1 text-xs font-mono bg-gray-800 text-blue-400
                        px-2 py-0.5 rounded hover:bg-gray-700 transition"
                    >
                      <Clock size={10} />
                      {formatTime(c.timestampSeconds)}
                    </button>
                  </div>
                  <p className="text-sm text-gray-300 pl-8 leading-relaxed">{c.content}</p>
                  {c.status === CommentStatus.RESOLVED && (
                    <p className="text-xs text-green-600 pl-8 flex items-center gap-1">
                      <CheckCircle2 size={11} /> Resolvido
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Footer ── */}
        <footer className="text-center py-6 text-xs text-gray-700">
          Powered by <span className="text-blue-500">AprovaVídeo</span> · Aprovação profissional de vídeos
        </footer>
      </div>

      {/* ── Modal ── */}
      {showApproval && (
        <ApprovalModal
          projectName={project.name}
          videoLabel={currentVersion.label}
          onClose={() => setShowApproval(false)}
          onApprove={async (name, email, role) => {
            const result = await approve({ name, email, role })
            return result
          }}
        />
      )}
    </div>
  )
}
