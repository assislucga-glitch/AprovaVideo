"use client"

import { Bell } from "lucide-react"
import { useAuthStore } from "@/store/authStore"

interface HeaderProps {
  title:    string
  subtitle?: string
  action?:  React.ReactNode
}

export function Header({ title, subtitle, action }: HeaderProps) {
  const user = useAuthStore((s) => s.user)

  return (
    <header className="flex items-center justify-between px-8 py-5 border-b border-gray-100 bg-white">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">{title}</h1>
        {subtitle && <p className="text-sm text-gray-500 mt-0.5">{subtitle}</p>}
      </div>

      <div className="flex items-center gap-3">
        {action}
        <button className="relative p-2 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition">
          <Bell size={20} />
          {/* badge de não lidas — conectar com notificationsApi depois */}
        </button>
        <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
          <span className="text-sm font-semibold text-blue-700">
            {user?.name?.charAt(0).toUpperCase() ?? "?"}
          </span>
        </div>
      </div>
    </header>
  )
}
