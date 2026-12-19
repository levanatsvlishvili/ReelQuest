import React, { useState, useMemo } from 'react';
import { X, Calendar, Check, Grid3X3, Search, Play } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getCinegridPuzzleForDate } from '../data/cinegridPuzzles';
import { getScopedGameKey } from '../utils/sessionStorageScope';
import { getStoredMatchHistory } from '../api/matchHistory';

function shiftUtcDate(dateStr, offsetDays) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
  return dt.toISOString().slice(0, 10);
}

export function CinegridArchiveModal({ isOpen, onClose, onSelectDate, currentDate }) {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [jumpDate, setJumpDate] = useState('');
  const todayStr = new Date().toISOString().slice(0, 10);

  const archiveDates = useMemo(() => {
    if (!isOpen) return [];
    const list = [];
    const history = user?.id && !String(user.id).startsWith('guest') ? getStoredMatchHistory(user.id) : [];

    for (let i = 0; i < 30; i++) {
      const dateStr = shiftUtcDate(todayStr, -i);
      const puzzle = getCinegridPuzzleForDate(dateStr);
      let status = 'unplayed';
      let solvedCount = 0;
      let guessesUsed = 0;

      try {
        const raw = localStorage.getItem(getScopedGameKey('reelquest_cinegrid', dateStr, user?.id));
        if (raw) {
          const parsed = JSON.parse(raw);
          solvedCount = Array.isArray(parsed.cells) ? parsed.cells.filter(Boolean).length : 0;
          guessesUsed = typeof parsed.guessesUsed === 'number' ? parsed.guessesUsed : solvedCount;
          if (parsed.status === 'WON') status = 'won';
          else if (parsed.status === 'LOST') status = 'lost';
          else if (guessesUsed > 0) status = 'in_progress';
        } else if (history.length > 0) {
          const match = history.find((m) => m.gameMode === 'cinegrid' && m.date === dateStr);
          if (match) {
            status = match.won ? 'won' : 'lost';
            guessesUsed = match.hops || 9;
            solvedCount = match.won ? 9 : 0;
          }
        }
      } catch {}

      const dt = new Date(dateStr + 'T00:00:00Z');
      const displayDate = dt.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC'
      });

      list.push({
        dateStr,
        displayDate,
        isToday: dateStr === todayStr,
        puzzle,
        status,
        solvedCount,
        guessesUsed
      });
    }

    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase().trim();
    return list.filter(
      (item) =>
        item.dateStr.includes(q) ||
        item.displayDate.toLowerCase().includes(q) ||
        item.puzzle.rows.some((r) => r.label.toLowerCase().includes(q)) ||
        item.puzzle.cols.some((c) => c.label.toLowerCase().includes(q))
    );
  }, [isOpen, todayStr, searchQuery, user?.id]);

  if (!isOpen) return null;

  const handleJump = () => {
    if (!jumpDate) return;
    const target = jumpDate > todayStr ? todayStr : jumpDate;
    onSelectDate(target);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md animate-fade-in">
      <div className="relative flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-gold/40 bg-gradient-to-b from-cinema-card via-cinema-surface to-cinema-black shadow-2xl">
        <div className="flex items-center justify-between border-b border-cinema-border/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 border border-indigo-400/40 text-indigo-300">
              <Grid3X3 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-white">CineGrid 3×3 Archive</h3>
              <p className="text-xs text-cinema-muted">Replay any previous daily 3×3 matrix</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-cinema-muted transition hover:bg-cinema-border hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-cinema-border/50 bg-cinema-surface/40 px-6 py-3 flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-cinema-muted" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search category, director, actor, or date..."
              className="w-full rounded-xl border border-cinema-border bg-cinema-black/60 py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:border-gold focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={jumpDate}
              max={todayStr}
              onChange={(e) => setJumpDate(e.target.value)}
              className="rounded-xl border border-cinema-border bg-cinema-black/60 px-2.5 py-1.5 text-xs text-white focus:border-gold focus:outline-none"
            />
            <button
              type="button"
              onClick={handleJump}
              disabled={!jumpDate}
              className="rounded-xl bg-gold/20 border border-gold/40 px-3 py-1.5 text-xs font-bold text-gold hover:bg-gold hover:text-cinema-black disabled:opacity-40 transition"
            >
              Go
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-2.5 scrollbar-thin">
          {archiveDates.map((item) => {
            const isSelected = item.dateStr === currentDate;
            return (
              <div
                key={item.dateStr}
                onClick={() => {
                  onSelectDate(item.dateStr);
                  onClose();
                }}
                className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 cursor-pointer transition ${
                  isSelected
                    ? 'border-gold bg-gold/10 shadow-gold-glow'
                    : 'border-cinema-border/70 bg-cinema-surface/60 hover:border-gold/40 hover:bg-cinema-surface'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border text-xs font-bold ${
                    item.status === 'won'
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                      : item.status === 'lost'
                        ? 'border-rose-500/40 bg-rose-500/15 text-rose-400'
                        : 'border-cinema-border bg-cinema-card text-indigo-300'
                  }`}>
                    {item.status === 'won' ? <Check className="h-4 w-4" /> : <Grid3X3 className="h-4 w-4" />}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs sm:text-sm font-extrabold text-white">
                        {item.displayDate}
                      </span>
                      {item.isToday && (
                        <span className="rounded-full bg-gold/20 px-2 py-0.5 text-[9px] font-black uppercase text-gold border border-gold/30">
                          Today
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-cinema-muted truncate mt-0.5">
                      {item.puzzle.rows.map((r) => r.label).join(' / ')} × {item.puzzle.cols.map((c) => c.label).join(' / ')}
                    </p>
                  </div>
                </div>

                <div className="shrink-0">
                  {item.status === 'won' ? (
                    <span className="rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 text-[11px] font-bold text-emerald-400">
                      9/9 ({item.guessesUsed}g)
                    </span>
                  ) : item.status === 'lost' ? (
                    <span className="rounded-lg bg-rose-500/15 border border-rose-500/30 px-2.5 py-1 text-[11px] font-bold text-rose-400">
                      {item.solvedCount}/9
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-cinema-card border border-cinema-border px-2.5 py-1 text-[11px] font-bold text-slate-200">
                      <Play className="h-3 w-3 text-gold" />
                      <span>Play</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
