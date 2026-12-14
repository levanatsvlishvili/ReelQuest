import React, { useState, useMemo } from 'react';
import { X, Calendar, Check, Film, Search, Star, Play } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getTopTenPuzzleForDate } from '../data/topTenMovies';
import { getScopedGameKey } from '../utils/sessionStorageScope';
import { getStoredMatchHistory } from '../api/matchHistory';

function shiftUtcDate(dateStr, offsetDays) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
  return dt.toISOString().slice(0, 10);
}

export function TopTenArchiveModal({
  isOpen,
  onClose,
  onSelectDate,
  currentDate,
  mode = 'top10-rating'
}) {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [jumpDate, setJumpDate] = useState('');

  const isRating = mode === 'top10-rating';
  const storagePrefix = isRating ? 'reelquest_top10_rating' : 'reelquest_top10_year';
  const todayStr = new Date().toISOString().slice(0, 10);

  const archiveDates = useMemo(() => {
    if (!isOpen) return [];
    const list = [];
    const history = user?.id && !String(user.id).startsWith('guest') ? getStoredMatchHistory(user.id) : [];

    for (let i = 0; i < 30; i++) {
      const dateStr = shiftUtcDate(todayStr, -i);
      const puzzle = getTopTenPuzzleForDate(dateStr, mode);
      let status = 'unplayed';
      let attemptsCount = 0;
      let exactCount = 0;

      try {
        const raw = localStorage.getItem(getScopedGameKey(storagePrefix, dateStr, user?.id));
        if (raw) {
          const parsed = JSON.parse(raw);
          attemptsCount = Array.isArray(parsed.attempts) ? parsed.attempts.length : 0;
          exactCount = typeof parsed.exactCount === 'number' ? parsed.exactCount : 0;
          if (parsed.status === 'WON') status = 'won';
          else if (parsed.status === 'LOST') status = 'lost';
          else if (attemptsCount > 0) status = 'in_progress';
        } else if (history.length > 0) {
          const match = history.find((m) => m.gameMode === mode && m.date === dateStr);
          if (match) {
            status = match.won ? 'won' : 'lost';
            attemptsCount = match.hops || 1;
            exactCount = match.won ? 10 : 0;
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
        attemptsCount,
        exactCount
      });
    }

    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase().trim();
    return list.filter(
      (item) =>
        item.dateStr.includes(q) ||
        item.displayDate.toLowerCase().includes(q) ||
        item.puzzle.theme.toLowerCase().includes(q) ||
        (item.status !== 'unplayed' &&
          item.puzzle.correctOrder.some((m) => m.title.toLowerCase().includes(q)))
    );
  }, [isOpen, todayStr, searchQuery, user?.id, mode, storagePrefix]);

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
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold/15 border border-gold/40 text-gold">
              {isRating ? <Star className="h-5 w-5" /> : <Calendar className="h-5 w-5" />}
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-white">
                {isRating ? 'IMDb Top 10 Archive' : 'Release Year Top 10 Archive'}
              </h3>
              <p className="text-xs text-cinema-muted">
                Replay any previous 10-film ranking challenge
              </p>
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
              placeholder="Search theme or date..."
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
            const isDone = item.status === 'won' || item.status === 'lost';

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
                        : 'border-cinema-border bg-cinema-card text-gold'
                  }`}>
                    {item.status === 'won' ? <Check className="h-4 w-4" /> : <Film className="h-4 w-4" />}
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
                      <span className="rounded bg-cinema-card px-2 py-0.5 text-[10px] font-semibold text-cinema-muted border border-white/[0.06]">
                        {item.puzzle.theme}
                      </span>
                    </div>
                    <p className="text-[11px] text-cinema-muted truncate mt-0.5">
                      {isDone
                        ? `#1: ${item.puzzle.correctOrder[0].title} (${isRating ? `★ ${item.puzzle.correctOrder[0].rating}` : item.puzzle.correctOrder[0].year})`
                        : '10 curated films ready to rank'}
                    </p>
                  </div>
                </div>

                <div className="shrink-0 flex items-center gap-2">
                  {item.status === 'won' ? (
                    <span className="rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 text-[11px] font-bold text-emerald-400">
                      {item.attemptsCount}/3
                    </span>
                  ) : item.status === 'lost' ? (
                    <span className="rounded-lg bg-rose-500/15 border border-rose-500/30 px-2.5 py-1 text-[11px] font-bold text-rose-400">
                      {item.exactCount}/10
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
