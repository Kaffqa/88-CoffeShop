import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Lock, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getRoleHomePath } from '../lib/format';
import { Button } from '../components/ui/Button';

const DEMO_ACCOUNTS = [
  { label: 'Barista', username: 'rina.barista', pin: '1234' },
  { label: 'Supervisor', username: 'budi.supervisor', pin: '1234' },
  { label: 'Owner', username: 'dwi.owner', pin: '1234' },
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password.trim()) {
      setError('Username dan kata sandi wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      const user = await login(username, password);
      navigate(getRoleHomePath(user.role), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk. Periksa kembali kredensial.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF6F0] flex flex-col lg:flex-row">
      {/* Panel Brand Kiri (Desktop) / Banner Atas (Mobile) */}
      <div className="lg:w-[46%] bg-[#4A2C17] text-white flex flex-col justify-between p-6 sm:p-10 lg:p-14">
        <div className="flex items-center gap-3">
          <img
            src="/logo-88.jpg"
            alt="Logo 88 Coffee Kota Lama Banyumas"
            width={56}
            height={56}
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-full object-cover bg-white border-2 border-[#E8DDD0]"
          />
          <div>
            <p className="text-base sm:text-lg font-bold tracking-tight">88 Coffee</p>
            <p className="text-xs text-[#E8DDD0]">Kota Lama Banyumas</p>
          </div>
        </div>

        <div className="my-6 lg:my-0">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold leading-tight tracking-tight">
            Pantau stok FEFO, cegah food waste, dan maksimalkan promo bahan kritis.
          </h1>
          <p className="hidden sm:block text-sm text-[#E8DDD0] mt-3 max-w-md leading-relaxed">
            Sistem inventaris internal 88-FEFO untuk Barista, Kepala Barista/Supervisor, dan Owner
            88 Coffee di Jl. Mruyung, Sudagaran, Kec. Banyumas.
          </p>
        </div>

        <p className="hidden lg:block text-xs text-[#E8DDD0]/80">
          Good Coffee, Good Time! · 88-FEFO v1.1
        </p>
      </div>

      {/* Panel Form Login Kanan */}
      <div className="flex-1 flex items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-md bg-white border border-[#E8DDD0] rounded-2xl overflow-hidden">
          <div className="px-6 pt-6 pb-4 border-b border-[#E8DDD0]">
            <h2 className="text-xl font-bold text-[#2B1D14]">Masuk ke Akun</h2>
            <p className="text-sm text-[#6E5D50] mt-1">
              Gunakan username dan password / PIN sesuai peran Anda.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {error && (
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[#B3261E]/10 border border-[#B3261E]/25 text-[#B3261E] text-sm">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="username" className="block text-sm font-semibold text-[#2B1D14] mb-1.5">
                Username
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#6E5D50] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Masukkan username"
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-[10px] border border-[#E8DDD0] bg-[#FAF6F0]/40 text-sm text-[#2B1D14] placeholder:text-[#6E5D50]/70 focus:outline-none focus:ring-2 focus:ring-[#96591F]/30 focus:border-[#96591F]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-semibold text-[#2B1D14] mb-1.5">
                Password / PIN
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#6E5D50] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password atau PIN"
                  className="w-full min-h-[44px] pl-10 pr-11 rounded-[10px] border border-[#E8DDD0] bg-[#FAF6F0]/40 text-sm text-[#2B1D14] placeholder:text-[#6E5D50]/70 focus:outline-none focus:ring-2 focus:ring-[#96591F]/30 focus:border-[#96591F]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6E5D50] hover:text-[#2B1D14] cursor-pointer p-1"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" size="lg" fullWidth disabled={submitting}>
              {submitting ? 'Memeriksa sesi...' : 'Masuk'}
            </Button>

            {/* Quick-fill akun demo untuk pengujian MPTIK */}
            <div className="pt-4 border-t border-[#E8DDD0]">
              <p className="text-xs font-medium text-[#6E5D50] mb-2">Akun Demo (PIN: 1234):</p>
              <div className="grid grid-cols-3 gap-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.username}
                    type="button"
                    onClick={() => {
                      setUsername(acc.username);
                      setPassword(acc.pin);
                      setError('');
                    }}
                    className="px-2 py-2 rounded-lg border border-[#E8DDD0] bg-[#FAF6F0] hover:bg-[#E8DDD0]/60 text-xs font-semibold text-[#4A2C17] transition-colors cursor-pointer"
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
