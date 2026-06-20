"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { MessageSquare, CheckCircle2, Clock, RotateCcw } from "lucide-react"
import { commentsApi } from "@/lib/api/client"
import { CommentStatus } from "@aprovavideo/shared-types"
import type { Comment } from "@aprovavideo/shared-types"

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, "0")}`
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", {
    day:    "2-digit",
    month:  "short",
    hour:   "2-digit",
    minute: "2-digit",
  })
}

function CommentItem({
  comment,
  projectId,
  onSeek,
}: {
  comment:   Comment
  projectId: string
  onSeek?:   (seconds: number) => void
}) {
  const qc       = useQueryClient()
  const resolved = comment.status === CommentStatus.RESOLVED

  const { mutate: toggleResolve, isPending } = useMutation({
    mutationFn: () =>
      resolved
        ? commentsApi.unresolve(comment.id)
        : commentsApi.resolve(comment.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["project-comments", projectId] }),
  })

  return (
    <div className={`rounded-xl border p-4 space-y-2 transition
      ${resolved ? "border-gray-100 bg-gray-50 opacity-60" : "border-gray-200 bg-white"}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
            <span className="text-xs font-semibold text-blue-700">
              {comment.authorName.charAt(0).toUpperCase()}
            </span>
          </div>
          <div className="min-w-0">
            <span className="text-sm font-medium text-gray-900 truncate block">
              {comment.authorName}
            </span>
            <span className="text-xs text-gray-400">{formatDate(comment.createdAt)}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Timestamp clicável */}
          <button
            onClick={() => onSeek?.(comment.timestampSeconds)}
            className="flex items-center gap-1 text-xs font-mono bg-blue-50 text-blue-700
              px-2 py-0.5 rounded-md hover:bg-blue-100 transition"
          >
            <Clock size={11} />
            {formatTime(comment.timestampSeconds)}
          </button>

          {/* Toggle resolve */}
          <button
            onClick={() => toggleResolve()}
            disabled={isPending}
            title={resolved ? "Reabrir" : "Marcar como resolvido"}
            className={`p-1 rounded-md transition ${
              resolved
                ? "text-gray-400 hover:text-gray-600"
                : "text-gray-300 hover:text-green-600"
            }`}
          >
            {resolved ? <RotateCcw size={14} /> : <CheckCircle2 size={14} />}
          </button>
        </div>
      </div>

      <p className="text-sm text-gray-700 leading-relaxed pl-9">{comment.content}</p>

      {/* Replies */}
      {comment.replies?.length > 0 && (
        <div className="pl-9 space-y-2 border-l-2 border-gray-100 ml-3.5">
          {comment.replies.map((reply) => (
            <div key={reply.id} className="pt-2">
              <div className="flex items-center gap-2 mb-1">
                <div className="w-5 h-5 rounded-full bg-gray-200 flex items-center justify-center">
                  <span className="text-xs font-semibold text-gray-600">
                    {reply.authorName.charAt(0).toUpperCase()}
                  </span>
                </div>
                <span className="text-xs font-medium text-gray-700">{reply.authorName}</span>
                <span className="text-xs text-gray-400">{formatDate(reply.createdAt)}</span>
              </div>
              <p className="text-xs text-gray-600 pl-7">{reply.content}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

interface Props {
  comments:  Comment[]
  projectId: string
  onSeek?:   (seconds: number) => void
}

export function CommentList({ comments, projectId, onSeek }: Props) {
  const open     = comments.filter((c) => c.status === CommentStatus.OPEN)
  const resolved = comments.filter((c) => c.status === CommentStatus.RESOLVED)

  if (!comments.length) {
    return (
      <div className="flex flex-col items-center py-10 text-center text-gray-400">
        <MessageSquare size={28} className="mb-2 opacity-40" />
        <p className="text-sm">Nenhum comentário ainda</p>
        <p className="text-xs mt-1">Os comentários do cliente aparecerão aqui</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {open.length > 0 && (
        <div className="space-y-2">
          {open.map((c) => (
            <CommentItem key={c.id} comment={c} projectId={projectId} onSeek={onSeek} />
          ))}
        </div>
      )}

      {resolved.length > 0 && (
        <details className="group">
          <summary className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer
            select-none hover:text-gray-600 transition list-none py-1">
            <CheckCircle2 size={13} />
            {resolved.length} resolvido{resolved.length > 1 ? "s" : ""}
            <span className="ml-1 group-open:rotate-180 transition-transform">▾</span>
          </summary>
          <div className="mt-2 space-y-2">
            {resolved.map((c) => (
              <CommentItem key={c.id} comment={c} projectId={projectId} onSeek={onSeek} />
            ))}
          </div>
        </details>
      )}
    </div>
  )
}
