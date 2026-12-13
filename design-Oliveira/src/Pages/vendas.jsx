import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  Plus,
  Pencil,
  Trash2,
  X,
  Save
} from 'lucide-react'

const formularioInicial = {
  servico: '',
  valor: '',
  data: new Date().toISOString().slice(0, 10),
  pagamento: 'Pix'
}

export default function Vendas() {
  const [vendas, setVendas] = useState([])
  const [formulario, setFormulario] = useState(formularioInicial)
  const [editando, setEditando] = useState(null)
  const [mostrarFormulario, setMostrarFormulario] = useState(false)
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [sucesso, setSucesso] = useState('')

  async function carregarVendas() {
    setLoading(true)

    const { data, error } = await supabase
      .from('vendas')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      setErro('Não foi possível carregar as vendas.')
    } else {
      setVendas(data || [])
    }

    setLoading(false)
  }

  useEffect(() => {
    carregarVendas()
  }, [])

  function abrirNovaVenda() {
    setFormulario(formularioInicial)
    setEditando(null)
    setMostrarFormulario(true)
    setErro('')
    setSucesso('')
  }

  function abrirEdicao(venda) {
    setFormulario({
      servico: venda.servico || '',
      valor: venda.valor ?? '',
      data: venda.data || '',
      pagamento: venda.pagamento || 'Pix'
    })

    setEditando(venda.id)
    setMostrarFormulario(true)
    setErro('')
    setSucesso('')
  }

  async function salvarVenda(evento) {
    evento.preventDefault()
    setErro('')
    setSucesso('')

    const valor = Number(
      String(formulario.valor).replace(',', '.')
    )

    if (
      !formulario.servico.trim() ||
      !Number.isFinite(valor) ||
      valor <= 0 ||
      !formulario.data
    ) {
      setErro('Preencha todos os campos corretamente.')
      return
    }

    setSalvando(true)

    const dados = {
      servico: formulario.servico.trim(),
      valor,
      data: formulario.data,
      pagamento: formulario.pagamento
    }

    const resultado = editando
      ? await supabase
          .from('vendas')
          .update(dados)
          .eq('id', editando)
      : await supabase
          .from('vendas')
          .insert([dados])

    if (resultado.error) {
      setErro('Erro ao salvar a venda. Confira as permissões e os campos do banco.')
    } else {
      setSucesso('Venda salva com sucesso!')
      setMostrarFormulario(false)
      setFormulario(formularioInicial)
      setEditando(null)
      await carregarVendas()
    }

    setSalvando(false)
  }

  async function excluirVenda(id) {
    if (!window.confirm('Deseja realmente excluir esta venda?')) {
      return
    }

    const { error } = await supabase
      .from('vendas')
      .delete()
      .eq('id', id)

    if (error) {
      setErro('Não foi possível excluir a venda.')
    } else {
      setSucesso('Venda excluída com sucesso!')
      await carregarVendas()
    }
  }

  function moeda(valor) {
    return Number(valor || 0).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    })
  }

  function formatarData(data) {
    if (!data) return 'Sem data'

    return new Date(
      data.slice(0, 10) + 'T12:00:00'
    ).toLocaleDateString('pt-BR')
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-orange-500">
            CONTROLE FINANCEIRO
          </p>

          <h1 className="text-3xl font-bold mt-2">
            Vendas
          </h1>

          <p className="text-gray-400 mt-2">
            Cadastre e acompanhe suas vendas.
          </p>
        </div>

        <button
          onClick={abrirNovaVenda}
          className="flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-black font-semibold px-5 py-3 rounded-xl"
        >
          <Plus size={19} />
          Nova venda
        </button>
      </div>

      {erro && (
        <p className="bg-red-500/10 border border-red-500/30 text-red-400 p-4 rounded-xl">
          {erro}
        </p>
      )}

      {sucesso && (
        <p className="bg-green-500/10 border border-green-500/30 text-green-400 p-4 rounded-xl">
          {sucesso}
        </p>
      )}

      {mostrarFormulario && (
        <div className="bg-[#151515] border border-orange-500/30 rounded-2xl p-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold">
              {editando ? 'Editar venda' : 'Cadastrar venda'}
            </h2>

            <button
              onClick={() => setMostrarFormulario(false)}
              className="text-gray-400 hover:text-white"
            >
              <X size={22} />
            </button>
          </div>

          <form onSubmit={salvarVenda} className="space-y-4">
            <div>
              <label className="block text-sm text-gray-400 mb-2">
                Serviço vendido
              </label>

              <input
                value={formulario.servico}
                onChange={(e) => setFormulario({
                  ...formulario,
                  servico: e.target.value
                })}
                placeholder="Ex.: Criação de arte para Instagram"
                className="w-full bg-[#090909] border border-white/10 rounded-xl p-4 text-white outline-none focus:border-orange-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-2">
                Valor (R$)
              </label>

              <input
                type="number"
                step="0.01"
                min="0.01"
                value={formulario.valor}
                onChange={(e) => setFormulario({
                  ...formulario,
                  valor: e.target.value
                })}
                placeholder="150.00"
                className="w-full bg-[#090909] border border-white/10 rounded-xl p-4 text-white outline-none focus:border-orange-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-2">
                Data da venda
              </label>

              <input
                type="date"
                value={formulario.data}
                onChange={(e) => setFormulario({
                  ...formulario,
                  data: e.target.value
                })}
                className="w-full bg-[#090909] border border-white/10 rounded-xl p-4 text-white outline-none focus:border-orange-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-2">
                Forma de pagamento
              </label>

              <select
                value={formulario.pagamento}
                onChange={(e) => setFormulario({
                  ...formulario,
                  pagamento: e.target.value
                })}
                className="w-full bg-[#090909] border border-white/10 rounded-xl p-4 text-white outline-none focus:border-orange-500"
              >
                <option value="Pix">Pix</option>
                <option value="Dinheiro">Dinheiro</option>
                <option value="Cartão de crédito">Cartão de crédito</option>
                <option value="Cartão de débito">Cartão de débito</option>
                <option value="Transferência">Transferência</option>
                <option value="Outro">Outro</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={salvando}
              className="flex items-center justify-center gap-2 w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-black font-bold p-4 rounded-xl"
            >
              <Save size={19} />
              {salvando ? 'Salvando...' : 'Salvar venda'}
            </button>
          </form>
        </div>
      )}

      <div className="bg-[#151515] border border-white/10 rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-white/10">
          <h2 className="text-lg font-bold">
            Histórico de vendas
          </h2>
        </div>

        {loading ? (
          <p className="p-6 text-gray-400">
            Carregando vendas...
          </p>
        ) : vendas.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-gray-300 font-semibold">
              Nenhuma venda cadastrada
            </p>

            <p className="text-gray-500 text-sm mt-2">
              Toque em Nova venda para começar.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/10">
            {vendas.map((venda) => (
              <div
                key={venda.id}
                className="p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <p className="font-semibold">
                    {venda.servico}
                  </p>

                  <p className="text-gray-500 text-sm mt-1">
                    {formatarData(venda.data)}
                  </p>

                  <p className="text-gray-400 text-sm mt-1">
                    Pagamento: {venda.pagamento || 'Não informado'}
                  </p>

                  <p className="text-orange-500 font-bold mt-2">
                    {moeda(venda.valor)}
                  </p>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => abrirEdicao(venda)}
                    className="p-3 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300"
                    aria-label="Editar venda"
                  >
                    <Pencil size={18} />
                  </button>

                  <button
                    onClick={() => excluirVenda(venda.id)}
                    className="p-3 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400"
                    aria-label="Excluir venda"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
