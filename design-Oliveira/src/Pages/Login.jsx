
import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Eye, EyeOff, Lock, Mail } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import Login3D from '../components/Login3D'

export default function Login() {
  const { user, loading, signIn } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (loading) return null
  if (user) return <Navigate to="/" replace />

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setSubmitting(true)

    const { error } = await signIn(email.trim(), password)

    if (error) {
      setError('E-mail ou senha incorretos. Tente novamente.')
    }

    setSubmitting(false)
  }

  return (
    <main className="min-h-screen bg-[#090909] text-white flex items-center justify-center p-5 overflow-hidden">
      <div className="w-full max-w-5xl grid md:grid-cols-2 gap-10 items-center">

        <div className="hidden md:block">
          <Login3D />
          <h1 className="text-4xl font-extrabold mt-6">
            DESIGN <span className="text-orange-500">OLIVEIRA.</span>
          </h1>
          <p className="text-gray-400 mt-3">
            Seu espaço de gestão e criatividade.
          </p>
        </div>

        <div className="w-full max-w-md mx-auto">
          <div className="mb-8">
            <h2 className="text-3xl font-bold">
              Bem-vindo de volta
            </h2>
            <p className="text-gray-400 mt-2">
              Entre na sua conta para continuar.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="text-sm text-gray-300">
                E-mail
              </label>
              <div className="flex items-center gap-3 bg-[#171717] border border-white/10 rounded-xl px-4 mt-2">
                <Mail size={19} className="text-orange-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu@email.com"
                  className="w-full bg-transparent py-4 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-sm text-gray-300">
                Senha
              </label>
              <div className="flex items-center gap-3 bg-[#171717] border border-white/10 rounded-xl px-4 mt-2">
                <Lock size={19} className="text-orange-500" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Sua senha"
                  className="w-full bg-transparent py-4 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-gray-400"
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </div>

            {error && (
              <p className="text-red-400 text-sm">{error}</p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full orange-gradient text-white font-bold py-4 rounded-xl hover:opacity-90 transition disabled:opacity-50"
            >
              {submitting ? 'Entrando...' : 'ENTRAR'}
            </button>
          </form>

          <p className="text-center text-gray-600 text-xs mt-8">
            DESIGN OLIVEIRA © 2026
          </p>
        </div>
      </div>
    </main>
  )
}

