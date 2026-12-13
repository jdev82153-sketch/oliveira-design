
import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  ShoppingBag,
  Sparkles,
  Settings,
  LogOut,
  Palette
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const menuItems = [
  { name: 'Dashboard', path: '/', icon: LayoutDashboard },
  { name: 'Vendas', path: '/vendas', icon: ShoppingBag },
  { name: 'Prompts IA', path: '/prompts', icon: Sparkles },
  { name: 'Configurações', path: '/configuracoes', icon: Settings },
]

export default function Sidebar() {
  const { signOut } = useAuth()
  const navigate = useNavigate()

  async function handleLogout() {
    const { error } = await signOut()

    if (error) {
      alert('Não foi possível sair. Tente novamente.')
      return
    }

    navigate('/login')
  }

  return (
    <aside className="w-64 min-h-screen bg-[#111111] border-r border-white/10 flex flex-col p-5">
      <div className="flex items-center gap-3 mb-12">
        <div className="w-11 h-11 rounded-xl orange-gradient flex items-center justify-center">
          <Palette size={24} />
        </div>
        <div>
          <h1 className="font-extrabold text-lg">
            DESIGN <span className="text-orange-500">OLIVEIRA</span>
          </h1>
          <p className="text-xs text-gray-500">Painel administrativo</p>
        </div>
      </div>

      <p className="text-xs text-gray-500 uppercase tracking-widest mb-4">
        Menu principal
      </p>

      <nav className="flex-1 space-y-2">
        {menuItems.map((item) => {
          const Icon = item.icon

          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 rounded-xl transition ${
                  isActive
                    ? 'bg-orange-500/15 text-orange-500 border border-orange-500/20'
                    : 'text-gray-400 hover:bg-white/5 hover:text-white'
                }`
              }
            >
              <Icon size={20} />
              <span className="font-medium">{item.name}</span>
            </NavLink>
          )
        })}
      </nav>

      <button
        onClick={handleLogout}
        className="flex items-center gap-3 text-gray-400 hover:text-red-400 px-4 py-3 rounded-xl hover:bg-white/5 transition"
      >
        <LogOut size={20} />
        <span>Sair da conta</span>
      </button>

      <p className="text-xs text-gray-600 text-center mt-5">
        DESIGN OLIVEIRA © 2026
      </p>
    </aside>
  )
}

