"use client"

import { useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Loader2 } from "lucide-react"
import { setTokens } from "@/lib/api/client"
import { useAuthStore } from "@/store/authStore"
import { authApi } from "@/lib/api/client"
import { toast } from "sonner"
import type { AuthTokens } from "@aprovavideo/shared-types"

export default function GoogleCallbackPage() {
  const router       = useRouter()
  const searchParams = useSearchParams()
  const setUser      = useAuthStore((s) => s.setUser)

  useEffect(() => {
    const tokensParam = searchParams.get("tokens")
    if (!tokensParam) {
      toast.error("Falha na autenticação com Google")
      router.replace("/auth/login")
      return
    }

    try {
      const tokens: AuthTokens = JSON.parse(decodeURIComponent(tokensParam))
      setTokens(tokens)

      authApi.me().then(({ data }) => {
        setUser(data.data)
        toast.success(`Bem-vindo, ${data.data.name.split(" ")[0]}!`)
        router.replace("/dashboard")
      }).catch(() => {
        toast.error("Erro ao carregar dados do usuário")
        router.replace("/auth/login")
      })
    } catch {
      toast.error("Falha na autenticação com Google")
      router.replace("/auth/login")
    }
  }, [searchParams, router, setUser])

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4">
      <Loader2 size={32} className="animate-spin text-blue-600" />
      <p className="text-sm text-gray-500">Autenticando com Google...</p>
    </div>
  )
}
