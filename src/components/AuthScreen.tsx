import React, { useState } from 'react';
import { Lock, LogIn } from 'lucide-react';
import { BangkokSkylineSvg, LotusBudIcon, ThaiKanokCard } from './BangkokMotifs';

interface AuthScreenProps {
  onLogin: (email: string, password: string) => Promise<void>;
  onGoogleLogin: () => Promise<void>;
  externalError: string | null;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onLogin,
  onGoogleLogin,
  externalError,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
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
      } else if (raw.includes('auth/operation-not-allowed')) {
        setErrorMsg(
          'Đăng nhập bằng email/mật khẩu chưa được bật trên Firebase mới. Hãy dùng nút "Đăng nhập bằng Google" bên dưới.'
        );
      } else if (raw.includes('auth/too-many-requests')) {
        setErrorMsg('Thử đăng nhập quá nhiều lần. Vui lòng đợi ít phút.');
      } else {
        setErrorMsg(raw);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setGoogleSubmitting(true);
    try {
      await onGoogleLogin();
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      if (raw.includes('auth/popup-closed-by-user')) {
        setErrorMsg(null);
      } else if (raw.includes('auth/popup-blocked')) {
        setErrorMsg('Trình duyệt đã chặn cửa sổ đăng nhập Google. Hãy cho phép popup và thử lại.');
      } else {
        setErrorMsg(raw);
      }
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const displayError = errorMsg || externalError;
  const busy = submitting || googleSubmitting;

  return (
    <div className="min-h-screen bg-[#0B1220] text-[#F8FAFC] flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <LotusBudIcon className="w-12 h-12" />
          <BangkokSkylineSvg className="h-12 w-auto opacity-85" />
          <h1 className="font-serif-display text-3xl font-bold tracking-tight text-[#F8FAFC]">
            Bangkok Trip
          </h1>
          <p className="text-sm text-[#94A3B8] max-w-xs leading-relaxed">
            Sổ tay kế hoạch và chi tiêu riêng tư. Hoạt động cả khi ngoại tuyến.
          </p>
        </div>

        <ThaiKanokCard className="p-6 shadow-sm">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium text-[#F8FAFC] pb-2 border-b border-[#24324A]">
              <Lock className="w-4 h-4 text-[#D4A437] shrink-0" />
              <span>Đăng nhập tài khoản đã cấp quyền</span>
            </div>

            {displayError && (
              <div
                role="alert"
                className="rounded-xl bg-[#C8102E]/15 border border-[#C8102E]/45 px-3.5 py-2.5 text-sm text-[#FCA5A5]"
              >
                {displayError}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={busy}
              className="w-full min-h-[48px] rounded-xl bg-[#D4A437] hover:bg-[#E5BC5E] active:scale-[0.99] disabled:opacity-60 text-[#0B1220] font-semibold text-sm flex items-center justify-center gap-2.5 transition"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
                <path
                  fill="#0B1220"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"
                />
              </svg>
              <span>{googleSubmitting ? 'Đang mở Google...' : 'Đăng nhập bằng Google'}</span>
            </button>

            <div className="flex items-center gap-3 text-[11px] uppercase tracking-wider text-[#64748B]">
              <span className="h-px flex-1 bg-[#24324A]" />
              <span>hoặc email</span>
              <span className="h-px flex-1 bg-[#24324A]" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="login-email" className="block text-sm font-medium text-[#F8FAFC]">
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
                  className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#94A3B8]/60 focus:outline-none focus:border-[#D4A437] transition"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="login-password" className="block text-sm font-medium text-[#F8FAFC]">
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
                  className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#94A3B8]/60 focus:outline-none focus:border-[#D4A437] transition"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[44px] rounded-xl bg-[#162238] hover:bg-[#1E2E4A] border border-[#24324A] active:scale-[0.99] disabled:opacity-60 text-[#F8FAFC] font-medium text-sm flex items-center justify-center gap-2 transition"
              >
                <LogIn className="w-4 h-4 text-[#D4A437]" />
                <span>{submitting ? 'Đang đăng nhập...' : 'Đăng nhập bằng email'}</span>
              </button>
            </form>

            <p className="text-xs text-[#94A3B8] text-center leading-relaxed pt-1">
              Ứng dụng không hỗ trợ tự đăng ký. Email ngoài danh sách cấp quyền sẽ bị từ chối.
            </p>
          </div>
        </ThaiKanokCard>
      </div>
    </div>
  );
};
