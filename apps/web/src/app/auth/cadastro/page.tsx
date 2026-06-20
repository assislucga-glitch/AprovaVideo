"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import { Eye, EyeOff, Loader2, Check } from "lucide-react"
import { authApi, setTokens } from "@/lib/api/client"
import { useAuthStore } from "@/store/authStore"
import { Persona, UserPlan } from "@aprovavideo/shared-types"

// ─── Step 1 schema ──────────────────────────────────────────
const step1Schema = z.object({
  name:     z.string().min(2, "Nome muito curto"),
  email:    z.string().email("E-mail inválido"),
  password: z
    .string()
    .min(8, "Mínimo 8 caracteres")
    .regex(/[A-Z]/, "Precisa de uma letra maiúscula")
    .regex(/[0-9]/, "Precisa de um número"),
})

type Step1Data = z.infer<typeof step1Schema>

// ─── Persona options ─────────────────────────────────────────
const personas = [
  {
    value: Persona.EDITOR,
    label: "Editor Freelancer",
    emoji: "🎬",
    desc:  "Entrego vídeos para clientes e preciso de aprovação organizada",
  },
  {
    value: Persona.AGENCY,
    label: "Agência",
    emoji: "🏢",
    desc:  "Gerencio vários projetos e clientes ao mesmo tempo",
  },
  {
    value: Persona.SOCIAL_MEDIA,
    label: "Social Media",
    emoji: "📱",
    desc:  "Produzo conteúdo para redes sociais e preciso de agilidade",
  },
  {
    value: Persona.STUDENT,
    label: "Estudante",
    emoji: "🎓",
    desc:  "Estou aprendendo e quero organizar meus projetos",
  },
]

// ─── Plan options ────────────────────────────────────────────
const plans = [
  {
    value:    UserPlan.STARTER,
    label:    "Starter",
    price:    "Grátis",
    features: ["3 projetos ativos", "5 GB de armazenamento", "Link de revisão público"],
    highlight: false,
  },
  {
    value:    UserPlan.PRO,
    label:    "Pro",
    price:    "R$ 79/mês",
    trial:    "14 dias grátis",
    features: ["15 projetos ativos", "50 GB de armazenamento", "Comprovante PDF", "Controle de revisões"],
    highlight: true,
  },
  {
    value:    UserPlan.AGENCY,
    label:    "Agency",
    price:    "R$ 199/mês",
    features: ["Projetos ilimitados", "200 GB de armazenamento", "Tudo do Pro", "Suporte prioritário"],
    highlight: false,
  },
]

// ─── Step indicator ──────────────────────────────────────────
function StepDots({ current }: { current: number }) {
  return (
    <div className="flex items-center justify-center gap-2 mb-8">
      {[1, 2, 3].map((n) => (
        <div
          key={n}
          className={`h-2 rounded-full transition-all ${
            n < current
              ? "w-6 bg-blue-600"
              : n === current
              ? "w-6 bg-blue-600"
              : "w-2 bg-gray-200"
          }`}
        />
      ))}
    </div>
  )
}

export default function CadastroPage() {
  const router  = useRouter()
  const setUser = useAuthStore((s) => s.setUser)

  const [step,     setStep]     = useState(1)
  const [step1,    setStep1]    = useState<Step1Data | null>(null)
  const [persona,  setPersona]  = useState<Persona | null>(null)
  const [plan,     setPlan]     = useState<UserPlan>(UserPlan.PRO)
  const [showPw,   setShowPw]   = useState(false)
  const [loading,  setLoading]  = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Step1Data>({ resolver: zodResolver(step1Schema) })

  // ─── Step 1: dados básicos ───────────────────────────────
  function submitStep1(data: Step1Data) {
    setStep1(data)
    setStep(2)
  }

  // ─── Step 2: persona ─────────────────────────────────────
  function submitStep2() {
    if (!persona) {
      toast.error("Escolha um perfil para continuar")
      return
    }
    setStep(3)
  }

  // ─── Step 3: plano + criação de conta ───────────────────
  async function submitStep3() {
    if (!step1) return
    setLoading(true)
    try {
      const res = await authApi.register({
        name:     step1.name,
        email:    step1.email,
        password: step1.password,
        persona:  persona ?? undefined,
        plan,
      })
      const { user, tokens } = res.data.data
      setTokens(tokens)
      setUser(user)
      toast.success("Conta criada! Bem-vindo ao AprovaVídeo 🎉")
      router.push("/dashboard")
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message
        ?? "Erro ao criar conta. Tente novamente."
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4 py-12">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-blue-600">AprovaVídeo</h1>
          <p className="mt-1 text-sm text-gray-500">Crie sua conta grátis</p>
        </div>

        <StepDots current={step} />

        {/* ── STEP 1: Dados ── */}
        {step === 1 && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
            <h2 className="text-xl font-semibold text-gray-900 mb-1">Seus dados</h2>
            <p className="text-sm text-gray-500 mb-6">Preencha para criar sua conta</p>

            <form onSubmit={handleSubmit(submitStep1)} noValidate className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nome completo</label>
                <input
                  type="text"
                  autoComplete="name"
                  className={`w-full rounded-lg border px-3 py-2.5 text-sm outline-none transition
                    focus:ring-2 focus:ring-blue-500 focus:border-blue-500
                    ${errors.name ? "border-red-400" : "border-gray-300"}`}
                  placeholder="Seu nome"
                  {...register("name")}
                />
                {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">E-mail</label>
                <input
                  type="email"
                  autoComplete="email"
                  className={`w-full rounded-lg border px-3 py-2.5 text-sm outline-none transition
                    focus:ring-2 focus:ring-blue-500 focus:border-blue-500
                    ${errors.email ? "border-red-400" : "border-gray-300"}`}
                  placeholder="voce@exemplo.com"
                  {...register("email")}
                />
                {errors.email && <p className="mt-1 text-xs text-red-500">{errors.email.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Senha</label>
                <div className="relative">
                  <input
                    type={showPw ? "text" : "password"}
                    autoComplete="new-password"
                    className={`w-full rounded-lg border px-3 py-2.5 pr-10 text-sm outline-none transition
                      focus:ring-2 focus:ring-blue-500 focus:border-blue-500
                      ${errors.password ? "border-red-400" : "border-gray-300"}`}
                    placeholder="Mín. 8 caracteres"
                    {...register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    tabIndex={-1}
                  >
                    {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-xs text-red-500">{errors.password.message}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white
                  font-medium py-2.5 rounded-lg text-sm transition mt-2"
              >
                Continuar
              </button>

              <div className="relative my-1">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-200" />
                </div>
                <div className="relative flex justify-center text-xs text-gray-400 bg-white px-2">
                  ou
                </div>
              </div>

              <a
                href={`${process.env.NEXT_PUBLIC_API_URL}/api/v1/auth/google`}
                className="w-full flex items-center justify-center gap-3 border border-gray-300
                  rounded-lg py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
              >
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                  <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908C16.565 14.215 17.64 11.916 17.64 9.2z" fill="#4285F4"/>
                  <path d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" fill="#34A853"/>
                  <path d="M3.964 10.707A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.707V4.961H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.039l3.007-2.332z" fill="#FBBC05"/>
                  <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.961L3.964 7.293C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
                </svg>
                Cadastrar com Google
              </a>
            </form>
          </div>
        )}

        {/* ── STEP 2: Persona ── */}
        {step === 2 && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
            <h2 className="text-xl font-semibold text-gray-900 mb-1">Qual é o seu perfil?</h2>
            <p className="text-sm text-gray-500 mb-6">Isso nos ajuda a personalizar sua experiência</p>

            <div className="space-y-3 mb-6">
              {personas.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => setPersona(p.value)}
                  className={`w-full text-left flex items-start gap-3 rounded-xl border p-4 transition
                    ${persona === p.value
                      ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500"
                      : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                    }`}
                >
                  <span className="text-xl mt-0.5">{p.emoji}</span>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-gray-900">{p.label}</span>
                      {persona === p.value && (
                        <Check size={16} className="text-blue-600 shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">{p.desc}</p>
                  </div>
                </button>
              ))}
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="flex-1 border border-gray-300 text-gray-700 font-medium py-2.5
                  rounded-lg text-sm hover:bg-gray-50 transition"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={submitStep2}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-medium
                  py-2.5 rounded-lg text-sm transition"
              >
                Continuar
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 3: Plano ── */}
        {step === 3 && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
            <h2 className="text-xl font-semibold text-gray-900 mb-1">Escolha seu plano</h2>
            <p className="text-sm text-gray-500 mb-6">Você pode mudar a qualquer momento</p>

            <div className="space-y-3 mb-6">
              {plans.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => setPlan(p.value)}
                  className={`w-full text-left rounded-xl border p-4 transition relative
                    ${plan === p.value
                      ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500"
                      : "border-gray-200 hover:border-gray-300"
                    }`}
                >
                  {p.highlight && (
                    <span className="absolute top-3 right-3 text-xs bg-blue-600 text-white
                      px-2 py-0.5 rounded-full font-medium">
                      Popular
                    </span>
                  )}
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-gray-900">{p.label}</span>
                      {p.trial && (
                        <span className="text-xs text-green-600 font-medium bg-green-50
                          px-2 py-0.5 rounded-full">
                          {p.trial}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-gray-900">{p.price}</span>
                      {plan === p.value && (
                        <Check size={16} className="text-blue-600 shrink-0" />
                      )}
                    </div>
                  </div>
                  <ul className="space-y-1">
                    {p.features.map((f) => (
                      <li key={f} className="text-xs text-gray-500 flex items-center gap-1.5">
                        <Check size={12} className="text-green-500 shrink-0" />
                        {f}
                      </li>
                    ))}
                  </ul>
                </button>
              ))}
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="flex-1 border border-gray-300 text-gray-700 font-medium py-2.5
                  rounded-lg text-sm hover:bg-gray-50 transition"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={submitStep3}
                disabled={loading}
                className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white
                  font-medium py-2.5 rounded-lg text-sm transition flex items-center justify-center gap-2"
              >
                {loading && <Loader2 size={16} className="animate-spin" />}
                {loading ? "Criando conta..." : "Criar conta"}
              </button>
            </div>

            <p className="text-center text-xs text-gray-400 mt-4">
              Ao criar sua conta você concorda com os{" "}
              <Link href="/termos" className="underline hover:text-gray-600">Termos de Uso</Link>
            </p>
          </div>
        )}

        <p className="text-center text-sm text-gray-500 mt-6">
          Já tem conta?{" "}
          <Link href="/auth/login" className="text-blue-600 font-medium hover:underline">
            Fazer login
          </Link>
        </p>
      </div>
    </div>
  )
}
