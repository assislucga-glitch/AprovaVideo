"use client"

import { useQuery } from "@tanstack/react-query"
import Link from "next/link"
import {
  FolderOpen, CheckCircle2, AlertCircle, MessageSquare,
  HardDrive, Plus, Loader2, TrendingUp,
} from "lucide-react"
import { Header } from "@/components/layout/Header"
import { ProjectCard } from "@/components/project/ProjectCard"
import { projectsApi } from "@/lib/api/client"
import { useAuthStore } from "@/store/authStore"
import { PLAN_LIMITS } from "@aprovavideo/shared-types"
import type { DashboardStats, Project } from "@aprovavideo/shared-types"

// ─── Stat card ────────────────────────────────────────────────
function StatCard({
  icon: Icon,
  label,
  value,
  color,
  sub,
}: {
  icon: React.ElementType
  label: string
  value: number | string
  color: string
  sub?: string
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 p-5">
      <div className="flex items-center gap-3 mb-3">
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${color}`}>
          <Icon size={18} />
        </div>
        <span className="text-sm text-gray-500">{label}</span>
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
    </div>
  )
}

// ─── Storage bar ──────────────────────────────────────────────
function StorageBar({ used, total, percent }: { used: number; total: number; percent: number }) {
  function fmt(bytes: number) {
    if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`
    return `${(bytes / 1024 ** 2).toFixed(0)} MB`
  }
  const color = percent > 90 ? "bg-red-500" : percent > 70 ? "bg-yellow-400" : "bg-blue-500"

  return (
    <div className="bg-white rounded-xl border border-gray-100 p-5">
      <div className="flex items-center gap-3 mb-3">
        <div className="w-9 h-9 rounded-lg flex items-center justify-center bg-purple-100 text-purple-600">
          <HardDrive size={18} />
        </div>
        <span className="text-sm text-gray-500">Armazenamento</span>
      </div>
      <p className="text-2xl font-bold text-gray-900">{fmt(used)}</p>
      <p className="text-xs text-gray-400 mt-1">de {fmt(total)} usados</p>
      <div className="mt-3 h-1.5 rounded-full bg-gray-100 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${color}`}
          style={{ width: `${Math.min(percent, 100)}%` }}
        />
      </div>
    </div>
  )
}

// ─── Skeleton ─────────────────────────────────────────────────
function Skeleton({ className }: { className?: string }) {
  return <div className={`animate-pulse bg-gray-100 rounded-lg ${className}`} />
}

// ─── Page ─────────────────────────────────────────────────────
export default function DashboardPage() {
  const user = useAuthStore((s) => s.user)
  const firstName = user?.name?.split(" ")[0] ?? ""

  const { data: statsData, isLoading: loadingStats } = useQuery<DashboardStats>({
    queryKey: ["dashboard-stats"],
    queryFn:  async () => {
      const res = await projectsApi.stats()
      return res.data.data
    },
  })

  const { data: projectsData, isLoading: loadingProjects } = useQuery<Project[]>({
    queryKey: ["projects", "recent"],
    queryFn:  async () => {
      const res = await projectsApi.list({ limit: 6 })
      return res.data.data
    },
  })

  const planLimits = user ? PLAN_LIMITS[user.plan] : null

  return (
    <>
      <Header
        title={`Olá, ${firstName} 👋`}
        subtitle="Aqui está o resumo dos seus projetos"
        action={
          <Link
            href="/projetos/novo"
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white
              text-sm font-medium px-4 py-2 rounded-lg transition"
          >
            <Plus size={16} />
            Novo projeto
          </Link>
        }
      />

      <div className="flex-1 p-8 space-y-8">
        {/* ── Stats grid ── */}
        <section>
          {loadingStats ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-32" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                icon={FolderOpen}
                label="Em revisão"
                value={statsData?.projectsInReview ?? 0}
                color="bg-blue-100 text-blue-600"
                sub="aguardando feedback"
              />
              <StatCard
                icon={CheckCircle2}
                label="Aprovados"
                value={statsData?.approvedThisMonth ?? 0}
                color="bg-green-100 text-green-600"
                sub="este mês"
              />
              <StatCard
                icon={AlertCircle}
                label="Atrasados"
                value={statsData?.lateProjects ?? 0}
                color="bg-red-100 text-red-600"
                sub="precisam de atenção"
              />
              <StorageBar
                used={user?.storageUsedBytes ?? 0}
                total={planLimits?.maxStorageBytes ?? 1}
                percent={statsData?.storagePercent ?? 0}
              />
            </div>
          )}
        </section>

        {/* ── Open comments banner ── */}
        {!loadingStats && (statsData?.openComments ?? 0) > 0 && (
          <div className="flex items-center gap-3 bg-yellow-50 border border-yellow-200 rounded-xl px-5 py-3">
            <MessageSquare size={18} className="text-yellow-600 shrink-0" />
            <p className="text-sm text-yellow-800">
              Você tem{" "}
              <span className="font-semibold">{statsData!.openComments} comentários abertos</span>{" "}
              aguardando resposta.
            </p>
            <Link
              href="/projetos"
              className="ml-auto text-xs font-medium text-yellow-700 hover:underline shrink-0"
            >
              Ver projetos
            </Link>
          </div>
        )}

        {/* ── Recent projects ── */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-gray-900">Projetos recentes</h2>
            <Link
              href="/projetos"
              className="flex items-center gap-1 text-sm text-blue-600 hover:underline"
            >
              <TrendingUp size={14} />
              Ver todos
            </Link>
          </div>

          {loadingProjects ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-28" />
              ))}
            </div>
          ) : !projectsData?.length ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-14 h-14 rounded-full bg-blue-50 flex items-center justify-center mb-4">
                <FolderOpen size={24} className="text-blue-400" />
              </div>
              <h3 className="text-sm font-medium text-gray-900 mb-1">Nenhum projeto ainda</h3>
              <p className="text-sm text-gray-500 mb-5 max-w-xs">
                Crie seu primeiro projeto e envie o link para o cliente revisar
              </p>
              <Link
                href="/projetos/novo"
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white
                  text-sm font-medium px-4 py-2.5 rounded-lg transition"
              >
                <Plus size={16} />
                Criar primeiro projeto
              </Link>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {projectsData.map((p) => (
                <ProjectCard key={p.id} project={p} />
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  )
}
