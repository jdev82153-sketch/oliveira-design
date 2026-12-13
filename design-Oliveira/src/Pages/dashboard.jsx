
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

function getLocalDate() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function formatCurrency(value) {
  return Number(value || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

function formatDate(value) {
  if (!value) return 'Data não informada'

  const [year, month, day] = value.split('-')
  return `${day}/${month}/${year}`
}

export default function Dashboard() {
  const [vendas, setVendas] = useState([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')

  async function carregarVendas() {
    setLoading(true)
    setErro('')

    const hoje = getLocalDate()
    const primeiroDia = `${hoje.slice(0, 7)}-01`

    const { data, error } = await supabase
      .from('vendas')
      .select('id, servico, valor, data, pagamento')
      .gte('data', primeiroDia)
      .lte('data', hoje)
      .order('data', { ascending: false })
      .limit(500)

    if (error) {
      setErro('Não foi possível carregar as vendas.')
      setVendas([])
    } else {
      setVendas(data || [])
    }

    setLoading(false)
  }

  useEffect(() => {
    carregarVendas()
  }, [])

  const hoje = getLocalDate()

  const vendasDoDia = vendas.filter(
    (venda) => venda.data === hoje
  )

  const totalDia = vendasDoDia.reduce(
    (total, venda) => total + Number(venda.valor || 0),
    0
  )

  const totalMes = vendas.reduce(
    (total, venda) => total + Number(venda.valor || 0),
    0
  )

  const quantidadeMes = vendas.length

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-orange-500 font-medium">
            DESIGN OLIVEIRA
          </p>
          <h1 className="text-3xl font-bold text-white">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Acompanhe o desempenho das suas vendas.
          </p>
        </div>

        <button
          onClick={carregarVendas}
          className="rounded-xl border border-zinc-700 px-4 py-2 text-sm text-white hover:bg-zinc-800 transition"
        >
          Atualizar dados
        </button>
      </div>

      {erro && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
          {erro}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="rounded-2xl border border-zinc-800 bg-[#111111] p-6">
          <p className="text-sm text-zinc-400">
            Vendas de hoje
          </p>
          <h2 className="mt-3 text-3xl font-bold text-white">
            {loading ? '...' : formatCurrency(totalDia)}
          </h2>
          <p className="mt-2 text-xs text-zinc-500">
            {vendasDoDia.length} venda(s) registrada(s)
          </p>
        </div>

        <div className="rounded-2xl border border-orange-500/30 bg-[#111111] p-6">
          <p className="text-sm text-zinc-400">
            Faturamento do mês
          </p>
          <h2 className="mt-3 text-3xl font-bold text-orange-500">
            {loading ? '...' : formatCurrency(totalMes)}
          </h2>
          <p className="mt-2 text-xs text-zinc-500">
            Total registrado neste mês
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-[#111111] p-6">
          <p className="text-sm text-zinc-400">
            Quantidade de vendas
          </p>
          <h2 className="mt-3 text-3xl font-bold text-white">
            {loading ? '...' : quantidadeMes}
          </h2>
          <p className="mt-2 text-xs text-zinc-500">
            Vendas registradas neste mês
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#111111]">
        <div className="flex items-center justify-between border-b border-zinc-800 p-5">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Vendas recentes
            </h2>
            <p className="text-sm text-zinc-500">
              Registros deste mês
            </p>
          </div>
        </div>

        {loading ? (
          <p className="p-6 text-sm text-zinc-400">
            Carregando vendas...
          </p>
        ) : vendas.length === 0 ? (
          <p className="p-6 text-sm text-zinc-400">
            Nenhuma venda registrada neste mês.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-900/70 text-zinc-400">
                <tr>
                  <th className="p-4 font-medium">Serviço</th>
                  <th className="p-4 font-medium">Data</th>
                  <th className="p-4 font-medium">Pagamento</th>
                  <th className="p-4 font-medium">Valor</th>
                </tr>
              </thead>

              <tbody>
                {vendas.slice(0, 5).map((venda) => (
                  <tr
                    key={venda.id}
                    className="border-t border-zinc-800 text-zinc-300"
                  >
                    <td className="p-4">
                      {venda.servico || 'Sem descrição'}
                    </td>
                    <td className="p-4">
                      {formatDate(venda.data)}
                    </td>
                    <td className="p-4">
                      {venda.pagamento || 'Não informado'}
                    </td>
                    <td className="p-4 font-semibold text-orange-500">
                      {formatCurrency(venda.valor)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
