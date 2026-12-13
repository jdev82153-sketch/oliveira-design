
import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'

export default function AppLayout() {
  const [menuAberto, setMenuAberto] = useState(false)

  return (
    <div className="min-h-screen bg-[#090909] text-white md:flex">

      {/* Menu mobile */}
      <div className="fixed left-0 right-0 top-0 z-40 flex items-center justify-between border-b border-zinc-800 bg-[#090909] p-4 md:hidden">
        <span className="text-lg font-bold">
          DESIGN <span className="text-orange-500">OLIVEIRA</span>
        </span>

        <button
          onClick={() => setMenuAberto(!menuAberto)}
          className="rounded-lg border border-zinc-700 px-4 py-2 text-sm"
        >
          {menuAberto ? 'Fechar ✕' : '☰ Menu'}
        </button>
      </div>

      {/* Menu lateral desktop */}
      <div className="hidden md:block">
        <Sidebar />
      </div>

      {/* Menu lateral mobile */}
      {menuAberto && (
        <div
          className="fixed inset-0 z-30 bg-black/70 md:hidden"
          onClick={() => setMenuAberto(false)}
        >
          <div
            className="h-full w-72 overflow-y-auto border-r border-zinc-800 bg-[#090909] pt-16"
            onClick={(e) => e.stopPropagation()}
          >
            <Sidebar />
          </div>
        </div>
      )}

      {/* Conteúdo */}
      <main className="min-w-0 flex-1 p-5 pt-24 md:p-8">
        <Outlet />
      </main>

    </div>
  )
}
