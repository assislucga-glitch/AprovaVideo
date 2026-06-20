"use client"

import { useState, useEffect } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import {
  User, Lock, CreditCard, Bell, Trash2,
  Loader2, Check, ChevronRight, HardDrive,
  ShieldCheck, AlertTriangle,
} from "lucide-react"
import { Header } from "@/components/layout/Header"
import { useAuthStore } from "@/store/authStore"
import { authApi, usersApi, subscriptionsApi, clearTokens } from "@/lib/api/client"
import { useRouter } from "next/navigation"
import { UserPlan, PLAN_LIMITS } from "@aprovavideo/shared-types"

// ─── Seção tabs ───────────────────────────────────────────────
const TABS = [
  { id: "perfil",          label: "Perfil",          icon: User },
  { id: "senha",           label: "Senha",           icon: Lock },
  { id: "plano",           label: "Plano & Uso",     icon: CreditCard },
  { id: "notificacoes",    label: "Notificações",    icon: Bell },
  { id: "conta",           label: "Conta",           icon: ShieldCheck },
] as const

type TabId = typeof TABS[number]["id"]

// ─── Schemas ──────────────────────────────────────────────────
const perfilSchema = z.object({
  name:  z.string().min(2, "Nome muito curto"),
  email: z.string().email("E-mail inválido"),
})

const senhaSchema = z.object({
  currentPassword: z.string().min(1, "Informe a senha atual"),
  newPassword:     z.string()
    .min(8, "Mínimo 8 caracteres")
    .regex(/[A-Z]/, "Precisa de uma maiúscula")
    .regex(/[0-9]/, "Precisa de um número"),
  confirmPassword: z.string(),
}).refine((d) => d.newPassword === d.confirmPassword, {
  message: "As senhas não coincidem",
  path: ["confirmPassword"],
})

type PerfilData = z.infer<typeof perfilSchema>
type SenhaData  = z.infer<typeof senhaSchema>

// ─── Helpers ──────────────────────────────────────────────────
function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="text-base font-semibold text-gray-900 mb-5">{children}</h2>
}

function FieldGroup({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1.5">{label}</label>
      {children}
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  )
}

function Input({ className = "", ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none
        transition focus:ring-2 focus:ring-blue-500 focus:border-blue-500
        disabled:bg-gray-50 disabled:text-gray-400 ${className}`}
      {...props}
    />
  )
}

function SaveButton({ loading }: { loading: boolean }) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60
        text-white text-sm font-medium px-5 py-2.5 rounded-lg transition"
    >
      {loading ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
      {loading ? "Salvando…" : "Salvar alterações"}
    </button>
  )
}

function formatBytes(bytes: number) {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(0)} MB`
  return `${Math.round(bytes / 1024)} KB`
}

// ─── Tab: Perfil ──────────────────────────────────────────────
function TabPerfil() {
  const { user, setUser } = useAuthStore()

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<PerfilData>({
    resolver: zodResolver(perfilSchema),
    defaultValues: { name: user?.name ?? "", email: user?.email ?? "" },
  })

  async function onSubmit(data: PerfilData) {
    try {
      const res = await usersApi.updateMe(data)
      setUser(res.data.data)
      toast.success("Perfil atualizado!")
    } catch {
      toast.error("Erro ao atualizar perfil")
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 max-w-lg">
      <SectionTitle>Informações pessoais</SectionTitle>

      {/* Avatar placeholder */}
      <div className="flex items-center gap-4">
        <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
          <span className="text-2xl font-bold text-blue-700">
            {user?.name?.charAt(0).toUpperCase()}
          </span>
        </div>
        <div>
          <p className="text-sm font-medium text-gray-900">{user?.name}</p>
          <p className="text-xs text-gray-500 capitalize">{user?.plan} · Membro desde {new Date(user?.createdAt ?? "").toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</p>
        </div>
      </div>

      <FieldGroup label="Nome completo" error={errors.name?.message}>
        <Input type="text" {...register("name")} />
      </FieldGroup>

      <FieldGroup label="E-mail" error={errors.email?.message}>
        <Input type="email" {...register("email")} />
      </FieldGroup>

      <SaveButton loading={isSubmitting} />
    </form>
  )
}

// ─── Tab: Senha ───────────────────────────────────────────────
function TabSenha() {
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<SenhaData>({
    resolver: zodResolver(senhaSchema),
  })

  async function onSubmit(data: SenhaData) {
    try {
      await usersApi.changePassword({
        currentPassword: data.currentPassword,
        newPassword:     data.newPassword,
      })
      toast.success("Senha alterada com sucesso!")
      reset()
    } catch {
      toast.error("Senha atual incorreta")
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 max-w-lg">
      <SectionTitle>Alterar senha</SectionTitle>

      <FieldGroup label="Senha atual" error={errors.currentPassword?.message}>
        <Input type="password" autoComplete="current-password" {...register("currentPassword")} />
      </FieldGroup>

      <FieldGroup label="Nova senha" error={errors.newPassword?.message}>
        <Input type="password" autoComplete="new-password" {...register("newPassword")} />
        <p className="mt-1 text-xs text-gray-400">Mínimo 8 caracteres, uma maiúscula e um número</p>
      </FieldGroup>

      <FieldGroup label="Confirmar nova senha" error={errors.confirmPassword?.message}>
        <Input type="password" autoComplete="new-password" {...register("confirmPassword")} />
      </FieldGroup>

      <SaveButton loading={isSubmitting} />
    </form>
  )
}

// ─── Tab: Plano & Uso ─────────────────────────────────────────
const planLabels: Record<UserPlan, string> = {
  [UserPlan.STARTER]:    "Starter",
  [UserPlan.PRO]:        "Pro",
  [UserPlan.AGENCY]:     "Agency",
  [UserPlan.ENTERPRISE]: "Enterprise",
}

const planPrices: Record<UserPlan, string> = {
  [UserPlan.STARTER]:    "Grátis",
  [UserPlan.PRO]:        "R$ 79/mês",
  [UserPlan.AGENCY]:     "R$ 199/mês",
  [UserPlan.ENTERPRISE]: "Sob consulta",
}

function TabPlano() {
  const user = useAuthStore((s) => s.user)
  const [checkingOut, setCheckingOut] = useState<string | null>(null)
  const [openingPortal, setOpeningPortal] = useState(false)

  if (!user) return null

  const limits   = PLAN_LIMITS[user.plan]
  const used     = user.storageUsedBytes
  const total    = limits.maxStorageBytes
  const percent  = total === Infinity ? 0 : Math.round((used / total) * 100)
  const barColor = percent > 90 ? "bg-red-500" : percent > 70 ? "bg-yellow-400" : "bg-blue-500"

  const isPaid = user.plan === UserPlan.PRO || user.plan === UserPlan.AGENCY
  const upgradePlans = ([UserPlan.PRO, UserPlan.AGENCY] as const).filter((p) => p !== user.plan)

  async function handleUpgrade(plan: "pro" | "agency") {
    setCheckingOut(plan)
    try {
      const res = await subscriptionsApi.createCheckout(plan)
      window.location.href = res.data.data.url
    } catch {
      toast.error("Erro ao iniciar checkout")
      setCheckingOut(null)
    }
  }

  async function handlePortal() {
    setOpeningPortal(true)
    try {
      const res = await subscriptionsApi.createPortal()
      window.location.href = res.data.data.url
    } catch {
      toast.error("Erro ao abrir portal de assinatura")
      setOpeningPortal(false)
    }
  }

  return (
    <div className="space-y-6 max-w-lg">
      <SectionTitle>Plano e uso</SectionTitle>

      {/* Plano atual */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-5">
        <div className="flex items-center justify-between mb-1">
          <span className="text-sm font-semibold text-blue-900">Plano {planLabels[user.plan]}</span>
          <span className="text-sm font-bold text-blue-700">{planPrices[user.plan]}</span>
        </div>
        {user.planExpiresAt && (
          <p className="text-xs text-blue-600 mt-0.5">
            {user.plan === UserPlan.PRO && new Date(user.planExpiresAt) > new Date()
              ? `Trial até ${new Date(user.planExpiresAt).toLocaleDateString("pt-BR")}`
              : `Renova em ${new Date(user.planExpiresAt).toLocaleDateString("pt-BR")}`}
          </p>
        )}
        {isPaid && (
          <button
            onClick={handlePortal}
            disabled={openingPortal}
            className="mt-3 flex items-center gap-1.5 text-xs text-blue-700 hover:text-blue-900
              font-medium underline-offset-2 hover:underline transition disabled:opacity-50"
          >
            {openingPortal
              ? <><Loader2 size={12} className="animate-spin" />Abrindo portal…</>
              : <><CreditCard size={12} />Gerenciar assinatura / cancelar</>}
          </button>
        )}
      </div>

      {/* Uso de armazenamento */}
      <div className="bg-white border border-gray-100 rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-medium text-gray-900">
          <HardDrive size={15} className="text-gray-400" />
          Armazenamento
        </div>
        <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${barColor}`}
            style={{ width: `${Math.min(percent, 100)}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-gray-500">
          <span>{formatBytes(used)} usados</span>
          <span>{total === Infinity ? "Ilimitado" : formatBytes(total)}</span>
        </div>
      </div>

      {/* Limites do plano */}
      <div className="bg-white border border-gray-100 rounded-xl divide-y divide-gray-100">
        {[
          { label: "Projetos ativos",   value: limits.maxActiveProjects === Infinity ? "Ilimitado" : String(limits.maxActiveProjects) },
          { label: "Tamanho por vídeo", value: formatBytes(limits.maxFileSizeBytes) },
          { label: "Membros de equipe", value: limits.maxTeamMembers === Infinity ? "Ilimitado" : String(limits.maxTeamMembers) },
          { label: "White-label",       value: limits.whiteLabel ? "✓ Incluído" : "✗ Não incluído" },
          { label: "Acesso à API",      value: limits.apiAccess  ? "✓ Incluído" : "✗ Não incluído" },
        ].map(({ label, value }) => (
          <div key={label} className="flex justify-between px-5 py-3 text-sm">
            <span className="text-gray-500">{label}</span>
            <span className="font-medium text-gray-900">{value}</span>
          </div>
        ))}
      </div>

      {/* Upgrade — só aparece para quem pode subir de plano */}
      {upgradePlans.length > 0 && user.plan !== UserPlan.ENTERPRISE && (
        <div className="space-y-2">
          <p className="text-sm font-medium text-gray-700">
            {isPaid ? "Mudar de plano" : "Fazer upgrade"}
          </p>
          {upgradePlans.map((plan) => {
            const slug = plan === UserPlan.PRO ? "pro" : "agency"
            const loading = checkingOut === slug
            return (
              <button
                key={plan}
                onClick={() => handleUpgrade(slug)}
                disabled={!!checkingOut}
                className="w-full flex items-center justify-between border border-gray-200
                  rounded-xl px-5 py-3.5 hover:border-blue-300 hover:bg-blue-50 transition
                  group disabled:opacity-60"
              >
                <div className="text-left">
                  <p className="text-sm font-semibold text-gray-900">
                    Plano {planLabels[plan]}
                    {plan === UserPlan.PRO && !isPaid && (
                      <span className="ml-2 text-xs bg-green-100 text-green-700 font-medium px-2 py-0.5 rounded-full">
                        14 dias grátis
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-gray-400 mt-0.5">{planPrices[plan]}</p>
                </div>
                {loading
                  ? <Loader2 size={16} className="text-blue-500 animate-spin" />
                  : <ChevronRight size={16} className="text-gray-300 group-hover:text-blue-500 transition" />}
              </button>
            )
          })}
          <p className="text-xs text-gray-400 pt-1">
            Pagamento seguro via Stripe · Cancele a qualquer momento
          </p>
        </div>
      )}
    </div>
  )
}

// ─── Tab: Notificações ────────────────────────────────────────
const notifItems = [
  { id: "new_comment",    label: "Novo comentário do cliente",   desc: "Quando o cliente deixa um comentário no vídeo" },
  { id: "new_approval",   label: "Aprovação recebida",           desc: "Quando o cliente aprova um vídeo" },
  { id: "deadline_alert", label: "Alerta de prazo",              desc: "48h antes do prazo de entrega" },
  { id: "revision_limit", label: "Limite de revisões atingido",  desc: "Quando o projeto atinge o máximo de rodadas" },
  { id: "new_version",    label: "Nova versão publicada",        desc: "Quando um colaborador envia uma nova versão" },
]

function TabNotificacoes() {
  const defaults = Object.fromEntries(notifItems.map((n) => [n.id, true]))
  const [prefs, setPrefs] = useState<Record<string, boolean>>(defaults)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    usersApi.getNotificationPrefs()
      .then((res) => setPrefs({ ...defaults, ...res.data.data.preferences }))
      .catch(() => {/* usa defaults */})
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function save() {
    setSaving(true)
    try {
      await usersApi.updateNotificationPrefs(prefs)
      toast.success("Preferências salvas!")
    } catch {
      toast.error("Erro ao salvar preferências")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5 max-w-lg">
      <SectionTitle>Preferências de notificação</SectionTitle>
      <p className="text-sm text-gray-500 -mt-3">
        Escolha quais notificações receber por e-mail.
      </p>

      <div className="bg-white border border-gray-100 rounded-xl divide-y divide-gray-100">
        {notifItems.map((item) => (
          <label key={item.id} className="flex items-center gap-4 px-5 py-4 cursor-pointer hover:bg-gray-50 transition">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900">{item.label}</p>
              <p className="text-xs text-gray-400 mt-0.5">{item.desc}</p>
            </div>
            <div
              onClick={() => setPrefs((p) => ({ ...p, [item.id]: !p[item.id] }))}
              className={`relative w-10 h-6 rounded-full transition-colors shrink-0 ${
                prefs[item.id] ? "bg-blue-600" : "bg-gray-200"
              }`}
            >
              <div className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${
                prefs[item.id] ? "translate-x-5" : "translate-x-1"
              }`} />
            </div>
          </label>
        ))}
      </div>

      <button
        onClick={save}
        disabled={saving}
        className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60
          text-white text-sm font-medium px-5 py-2.5 rounded-lg transition"
      >
        {saving ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
        {saving ? "Salvando…" : "Salvar preferências"}
      </button>
    </div>
  )
}

// ─── Tab: Conta ───────────────────────────────────────────────
function TabConta() {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [typedConfirm, setTypedConfirm]  = useState("")
  const [deleting, setDeleting]          = useState(false)
  const router  = useRouter()
  const { logout } = useAuthStore()

  async function handleDelete() {
    if (typedConfirm !== "DELETAR") return
    setDeleting(true)
    try {
      await usersApi.deleteMe()
      clearTokens()
      logout()
      router.push("/auth/login")
      toast.success("Conta excluída.")
    } catch {
      toast.error("Erro ao excluir conta")
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6 max-w-lg">
      <SectionTitle>Configurações da conta</SectionTitle>

      {/* Exportar dados */}
      <div className="bg-white border border-gray-100 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-gray-900 mb-1">Exportar meus dados</h3>
        <p className="text-sm text-gray-500 mb-4">
          Receba um arquivo ZIP com todos os seus projetos, comentários e comprovantes.
        </p>
        <button
          onClick={() => toast("Exportação em fila — você receberá um e-mail em breve.")}
          className="text-sm font-medium text-blue-600 hover:underline"
        >
          Solicitar exportação
        </button>
      </div>

      {/* Zona de perigo */}
      <div className="bg-white border border-red-100 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <AlertTriangle size={16} className="text-red-500 shrink-0" />
          <h3 className="text-sm font-semibold text-red-700">Excluir conta</h3>
        </div>
        <p className="text-sm text-gray-500">
          Esta ação é <strong>permanente e irreversível</strong>. Todos os projetos, vídeos,
          comentários e comprovantes serão excluídos imediatamente.
        </p>

        {!confirmDelete ? (
          <button
            onClick={() => setConfirmDelete(true)}
            className="flex items-center gap-2 text-sm text-red-600 border border-red-200
              hover:border-red-400 hover:bg-red-50 px-4 py-2 rounded-lg transition"
          >
            <Trash2 size={14} />
            Excluir minha conta
          </button>
        ) : (
          <div className="space-y-3 border border-red-200 rounded-xl p-4 bg-red-50">
            <p className="text-sm text-red-700 font-medium">
              Digite <span className="font-mono font-bold">DELETAR</span> para confirmar:
            </p>
            <input
              value={typedConfirm}
              onChange={(e) => setTypedConfirm(e.target.value)}
              placeholder="DELETAR"
              className="w-full border border-red-300 rounded-lg px-3 py-2 text-sm font-mono
                outline-none focus:ring-2 focus:ring-red-400 bg-white"
              autoFocus
            />
            <div className="flex gap-2">
              <button
                onClick={handleDelete}
                disabled={typedConfirm !== "DELETAR" || deleting}
                className="flex items-center gap-2 bg-red-600 hover:bg-red-700 disabled:opacity-50
                  text-white text-sm font-medium px-4 py-2 rounded-lg transition"
              >
                {deleting && <Loader2 size={13} className="animate-spin" />}
                {deleting ? "Excluindo…" : "Excluir permanentemente"}
              </button>
              <button
                onClick={() => { setConfirmDelete(false); setTypedConfirm("") }}
                className="text-sm text-gray-500 hover:text-gray-700 px-3 py-2"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────
export default function ConfiguracoesPage() {
  const [tab, setTab] = useState<TabId>("perfil")

  const ActiveTab = {
    perfil:       TabPerfil,
    senha:        TabSenha,
    plano:        TabPlano,
    notificacoes: TabNotificacoes,
    conta:        TabConta,
  }[tab]

  return (
    <>
      <Header title="Configurações" subtitle="Gerencie sua conta e preferências" />

      <div className="flex-1 p-8">
        <div className="max-w-4xl flex gap-8">

          {/* ── Nav lateral ── */}
          <nav className="w-48 shrink-0 space-y-0.5">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm
                  font-medium transition text-left ${
                    tab === id
                      ? "bg-blue-50 text-blue-700"
                      : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                  }`}
              >
                <Icon size={15} />
                {label}
              </button>
            ))}
          </nav>

          {/* ── Conteúdo ── */}
          <div className="flex-1 bg-white rounded-2xl border border-gray-100 p-7">
            <ActiveTab />
          </div>

        </div>
      </div>
    </>
  )
}
