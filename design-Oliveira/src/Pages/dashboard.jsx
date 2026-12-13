import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  ShoppingBag,
  DollarSign,
  CalendarDays,
  TrendingUp
} from 'lucide-react'

export default function Dashboard() {
  const [vendas, setVendas] = useState([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')

  useEffect(() => {
    async function carregarVendas() {
      const { data, error } = await supabase
        .from('vendas')
        .select('*')

      if (error) {
        setErro('Não foi possível carregar as vendas.')
      } else {
        setVendas(data || [])
      }

      setLoading(false)
    }

    carregarVendas()
  }, [])

  function valorDaVenda(venda) {
    return Number(venda.valor ?? venda.total ?? 0)
  }

  function dataDaVenda(venda) {
    return new Date(
      venda.data ?? venda.data_venda ?? venda.created_at
    )
  }

  const hoje = new Date()

  const vendasHoje = vendas.filter((venda) => {
    const data = dataDaVenda(venda)

    return (
      !isNaN(data) &&
      data.toDateString() === hoje.toDateString()
    )
  })

  const vendasMes = vendas.filter((venda) => {
    const data = dataDaVenda(venda)

    return (
      !isNaN(data) &&
      data.getMonth() === hoje.getMonth() &&
      data.getFullYear() === hoje.getFullYear()
    )
  })

  const totalHoje = vendasHoje.reduce(
    (total, venda) => total + valorDaVenda(venda),
    0
  )

  const totalMes = vendasMes.reduce(
    (total, venda) => total + valorDaVenda(venda),
    0
  )

  function moeda(valor) {
    return valor.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    })
  }

  const cards = [
    {
      titulo: 'Vendas de hoje',
      valor: moeda(totalHoje),
      icone: DollarSign
    },
    {
      titulo: 'Vendas do mês',
      valor: moeda(totalMes),
      icone: TrendingUp
    },
    {
      titulo: 'Quantidade hoje',
      valor: vendasHoje.length,
      icone: ShoppingBag
    },
    {
      titulo: 'Quantidade no mês',
      valor: vendasMes.length,
      icone: CalendarDays
    }
  ]

  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm text-orange-500 font-semibold">
          DESIGN OLIVEIRA
        </p>

        <h1 className="text-3xl font-bold mt-2">
          Dashboard
        </h1>

        <p className="text-gray-400 mt-2">
          Bem-vindo ao seu painel de controle.
        </p>
      </div>

      {erro && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-4 rounded-xl">
          {erro}
        </div>
      )}

      {loading ? (
        <p className="text-gray-400">Carregando informações...</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {cards.map((card) => {
            const Icone = card.icone

            return (
              <div
                key={card.titulo}
                className="bg-[#151515] border border-white/10 rounded-2xl p-6"
              >
                <div className="flex items-center justify-between">
                  <p className="text-gray-400 text-sm">
                    {card.titulo}
                  </p>

                  <div className="bg-orange-500/10 p-3 rounded-xl">
                    <Icone className="text-orange-500" size={22} />
                  </div>
                </div>

                <h2 className="text-2xl font-bold mt-5">
                  {card.valor}
                </h2>
              </div>
            )
          })}
        </div>
      )}

      <div className="bg-[#151515] border border-white/10 rounded-2xl p-6">
        <h2 className="text-xl font-bold mb-2">
          Visão geral
        </h2>

        <p className="text-gray-400 text-sm">
          Aqui você poderá acompanhar os resultados e controlar
          suas vendas em um só lugar.
        </p>
      </div>
    </div>
  )
}
