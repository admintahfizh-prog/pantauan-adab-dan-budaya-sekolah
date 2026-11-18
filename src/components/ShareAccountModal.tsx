import React, { useState, useMemo } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Filter,
  GraduationCap,
  Info,
  MessageCircle,
  Printer,
  QrCode,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  User,
  Users,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import { UserAccount, UserRole } from '../types';
import { ALL_CLASSES } from '../data/initialData';
import { ModalPortal } from './ModalPortal';

interface ShareAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  accounts: UserAccount[];
}

export const ShareAccountModal: React.FC<ShareAccountModalProps> = ({
  isOpen,
  onClose,
  accounts,
}) => {
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedAccountForQr, setSelectedAccountForQr] = useState<UserAccount | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'INDIVIDUAL' | 'BULK_CLASS' | 'PANDUAN'>('INDIVIDUAL');
  const [bulkCopied, setBulkCopied] = useState(false);

  const appOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://alazhar21.web.app';

  // Filtered accounts
  const filteredAccounts = useMemo(() => {
    return accounts.filter((acc) => {
      // Role filter
      if (roleFilter !== 'ALL' && acc.role !== roleFilter) {
        return false;
      }
      // Class filter (only applies to murid or teachers of class)
      if (classFilter !== 'ALL') {
        const matchesClass =
          (acc.kelas && acc.kelas.includes(classFilter)) ||
          (acc.kelasDiampu && acc.kelasDiampu.includes(classFilter));
        if (!matchesClass) return false;
      }
      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = acc.name.toLowerCase().includes(q);
        const matchUsername = acc.username.toLowerCase().includes(q);
        const matchNis = (acc.nis || '').toLowerCase().includes(q);
        const matchNisn = (acc.nisn || '').toLowerCase().includes(q);
        const matchKelas = (acc.kelas || '').toLowerCase().includes(q);
        const matchPhone = (acc.phone || acc.parentPhone || '').includes(q);
        return matchName || matchUsername || matchNis || matchNisn || matchKelas || matchPhone;
      }
      return true;
    });
  }, [accounts, roleFilter, classFilter, searchQuery]);

  // Bulk accounts for current class
  const bulkClassAccounts = useMemo(() => {
    if (classFilter === 'ALL') {
      return accounts.filter((a) => a.role === UserRole.MURID).slice(0, 35);
    }
    return accounts.filter(
      (a) =>
        a.role === UserRole.MURID &&
        a.kelas &&
        a.kelas.includes(classFilter)
    );
  }, [accounts, classFilter]);

  // Generate QR Code when an account is selected for QR preview
  const handleShowQr = async (acc: UserAccount) => {
    setSelectedAccountForQr(acc);
    try {
      const qrPayload = JSON.stringify({
        app: 'AlAzhar21Adab',
        username: acc.username,
        role: acc.role,
        name: acc.name,
      });
      const dataUrl = await QRCode.toDataURL(qrPayload, {
        width: 256,
        margin: 2,
        color: { dark: '#064e3b', light: '#ffffff' },
      });
      setQrDataUrl(dataUrl);
    } catch {
      setQrDataUrl('');
    }
  };

  const getPasswordHint = (acc: UserAccount) => {
    return acc.password || 'bismillah';
  };

  const formatWhatsAppMessage = (acc: UserAccount) => {
    const roleLabel =
      acc.role === UserRole.MURID
        ? `Murid (${acc.kelas || 'Santri'})`
        : acc.role === UserRole.GURU
        ? `Guru / Wali Kelas (${acc.kelasDiampu || acc.jabatan || 'Pengampu'})`
        : acc.role === UserRole.TIM_BUDAYA
        ? 'Tim Budaya Sekolah'
        : 'Administrator';

    return `Assalamu'alaikum wr. wb. 🌸\n\nBapak/Ibu/Ananda Yth., berikut informasi akun login aplikasi *Pantauan Adab & Ibadah Siswa SMP Islam Al Azhar 21 Sukoharjo*:\n\n👤 *Nama:* ${acc.name}\n🏷️ *Peran:* ${roleLabel}\n🔑 *Username:* \`${acc.username}\`\n🔒 *Kata Sandi:* \`${getPasswordHint(acc)}\`\n🌐 *Tautan Aplikasi:* ${appOrigin}\n\n📌 *Langkah Masuk:*\n1. Buka tautan di atas melalui browser HP atau Laptop.\n2. Masukkan Username dan Kata Sandi di atas.\n3. Isi checklist amalan yaumiyah sholat, tilawah, dan pembiasaan adab secara mandiri setiap hari.\n\n_Jazakumullahu khairan katsiran._ 🤲`;
  };

  const handleCopySingle = (acc: UserAccount) => {
    const text = formatWhatsAppMessage(acc);
    navigator.clipboard.writeText(text);
    setCopiedId(acc.id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleShareWhatsAppSingle = (acc: UserAccount) => {
    const text = formatWhatsAppMessage(acc);
    const targetPhone = acc.parentPhone || acc.phone || '';
    const cleanPhone = targetPhone.replace(/[^0-9]/g, '');
    const phoneParam = cleanPhone.startsWith('0')
      ? '62' + cleanPhone.slice(1)
      : cleanPhone.startsWith('62')
      ? cleanPhone
      : '';

    const waUrl = phoneParam
      ? `https://api.whatsapp.com/send?phone=${phoneParam}&text=${encodeURIComponent(text)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;

    window.open(waUrl, '_blank');
  };

  const generateBulkClassMessage = () => {
    const targetLabel = classFilter === 'ALL' ? 'Semua Murid' : `Kelas ${classFilter}`;
    const header = `Assalamu'alaikum wr. wb. 🌸\n\n*DAFTAR AKUN LOGIN PANTAUAN ADAB & IBADAH*\n*SMP ISLAM AL AZHAR 21 SUKOHARJO*\n📌 Sasaran: ${targetLabel}\n🌐 Tautan: ${appOrigin}\n🔒 Kata Sandi Default: \`bismillah\`\n\n----------------------------------------\n`;

    const list = bulkClassAccounts
      .map((st, idx) => {
        return `${idx + 1}. *${st.name}*\n   • Username: \`${st.username}\`\n   • Kelas: ${st.kelas || '-'}\n   • NISN: ${st.nisn || st.nis || '-'}`;
      })
      .join('\n\n');

    const footer = `\n----------------------------------------\n💡 *Catatan Wali Murid:*\nSilakan gunakan username di atas dengan kata sandi \`bismillah\`. Pastikan ananda mengisi checklist sholat tepat waktu, tilawah Al-Qur'an, dan tugas adab setiap hari.\n\n_Wassalamu'alaikum wr. wb._`;

    return header + list + footer;
  };

  const handleCopyBulkClass = () => {
    const text = generateBulkClassMessage();
    navigator.clipboard.writeText(text);
    setBulkCopied(true);
    setTimeout(() => setBulkCopied(false), 2500);
  };

  const handleShareBulkWhatsApp = () => {
    const text = generateBulkClassMessage();
    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank');
  };

  const handlePrintSlips = () => {
    window.print();
  };

  if (!isOpen) return null;

  return (
    <ModalPortal>
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in duration-200">
        
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-emerald-700 via-teal-700 to-emerald-800 text-white p-4 sm:p-6 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-xs flex items-center justify-center border border-white/20">
              <Share2 className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold flex items-center gap-2">
                Bagikan Akun ke Murid & Guru
                <span className="text-xs bg-amber-400 text-slate-950 font-bold px-2 py-0.5 rounded-full">
                  WhatsApp & QR
                </span>
              </h2>
              <p className="text-xs sm:text-sm text-emerald-100 mt-0.5">
                Kirim informasi login ananda & bapak/ibu guru langsung via WhatsApp atau salin kartu akun.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-4 pt-2">
          <button
            onClick={() => setActiveTab('INDIVIDUAL')}
            className={`pb-2.5 px-3.5 text-xs sm:text-sm font-semibold border-b-2 transition flex items-center gap-2 ${
              activeTab === 'INDIVIDUAL'
                ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <User className="w-4 h-4" />
            Per Akun (WhatsApp / Salin)
            <span className="text-[10px] bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 px-1.5 py-0.2 rounded-full font-bold">
              {filteredAccounts.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('BULK_CLASS')}
            className={`pb-2.5 px-3.5 text-xs sm:text-sm font-semibold border-b-2 transition flex items-center gap-2 ${
              activeTab === 'BULK_CLASS'
                ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Users className="w-4 h-4" />
            Sebar Massal Grup WA Kelas
          </button>

          <button
            onClick={() => setActiveTab('PANDUAN')}
            className={`pb-2.5 px-3.5 text-xs sm:text-sm font-semibold border-b-2 transition flex items-center gap-2 ${
              activeTab === 'PANDUAN'
                ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Info className="w-4 h-4" />
            Panduan Login
          </button>
        </div>

        {/* Tab 1: Individual Account Cards */}
        {activeTab === 'INDIVIDUAL' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {/* Filter Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-5 relative">
                <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                <input
                  type="text"
                  placeholder="Cari nama murid, guru, atau username..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="sm:col-span-3">
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="ALL">Semua Peran</option>
                  <option value={UserRole.MURID}>Murid Saja</option>
                  <option value={UserRole.GURU}>Guru / Wali Kelas</option>
                  <option value={UserRole.TIM_BUDAYA}>Tim Budaya Sekolah</option>
                  <option value={UserRole.ADMIN}>Administrator</option>
                </select>
              </div>

              <div className="sm:col-span-4">
                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="ALL">Semua Kelas (7A - 9E)</option>
                  {ALL_CLASSES.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Quick Helper Banner */}
            <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 rounded-xl p-3 flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-300">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>
                  Kata sandi default untuk seluruh akun adalah{' '}
                  <strong className="underline">bismillah</strong> (atau sesuai yang diubah admin).
                </span>
              </div>
              <span className="font-semibold text-slate-500 dark:text-slate-400 hidden sm:inline">
                Menampilkan {filteredAccounts.length} akun
              </span>
            </div>

            {/* Accounts List */}
            {filteredAccounts.length === 0 ? (
              <div className="text-center py-12 text-slate-500">
                <p className="text-sm">Tidak ada akun yang sesuai dengan pencarian atau filter.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredAccounts.map((acc, accIdx) => {
                  const roleBadge =
                    acc.role === UserRole.MURID
                      ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300'
                      : acc.role === UserRole.GURU
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                      : acc.role === UserRole.TIM_BUDAYA
                      ? 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300';

                  const roleTitle =
                    acc.role === UserRole.MURID
                      ? 'Murid'
                      : acc.role === UserRole.GURU
                      ? 'Guru'
                      : acc.role === UserRole.TIM_BUDAYA
                      ? 'Tim Budaya'
                      : 'Admin';

                  return (
                    <div
                      key={acc.id ? `${acc.id}_${acc.username || accIdx}` : `acc_${accIdx}`}
                      className="border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 bg-white dark:bg-slate-800/80 hover:border-emerald-300 dark:hover:border-emerald-700 transition shadow-xs flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${roleBadge}`}
                              >
                                {roleTitle}
                              </span>
                              {(acc.kelas || acc.kelasDiampu) && (
                                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 px-2 py-0.5 rounded-md">
                                  {acc.kelas || acc.kelasDiampu}
                                </span>
                              )}
                            </div>
                            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm mt-1">
                              {acc.name}
                            </h3>
                          </div>

                          <button
                            onClick={() => handleShowQr(acc)}
                            title="Tampilkan QR Code Login"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-slate-700 transition"
                          >
                            <QrCode className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Credential summary box */}
                        <div className="mt-2.5 bg-slate-50 dark:bg-slate-900/60 rounded-lg p-2.5 border border-slate-100 dark:border-slate-800 text-xs space-y-1 font-mono">
                          <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                            <span className="font-sans text-[11px] text-slate-400">Username:</span>
                            <span className="font-bold text-emerald-700 dark:text-emerald-400 select-all">
                              {acc.username}
                            </span>
                          </div>
                          <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                            <span className="font-sans text-[11px] text-slate-400">Kata Sandi:</span>
                            <span className="font-bold text-slate-800 dark:text-slate-200 select-all">
                              {getPasswordHint(acc)}
                            </span>
                          </div>
                          {acc.parentPhone && (
                            <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                              <span className="font-sans text-[11px] text-slate-400">No. HP:</span>
                              <span className="text-[11px] text-slate-500">{acc.parentPhone}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center gap-1.5 pt-1">
                        <button
                          onClick={() => handleShareWhatsAppSingle(acc)}
                          className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition shadow-xs"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Kirim WA</span>
                        </button>

                        <button
                          onClick={() => handleCopySingle(acc)}
                          className="inline-flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition"
                          title="Salin Pesan Format WA"
                        >
                          {copiedId === acc.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              <span className="text-emerald-600 font-bold">Tersalin!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Salin</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Bulk Class WhatsApp Broadcast */}
        {activeTab === 'BULK_CLASS' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base">
                  Sebar Daftar Akun Seluruh Kelas ke Grup WhatsApp
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Format teks otomatis yang rapi dan siap dikirimkan wali kelas ke Paguyuban Orang Tua.
                </p>
              </div>

              {/* Class Selector */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Pilih Kelas:
                </span>
                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-emerald-800 dark:text-emerald-300"
                >
                  <option value="ALL">Contoh Ringkasan (Semua)</option>
                  {ALL_CLASSES.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Generated Broadcast Preview */}
            <div className="relative">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Pratinjau Pesan Siar ({bulkClassAccounts.length} Santri):
              </label>
              <textarea
                readOnly
                rows={12}
                value={generateBulkClassMessage()}
                className="w-full p-3.5 text-xs font-mono bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-800 dark:text-slate-200 resize-none focus:outline-hidden"
              />
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                onClick={handleCopyBulkClass}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
              >
                {bulkCopied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span className="text-emerald-600">Tersalin ke Clipboard!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Salin Pesan Broadcast</span>
                  </>
                )}
              </button>

              <button
                onClick={handleShareBulkWhatsApp}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition shadow-sm"
              >
                <Share2 className="w-4 h-4" />
                <span>Buka WhatsApp & Kirim</span>
              </button>
            </div>
          </div>
        )}

        {/* Tab 3: Instructions & Quick Help */}
        {activeTab === 'PANDUAN' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            <div className="border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/60 dark:bg-emerald-950/20 rounded-2xl p-4 sm:p-5">
              <h4 className="font-bold text-emerald-900 dark:text-emerald-200 text-base flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-emerald-600" />
                Petunjuk Masuk Murid, Guru, & Tim Budaya
              </h4>
              <p className="mt-1 text-slate-600 dark:text-slate-300">
                Aplikasi Pantauan Adab & Ibadah SMP Islam Al Azhar 21 Sukoharjo dirancang agar mudah diakses tanpa ribet verifikasi rumit.
              </p>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-white dark:bg-slate-800/90 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700">
                  <span className="w-6 h-6 rounded-full bg-emerald-600 text-white font-bold inline-flex items-center justify-center text-xs mb-2">
                    1
                  </span>
                  <h5 className="font-bold text-slate-900 dark:text-slate-100 text-xs">
                    Buka Aplikasi
                  </h5>
                  <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                    Buka tautan web <strong className="text-emerald-700">{appOrigin}</strong> di browser Chrome, Safari, atau tambahkan ke layar utama (PWA).
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-800/90 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700">
                  <span className="w-6 h-6 rounded-full bg-emerald-600 text-white font-bold inline-flex items-center justify-center text-xs mb-2">
                    2
                  </span>
                  <h5 className="font-bold text-slate-900 dark:text-slate-100 text-xs">
                    Pilih Peran & Akun
                  </h5>
                  <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                    Pilih peran <strong>Murid</strong>, <strong>Guru</strong>, atau <strong>Tim Budaya Sekolah</strong>. Atau ketikkan username yang telah dibagikan.
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-800/90 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700">
                  <span className="w-6 h-6 rounded-full bg-emerald-600 text-white font-bold inline-flex items-center justify-center text-xs mb-2">
                    3
                  </span>
                  <h5 className="font-bold text-slate-900 dark:text-slate-100 text-xs">
                    Isi Checklist & Pantau
                  </h5>
                  <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                    Murid mencatat sholat wajib, dhuha, tilawah, dan tugas adab. Guru & Tim Budaya memverifikasi dan memantau perkembangan karakter.
                  </p>
                </div>
              </div>
            </div>

            {/* Default Accounts Cheat-Sheet */}
            <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-4 bg-white dark:bg-slate-800">
              <h5 className="font-bold text-slate-900 dark:text-slate-100 text-xs uppercase tracking-wider text-slate-500">
                Format Akun Bawaan Sekolah:
              </h5>
              <div className="mt-2.5 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 font-semibold">
                    <tr>
                      <th className="p-2">Peran</th>
                      <th className="p-2">Username</th>
                      <th className="p-2">Kata Sandi</th>
                      <th className="p-2">Keterangan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                    <tr>
                      <td className="p-2 font-medium">Santri / Murid</td>
                      <td className="p-2 font-mono text-emerald-700 dark:text-emerald-400">nama_depan (contoh: abigail, fathan)</td>
                      <td className="p-2 font-mono">bismillah</td>
                      <td className="p-2 text-slate-500">Bisa juga login langsung klik nama</td>
                    </tr>
                    <tr>
                      <td className="p-2 font-medium">Wali Kelas</td>
                      <td className="p-2 font-mono text-emerald-700 dark:text-emerald-400">wali7a, wali7b, s/d wali9e</td>
                      <td className="p-2 font-mono">bismillah</td>
                      <td className="p-2 text-slate-500">Mengelola murid di kelas yang diampu</td>
                    </tr>
                    <tr>
                      <td className="p-2 font-medium">Koordinator Adab</td>
                      <td className="p-2 font-mono text-emerald-700 dark:text-emerald-400">nurhadi</td>
                      <td className="p-2 font-mono">bismillah</td>
                      <td className="p-2 text-slate-500">Verifikasi seluruh kelas 7A-9E</td>
                    </tr>
                    <tr>
                      <td className="p-2 font-medium">Tim Budaya Sekolah</td>
                      <td className="p-2 font-mono text-purple-700 dark:text-purple-400">tim.budaya / wiswaskito</td>
                      <td className="p-2 font-mono">bismillah</td>
                      <td className="p-2 text-slate-500">Input pelanggaran, penghargaan 5S, dan raport budaya</td>
                    </tr>
                    <tr>
                      <td className="p-2 font-medium">Admin / Kepala Sekolah</td>
                      <td className="p-2 font-mono text-amber-700 dark:text-amber-400">admin</td>
                      <td className="p-2 font-mono">admin123 / bismillah</td>
                      <td className="p-2 text-slate-500">Akses penuh manajemen sistem</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 flex items-center justify-between">
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>Format nomor WhatsApp mendukung format lokal (08...) dan internasional (+62).</span>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition"
          >
            Tutup
          </button>
        </div>
      </div>

      {/* QR Code Preview Modal */}
      {selectedAccountForQr && (
        <div className="fixed inset-0 z-60 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-6 text-center space-y-4 border border-slate-200 dark:border-slate-800 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                Kartu QR Login
              </span>
              <button
                onClick={() => setSelectedAccountForQr(null)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <h4 className="font-bold text-slate-900 dark:text-slate-100 text-base">
                {selectedAccountForQr.name}
              </h4>
              <p className="text-xs text-slate-500">
                {selectedAccountForQr.kelas || selectedAccountForQr.jabatan || 'Santri Al Azhar 21'}
              </p>
            </div>

            {qrDataUrl && (
              <div className="p-3 bg-white border border-slate-200 rounded-xl inline-block shadow-sm">
                <img src={qrDataUrl} alt="QR Code Login" className="w-48 h-48 mx-auto" />
              </div>
            )}

            <div className="bg-slate-50 dark:bg-slate-800/80 p-2.5 rounded-xl border border-slate-100 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 font-mono">
              <div>Username: <strong className="text-emerald-700 dark:text-emerald-400">{selectedAccountForQr.username}</strong></div>
              <div>Password: <strong>{getPasswordHint(selectedAccountForQr)}</strong></div>
            </div>

            <button
              onClick={() => setSelectedAccountForQr(null)}
              className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow-xs transition"
            >
              Selesai
            </button>
          </div>
        </div>
      )}
    </div>
    </ModalPortal>
  );
};
