import React, { useState } from 'react';
import { 
  Eye, 
  EyeOff, 
  ArrowUpRight, 
  Info, 
  ArrowLeft, 
  Check, 
  ShieldCheck,
  Upload,
  User as UserIcon
} from 'lucide-react';
import { useAccounting } from '../../context/AccountingContext';
import { User } from '../../types/accounting';
import { PRESET_BACKGROUNDS } from '../../views/WebAppearanceView';
import { compressImage } from '../../lib/imageCompressor';

interface AuthGateProps {
  onAuthenticated: (user: User) => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({ onAuthenticated }) => {
  const { login, register, settings, enterDemoMode } = useAccounting();

  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Register fields
  const [regFullName, setRegFullName] = useState('');
  const [regPosition, setRegPosition] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regSpecialCode, setRegSpecialCode] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regAvatarUrl, setRegAvatarUrl] = useState('');
  const [isCompressingAvatar, setIsCompressingAvatar] = useState(false);

  // Alerts
  const [alertInfo, setAlertInfo] = useState<{ message: string; type: 'error' | 'warning' | 'success' } | null>(null);

  // Transition screen state (5 seconds)
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [transitionUser, setTransitionUser] = useState<User | null>(null);
  const [countdown, setCountdown] = useState(5);
  const [progressWidth, setProgressWidth] = useState(0);

  // Background, quote, logo, and positioning from settings
  const bgImage = settings.loginBgImage || PRESET_BACKGROUNDS[0].url;
  const bootingBg = settings.bootingBgImage || 'https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?q=80&w=1920&auto=format&fit=crop';
  const bootingBgPosX = settings.bootingBgPosX ?? 50;
  const bootingBgPosY = settings.bootingBgPosY ?? 50;
  const bootingBgZoom = settings.bootingBgZoom ?? 100;
  const bootingOverlayClass = settings.bootingOverlayDarkness === 'light'
    ? 'bg-gradient-to-t from-slate-950/75 via-slate-900/40 to-slate-950/50'
    : settings.bootingOverlayDarkness === 'medium'
    ? 'bg-gradient-to-t from-slate-950/85 via-slate-900/60 to-slate-950/75'
    : 'bg-gradient-to-t from-[#020b18]/95 via-[#06203d]/70 to-[#04162a]/90';
  const loginQuote = settings.loginQuote || 'Driving sustainable energy excellence through decisive leadership, asset intelligence, and synchronized executive oversight.';
  const loginSubtitle = settings.loginSubtitle || 'Please enter your corporate credentials to access the executive portal.';
  const loginLogo = settings.loginLogoUrl || './assets/NBE_white.png';
  const logoHeight = settings.loginLogoHeight || 48;
  const bgPosX = settings.loginBgPosX ?? 50;
  const bgPosY = settings.loginBgPosY ?? 50;
  const bgZoom = settings.loginBgZoom ?? 100;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAlertInfo(null);

    const res = await login(username, password);
    if (res.success && res.user) {
      startTransition(res.user);
    } else {
      setAlertInfo({
        message: res.message,
        type: res.isPending ? 'warning' : 'error'
      });
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      alert('Ukuran file maksimal 10MB.');
      return;
    }

    try {
      setIsCompressingAvatar(true);
      const compressed = await compressImage(file, 256, 256, 0.85);
      setRegAvatarUrl(compressed);
    } catch (err: any) {
      alert('Gagal mengompres foto profil: ' + (err.message || err));
    } finally {
      setIsCompressingAvatar(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAlertInfo(null);

    const res = await register({
      fullName: regFullName,
      position: regPosition,
      username: regUsername,
      password: regPassword,
      specialCode: regSpecialCode || '-',
      avatarUrl: regAvatarUrl || undefined
    });

    if (res.success) {
      setAlertInfo({
        message: res.message,
        type: 'warning'
      });
      // Clear inputs
      setRegFullName('');
      setRegPosition('');
      setRegUsername('');
      setRegPassword('');
      setRegSpecialCode('');
      setRegAvatarUrl('');
      setTimeout(() => {
        setAuthTab('login');
      }, 3500);
    } else {
      setAlertInfo({
        message: res.message,
        type: 'error'
      });
    }
  };

  const startTransition = (user: User) => {
    setTransitionUser(user);
    setIsTransitioning(true);
    setCountdown(5);
    setProgressWidth(0);

    let timeLeft = 50; // 50 x 100ms = 5.0 seconds
    const interval = setInterval(() => {
      timeLeft--;
      const progress = ((50 - timeLeft) / 50) * 100;
      setProgressWidth(progress);
      setCountdown(Math.ceil(timeLeft / 10));

      if (timeLeft <= 0) {
        clearInterval(interval);
        setIsTransitioning(false);
        onAuthenticated(user);
      }
    }, 100);
  };

  // 5-SECOND TRANSITION / BOOTING SCREEN (Clean Corporate, Non-AI Look)
  if (isTransitioning && transitionUser) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col items-center justify-center p-6 select-none overflow-hidden">
        {/* Booting Background Image with custom crop/position/zoom */}
        {bootingBg && (
          <div className="absolute inset-0 overflow-hidden">
            <img 
              src={bootingBg} 
              alt="Booting Background" 
              style={{
                objectPosition: `${bootingBgPosX}% ${bootingBgPosY}%`,
                transform: `scale(${bootingBgZoom / 100})`,
                transformOrigin: `${bootingBgPosX}% ${bootingBgPosY}%`
              }}
              className="w-full h-full object-cover transition-all duration-300" 
            />
          </div>
        )}
        {/* Atmospheric Dark Overlay */}
        <div className={`absolute inset-0 ${bootingOverlayClass}`} />

        <div className="relative z-10 max-w-md w-full text-center space-y-6 animate-fadeIn">
          {/* User Profile Avatar OR Clean Company Logo (Tanpa outline AI / pulsating border) */}
          {transitionUser.avatarUrl ? (
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden border border-white/25 shadow-2xl mx-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-1">
              <img 
                src={transitionUser.avatarUrl} 
                alt={transitionUser.fullName} 
                className="w-full h-full object-cover rounded-xl"
              />
            </div>
          ) : (
            <div className="mx-auto flex items-center justify-center mb-2">
              <img 
                src={loginLogo && !loginLogo.includes('_white') ? loginLogo : './assets/NBE_white.png'} 
                alt="Logo Perusahaan" 
                onError={(e) => {
                  const target = e.currentTarget;
                  if (!target.src.endsWith('/assets/NBE_white.png')) target.src = './assets/NBE_white.png';
                }}
                style={{ height: `${Math.max(48, Math.min(84, logoHeight + 16))}px`, width: 'auto' }}
                className="max-w-[220px] object-contain drop-shadow-md" 
              />
            </div>
          )}

          <div className="space-y-2">
            {/* Nama Lengkap User Terdaftar */}
            <h2 className="text-2xl sm:text-3xl font-black text-white tracking-wide">
              {transitionUser.fullName}
            </h2>
            <div className="h-1 w-12 bg-sky-400 mx-auto rounded-full"></div>
            {/* Jabatan User: Tanpa tanda petik, warna kontras biru muda elegan */}
            <p className="text-sm sm:text-base font-semibold text-sky-300 tracking-wide">
              Selamat Datang Kembali ({transitionUser.position})
            </p>
            <p className="text-xs text-slate-300 font-normal">
              Menyiapkan buku besar, neraca, dan lembar kerja akuntansi...
            </p>
          </div>

          {/* Progress bar 5 seconds */}
          <div className="w-full bg-slate-800/80 h-2 rounded-full overflow-hidden border border-slate-700/80 backdrop-blur-xs">
            <div 
              className="h-full bg-gradient-to-r from-blue-500 via-sky-400 to-cyan-400 rounded-full transition-all duration-100 ease-linear"
              style={{ width: `${progressWidth}%` }}
            />
          </div>

          <div className="text-[11px] text-slate-400 font-mono">
            Membuka SPECTRA dalam <span className="text-sky-300 font-bold">{countdown}</span> detik...
          </div>
        </div>
      </div>
    );
  }

  // Overlay opacity class
  const overlayClass = settings.loginOverlayDarkness === 'light'
    ? 'bg-gradient-to-t from-slate-950/75 via-slate-900/40 to-slate-950/50'
    : settings.loginOverlayDarkness === 'medium'
    ? 'bg-gradient-to-t from-slate-950/85 via-slate-900/60 to-slate-950/75'
    : 'bg-gradient-to-t from-[#020b18]/95 via-[#06203d]/70 to-[#04162a]/90';

  // AUTHENTICATION SCREEN: 65% BACKGROUND & 35% LOGIN PANEL RATIO
  return (
    <div className="fixed inset-0 z-50 flex flex-col lg:flex-row bg-white overflow-y-auto">
      
      {/* 1. Left Side: Corporate Hero Banner (60% width on desktop, compact crisp banner on mobile) */}
      <div className="relative w-full lg:w-[58%] min-h-[164px] sm:min-h-[210px] lg:min-h-screen shrink-0 bg-slate-950 flex flex-col justify-between p-5 sm:p-10 lg:p-14 overflow-hidden">
        
        {/* Dynamic Background Photo with interactive framing & crop */}
        <div className="absolute inset-0 overflow-hidden">
          <img 
            src={bgImage} 
            alt="Corporate Facility" 
            onError={(e) => {
              const target = e.currentTarget;
              if (target.src !== PRESET_BACKGROUNDS[0].url) target.src = PRESET_BACKGROUNDS[0].url;
            }}
            style={{
              objectPosition: `${bgPosX}% ${bgPosY}%`,
              transform: `scale(${bgZoom / 100})`,
              transformOrigin: `${bgPosX}% ${bgPosY}%`
            }}
            className="w-full h-full object-cover"
          />
        </div>
        
        {/* Deep Industrial Navy Overlay */}
        <div className={`absolute inset-0 ${overlayClass}`} />

        {/* Top Left: Logo */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <img 
            src={loginLogo} 
            alt="Logo Perusahaan" 
            onError={(e) => {
              const target = e.currentTarget;
              if (!target.src.endsWith('/assets/NBE_white.png')) target.src = './assets/NBE_white.png';
            }}
            style={{ height: `${Math.min(52, logoHeight)}px`, width: 'auto' }}
            className="max-w-[180px] sm:max-w-[220px] object-contain" 
          />
          <span className="lg:hidden text-[11px] font-semibold uppercase tracking-wider text-sky-200 bg-slate-900/70 px-2.5 py-1 rounded border border-white/15">
            SPECTRA Cloud
          </span>
        </div>

        {/* Bottom Left: Corporate Quote / Slogan */}
        <div className="relative z-10 max-w-xl pt-4 sm:pt-8">
          <p className="text-white text-xs sm:text-base lg:text-lg font-medium leading-relaxed">
            “{loginQuote}”
          </p>
        </div>

      </div>

      {/* 2. Right Side: Clean White Login Form Screen */}
      <div className="w-full lg:w-[42%] shrink-0 relative z-10 flex items-center justify-center p-5 sm:p-10 lg:p-12 bg-white">
        <div className="max-w-sm w-full space-y-5">
          
          {/* Header Title */}
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              {authTab === 'login' ? 'Masuk ke SPECTRA' : 'Daftar Akun Baru'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {authTab === 'login' 
                ? loginSubtitle 
                : 'Lengkapi formulir di bawah ini untuk mengajukan akses akun ke sistem SPECTRA.'}
            </p>
          </div>

          {/* Notification Banner */}
          {alertInfo && (
            <div className={`p-3.5 rounded-xl text-xs font-medium space-y-1 ${
              alertInfo.type === 'error'
                ? 'bg-rose-50 text-rose-800 border border-rose-200'
                : alertInfo.type === 'warning'
                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
            }`}>
              <span dangerouslySetInnerHTML={{ __html: alertInfo.message }} />
            </div>
          )}

          {/* LOGIN FORM */}
          {authTab === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-5">
              
              {/* Field 1: Corporate ID or Email */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Corporate ID or Email
                </label>
                <input 
                  type="text" 
                  required 
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  placeholder="Username atau ID Korporat" 
                  className="w-full min-h-[44px] bg-white border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-sky-700 focus:ring-2 focus:ring-sky-100 focus:outline-none transition-colors font-medium"
                />
              </div>

              {/* Field 2: Password */}
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="text-xs font-semibold text-slate-700">
                    Password
                  </label>
                  <button 
                    type="button" 
                    onClick={() => alert("Untuk mereset password, silakan hubungi Direktur Utama atau Administrator sistem SPECTRA.")}
                    className="text-xs font-semibold text-sky-700 hover:text-sky-800 hover:underline cursor-pointer min-h-[32px] px-1"
                  >
                    Lupa password?
                  </button>
                </div>
                <div className="relative">
                  <input 
                    type={showPassword ? 'text' : 'password'}
                    required 
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••" 
                    className="w-full min-h-[44px] bg-white border border-slate-300 rounded-lg px-3.5 pr-12 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-sky-700 focus:ring-2 focus:ring-sky-100 focus:outline-none transition-colors font-medium tracking-normal"
                  />
                  <button 
                    type="button" 
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-slate-500 hover:text-slate-700 cursor-pointer rounded-md"
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    title={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Sign In Button */}
              <button 
                type="submit" 
                className="w-full min-h-[44px] bg-sky-700 hover:bg-sky-800 text-white font-semibold text-sm py-2.5 rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>Sign In</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>

              {/* Info Box */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
                <Info className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
                <div>
                  Login pertama kali? Ubah password di <strong className="text-slate-800 font-semibold">Pengaturan Akun</strong> setelah masuk.
                </div>
              </div>

              {/* Quick Actions, Client Demo Mode & Registration */}
              <div className="pt-2 border-t border-slate-100 flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const demoUser = enterDemoMode();
                    startTransition(demoUser);
                  }}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Masuk Mode Demo Klien (Data Simulasi Aman)</span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                </button>
                <p className="text-[11px] text-slate-500 text-center leading-snug">
                  Mode Demo menggunakan data contoh terisolasi di browser. Tidak terhubung ke pembukuan Production.
                </p>
                <button 
                  type="button" 
                  onClick={() => { setAuthTab('register'); setAlertInfo(null); }}
                  className="min-h-[40px] px-3 text-xs font-semibold text-sky-700 hover:text-sky-800 cursor-pointer"
                >
                  Belum memiliki akun? Daftar Akun Baru
                </button>
              </div>

            </form>
          ) : (
            /* REGISTER FORM */
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              
              {/* Profile Photo Upload Field */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between">
                  <span>Foto Profil Pengguna</span>
                  {regAvatarUrl && (
                    <button 
                      type="button" 
                      onClick={() => setRegAvatarUrl('')}
                      className="text-[10px] text-rose-600 hover:underline font-semibold cursor-pointer"
                    >
                      Hapus Foto
                    </button>
                  )}
                </label>
                <div className="flex items-center gap-3">
                  <div className="w-13 h-13 rounded-xl border border-blue-200 bg-[#eef4ff] flex items-center justify-center overflow-hidden shrink-0 shadow-2xs">
                    {regAvatarUrl ? (
                      <img src={regAvatarUrl} alt="Preview Foto" className="w-full h-full object-cover" />
                    ) : (
                      <UserIcon className="w-6 h-6 text-blue-400" />
                    )}
                  </div>
                  <label className="flex-1 flex items-center justify-center gap-2 border-2 border-dashed border-blue-200 hover:border-blue-500 hover:bg-blue-50/40 rounded-xl px-3 py-2.5 text-center cursor-pointer transition">
                    <Upload className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span className="text-xs font-semibold text-blue-700">
                      {isCompressingAvatar ? 'Mengompres...' : regAvatarUrl ? 'Ganti Foto Profil' : 'Unggah Foto Profil'}
                    </span>
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={handleAvatarUpload} 
                      className="hidden" 
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nama Lengkap</label>
                <input 
                  type="text" 
                  required 
                  value={regFullName}
                  onChange={e => setRegFullName(e.target.value)}
                  placeholder="Nama lengkap Anda..." 
                  className="w-full bg-[#eef4ff] border border-blue-200/90 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Jabatan / Posisi</label>
                <input 
                  type="text" 
                  required 
                  value={regPosition}
                  onChange={e => setRegPosition(e.target.value)}
                  placeholder="Contoh: Manajer Operasional..." 
                  className="w-full bg-[#eef4ff] border border-blue-200/90 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Username Baru</label>
                <input 
                  type="text" 
                  required 
                  value={regUsername}
                  onChange={e => setRegUsername(e.target.value)}
                  placeholder="Username unik..." 
                  className="w-full bg-[#eef4ff] border border-blue-200/90 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Password Baru</label>
                <div className="relative">
                  <input 
                    type={showRegPassword ? 'text' : 'password'}
                    required 
                    value={regPassword}
                    onChange={e => setRegPassword(e.target.value)}
                    placeholder="Minimal 6 karakter..." 
                    className="w-full bg-[#eef4ff] border border-blue-200/90 rounded-xl px-3.5 pr-10 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-blue-600 focus:outline-none"
                  />
                  <button 
                    type="button" 
                    onClick={() => setShowRegPassword(!showRegPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Kode Spesial Otorisasi (Opsional)</label>
                <input 
                  type="text" 
                  value={regSpecialCode}
                  onChange={e => setRegSpecialCode(e.target.value)}
                  placeholder="Kosongkan jika staf biasa..." 
                  className="w-full bg-[#eef4ff] border border-blue-200/90 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-blue-600 focus:outline-none font-mono"
                />
              </div>

              <button 
                type="submit" 
                className="w-full bg-[#2563eb] hover:bg-blue-700 text-white font-bold text-xs py-3 rounded-xl shadow-md flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Kirim Permohonan Akun</span>
              </button>

              <div className="text-center pt-2">
                <button 
                  type="button"
                  onClick={() => { setAuthTab('login'); setAlertInfo(null); }}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900 flex items-center justify-center gap-1 mx-auto cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali ke Halaman Masuk</span>
                </button>
              </div>
            </form>
          )}

          {/* Copyright Footer */}
          <div className="text-center text-[11px] text-slate-400 pt-3">
            © 2026 PT Nirwana Bhumi Energy. All rights reserved.
          </div>

        </div>
      </div>

    </div>
  );
};
