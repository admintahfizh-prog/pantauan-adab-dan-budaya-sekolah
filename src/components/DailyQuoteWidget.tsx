import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Heart,
  MessageCircle,
  RefreshCw,
  Share2,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  getDailyIslamicQuote,
  getQuoteByIndex,
  ISLAMIC_QUOTES,
  IslamicQuote,
} from '../data/islamicQuotes';

interface DailyQuoteWidgetProps {
  userName?: string;
  className?: string;
  compact?: boolean;
}

export const DailyQuoteWidget: React.FC<DailyQuoteWidgetProps> = ({
  userName,
  className = '',
  compact = false,
}) => {
  const todayQuote = getDailyIslamicQuote();
  const defaultIndex = ISLAMIC_QUOTES.findIndex((q) => q.id === todayQuote.id);

  const [currentIndex, setCurrentIndex] = useState<number>(
    defaultIndex >= 0 ? defaultIndex : 0
  );
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [likes, setLikes] = useState<Record<string, boolean>>({});

  const currentQuote: IslamicQuote = getQuoteByIndex(currentIndex);
  const isToday = currentQuote.id === todayQuote.id;
  const isLiked = !!likes[currentQuote.id];

  const handleCopy = () => {
    const text = `📖 *MUTIARA HIKMAH HARIAN*\nSMP Islam Al Azhar 21 Sukoharjo\n\n${currentQuote.arabic}\n\n${currentQuote.translation}\n\n📌 *Sumber:* ${currentQuote.source}\n💡 *Hikmah:* ${currentQuote.lesson}\n\nSemoga menjadi penyemangat adab dan ibadah kita hari ini. Aamiin 🤲`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const handleShareWhatsApp = () => {
    const text = `Assalamu'alaikum wr. wb. 🌸\n\n*MUTIARA HIKMAH HARIAN*\nPantauan Adab & Ibadah SMP Islam Al Azhar 21 Sukoharjo:\n\n${currentQuote.arabic}\n\n${currentQuote.translation}\n\n📌 *Sumber:* ${currentQuote.source}\n💡 *Hikmah:* ${currentQuote.lesson}\n\n_Mari istiqomah dalam ibadah dan berakhlak mulia._\n${window.location.origin}`;
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  const handleSpeak = () => {
    if (!('speechSynthesis' in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(
      `${currentQuote.translation}. Sumber: ${currentQuote.source}. Hikmah: ${currentQuote.lesson}`
    );
    utterance.lang = 'id-ID';
    utterance.rate = 0.95;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const toggleLike = () => {
    setLikes((prev) => ({
      ...prev,
      [currentQuote.id]: !prev[currentQuote.id],
    }));
  };

  const nextQuote = () => {
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
    setCurrentIndex((prev) => (prev + 1) % ISLAMIC_QUOTES.length);
  };

  const prevQuote = () => {
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
    setCurrentIndex((prev) => (prev - 1 + ISLAMIC_QUOTES.length) % ISLAMIC_QUOTES.length);
  };

  const resetToToday = () => {
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
    setCurrentIndex(defaultIndex >= 0 ? defaultIndex : 0);
  };

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-emerald-200/80 dark:border-emerald-800/60 bg-gradient-to-br from-emerald-50/90 via-teal-50/50 to-amber-50/40 dark:from-emerald-950/40 dark:via-slate-900/60 dark:to-teal-950/30 p-4 sm:p-6 shadow-sm hover:shadow-md transition-all ${className}`}
    >
      {/* Decorative Islamic Geometric Pattern / Aura */}
      <div className="absolute -top-12 -right-12 w-44 h-44 rounded-full bg-emerald-400/10 dark:bg-emerald-500/10 blur-2xl pointer-events-none" />
      <div className="absolute -bottom-10 -left-10 w-36 h-36 rounded-full bg-amber-400/10 dark:bg-amber-500/10 blur-xl pointer-events-none" />

      {/* Header bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-emerald-100 dark:border-emerald-800/40">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shadow-sm">
            <Sparkles className="w-4 h-4 text-amber-200" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                Mutiara Hikmah Pagi
              </span>
              {isToday ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-emerald-600 text-white px-2 py-0.5 rounded-full shadow-xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-pulse" />
                  Hari Ini
                </span>
              ) : (
                <button
                  onClick={resetToToday}
                  className="text-[10px] font-medium text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-0.5"
                >
                  <RefreshCw className="w-2.5 h-2.5" /> Kembali ke Hari Ini
                </button>
              )}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Penyemangat ibadah & adab islami harian
            </p>
          </div>
        </div>

        {/* Theme Pill & Pagination */}
        <div className="flex items-center gap-1.5">
          <span className="hidden sm:inline-block text-[11px] font-medium bg-amber-100/80 dark:bg-amber-900/40 text-amber-900 dark:text-amber-200 border border-amber-300/50 px-2.5 py-0.5 rounded-full">
            {currentQuote.theme}
          </span>
          <div className="flex items-center bg-white/80 dark:bg-slate-800/80 rounded-lg p-0.5 border border-emerald-200 dark:border-slate-700 shadow-xs">
            <button
              onClick={prevQuote}
              title="Kutipan Sebelumnya"
              className="p-1 text-slate-600 dark:text-slate-300 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-slate-700 rounded transition"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 px-1.5">
              {currentIndex + 1}/{ISLAMIC_QUOTES.length}
            </span>
            <button
              onClick={nextQuote}
              title="Kutipan Selanjutnya"
              className="p-1 text-slate-600 dark:text-slate-300 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-slate-700 rounded transition"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Quote Content */}
      <div className="relative z-10 py-3 sm:py-4">
        {/* Arabic Typography */}
        <div className="text-right py-2 px-1">
          <p
            dir="rtl"
            className="text-xl sm:text-2xl font-serif leading-relaxed sm:leading-loose text-emerald-950 dark:text-emerald-100 font-semibold tracking-wide drop-shadow-xs selection:bg-amber-200"
            style={{ fontFamily: "'Scheherazade New', 'Amiri', 'Traditional Arabic', serif" }}
          >
            {currentQuote.arabic}
          </p>
        </div>

        {/* Indonesian Translation */}
        <div className="mt-2 text-slate-800 dark:text-slate-200 text-sm sm:text-base font-normal leading-relaxed italic border-l-2 border-emerald-500 pl-3">
          {currentQuote.translation}
        </div>

        {/* Source citation */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
            <BookOpen className="w-3.5 h-3.5" />
            <span>{currentQuote.source}</span>
          </div>
        </div>

        {/* Lesson / Hikmah Box */}
        {!compact && (
          <div className="mt-3 bg-white/70 dark:bg-slate-800/60 rounded-xl p-3 border border-emerald-100/90 dark:border-emerald-900/40 flex items-start gap-2.5">
            <div className="w-5 h-5 rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 flex items-center justify-center flex-shrink-0 mt-0.5 text-[11px] font-bold">
              💡
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                Refleksi Pembiasaan:{' '}
              </span>
              {currentQuote.lesson}
            </div>
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div className="relative z-10 pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-emerald-100/80 dark:border-emerald-800/40">
        <div className="flex items-center gap-1.5">
          <button
            onClick={toggleLike}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
              isLiked
                ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-rose-500 text-rose-500' : ''}`} />
            <span>{isLiked ? 'Disukai' : 'Suka'}</span>
          </button>

          {'speechSynthesis' in window && (
            <button
              onClick={handleSpeak}
              title={isSpeaking ? 'Hentikan Suara' : 'Dengarkan Terjemahan'}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                isSpeaking
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200 animate-pulse'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {isSpeaking ? (
                <>
                  <VolumeX className="w-3.5 h-3.5" />
                  <span>Stop</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Dengar</span>
                </>
              )}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-emerald-50 dark:hover:bg-slate-700 hover:text-emerald-700 transition shadow-xs"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-600 font-semibold">Tersalin!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Salin Kutipan</span>
              </>
            )}
          </button>

          <button
            onClick={handleShareWhatsApp}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-xs transition"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Bagikan WA</span>
          </button>
        </div>
      </div>
    </div>
  );
};
