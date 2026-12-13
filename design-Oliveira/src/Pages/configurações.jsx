import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { User, ShieldCheck, LogOut, Settings } from 'lucide-react'

export default function Configuracoes() {
  const { user, signOut } = useAuth()
  const [confirmarSaida, setConfirmarSaida] = useState(false)

  async function sairDaConta() {
    await signOut()
  }

  return (
    <div className="space-y-7">
      <div>
        <p className="text-sm font-semibold text-orange-500">
          PERSONALIZAÇÃO
        </p>

        <h1 className="text-3xl font-bold mt-2">
          Configurações
        </h1>

        <p className="text-gray-400 mt-2">
          Gerencie sua conta e suas preferências.
        </p>
      </div>

      <div className="bg-[#151515] border border-white/10 rounded-2xl p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="bg-orange-500/10 p-3 rounded-xl">
            <User className="text-orange-500" size={24} />
          </div>

          <div>
            <h2 className="font-bold text-lg">
              Minha conta
            </h2>
            <p className="text-gray-500 text-sm">
              Informações do usuário conectado.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="bg-[#090909] rounded-xl p-4">
            <p className="text-gray-500 text-xs mb-2">
              E-MAIL CADASTRADO
            </p>

            <p className="text-white break-all">
              {user?.email || 'Não identificado'}
            </p>
          </div>

          <div className="bg-[#090909] rounded-xl p-4">
            <p className="text-gray-500 text-xs mb-2">
              IDENTIFICAÇÃO DA CONTA
            </p>

            <p className="text-gray-300 text-sm break-all">
              {user?.id || 'Não identificado'}
            </p>
          </div>
        </div>
      </div>

      <div className="bg-[#151515] border border-white/10 rounded-2xl p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="bg-orange-500/10 p-3 rounded-xl">
            <ShieldCheck className="text-orange-500" size={24} />
          </div>

          <div>
            <h2 className="font-bold text-lg">
              Segurança
            </h2>
            <p className="text-gray-500 text-sm">
              Proteção da sua área administrativa.
            </p>
          </div>
        </div>

        <div className="bg-[#090909] rounded-xl p-4">
          <p className="text-green-400 font-semibold text-sm">
            Conta autenticada
          </p>

          <p className="text-gray-500 text-sm mt-1">
            O acesso às páginas internas depende da autenticação.
          </p>
        </div>
      </div>

      <div className="bg-[#151515] border border-white/10 rounded-2xl p-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="bg-orange-500/10 p-3 rounded-xl">
            <Settings className="text-orange-500" size={24} />
          </div>

          <div>
            <h2 className="font-bold text-lg">
              Sessão
            </h2>
            <p className="text-gray-500 text-sm">
              Encerrar seu acesso ao painel.
            </p>
          </div>
        </div>

        {!confirmarSaida ? (
          <button
            onClick={() => setConfirmarSaida(true)}
            className="flex items-center justify-center gap-2 w-full bg-red-500/10 hover:bg-red-500/20 text-red-400 font-semibold p-4 rounded-xl"
          >
            <LogOut size={19} />
            Sair da conta
          </button>
        ) : (
          <div className="space-y-3">
            <p className="text-gray-300 text-sm">
              Tem certeza de que deseja sair da sua conta?
            </p>

            <button
              onClick={sairDaConta}
              className="w-full bg-red-500 hover:bg-red-600 text-white font-bold p-4 rounded-xl"
            >
              Sim, sair da conta
            </button>

            <button
              onClick={() => setConfirmarSaida(false)}
              className="w-full bg-white/5 hover:bg-white/10 text-gray-300 font-semibold p-4 rounded-xl"
            >
              Cancelar
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
