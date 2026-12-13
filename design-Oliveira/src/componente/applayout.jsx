
import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'

export default function AppLayout() {
  return (
    <div className="min-h-screen bg-[#090909] text-white md:flex">
      <div className="hidden md:block">
        <Sidebar />
      </div>

      <main className="flex-1 min-w-0 p-5 md:p-8">
        <Outlet />
      </main>
    </div>
  )
}

