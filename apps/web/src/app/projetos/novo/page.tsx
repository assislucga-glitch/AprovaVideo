"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import {
  ArrowLeft, User, Mail, Calendar, RefreshCw,
  Lock, Eye, EyeOff, Loader2, Info,
} from "lucide-react"
import { Header } from "@/components/layout/Header"
import { projectsApi } from "@/lib/api/client"
import type { CreateProjectDTO } from "@aprovavideo/shared-types"

// ─── Schema ───────────────────────────────────────────────────
const schema = z.object({
  name:          z.string().min(3, "Nome precisa ter ao menos 3 caracteres"),
  clientName:    z.string().min(2, "Informe o nome do cliente"),
  clientEmail:   z.string().email("E-mail inválido"),
  deadline:      z.string().optional(),
  maxRevisions:  z.coerce.number().int().min(1).max(20).default(3),
  linkPassword:  z.string().optional(),
  linkExpiresAt: z.string().optional(),
})

type FormData = z.infer<typeof schema>

// ─── Reusable field wrapper ───────────────────────────────────
function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string
  hint?: string
  error?: string
  children: React.ReactNode
}) {
  return (
    <div>
      <div className="flex items-center gap-1.5 mb-1.5">
        <label className="text-sm font-medium text-gray-700">{label}</label>
        {hint && (
          <span className="group relative">
            <Info size={13} className="text-gray-400 cursor-help" />
            <span className="absolute left-5 top-0 z-10 hidden group-hover:block w-52 bg-gray-800
              text-white text-xs rounded-lg px-3 py-2 shadow-lg">
              {hint}
            </span>
          </span>
        )}
      </div>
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

// ─── Page ─────────────────────────────────────────────────────
export default function NovoProjetoPage() {
  const router       = useRouter()
  const queryClient  = useQueryClient()
  const [showPw, setShowPw] = useState(false)
  const [showAdvanced, setShowAdvanced] = useState(false)

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { maxRevisions: 3 },
  })

  const maxRevisions = watch("maxRevisions")

  const { mutate, isPending } = useMutation({
    mutationFn: (dto: CreateProjectDTO) => projectsApi.create(dto),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["projects"] })
      queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] })
      toast.success("Projeto criado com sucesso!")
      router.push(`/projetos/${res.data.data.id}`)
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message
        ?? "Erro ao criar projeto"
      toast.error(msg)
    },
  })

  function onSubmit(data: FormData) {
    const dto: CreateProjectDTO = {
      name:        data.name,
      clientName:  data.clientName,
      clientEmail: data.clientEmail,
    }
    if (data.deadline)      dto.deadline      = new Date(data.deadline).toISOString()
    if (data.maxRevisions)  dto.maxRevisions  = data.maxRevisions
    if (data.linkPassword)  dto.linkPassword  = data.linkPassword
    if (data.linkExpiresAt) dto.linkExpiresAt = new Date(data.linkExpiresAt).toISOString()
    mutate(dto)
  }

  const today = new Date().toISOString().split("T")[0]

  return (
    <>
      <Header
        title="Novo projeto"
        subtitle="Preencha os dados para criar o projeto e gerar o link de revisão"
        action={
          <Link
            href="/dashboard"
            className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 transition"
          >
            <ArrowLeft size={16} />
            Voltar
          </Link>
        }
      />

      <div className="flex-1 p-8">
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="max-w-2xl space-y-6">

            {/* ── Bloco: Projeto ── */}
            <div className="bg-white rounded-xl border border-gray-100 p-6 space-y-5">
              <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                Dados do projeto
              </h2>

              <Field label="Nome do projeto" error={errors.name?.message}>
                <div className="relative">
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                    <RefreshCw size={15} />
                  </div>
                  <Input
                    type="text"
                    placeholder="Ex: Vídeo institucional – Empresa XYZ"
                    className="pl-9"
                    autoFocus
                    {...register("name")}
                  />
                </div>
              </Field>

              <div className="grid sm:grid-cols-2 gap-5">
                <Field label="Nome do cliente" error={errors.clientName?.message}>
                  <div className="relative">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                      <User size={15} />
                    </div>
                    <Input
                      type="text"
                      placeholder="João Silva"
                      className="pl-9"
                      {...register("clientName")}
                    />
                  </div>
                </Field>

                <Field label="E-mail do cliente" error={errors.clientEmail?.message}>
                  <div className="relative">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                      <Mail size={15} />
                    </div>
                    <Input
                      type="email"
                      placeholder="cliente@empresa.com"
                      className="pl-9"
                      {...register("clientEmail")}
                    />
                  </div>
                </Field>
              </div>

              <div className="grid sm:grid-cols-2 gap-5">
                <Field
                  label="Prazo de entrega"
                  hint="Data limite para aprovação do cliente"
                  error={errors.deadline?.message}
                >
                  <div className="relative">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                      <Calendar size={15} />
                    </div>
                    <Input
                      type="date"
                      min={today}
                      className="pl-9"
                      {...register("deadline")}
                    />
                  </div>
                </Field>

                <Field
                  label={`Revisões permitidas: ${maxRevisions ?? 3}`}
                  hint="Número máximo de rodadas de revisão contratadas"
                  error={errors.maxRevisions?.message}
                >
                  <div className="space-y-1">
                    <input
                      type="range"
                      min={1}
                      max={10}
                      className="w-full accent-blue-600"
                      {...register("maxRevisions")}
                    />
                    <div className="flex justify-between text-xs text-gray-400">
                      <span>1</span>
                      <span>5</span>
                      <span>10</span>
                    </div>
                  </div>
                </Field>
              </div>
            </div>

            {/* ── Bloco: Avançado ── */}
            <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="w-full flex items-center justify-between px-6 py-4 text-sm font-semibold
                  text-gray-700 hover:bg-gray-50 transition"
              >
                <span>Configurações avançadas do link</span>
                <span className={`text-gray-400 transition-transform ${showAdvanced ? "rotate-180" : ""}`}>
                  ▾
                </span>
              </button>

              {showAdvanced && (
                <div className="px-6 pb-6 space-y-5 border-t border-gray-100 pt-5">
                  <Field
                    label="Senha do link (opcional)"
                    hint="O cliente precisará digitar esta senha antes de acessar o vídeo"
                    error={errors.linkPassword?.message}
                  >
                    <div className="relative">
                      <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                        <Lock size={15} />
                      </div>
                      <Input
                        type={showPw ? "text" : "password"}
                        placeholder="Deixe em branco para sem senha"
                        className="pl-9 pr-10"
                        {...register("linkPassword")}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPw((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                        tabIndex={-1}
                      >
                        {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </Field>

                  <Field
                    label="Link expira em"
                    hint="Após esta data o cliente não conseguirá mais acessar o link"
                    error={errors.linkExpiresAt?.message}
                  >
                    <div className="relative">
                      <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                        <Calendar size={15} />
                      </div>
                      <Input
                        type="date"
                        min={today}
                        className="pl-9"
                        {...register("linkExpiresAt")}
                      />
                    </div>
                  </Field>
                </div>
              )}
            </div>

            {/* ── Info box ── */}
            <div className="flex gap-3 bg-blue-50 border border-blue-100 rounded-xl px-5 py-4">
              <Info size={16} className="text-blue-500 shrink-0 mt-0.5" />
              <p className="text-sm text-blue-700">
                Após criar o projeto, você poderá fazer o upload do vídeo e o sistema gerará
                automaticamente o link de revisão para enviar ao cliente.
              </p>
            </div>

            {/* ── Actions ── */}
            <div className="flex items-center gap-3 pt-2">
              <Link
                href="/dashboard"
                className="px-5 py-2.5 text-sm font-medium text-gray-600 border border-gray-300
                  rounded-lg hover:bg-gray-50 transition"
              >
                Cancelar
              </Link>
              <button
                type="submit"
                disabled={isPending}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60
                  text-white text-sm font-medium px-6 py-2.5 rounded-lg transition"
              >
                {isPending && <Loader2 size={15} className="animate-spin" />}
                {isPending ? "Criando..." : "Criar projeto"}
              </button>
            </div>

          </div>
        </form>
      </div>
    </>
  )
}
