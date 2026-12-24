import { useState, useMemo } from 'react';
import { X, Calendar, Search, CheckCircle2, XCircle, UserX } from 'lucide-react';
import { getImpostorPuzzleForDate } from '../data/impostorPuzzles';
import { getScopedGameKey } from '../utils/sessionStorageScope';

export function ImpostorArchiveModal({ isOpen, onClose, currentDate, onSelectDate }) {
  const [searchQuery, setSearchQuery] = useState('');

  const todayStr = new Date().toISOString().slice(0, 10);

  const archiveDates = useMemo(() => {
    const list = [];
    const base = new Date(`${todayStr}T12:00:00Z`);
    for (let i = 0; i < 30; i++) {
      const d = new Date(base);
      d.setUTCDate(base.getUTCDate() - i);
      const dateStr = d.toISOString().slice(0, 10);
      const puzzle = getImpostorPuzzleForDate(dateStr);

      let status = 'unplayed';
      try {
        const raw = localStorage.getItem(getScopedGameKey('reelquest_impostor', dateStr));
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed.status === 'WON') status = 'won';
          else if (parsed.status === 'LOST') status = 'lost';
          else status = 'in_progress';
        }
      } catch {}

      list.push({ dateStr, puzzle, status });
    }
    return list;
  }, [todayStr, isOpen]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return archiveDates;
    return archiveDates.filter(
      (item) =>
        item.dateStr.includes(q) ||
        item.puzzle.title.toLowerCase().includes(q)
    );
  }, [archiveDates, searchQuery]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-lg rounded-2xl border border-rose-500/30 bg-cinema-card shadow-2xl overflow-hidden flex flex-col max-h-[82vh]">
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300">
              <UserX className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-marquee text-lg tracking-wide text-white leading-none">
                Who Is Imposter? Archive
              </h2>
              <p className="text-[11px] text-cinema-muted mt-0.5">Last 30 Daily Cast Challenges</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-white/[0.06]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search date (YYYY-MM-DD) or movie..."
              className="w-full rounded-xl border border-white/10 bg-cinema-surface pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:border-rose-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {filtered.map((item) => {
            const isActive = item.dateStr === currentDate;
            return (
              <button
                type="button"
                key={item.dateStr}
                onClick={() => {
                  onSelectDate(item.dateStr);
                  onClose();
                }}
                className={`w-full flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
                  isActive
                    ? 'border-rose-400/60 bg-rose-500/10'
                    : 'border-white/[0.07] bg-cinema-surface/70 hover:border-white/20'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Calendar className="h-3.5 w-3.5 text-rose-300 shrink-0" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-white">{item.dateStr}</span>
                      {item.dateStr === todayStr && (
                        <span className="rounded bg-gold/20 px-1.5 py-0.5 text-[9px] font-extrabold text-gold uppercase">
                          Today
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-cinema-muted truncate">
                      {item.status !== 'unplayed'
                        ? `${item.puzzle.title} (${item.puzzle.year})`
                        : 'Mystery Film • 10 Suspects'}
                    </p>
                  </div>
                </div>

                <div className="shrink-0">
                  {item.status === 'won' ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" /> Solved
                    </span>
                  ) : item.status === 'lost' ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 border border-rose-500/30 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                      <XCircle className="h-3 w-3" /> Missed
                    </span>
                  ) : (
                    <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold text-slate-400">
                      Play
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
