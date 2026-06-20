"use client"

import Link from "next/link"
import { MessageSquare, Clock, CheckCircle2, AlertCircle, RefreshCw } from "lucide-react"
import type { Project } from "@aprovavideo/shared-types"
import { ProjectStatus } from "@aprovavideo/shared-types"

const statusConfig: Record<
  ProjectStatus,
  { label: string; className: string; icon: React.ElementType }
> = {
  [ProjectStatus.EDITING]:   { label: "Editando",   className: "bg-gray-100 text-gray-600",   icon: RefreshCw },
  [ProjectStatus.REVIEWING]: { label: "Em revisão", className: "bg-blue-100 text-blue-700",   icon: Clock },
  [ProjectStatus.APPROVED]:  { label: "Aprovado",   className: "bg-green-100 text-green-700", icon: CheckCircle2 },
  [ProjectStatus.LATE]:      { label: "Atrasado",   className: "bg-red-100 text-red-700",     icon: AlertCircle },
  [ProjectStatus.ARCHIVED]:  { label: "Arquivado",  className: "bg-gray-100 text-gray-400",   icon: RefreshCw },
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })
}

interface Props {
  project: Project
}

export function ProjectCard({ project }: Props) {
  const cfg = statusConfig[project.status]
  const StatusIcon = cfg.icon

  return (
    <Link
      href={`/projetos/${project.id}`}
      className="bg-white rounded-xl border border-gray-100 p-5 flex flex-col gap-3
        hover:border-blue-200 hover:shadow-sm transition group"
    >
      {/* Top row */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-medium text-gray-900 truncate group-hover:text-blue-700 transition">
            {project.name}
          </h3>
          <p className="text-xs text-gray-500 mt-0.5 truncate">{project.clientName}</p>
        </div>
        <span className={`flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full shrink-0 ${cfg.className}`}>
          <StatusIcon size={11} />
          {cfg.label}
        </span>
      </div>

      {/* Footer row */}
      <div className="flex items-center justify-between text-xs text-gray-400">
        <div className="flex items-center gap-3">
          {project.openCommentsCount > 0 && (
            <span className="flex items-center gap-1">
              <MessageSquare size={12} />
              {project.openCommentsCount}
            </span>
          )}
          <span>v{project.versionsCount}</span>
        </div>

        <div className="flex items-center gap-3">
          {/* Revision bar */}
          <span className={`${project.revisionsUsed >= project.maxRevisions ? "text-red-500" : ""}`}>
            {project.revisionsUsed}/{project.maxRevisions} rev.
          </span>
          {project.deadline && (
            <span className="flex items-center gap-1">
              <Clock size={11} />
              {formatDate(project.deadline)}
            </span>
          )}
        </div>
      </div>
    </Link>
  )
}
