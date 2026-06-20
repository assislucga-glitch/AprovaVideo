import type { Metadata, Viewport } from "next"
import { Inter } from "next/font/google"
import { Providers } from "@/components/layout/Providers"
import "@/styles/globals.css"

const inter = Inter({
  subsets:  ["latin"],
  variable: "--font-inter",
  display:  "swap",
})

export const metadata: Metadata = {
  title: {
    default:  "AprovaVídeo — Aprovação profissional de vídeos",
    template: "%s | AprovaVídeo",
  },
  description:
    "Chega de aprovar vídeo no WhatsApp. Feedbacks organizados, versões controladas e aprovação com comprovante. Tudo em um link.",
  keywords: [
    "aprovação de vídeo",
    "revisão de vídeo",
    "feedback de vídeo",
    "editor de vídeo freelancer",
    "agência de vídeo",
  ],
  authors:     [{ name: "AprovaVídeo" }],
  creator:     "AprovaVídeo",
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  ),
  openGraph: {
    type:        "website",
    locale:      "pt_BR",
    siteName:    "AprovaVídeo",
    title:       "AprovaVídeo — Aprovação profissional de vídeos",
    description: "Chega de aprovar vídeo no WhatsApp.",
  },
  twitter: {
    card:  "summary_large_image",
    title: "AprovaVídeo",
  },
  robots: {
    index:             true,
    follow:            true,
    googleBot: {
      index:             true,
      follow:            true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet":       -1,
    },
  },
}

export const viewport: Viewport = {
  themeColor:    "#1A56DB",
  width:         "device-width",
  initialScale:  1,
  maximumScale:  1,  // evita zoom acidental em inputs no iOS
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="pt-BR" suppressHydrationWarning className={inter.variable}>
      <body className="min-h-screen bg-background font-sans antialiased">
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  )
}
