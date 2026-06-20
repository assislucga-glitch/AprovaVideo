import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

const PUBLIC_PATHS = [
  "/auth/login",
  "/auth/cadastro",
  "/auth/esqueci-senha",
  "/auth/redefinir-senha",
  "/auth/google/callback",
  "/revisao",
  "/comprovante",
  "/api/",
]

function isPublic(pathname: string): boolean {
  return PUBLIC_PATHS.some((p) => pathname.startsWith(p))
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const token = request.cookies.get("av_access_token")?.value
    ?? request.headers.get("authorization")?.replace("Bearer ", "")

  // Rota pública — deixa passar
  if (isPublic(pathname) || pathname === "/") {
    return NextResponse.next()
  }

  // Rota protegida sem token — redireciona para login
  if (!token) {
    const url = request.nextUrl.clone()
    url.pathname = "/auth/login"
    url.searchParams.set("redirect", pathname)
    return NextResponse.redirect(url)
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
}
