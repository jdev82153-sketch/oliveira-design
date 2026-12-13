import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  Plus,
  Copy,
  Trash2,
  X,
  Search,
  Sparkles
} from 'lucide-react'

const categorias = [
  'Todos',
  'Sorveteria',
  'Pizzaria',
  'Restaurante',
  'Barbearia',
  'Loja de roupas',
  'Marketing',
  'Outros'
]

const formularioInicial = {
  titulo: '',
  categoria: 'Outros',
  conteudo: '',
  imagem_url: ''
}

export default function Prompts() {
  const [prompts, setPrompts] = useState([])
  const [formulario, setFormulario] = useState(formularioInicial)
  const [filtro, setFiltro] = useState('Todos')
  const [busca, setBusca] = useState('')
  const [mostrarFormulario, setMostrarFormulario] = useState(false)
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [sucesso, setSucesso] = useState('')

  async function carregarPrompts() {
    setLoading(true)

    const { data, error } = await supabase
      .from('prompts')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      setErro('Não foi possível carregar os prompts.')
    } else {
      setPrompts(data || [])
    }

    setLoading(false)
  }

  useEffect(() => {
    carregarPrompts()
  }, [])

  async function salvarPrompt(evento) {
    evento.preventDefault()
    setErro('')
    setSucesso('')

    if (!formulario.titulo.trim() || !formulario.conteudo.trim()) {
      setErro('Preencha o título e o conteúdo do prompt.')
      return
    }

    setSalvando(true)

    const dados = {
      titulo: formulario.titulo.trim(),
      categoria: formulario.categoria,
      conteudo: formulario.conteudo.trim(),
      imagem_url: formulario.imagem_url.trim() || null
    }

    const { error } = await supabase
      .from('prompts')
      .insert([dados])

    if (error) {
      setErro('Erro ao salvar. Confira as permissões e os campos da tabela prompts.')
    } else {
      setSucesso('Prompt cadastrado com sucesso!')
      setFormulario(formularioInicial)
      setMostrarFormulario(false)
      await carregarPrompts()
    }

    setSalvando(false)
  }

  async function excluirPrompt(id) {
    if (!window.confirm('Deseja excluir este prompt?')) return

    const { error } = await supabase
      .from('prompts')
      .delete()
      .eq('id', id)

    if (error) {
      setErro('Não foi possível excluir o prompt.')
    } else {
      setSucesso('Prompt excluído com sucesso!')
      await carregarPrompts()
    }
  }

  async function copiarPrompt(conteudo) {
    try {
      await navigator.clipboard.writeText(conteudo)
      setSucesso('Prompt copiado! Agora você pode usar em outra IA.')
    } catch {
      setErro('Não foi possível copiar automaticamente.')
    }
  }

  const promptsFiltrados = prompts.filter((prompt) => {
    const correspondeCategoria =
      filtro === 'Todos' || prompt.categoria === filtro

    const texto = `${prompt.titulo || ''} ${prompt.conteudo || ''}`.toLowerCase()

    return (
      correspondeCategoria &&
      texto.includes(busca.toLowerCase())
    )
  })

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-orange-500">
            INTELIGÊNCIA ARTIFICIAL
          </p>

          <h1 className="text-3xl font-bold mt-2">
            Prompts IA
          </h1>

          <p className="text-gray-400 mt-2">
            Sua biblioteca de ideias e comandos para IA.
          </p>
        </div>

        <button
          onClick={() => {
            setFormulario(formularioInicial)
            setMostrarFormulario(true)
            setErro('')
            setSucesso('')
          }}
          className="flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-black font-semibold px-5 py-3 rounded-xl"
        >
          <Plus size={19} />
          Novo prompt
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
              Cadastrar prompt
            </h2>

            <button
              onClick={() => setMostrarFormulario(false)}
              className="text-gray-400 hover:text-white"
            >
              <X size={22} />
            </button>
          </div>

          <form onSubmit={salvarPrompt} className="space-y-4">
            <div>
              <label className="block text-sm text-gray-400 mb-2">
                Nome do prompt
              </label>

              <input
                value={formulario.titulo}
                onChange={(e) => setFormulario({
                  ...formulario,
                  titulo: e.target.value
                })}
                placeholder="Ex.: Foto profissional de sorvete"
                className="w-full bg-[#090909] border border-white/10 rounded-xl p-4 text-white outline-none focus:border-orange-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-2">
                Categoria
              </label>

              <select
                value={formulario.categoria}
                onChange={(e) => setFormulario({
                  ...formulario,
                  categoria: e.target.value
                })}
                className="w-full bg-[#090909] border border-white/10 rounded-xl p-4 text-white outline-none focus:border-orange-500"
              >
                {categorias.filter((item) => item !== 'Todos').map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-2">
                Texto do prompt
              </label>

              <textarea
                value={formulario.conteudo}
                onChange={(e) => setFormulario({
                  ...formulario,
                  conteudo: e.target.value
                })}
                placeholder="Escreva o comando para a inteligência artificial..."
                rows={7}
                className="w-full bg-[#090909] border border-white/10 rounded-xl p-4 text-white outline-none focus:border-orange-500 resize-y"
                required
              />
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-2">
                Link da imagem (opcional)
              </label>

              <input
                type="url"
                value={formulario.imagem_url}
                onChange={(e) => setFormulario({
                  ...formulario,
                  imagem_url: e.target.value
                })}
                placeholder="https://..."
                className="w-full bg-[#090909] border border-white/10 rounded-xl p-4 text-white outline-none focus:border-orange-500"
              />

              <p className="text-gray-500 text-xs mt-2">
                Por enquanto, você pode informar um link público de imagem.
              </p>
            </div>

            <button
              type="submit"
              disabled={salvando}
              className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-black font-bold p-4 rounded-xl"
            >
              {salvando ? 'Salvando...' : 'Salvar prompt'}
            </button>
          </form>
        </div>
      )}

      <div className="relative">
        <Search
          size={19}
          className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"
        />

        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Pesquisar prompts..."
          className="w-full bg-[#151515] border border-white/10 rounded-xl py-4 pl-12 pr-4 text-white outline-none focus:border-orange-500"
        />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2">
        {categorias.map((categoria) => (
          <button
            key={categoria}
            onClick={() => setFiltro(categoria)}
            className={`whitespace-nowrap px-4 py-2 rounded-xl text-sm font-medium ${
              filtro === categoria
                ? 'bg-orange-500 text-black'
                : 'bg-[#151515] border border-white/10 text-gray-300'
            }`}
          >
            {categoria}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-gray-400">
          Carregando biblioteca...
        </p>
      ) : promptsFiltrados.length === 0 ? (
        <div className="bg-[#151515] border border-white/10 rounded-2xl p-10 text-center">
          <Sparkles size={35} className="text-orange-500 mx-auto mb-4" />

          <h2 className="font-bold text-lg">
            Nenhum prompt encontrado
          </h2>

          <p className="text-gray-500 text-sm mt-2">
            Cadastre seu primeiro prompt ou tente outra pesquisa.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {promptsFiltrados.map((prompt) => (
            <div
              key={prompt.id}
              className="bg-[#151515] border border-white/10 rounded-2xl p-5 space-y-4"
            >
              {prompt.imagem_url && (
                <img
                  src={prompt.imagem_url}
                  alt={prompt.titulo}
                  className="w-full h-48 object-cover rounded-xl"
                />
              )}

              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs text-orange-500 font-semibold">
                    {prompt.categoria || 'Outros'}
                  </span>

                  <h2 className="font-bold text-lg mt-2">
                    {prompt.titulo}
                  </h2>
                </div>

                <button
                  onClick={() => excluirPrompt(prompt.id)}
                  className="p-2 rounded-lg text-red-400 hover:bg-red-500/10"
                  aria-label="Excluir prompt"
                >
                  <Trash2 size={18} />
                </button>
              </div>

              <p className="text-gray-400 text-sm whitespace-pre-wrap break-words">
                {prompt.conteudo}
              </p>

              <button
                onClick={() => copiarPrompt(prompt.conteudo)}
                className="w-full flex items-center justify-center gap-2 bg-orange-500 hover:bg-orange-600 text-black font-bold p-3 rounded-xl"
              >
                <Copy size={18} />
                Copiar prompt
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
