import { useState, useEffect, useMemo } from 'react';
import {
  ArrowRight,
  Check,
  Flame,
  Swords,
  Sparkles,
  Trophy,
  Camera,
  Film,
  TrendingUp,
  GitFork,
  Clock,
  Smile,
  Star,
  Calendar,
  Grid3X3,
  Layers,
  UserX
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { calculateGameStreak } from '../api/auth';
import { getCinemojiMovieForDate } from '../data/cinemojiMovies';
import {
  DAILY_GAMES,
  getDailyGamesStatus,
  subscribeDailyProgress
} from '../utils/dailyProgress';

function isModifiedClick(e) {
  return e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;
}

const MODE_ICONS = {
  'six-degrees': GitFork,
  'frame-sleuth': Camera,
  timecode: Clock,
  cinemoji: Smile,
  spotle: Film,
  'box-office': TrendingUp,
  'top10-rating': Star,
  'top10-year': Calendar,
  cinegrid: Grid3X3,
  connections: Layers,
  impostor: UserX
};

const CARD_THEMES = {
  'six-degrees': {
    card: 'border-gold/35 bg-gradient-to-br from-gold/[0.09] via-[#121622] to-[#0d1018] hover:border-gold/65',
    icon: 'border-gold/35 bg-gold/15 text-gold',
    sketch: 'text-gold'
  },
  'frame-sleuth': {
    card: 'border-violet-500/30 bg-gradient-to-br from-violet-500/[0.09] via-[#121622] to-[#0d1018] hover:border-violet-400/60',
    icon: 'border-violet-400/35 bg-violet-500/15 text-violet-300',
    sketch: 'text-violet-400'
  },
  timecode: {
    card: 'border-amber-500/30 bg-gradient-to-br from-amber-500/[0.09] via-[#121622] to-[#0d1018] hover:border-amber-400/60',
    icon: 'border-amber-400/35 bg-amber-500/15 text-amber-300',
    sketch: 'text-amber-400'
  },
  cinemoji: {
    card: 'border-pink-500/30 bg-gradient-to-br from-pink-500/[0.09] via-[#121622] to-[#0d1018] hover:border-pink-400/60',
    icon: 'border-pink-400/35 bg-pink-500/15 text-pink-300',
    sketch: 'text-pink-400'
  },
  spotle: {
    card: 'border-cyan-500/30 bg-gradient-to-br from-cyan-500/[0.09] via-[#121622] to-[#0d1018] hover:border-cyan-400/60',
    icon: 'border-cyan-400/35 bg-cyan-500/15 text-cyan-300',
    sketch: 'text-cyan-400'
  },
  'box-office': {
    card: 'border-emerald-500/30 bg-gradient-to-br from-emerald-500/[0.09] via-[#121622] to-[#0d1018] hover:border-emerald-400/60',
    icon: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300',
    sketch: 'text-emerald-400'
  },
  'top10-rating': {
    card: 'border-yellow-500/30 bg-gradient-to-br from-yellow-500/[0.09] via-[#121622] to-[#0d1018] hover:border-yellow-400/60',
    icon: 'border-yellow-400/35 bg-yellow-500/15 text-yellow-300',
    sketch: 'text-yellow-400'
  },
  'top10-year': {
    card: 'border-sky-500/30 bg-gradient-to-br from-sky-500/[0.09] via-[#121622] to-[#0d1018] hover:border-sky-400/60',
    icon: 'border-sky-400/35 bg-sky-500/15 text-sky-300',
    sketch: 'text-sky-400'
  },
  cinegrid: {
    card: 'border-indigo-500/30 bg-gradient-to-br from-indigo-500/[0.11] via-[#121622] to-[#0d1018] hover:border-indigo-400/60',
    icon: 'border-indigo-400/35 bg-indigo-500/15 text-indigo-300',
    sketch: 'text-indigo-400'
  },
  connections: {
    card: 'border-purple-500/30 bg-gradient-to-br from-purple-500/[0.11] via-[#121622] to-[#0d1018] hover:border-purple-400/60',
    icon: 'border-purple-400/35 bg-purple-500/15 text-purple-300',
    sketch: 'text-purple-400'
  },
  impostor: {
    card: 'border-rose-500/35 bg-gradient-to-br from-rose-500/[0.11] via-[#121622] to-[#0d1018] hover:border-rose-400/65',
    icon: 'border-rose-400/35 bg-rose-500/15 text-rose-300',
    sketch: 'text-rose-400'
  }
};

function CardCinemaSketch({ gameId, className }) {
  switch (gameId) {
    case 'six-degrees':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25">
          <circle cx="6" cy="6" r="2.5" />
          <circle cx="18" cy="6" r="2.5" />
          <circle cx="12" cy="18" r="2.5" />
          <path d="M8.2 7.2L11 15.8M15.8 7.2L13 15.8M8.5 6h7" />
        </svg>
      );
    case 'frame-sleuth':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25">
          <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" />
          <circle cx="12" cy="12" r="4" />
          <path d="M12 6v2M12 16v2M6 12h2M16 12h2" />
        </svg>
      );
    case 'timecode':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25">
          <rect x="2" y="4" width="20" height="16" rx="2" />
          <path d="M7 4v16M17 4v16M2 8h5M2 12h5M2 16h5M17 8h5M17 12h5M17 16h5" />
        </svg>
      );
    case 'cinemoji':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25">
          <path d="M4 9a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V9z" />
          <path d="M9 10v4M15 10v4" />
        </svg>
      );
    case 'spotle':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-4-4M9 11h4M11 9v4" />
        </svg>
      );
    case 'box-office':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25">
          <path d="M3 17l6-6 4 4 8-8" />
          <path d="M17 7h4v4" />
        </svg>
      );
    case 'top10-rating':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25">
          <polygon points="12 2 15.1 8.3 22 9.3 17 14.1 18.2 21 12 17.8 5.8 21 7 14.1 2 9.3 8.9 8.3 12 2" />
        </svg>
      );
    case 'cinegrid':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <path d="M9 3v18M15 3v18M3 9h18M3 15h18" />
        </svg>
      );
    case 'connections':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25">
          <rect x="3" y="3" width="8" height="8" rx="1.5" />
          <rect x="13" y="3" width="8" height="8" rx="1.5" />
          <rect x="3" y="13" width="8" height="8" rx="1.5" />
          <rect x="13" y="13" width="8" height="8" rx="1.5" />
        </svg>
      );
    case 'impostor':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25">
          <circle cx="12" cy="12" r="3.5" />
          <circle cx="12" cy="4" r="1.5" />
          <circle cx="19" cy="9" r="1.5" />
          <circle cx="16.5" cy="18" r="1.5" />
          <circle cx="7.5" cy="18" r="1.5" />
          <circle cx="5" cy="9" r="1.5" />
        </svg>
      );
    case 'top10-year':
    default:
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25">
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      );
  }
}

export function DailyHubView({
  challenge,
  onSelectGame,
  onOpenDuel,
  onOpenPathFinder,
  onOpenLeaderboard
}) {
  const { user, stats } = useAuth();
  const todayStr = new Date().toISOString().slice(0, 10);
  const [statusMap, setStatusMap] = useState(() => getDailyGamesStatus(user?.id, todayStr));

  useEffect(() => {
    setStatusMap(getDailyGamesStatus(user?.id, todayStr));
    return subscribeDailyProgress(() => {
      setStatusMap(getDailyGamesStatus(user?.id, todayStr));
    });
  }, [user?.id, todayStr]);

  const cinemojiOpeningPair = useMemo(() => {
    const movie = getCinemojiMovieForDate(todayStr);
    const pair = (movie?.clues || []).slice(0, 2).map((c) => c.emoji).join(' ');
    return pair || '🎬 ✨';
  }, [todayStr]);

  const completedCount = DAILY_GAMES.filter((g) => statusMap[g.id]?.done).length;
  const formattedDate = new Date(`${todayStr}T12:00:00Z`).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  });

  const bestStreak = Math.max(
    stats?.streak || 0,
    calculateGameStreak('six-degrees', user?.id, todayStr),
    calculateGameStreak('frame-sleuth', user?.id, todayStr),
    calculateGameStreak('timecode', user?.id, todayStr),
    calculateGameStreak('cinemoji', user?.id, todayStr),
    calculateGameStreak('spotle', user?.id, todayStr),
    calculateGameStreak('box-office', user?.id, todayStr),
    calculateGameStreak('top10-rating', user?.id, todayStr),
    calculateGameStreak('top10-year', user?.id, todayStr),
    calculateGameStreak('cinegrid', user?.id, todayStr),
    calculateGameStreak('connections', user?.id, todayStr),
    calculateGameStreak('impostor', user?.id, todayStr)
  );

  const renderTeaser = (gameId) => {
    switch (gameId) {
      case 'frame-sleuth':
        return (
          <span className="rounded-md border border-violet-400/25 bg-violet-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-violet-300">
            [ + ] ZOOM
          </span>
        );
      case 'timecode':
        return (
          <span className="rounded-md border border-amber-400/25 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300">
            00:??:??
          </span>
        );
      case 'cinemoji':
        return (
          <span className="rounded-md border border-pink-400/25 bg-pink-500/10 px-2 py-0.5 text-xs">
            {cinemojiOpeningPair} ➔ ?
          </span>
        );
      case 'spotle':
        return (
          <div className="flex items-center gap-1" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" />
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" />
            <span className="h-2.5 w-2.5 rounded-sm bg-slate-600" />
          </div>
        );
      case 'box-office':
        return (
          <span className="rounded-md border border-emerald-400/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
            FILM A vs B
          </span>
        );
      case 'top10-rating':
        return (
          <span className="rounded-md border border-yellow-400/25 bg-yellow-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-yellow-300">
            #1 ➔ #10 ★
          </span>
        );
      case 'top10-year':
        return (
          <span className="rounded-md border border-sky-400/25 bg-sky-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-sky-300">
            NEW ➔ OLD
          </span>
        );
      case 'cinegrid':
        return (
          <span className="rounded-md border border-indigo-400/25 bg-indigo-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-indigo-300">
            3×3 MATRIX
          </span>
        );
      case 'connections':
        return (
          <div className="flex items-center gap-1" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" />
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" />
            <span className="h-2.5 w-2.5 rounded-sm bg-sky-400" />
            <span className="h-2.5 w-2.5 rounded-sm bg-purple-400" />
          </div>
        );
      case 'impostor':
        return (
          <span className="rounded-md border border-rose-400/25 bg-rose-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-300">
            10 SUSPECTS
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="mx-auto max-w-7xl py-1 sm:py-2 space-y-4 animate-fade-in">
      <section className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-1">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-gold">
              {formattedDate} • Daily Edition
            </p>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-gradient-to-r from-rose-500/15 via-amber-400/15 to-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-amber-100 shadow-[0_0_12px_rgba(251,191,36,0.12)]">
              <span>🎄</span>
              <span>Happy New Year • Holiday Edition</span>
              <span>❄️</span>
            </span>
          </div>
          <h1 className="font-cinema text-2xl sm:text-3xl font-extrabold tracking-wide text-white">
            Today&apos;s Cinema Reel
          </h1>
        </div>

        <div className="flex items-center">
          <div className="inline-flex items-center gap-3 rounded-full border border-sky-300/25 bg-gradient-to-r from-cinema-surface/95 via-sky-950/30 to-cinema-surface/95 px-4 py-1.5 text-xs font-semibold text-slate-200 shadow-[0_0_24px_rgba(125,211,252,0.1)]">
            <span>
              Daily Progress: <strong className="text-white">{completedCount} of {DAILY_GAMES.length}</strong>
            </span>
            <div className="flex items-center gap-1.5">
              {DAILY_GAMES.map((g) => (
                <span
                  key={g.id}
                  className={`h-2 w-2 rounded-full transition-colors ${
                    statusMap[g.id]?.done ? 'bg-emerald-400' : 'bg-white/15'
                  }`}
                />
              ))}
            </div>
            {bestStreak > 0 && (
              <span className="inline-flex items-center gap-1 text-gold font-bold pl-1 border-l border-white/10">
                <Flame className="h-3.5 w-3.5 fill-gold text-gold" />
                {bestStreak}d
              </span>
            )}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {DAILY_GAMES.map((game) => {
          const st = statusMap[game.id] || { done: false, won: false, summary: null };
          const Icon = MODE_ICONS[game.id] || Film;
          const theme = CARD_THEMES[game.id] || CARD_THEMES['six-degrees'];
          const isOtara = game.id === 'six-degrees';

          return (
            <div
              key={game.id}
              className={`group relative overflow-hidden flex flex-col justify-between rounded-2xl border p-4 transition-all duration-200 hover:-translate-y-0.5 ${theme.card}`}
            >
              <CardCinemaSketch
                gameId={game.id}
                className={`pointer-events-none absolute -right-2 -bottom-2 h-24 w-24 opacity-[0.08] transition-all duration-300 group-hover:opacity-[0.16] group-hover:scale-105 group-hover:-rotate-2 ${theme.sketch}`}
              />

              <div className="relative z-10 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${theme.icon}`}>
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <h2 className="font-marquee text-xl tracking-wide text-white leading-none pt-0.5 truncate">
                      {game.name}
                    </h2>
                    {(game.id === 'cinegrid' || game.id === 'connections' || game.id === 'impostor') && (
                      <span className="rounded-full bg-gold/15 border border-gold/30 px-1.5 py-0.5 text-[9px] font-extrabold text-gold uppercase tracking-wider shrink-0">
                        New
                      </span>
                    )}
                  </div>

                  {isOtara ? (
                    <img
                      src="/assets/otara/otara-challenge.png"
                      alt="Otara"
                      className="h-9 w-7 shrink-0 object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.75)] transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <span
                      className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        st.done
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-white/[0.06] text-cinema-muted'
                      }`}
                    >
                      {st.done && <Check className="h-2.5 w-2.5" />}
                      <span>{st.done ? st.summary : 'Not Played'}</span>
                    </span>
                  )}
                </div>

                {isOtara && (st.started || st.done) && challenge?.startActor && challenge?.targetActor ? (
                  <p className="text-xs text-slate-300 leading-snug line-clamp-2">
                    Connect <strong className="text-white font-semibold">{challenge.startActor.name}</strong> to{' '}
                    <strong className="text-white font-semibold">{challenge.targetActor.name}</strong>{' '}
                    <span className="text-gold font-semibold">(Par {challenge.optimalHops || 2})</span>.
                  </p>
                ) : (
                  <p className="text-xs text-slate-300 leading-snug line-clamp-2">
                    {game.tagline}
                  </p>
                )}
              </div>

              <div className="relative z-10 mt-4 pt-3 border-t border-white/[0.07] flex items-center justify-between gap-2 flex-wrap">
                {isOtara ? (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <a
                      href="/duel"
                      onClick={(e) => {
                        if (isModifiedClick(e)) return;
                        e.preventDefault();
                        onOpenDuel?.();
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-gold/30 bg-gold/10 px-2.5 py-1 text-[11px] font-bold text-gold hover:bg-gold/20 transition"
                    >
                      <Swords className="h-3 w-3" />
                      <span>1v1 Duel</span>
                    </a>
                    <a
                      href="/path-finder"
                      onClick={(e) => {
                        if (isModifiedClick(e)) return;
                        e.preventDefault();
                        onOpenPathFinder?.();
                      }}
                      className="inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-[11px] font-semibold text-slate-300 hover:text-gold transition"
                    >
                      <Sparkles className="h-3 w-3 text-gold" />
                      <span>Path</span>
                    </a>
                  </div>
                ) : (
                  renderTeaser(game.id)
                )}

                <a
                  href={game.path}
                  onClick={(e) => {
                    if (isModifiedClick(e)) return;
                    e.preventDefault();
                    onSelectGame(game.id);
                  }}
                  className={`inline-flex items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition active:scale-95 ${
                    st.done
                      ? 'border border-white/15 bg-white/[0.06] text-white hover:bg-white/[0.12]'
                      : 'bg-gold text-cinema-black hover:bg-amber-300'
                  }`}
                >
                  <span>{st.done ? 'Review' : 'Play'}</span>
                  <ArrowRight className="h-3 w-3" />
                </a>
              </div>
            </div>
          );
        })}
      </section>

      {completedCount === DAILY_GAMES.length && (
        <section className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl border border-gold/30 bg-gold/[0.06] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold/15 text-gold">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-white">Daily Sweep Complete ({DAILY_GAMES.length}/{DAILY_GAMES.length})</h3>
              <p className="text-xs text-cinema-muted">
                You completed every ReelQuest daily challenge today. Check where you rank!
              </p>
            </div>
          </div>
          <a
            href="/leaderboard"
            onClick={(e) => {
              if (isModifiedClick(e)) return;
              e.preventDefault();
              onOpenLeaderboard?.();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gold px-4 py-2 text-xs font-extrabold text-cinema-black hover:bg-amber-300 transition shrink-0"
          >
            <span>View Leaderboard</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </a>
        </section>
      )}
    </div>
  );
}
