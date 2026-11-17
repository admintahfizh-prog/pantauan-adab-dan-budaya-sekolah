import React, { useEffect, useState } from 'react';
import { RefreshCw, Sparkles, X, CheckCircle2 } from 'lucide-react';

interface VersionPayload {
  version: string;
  buildTime?: string;
  appName?: string;
}

const STORAGE_KEY_CLIENT_VERSION = 'alazhar21_active_version';
const LAST_CHECK_KEY = 'alazhar21_last_version_check';
const THROTTLE_CHECK_MS = 15 * 60 * 1000; // Check at most once every 15 minutes

export const AutoUpdateManager: React.FC = () => {
  const [newVersionAvailable, setNewVersionAvailable] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    // In dev mode, never poll or reload
    if (import.meta.env.DEV) {
      return;
    }

    let isMounted = true;

    const checkServerVersion = async (force = false) => {
      try {
        const now = Date.now();
        const lastCheck = Number(sessionStorage.getItem(LAST_CHECK_KEY) || 0);

        if (!force && now - lastCheck < THROTTLE_CHECK_MS) {
          return;
        }
        sessionStorage.setItem(LAST_CHECK_KEY, String(now));

        const res = await fetch(`/version.json?_t=${now}`, {
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            Pragma: 'no-cache',
          },
        });
        if (!res.ok) return;

        const data = (await res.json()) as VersionPayload;
        if (!data || !data.version) return;

        const currentLocal = localStorage.getItem(STORAGE_KEY_CLIENT_VERSION);

        if (!currentLocal) {
          // First visit: record current version without prompting
          localStorage.setItem(STORAGE_KEY_CLIENT_VERSION, data.version);
          return;
        }

        // Only prompt if server version is genuinely different from local stored version
        if (currentLocal !== data.version) {
          if (isMounted) {
            setNewVersionAvailable(data.version);
          }
        }
      } catch {
        // Silently ignore network failures (offline mode supported)
      }
    };

    // Initial gentle check after 10 seconds of app load
    const timer = setTimeout(() => {
      checkServerVersion();
    }, 10000);

    // Check when user returns to the tab (throttled)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkServerVersion();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isMounted = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const handleApplyUpdate = async () => {
    if (!newVersionAvailable) return;
    setIsUpdating(true);

    try {
      // Save new version to prevent repeated prompts
      localStorage.setItem(STORAGE_KEY_CLIENT_VERSION, newVersionAvailable);

      // Clear any outdated cache storage
      if ('caches' in window) {
        const cacheKeys = await caches.keys();
        await Promise.all(cacheKeys.map((key) => caches.delete(key)));
      }

      // Update Service Worker if registered
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        for (const reg of registrations) {
          await reg.update().catch(() => {});
        }
      }
    } catch (e) {
      console.warn('Update cache clear error:', e);
    }

    // Single clean reload to load fresh assets
    setTimeout(() => {
      window.location.reload();
    }, 600);
  };

  // Don't render anything if no new version, if dismissed by user, or if in dev mode
  if (!newVersionAvailable || isDismissed) {
    return null;
  }

  return (
    <div
      role="alert"
      className="fixed top-3 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-md rounded-2xl bg-slate-900/95 dark:bg-slate-900/95 border border-emerald-500/50 text-white p-3.5 shadow-2xl backdrop-blur-md text-xs no-print animate-in fade-in slide-in-from-top-3 duration-300"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-emerald-600 text-white shrink-0">
            <Sparkles className="w-4 h-4 text-amber-300" />
          </div>
          <div>
            <div className="font-extrabold text-white text-[12px] flex items-center gap-1.5">
              <span>Pembaruan Aplikasi Tersedia</span>
              <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-emerald-800 text-emerald-200">
                v{newVersionAvailable}
              </span>
            </div>
            <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
              Tersedia rilis terbaru dari sistem. Klik tombol di bawah untuk memuat versi baru tanpa perlu membersihkan cache.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsDismissed(true)}
          className="rounded-lg p-1 text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
          title="Tutup pemberitahuan"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex items-center justify-end gap-2 mt-3 pt-2 border-t border-slate-800">
        <button
          type="button"
          onClick={() => setIsDismissed(true)}
          disabled={isUpdating}
          className="px-3 py-1.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-semibold cursor-pointer"
        >
          Nanti Saja
        </button>
        <button
          type="button"
          onClick={handleApplyUpdate}
          disabled={isUpdating}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-sm shadow-emerald-600/30 cursor-pointer disabled:opacity-50"
        >
          {isUpdating ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>Memperbarui...</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Perbarui Sekarang</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
