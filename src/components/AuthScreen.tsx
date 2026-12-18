import React, { useState } from 'react';
import { Lock, LogIn } from 'lucide-react';
import { LingnanCard, SealMarkIcon } from './LingnanMotifs';

interface AuthScreenProps {
  onLogin: (email: string, password: string) => Promise<void>;
  externalError: string | null;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onLogin, externalError }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg('Vui lòng nhập đầy đủ email và mật khẩu.');
      return;
    }
    setSubmitting(true);
    try {
      await onLogin(email, password);
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      if (
        raw.includes('auth/invalid-credential') ||
        raw.includes('auth/wrong-password') ||
        raw.includes('auth/user-not-found')
      ) {
        setErrorMsg('Email hoặc mật khẩu chưa đúng. Vui lòng kiểm tra lại.');
      } else if (raw.includes('auth/too-many-requests')) {
        setErrorMsg('Thử đăng nhập quá nhiều lần. Vui lòng đợi ít phút.');
      } else {
        setErrorMsg(raw);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const displayError = errorMsg || externalError;

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <SealMarkIcon className="w-12 h-12" />
          <p className="text-xs tracking-wider uppercase text-[#6B6560] font-medium">
            Quảng Châu · 5 ngày 4 đêm
          </p>
          <h1 className="font-serif-display text-3xl font-bold tracking-tight text-[#1C1917]">
            Canton Trip 2027
          </h1>
          <p className="text-sm text-[#6B6560] max-w-xs leading-relaxed">
            Sổ tay kế hoạch và chi tiêu riêng tư. Hoạt động cả khi ngoại tuyến.
          </p>
        </div>

        <LingnanCard className="p-6 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium text-[#1C1917] pb-2 border-b border-[#E7E2D8]">
              <Lock className="w-4 h-4 text-[#C8102E] shrink-0" />
              <span>Đăng nhập tài khoản đã cấp quyền</span>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="login-email" className="block text-sm font-medium text-[#1C1917]">
                Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="doanminhquan1108@gmail.com"
                className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#C8102E] focus:bg-white transition"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="login-password" className="block text-sm font-medium text-[#1C1917]">
                Mật khẩu
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu Firebase của bạn"
                className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#C8102E] focus:bg-white transition"
              />
            </div>

            {displayError && (
              <div
                role="alert"
                className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5 text-sm text-[#991B1B]"
              >
                {displayError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] rounded-xl bg-[#C8102E] hover:bg-[#A90D26] active:scale-[0.99] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition"
            >
              <LogIn className="w-4 h-4" />
              <span>{submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}</span>
            </button>

            <p className="text-xs text-[#6B6560] text-center leading-relaxed pt-1">
              Ứng dụng không hỗ trợ tự đăng ký. Email ngoài danh sách cấp quyền sẽ bị từ chối.
            </p>
          </form>
        </LingnanCard>
      </div>
    </div>
  );
};
