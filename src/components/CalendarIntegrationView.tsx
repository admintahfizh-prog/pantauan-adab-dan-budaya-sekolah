import React, { useState } from 'react';
import { Calendar, Clock, Download, ExternalLink, MapPin, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CalendarEvent, UserRole } from '../types';
import { getTodayIsoDate } from '../data/initialData';

export const CalendarIntegrationView: React.FC = () => {
  const { currentUser, calendarEvents, addCalendarEvent, deleteCalendarEvent } = useApp();

  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [showAddForm, setShowAddForm] = useState(false);

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(getTodayIsoDate());
  const [startTime, setStartTime] = useState('07:00');
  const [endTime, setEndTime] = useState('08:30');
  const [category, setCategory] = useState<CalendarEvent['category']>('Ibadah Sunnah');
  const [location, setLocation] = useState('Masjid SMP Islam Al Azhar 21 Sukoharjo');
  const [description, setDescription] = useState('');
  const [targetAudience, setTargetAudience] = useState('Seluruh Murid Kelas 7, 8, dan 9');

  const canManage =
    currentUser?.role === UserRole.ADMIN || currentUser?.role === UserRole.GURU;

  const filteredEvents = calendarEvents.filter((e) =>
    categoryFilter === 'ALL' ? true : e.category === categoryFilter
  );

  const buildGoogleCalendarUrl = (evt: CalendarEvent): string => {
    const cleanDate = evt.date.replace(/-/g, '');
    const cleanStart = (evt.startTime || '07:00').replace(':', '') + '00';
    const cleanEnd = (evt.endTime || '08:30').replace(':', '') + '00';
    const datesParam = `${cleanDate}T${cleanStart}/${cleanDate}T${cleanEnd}`;
    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: `[Al Azhar 21] ${evt.title}`,
      dates: datesParam,
      details: `${evt.description} (Sasaran: ${evt.targetAudience})`,
      location: evt.location,
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  };

  const handleDownloadIcs = () => {
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//SMP Islam Al Azhar 21 Sukoharjo//Kalender Keagamaan//ID',
      'CALSCALE:GREGORIAN',
    ];

    calendarEvents.forEach((evt) => {
      const cleanDate = evt.date.replace(/-/g, '');
      const cleanStart = (evt.startTime || '07:00').replace(':', '') + '00';
      const cleanEnd = (evt.endTime || '08:30').replace(':', '') + '00';
      lines.push(
        'BEGIN:VEVENT',
        `UID:${evt.id}@alazhar21sukoharjo.sch.id`,
        `DTSTAMP:${cleanDate}T000000Z`,
        `DTSTART:${cleanDate}T${cleanStart}`,
        `DTEND:${cleanDate}T${cleanEnd}`,
        `SUMMARY:${evt.title}`,
        `LOCATION:${evt.location}`,
        `DESCRIPTION:${evt.description} (${evt.targetAudience})`,
        'END:VEVENT'
      );
    });

    lines.push('END:VCALENDAR');
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Kalender_Kegiatan_Keagamaan_AlAzhar21.ics';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addCalendarEvent({
      title: title.trim(),
      date,
      startTime,
      endTime,
      category,
      location: location.trim(),
      description: description.trim() || 'Kegiatan pembinaan adab dan ibadah sekolah.',
      targetAudience: targetAudience.trim(),
    });
    setTitle('');
    setDescription('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Kalender Kegiatan Keagamaan Sekolah Terpadu
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Jadwal terpadu pembiasaan Sholat Dhuha, Puasa Sunnah Senin-Kamis, MABIT, Tasmi&apos; Al-Qur&apos;an, dan Ujian Praktik Ibadah.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleDownloadIcs}
            className="flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor Semua ke Google / Apple Calendar (.ics)</span>
          </button>

          {canManage && (
            <button
              onClick={() => setShowAddForm(!showAddForm)}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showAddForm ? 'Tutup Form' : 'Tambah Jadwal Kegiatan'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Add Event Form for Guru/Admin */}
      {showAddForm && (
        <form
          onSubmit={handleCreateEvent}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Tambah Agenda Keagamaan Baru ke Kalender Terpadu
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nama Kegiatan Keagamaan
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Peringatan Isra Mi'raj & Tasmi' Juz 30"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Kategori Kegiatan
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CalendarEvent['category'])}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
              >
                <option value="Ibadah Sunnah">Ibadah Sunnah</option>
                <option value="Ujian Praktik">Ujian Praktik</option>
                <option value="PHBI & Kajian">PHBI & Kajian</option>
                <option value="Mabit & Tasmi'">Mabit & Tasmi&apos;</option>
                <option value="Batas Raport">Batas Raport</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Tanggal Pelaksanaan
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Waktu Mulai & Selesai (WIB)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs font-mono text-slate-900 dark:text-white"
                />
                <span className="text-xs text-slate-400">-</span>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Lokasi Kegiatan
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Deskripsi Rincian Kegiatan
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Penjelasan perlengkapan atau agenda kegiatan..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Peserta / Sasaran
              </label>
              <input
                type="text"
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
            >
              Simpan ke Kalender Sekolah
            </button>
          </div>
        </form>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-fit">
        {['ALL', 'Ibadah Sunnah', 'Ujian Praktik', 'Mabit & Tasmi\'', 'Batas Raport'].map(
          (cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                categoryFilter === cat
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {cat === 'ALL' ? 'Semua Kegiatan' : cat}
            </button>
          )
        )}
      </div>

      {/* Event Cards List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredEvents.map((evt) => (
          <div
            key={evt.id}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500 font-mono">
                <span>
                  {evt.date} · {evt.startTime} - {evt.endTime || 'Selesai'} WIB
                </span>
                <span className="font-sans font-semibold text-emerald-700 dark:text-emerald-400">
                  {evt.category}
                </span>
              </div>

              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {evt.title}
              </h3>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {evt.description}
              </p>

              <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  {evt.location}
                </span>
                <span>·</span>
                <span>Peserta: {evt.targetAudience}</span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <a
                href={buildGoogleCalendarUrl(evt)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Simpan ke Google Calendar</span>
              </a>

              {canManage && (
                <button
                  onClick={() => deleteCalendarEvent(evt.id)}
                  className="text-xs text-rose-600 hover:text-rose-700 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus</span>
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
