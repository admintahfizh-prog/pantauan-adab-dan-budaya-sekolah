import React from 'react';
import { Check, Palette, Sparkles, Star } from 'lucide-react';
import { ColorThemeConfig, ColorThemeId } from '../types';

export const COLOR_THEMES: ColorThemeConfig[] = [
  {
    id: 'zamrud',
    name: 'Zamrud Al-Azhar',
    tagline: 'Hijau Toska & Emas Berkah',
    badgeText: 'Khas Al-Azhar',
    gradientClass: 'from-emerald-600 via-teal-500 to-cyan-600',
    cardBgClass: 'from-emerald-50 via-teal-50/70 to-amber-50/50 dark:from-emerald-950/50 dark:via-teal-950/30 dark:to-slate-900',
    accentHex: '#059669',
    secondaryHex: '#f59e0b',
    cheerMessage: 'Alhamdulillah! Mari raih pahala sholat tepat waktu & adab mulia hari ini!',
  },
  {
    id: 'samudra',
    name: 'Samudra Bintang',
    tagline: 'Biru Laut & Langit Cerah',
    badgeText: 'Segar & Tenang',
    gradientClass: 'from-sky-500 via-blue-600 to-indigo-600',
    cardBgClass: 'from-sky-50 via-blue-50/70 to-cyan-50/60 dark:from-sky-950/50 dark:via-blue-950/30 dark:to-slate-900',
    accentHex: '#0284c7',
    secondaryHex: '#06b6d4',
    cheerMessage: 'Seluas samudra ilmu! Semangat tilawah Al-Qur’an dan berbuat baik kepada sesama!',
  },
  {
    id: 'mentari',
    name: 'Mentari Ceria',
    tagline: 'Kuning Pagi & Oranye Hangat',
    badgeText: 'Penuh Semangat',
    gradientClass: 'from-amber-500 via-orange-500 to-rose-500',
    cardBgClass: 'from-amber-50 via-orange-50/70 to-yellow-50/60 dark:from-amber-950/50 dark:via-orange-950/30 dark:to-slate-900',
    accentHex: '#ea580c',
    secondaryHex: '#eab308',
    cheerMessage: 'Secerah mentari pagi! Jangan lewatkan Sholat Subuh & Dhuha penuh berkah!',
  },
  {
    id: 'angkasa',
    name: 'Galaksi Angkasa',
    tagline: 'Ungu Kosmik & Bintang Neon',
    badgeText: 'Favorit Anak',
    gradientClass: 'from-violet-600 via-purple-600 to-fuchsia-600',
    cardBgClass: 'from-violet-50 via-purple-50/70 to-fuchsia-50/50 dark:from-violet-950/50 dark:via-purple-950/30 dark:to-slate-900',
    accentHex: '#7c3aed',
    secondaryHex: '#ec4899',
    cheerMessage: 'Meluncur setinggi bintang! Jadilah generasi muslim beradab tinggi dan cerdas!',
  },
  {
    id: 'sakura',
    name: 'Taman Sakura',
    tagline: 'Merah Muda & Rose Manis',
    badgeText: 'Ceria & Lembut',
    gradientClass: 'from-pink-500 via-rose-500 to-orange-400',
    cardBgClass: 'from-pink-50 via-rose-50/70 to-orange-50/40 dark:from-pink-950/50 dark:via-rose-950/30 dark:to-slate-900',
    accentHex: '#e11d48',
    secondaryHex: '#f472b6',
    cheerMessage: 'Harum semerbak kebaikan! Yuk hormati orang tua, guru, dan sayangi temanmu!',
  },
  {
    id: 'pelangi',
    name: 'Pelangi Ceria',
    tagline: 'Warna-Warni Penuh Senyum',
    badgeText: 'Super Berwarna',
    gradientClass: 'from-blue-500 via-emerald-500 via-amber-500 to-rose-500',
    cardBgClass: 'from-indigo-50 via-emerald-50/60 to-amber-50/60 dark:from-indigo-950/40 dark:via-emerald-950/30 dark:to-slate-900',
    accentHex: '#4f46e5',
    secondaryHex: '#10b981',
    cheerMessage: 'Hari penuh warna kebaikan! Setiap ibadah dan adab baikmu membuat hati bahagia!',
  },
];

export const ThemeIllustration: React.FC<{
  themeId: ColorThemeId;
  className?: string;
}> = ({ themeId, className = 'w-12 h-12' }) => {
  switch (themeId) {
    case 'zamrud':
      return (
        <svg viewBox="0 0 80 80" className={className} fill="none">
          <circle cx="40" cy="40" r="36" fill="#10B981" fillOpacity="0.18" />
          <path d="M22 56C22 39 40 30 40 20C40 30 58 39 58 56H22Z" fill="#059669" />
          <rect x="18" y="56" width="44" height="6" rx="3" fill="#047857" />
          <circle cx="56" cy="22" r="7" fill="#FBBF24" />
          <circle cx="59" cy="20" r="5.5" fill="#D1FAE5" />
          <circle cx="24" cy="24" r="2.5" fill="#F59E0B" />
        </svg>
      );
    case 'samudra':
      return (
        <svg viewBox="0 0 80 80" className={className} fill="none">
          <circle cx="40" cy="40" r="36" fill="#0EA5E9" fillOpacity="0.18" />
          <path
            d="M14 48C22 42 30 54 40 48C50 42 58 54 66 48V60H14V48Z"
            fill="#0284C7"
          />
          <path
            d="M14 56C24 51 32 61 42 56C52 51 58 61 66 56V64H14V56Z"
            fill="#38BDF8"
          />
          <polygon
            points="40,14 44,24 55,25 46,32 49,42 40,36 31,42 34,32 25,25 36,24"
            fill="#FACC15"
          />
        </svg>
      );
    case 'mentari':
      return (
        <svg viewBox="0 0 80 80" className={className} fill="none">
          <circle cx="40" cy="40" r="36" fill="#F97316" fillOpacity="0.18" />
          <circle cx="40" cy="40" r="16" fill="#F59E0B" />
          <circle cx="40" cy="40" r="11" fill="#FDE047" />
          <path
            d="M40 12V19M40 61V68M12 40H19M61 40H68M20 20L25 25M55 55L60 60M60 20L55 25M25 55L20 60"
            stroke="#EA580C"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'angkasa':
      return (
        <svg viewBox="0 0 80 80" className={className} fill="none">
          <circle cx="40" cy="40" r="36" fill="#8B5CF6" fillOpacity="0.18" />
          <ellipse
            cx="40"
            cy="42"
            rx="28"
            ry="10"
            transform="rotate(-20 40 42)"
            stroke="#F472B6"
            strokeWidth="4"
          />
          <circle cx="40" cy="40" r="15" fill="#7C3AED" />
          <circle cx="22" cy="22" r="3" fill="#FDE047" />
          <circle cx="60" cy="24" r="2.5" fill="#38BDF8" />
          <circle cx="56" cy="58" r="3" fill="#F472B6" />
        </svg>
      );
    case 'sakura':
      return (
        <svg viewBox="0 0 80 80" className={className} fill="none">
          <circle cx="40" cy="40" r="36" fill="#F43F5E" fillOpacity="0.16" />
          <circle cx="40" cy="24" r="10" fill="#FB7185" />
          <circle cx="55" cy="35" r="10" fill="#F43F5E" />
          <circle cx="49" cy="53" r="10" fill="#FB7185" />
          <circle cx="31" cy="53" r="10" fill="#F43F5E" />
          <circle cx="25" cy="35" r="10" fill="#FB7185" />
          <circle cx="40" cy="40" r="8" fill="#FEF08A" />
        </svg>
      );
    case 'pelangi':
    default:
      return (
        <svg viewBox="0 0 80 80" className={className} fill="none">
          <path
            d="M14 54C14 36 25 24 40 24C55 24 66 36 66 54"
            stroke="#EF4444"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M20 54C20 39 29 30 40 30C51 30 60 39 60 54"
            stroke="#F59E0B"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M26 54C26 43 32 36 40 36C48 36 54 43 54 54"
            stroke="#10B981"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M32 54C32 47 35 42 40 42C45 42 48 47 48 54"
            stroke="#3B82F6"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <circle cx="20" cy="56" r="7" fill="#FFFFFF" />
          <circle cx="60" cy="56" r="7" fill="#FFFFFF" />
        </svg>
      );
  }
};

interface ThemePickerBarProps {
  selectedTheme: ColorThemeId;
  onSelectTheme: (theme: ColorThemeId) => void;
  compact?: boolean;
}

export const ThemePickerBar: React.FC<ThemePickerBarProps> = ({
  selectedTheme,
  onSelectTheme,
  compact = false,
}) => {
  if (compact) {
    return (
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 dark:text-slate-200 mr-1">
          <Palette className="w-3.5 h-3.5 text-amber-500" />
          Tema Ceria:
        </span>
        {COLOR_THEMES.map((t) => {
          const isActive = selectedTheme === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectTheme(t.id)}
              className={`group relative flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                isActive
                  ? `bg-gradient-to-r ${t.gradientClass} text-white shadow-md scale-[1.03]`
                  : 'bg-white/90 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:scale-[1.02]'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/60"
                style={{ backgroundColor: isActive ? '#ffffff' : t.accentHex }}
              />
              <span>{t.name}</span>
              {isActive && <Check className="w-3 h-3 stroke-[3]" />}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
            <Palette className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              Pilih Tampilan Warna Favoritmu!
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Klik salah satu tema warna di bawah agar tampilan aplikasi makin seru & menyenangkan
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {COLOR_THEMES.map((theme) => {
          const isSelected = selectedTheme === theme.id;
          return (
            <button
              key={theme.id}
              type="button"
              onClick={() => onSelectTheme(theme.id)}
              className={`group relative flex flex-col justify-between rounded-2xl p-3 text-left transition-all cursor-pointer overflow-hidden border-2 ${
                isSelected
                  ? 'border-slate-900 dark:border-white shadow-lg scale-[1.02]'
                  : 'border-transparent hover:border-slate-300 dark:hover:border-slate-700 shadow-xs hover:scale-[1.01]'
              }`}
            >
              {/* Vibrant Gradient Header Strip */}
              <div
                className={`absolute inset-0 bg-gradient-to-br ${theme.gradientClass} opacity-90 group-hover:opacity-100 transition-opacity`}
              />

              {/* Soft decorative circles */}
              <div className="absolute -right-4 -bottom-4 w-16 h-16 rounded-full bg-white/15 pointer-events-none" />
              <div className="absolute right-2 top-2">
                {isSelected ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold text-slate-900 shadow-xs">
                    <Check className="w-3 h-3 stroke-[3]" />
                    Aktif
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full bg-black/20 px-2 py-0.5 text-[10px] font-semibold text-white/95">
                    {theme.badgeText}
                  </span>
                )}
              </div>

              <div className="relative z-10 flex items-center gap-2.5 mt-1">
                <div className="w-10 h-10 rounded-xl bg-white/95 shadow-xs flex items-center justify-center shrink-0">
                  <ThemeIllustration themeId={theme.id} className="w-8 h-8" />
                </div>
                <div className="min-w-0 pr-6">
                  <div className="text-xs sm:text-sm font-extrabold text-white drop-shadow-xs truncate">
                    {theme.name}
                  </div>
                  <div className="text-[11px] text-white/90 font-medium truncate">
                    {theme.tagline}
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const KidFriendlyHeroBanner: React.FC<{
  selectedTheme: ColorThemeId;
  onSelectTheme: (theme: ColorThemeId) => void;
  studentName?: string;
  studentKelas?: string;
  logoUrl?: string;
}> = ({ selectedTheme, onSelectTheme, studentName, studentKelas, logoUrl }) => {
  const activeConfig =
    COLOR_THEMES.find((t) => t.id === selectedTheme) || COLOR_THEMES[0];

  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-gradient-to-r ${activeConfig.gradientClass} p-4 sm:p-5 text-white shadow-md no-print transition-all`}
    >
      {/* Decorative Playful Background Shapes */}
      <div className="absolute -top-10 -right-10 w-36 h-36 rounded-full bg-white/10 pointer-events-none" />
      <div className="absolute -bottom-12 right-24 w-28 h-28 rounded-full bg-white/10 pointer-events-none" />

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-white/95 p-1.5 shadow-md flex items-center justify-center shrink-0">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt="Logo Sekolah"
                className="max-h-full max-w-full object-contain"
              />
            ) : (
              <ThemeIllustration themeId={activeConfig.id} className="w-11 h-11" />
            )}
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/20 backdrop-blur-xs px-2.5 py-0.5 text-[11px] font-bold text-white mb-1">
              <Star className="w-3 h-3 fill-yellow-300 text-yellow-300" />
              <span>
                Tema {activeConfig.name} ·{' '}
                {studentName ? `Halo, ${studentName} (Kelas ${studentKelas || ''})!` : 'Semangat Anak Sholeh & Sholehah!'}
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-white drop-shadow-xs">
              {activeConfig.cheerMessage}
            </h2>
          </div>
        </div>

        {/* Quick 1-Click Colorful Theme Pills for Kids */}
        <div className="flex flex-wrap items-center gap-1.5 bg-black/15 backdrop-blur-xs p-2 rounded-xl">
          <span className="text-[11px] font-bold text-white/90 px-1.5 flex items-center gap-1">
            <Palette className="w-3.5 h-3.5" />
            Ganti Warna:
          </span>
          {COLOR_THEMES.map((t) => {
            const isCurrent = t.id === selectedTheme;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTheme(t.id)}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition-all cursor-pointer ${
                  isCurrent
                    ? 'bg-white text-slate-900 shadow-xs scale-105'
                    : 'bg-white/15 text-white hover:bg-white/30'
                }`}
                title={`Pilih tampilan ${t.name}`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0 border border-white"
                  style={{ backgroundColor: t.accentHex }}
                />
                <span>{t.name.split(' ')[0]}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
