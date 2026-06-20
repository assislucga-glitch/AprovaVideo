"use client"

import { useState } from "react"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import { Loader2, ArrowLeft, Mail } from "lucide-react"
import { authApi } from "@/lib/api/client"

const schema = z.object({
  email: z.string().email("E-mail inválido"),
})

type FormData = z.infer<typeof schema>

export default function EsqueciSenhaPage() {
  const [sent, setSent] = useState(false)

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) })

  async function onSubmit(data: FormData) {
    try {
      await authApi.forgotPassword(data.email)
      setSent(true)
    } catch {
      // Não revelar se e-mail existe ou não (segurança)
      setSent(true)
    }
  }

  if (sent) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="w-full max-w-md text-center">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
            <div className="w-14 h-14 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <Mail size={24} className="text-blue-600" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Verifique seu e-mail</h2>
            <p className="text-sm text-gray-500 mb-1">
              Se <span className="font-medium text-gray-700">{getValues("email")}</span> estiver
              cadastrado, você receberá um link para redefinir sua senha em instantes.
            </p>
            <p className="text-xs text-gray-400 mt-3">Não esqueça de checar a pasta de spam.</p>
          </div>
          <Link
            href="/auth/login"
            className="inline-flex items-center gap-2 mt-6 text-sm text-gray-500 hover:text-gray-700"
          >
            <ArrowLeft size={14} />
            Voltar para o login
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-blue-600">AprovaVídeo</h1>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-1">Esqueceu a senha?</h2>
          <p className="text-sm text-gray-500 mb-6">
            Informe seu e-mail e enviaremos um link para redefinição.
          </p>

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">E-mail</label>
              <input
                type="email"
                autoComplete="email"
                autoFocus
                className={`w-full rounded-lg border px-3 py-2.5 text-sm outline-none transition
                  focus:ring-2 focus:ring-blue-500 focus:border-blue-500
                  ${errors.email ? "border-red-400" : "border-gray-300"}`}
                placeholder="voce@exemplo.com"
                {...register("email")}
              />
              {errors.email && (
                <p className="mt-1 text-xs text-red-500">{errors.email.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white
                font-medium py-2.5 rounded-lg text-sm transition flex items-center justify-center gap-2"
            >
              {isSubmitting && <Loader2 size={16} className="animate-spin" />}
              {isSubmitting ? "Enviando..." : "Enviar link de redefinição"}
            </button>
          </form>
        </div>

        <Link
          href="/auth/login"
          className="inline-flex items-center gap-2 mt-6 text-sm text-gray-500 hover:text-gray-700 mx-auto w-full justify-center"
        >
          <ArrowLeft size={14} />
          Voltar para o login
        </Link>
      </div>
    </div>
  )
}
