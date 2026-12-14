import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Smile,
  Film,
  Search,
  Trophy,
  Calendar,
  Sparkles,
  Share2,
  X,
  Flag,
  SkipForward,
  Lock,
  Clock,
  Check,
  User
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useAuth } from '../context/AuthContext';
import { getTmdbImageUrl } from '../api/client';
import { saveDetailedMatch, getStoredMatchHistory } from '../api/matchHistory';
import { recordLeaderboardScore } from '../api/leaderboardService';
import { CINEMOJI_MOVIES, getCinemojiMovieForDate } from '../data/cinemojiMovies';
import { SPOTLE_MOVIES } from '../data/spotleMovies';
import { CinemojiArchiveModal } from './CinemojiArchiveModal';
import { DailyDateNavigator } from './DailyDateNavigator';
import { NextDailyGameBar } from './NextDailyGameBar';
import { getScopedGameKey, isAuthenticatedUserId } from '../utils/sessionStorageScope';
import { notifyDailyProgressChanged } from '../utils/dailyProgress';
import {
  playClick,
  playNodeConnect,
  playVictory,
  playDefeat
} from '../utils/soundEffects';

const MAX_ATTEMPTS = 6;
const TOTAL_CLUES = 7;

function redactTitleInText(text, title) {
  if (!text) return '';
  if (!title || title.length < 3) return text;
  const escaped = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.replace(new RegExp(escaped, 'gi'), '[•••]');
}

function EmojiBreakdownList({ clues, gameStatus, solvedAttempt }) {
  const solvedLastUnlockedIdx = gameStatus === 'WON' && solvedAttempt > 0
    ? Math.min(TOTAL_CLUES - 1, solvedAttempt)
    : -1;

  return (
    <div className="space-y-2">
      {clues.map((item, idx) => {
        const isSolvedTrigger = idx === solvedLastUnlockedIdx;
        const attemptLabel = idx <= 1 ? 'Attempt 1 (Opening Pair)' : `Attempt ${idx}`;

        return (
          <div
            key={idx}
            className={`flex items-start gap-3 rounded-xl border p-3 transition ${
              isSolvedTrigger
                ? 'border-emerald-500/45 bg-emerald-500/[0.09]'
                : 'border-white/[0.07] bg-cinema-black/50'
            }`}
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-cinema-card text-2xl select-none shadow-inner">
              {item.emoji}
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-gold">
                  Emoji #{idx + 1} • {attemptLabel}
                </span>
                {isSolvedTrigger && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.2 text-[9px] font-black uppercase text-emerald-300">
                    <Check className="h-2.5 w-2.5" />
                    <span>Solved Here</span>
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-[13px] text-slate-200 leading-relaxed">
                {item.meaning}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function CinemojiGameView({ onSelectGame, onOpenLeaderboard }) {
  const { user, isPro } = useAuth();

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [activeDate, setActiveDate] = useState(todayStr);
  const isToday = activeDate === todayStr;

  const targetMovie = useMemo(() => getCinemojiMovieForDate(activeDate), [activeDate]);

  const [guesses, setGuesses] = useState([]);
  const [gameStatus, setGameStatus] = useState('PLAYING');
  const [gaveUp, setGaveUp] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const [showResultModal, setShowResultModal] = useState(false);
  const [showArchiveModal, setShowArchiveModal] = useState(false);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const searchInputRef = useRef(null);
  const dropdownListRef = useRef(null);

  const searchableMovies = useMemo(() => {
    const byTitle = new Map();
    for (const m of SPOTLE_MOVIES) {
      byTitle.set(m.title.toLowerCase(), m);
    }
    for (const m of CINEMOJI_MOVIES) {
      if (!byTitle.has(m.title.toLowerCase())) {
        byTitle.set(m.title.toLowerCase(), m);
      }
    }
    return Array.from(byTitle.values());
  }, []);

  const unlockedCluesCount = gameStatus === 'PLAYING'
    ? Math.min(TOTAL_CLUES, guesses.length + 2)
    : TOTAL_CLUES;

  useEffect(() => {
    setSearchQuery('');
    setDropdownOpen(false);
    setCopiedShare(false);

    try {
      const storageKey = getScopedGameKey('reelquest_cinemoji', activeDate, user?.id);
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        setGuesses(parsed.guesses || []);
        setGameStatus(parsed.status || 'PLAYING');
        setGaveUp(Boolean(parsed.gaveUp));
        setTimerSeconds(parsed.timerSeconds || 0);
        setShowResultModal(parsed.status === 'WON' || parsed.status === 'LOST');
        return;
      }

      if (isAuthenticatedUserId(user?.id)) {
        const remoteMatch = getStoredMatchHistory(user.id).find(
          (m) => m.gameMode === 'cinemoji' && String(m.date || '').replace(/^daily-/, '') === activeDate
        );
        if (remoteMatch) {
          const rebuilt = Array.isArray(remoteMatch.guesses) && remoteMatch.guesses.length > 0
            ? remoteMatch.guesses.map((title, idx, arr) => ({
                title,
                skipped: title === 'Skipped',
                won: Boolean(remoteMatch.won && idx === arr.length - 1)
              }))
            : Array.from({ length: Math.max(1, remoteMatch.hops || 1) }, (_, idx, arr) => ({
                title: remoteMatch.won && idx === arr.length - 1 ? targetMovie.title : 'Skipped',
                skipped: !(remoteMatch.won && idx === arr.length - 1),
                won: Boolean(remoteMatch.won && idx === arr.length - 1)
              }));
          setGuesses(rebuilt);
          setGameStatus(remoteMatch.won ? 'WON' : 'LOST');
          setGaveUp(Boolean(remoteMatch.forfeited));
          setTimerSeconds(remoteMatch.durationSeconds || 0);
          setShowResultModal(true);
          return;
        }
      }

      setGuesses([]);
      setGameStatus('PLAYING');
      setGaveUp(false);
      setTimerSeconds(0);
      setShowResultModal(false);
    } catch {
      setGuesses([]);
      setGameStatus('PLAYING');
      setGaveUp(false);
      setTimerSeconds(0);
      setShowResultModal(false);
    }
  }, [activeDate, targetMovie, user?.id]);

  useEffect(() => {
    if (gameStatus !== 'PLAYING') return;
    const interval = setInterval(() => {
      setTimerSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [gameStatus]);

  useEffect(() => {
    if (!dropdownOpen || !dropdownListRef.current) return;
    const activeEl = dropdownListRef.current.querySelector('[data-active="true"]');
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex, dropdownOpen]);

  const suggestions = useMemo(() => {
    if (!searchQuery.trim() || searchQuery.trim().length < 2) return [];
    const q = searchQuery.toLowerCase().trim();
    const matched = [];
    for (let i = 0; i < searchableMovies.length; i++) {
      const m = searchableMovies[i];
      const titleLower = m.title.toLowerCase();
      if (titleLower.includes(q) || (m.director && m.director.toLowerCase().includes(q))) {
        matched.push({
          movie: m,
          exact: titleLower === q,
          startsWith: titleLower.startsWith(q)
        });
      }
    }
    matched.sort((a, b) => {
      if (a.exact !== b.exact) return a.exact ? -1 : 1;
      if (a.startsWith !== b.startsWith) return a.startsWith ? -1 : 1;
      return (b.movie.rating || 0) - (a.movie.rating || 0);
    });
    return matched.slice(0, 20).map((item) => item.movie);
  }, [searchQuery, searchableMovies]);

  const persistSession = (nextGuesses, nextStatus, nextGaveUp = false) => {
    try {
      const storageKey = getScopedGameKey('reelquest_cinemoji', activeDate, user?.id);
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          date: activeDate,
          guesses: nextGuesses,
          status: nextStatus,
          gaveUp: nextGaveUp,
          timerSeconds: Math.max(1, timerSeconds),
          updatedAt: new Date().toISOString()
        })
      );
      notifyDailyProgressChanged();
    } catch {}
  };

  const finalizeOutcome = (won, finalGuesses, forfeited = false) => {
    const finalDuration = Math.max(1, timerSeconds);
    const attemptsUsed = won ? Math.max(1, finalGuesses.length) : MAX_ATTEMPTS;
    const computedScore = won ? Math.max(160, 1000 - (attemptsUsed - 1) * 140) : 0;

    saveDetailedMatch(user?.id, {
      id: `cinemoji_${activeDate}_${user?.id || 'guest'}`,
      gameMode: 'cinemoji',
      subMode: isToday ? 'daily' : 'archive',
      date: activeDate,
      won,
      forfeited,
      hops: attemptsUsed,
      optimalHops: 1,
      durationSeconds: finalDuration,
      targetMovie: {
        id: targetMovie.id,
        title: targetMovie.title,
        year: targetMovie.year,
        director: targetMovie.director,
        posterPath: targetMovie.posterPath
      },
      guesses: finalGuesses.map((g) => (g.skipped ? 'Skipped' : g.title))
    });

    if (won && user?.id) {
      recordLeaderboardScore('cinemoji', {
        userId: user.id,
        username: user.username,
        isPro: user.isPro,
        hops: attemptsUsed,
        score: computedScore,
        durationSeconds: finalDuration,
        date: activeDate,
        subMode: isToday ? 'daily' : 'archive',
        targetMovie: {
          id: targetMovie.id,
          title: targetMovie.title,
          year: targetMovie.year,
          director: targetMovie.director,
          posterPath: targetMovie.posterPath
        }
      });
    }
  };

  const handleGuessMovie = (movie) => {
    if (gameStatus !== 'PLAYING') return;
    if (guesses.some((g) => !g.skipped && g.title.toLowerCase() === movie.title.toLowerCase())) {
      setSearchQuery('');
      setDropdownOpen(false);
      return;
    }

    const isWin = movie.title.toLowerCase().trim() === targetMovie.title.toLowerCase().trim();
    const newGuess = {
      title: movie.title,
      year: movie.year,
      posterPath: movie.posterPath,
      won: isWin,
      skipped: false
    };

    const newGuesses = [...guesses, newGuess];
    const isLoss = !isWin && newGuesses.length >= MAX_ATTEMPTS;
    const nextStatus = isWin ? 'WON' : isLoss ? 'LOST' : 'PLAYING';

    setGuesses(newGuesses);
    setGameStatus(nextStatus);
    setSearchQuery('');
    setDropdownOpen(false);
    persistSession(newGuesses, nextStatus, false);

    if (isWin) {
      playVictory();
      confetti({
        particleCount: 110,
        spread: 75,
        origin: { y: 0.6 }
      });
      setShowResultModal(true);
      finalizeOutcome(true, newGuesses, false);
    } else if (isLoss) {
      playDefeat();
      setShowResultModal(true);
      finalizeOutcome(false, newGuesses, false);
    } else {
      playNodeConnect();
    }
  };

  const handleSkipEmoji = () => {
    if (gameStatus !== 'PLAYING') return;
    playClick();

    const newGuesses = [
      ...guesses,
      { title: 'Skipped', skipped: true, won: false }
    ];
    const isLoss = newGuesses.length >= MAX_ATTEMPTS;
    const nextStatus = isLoss ? 'LOST' : 'PLAYING';

    setGuesses(newGuesses);
    setGameStatus(nextStatus);
    persistSession(newGuesses, nextStatus, false);

    if (isLoss) {
      playDefeat();
      setShowResultModal(true);
      finalizeOutcome(false, newGuesses, false);
    } else {
      playNodeConnect();
    }
  };

  const handleGiveUp = () => {
    if (gameStatus !== 'PLAYING') return;
    playDefeat();
    setGaveUp(true);
    setGameStatus('LOST');
    setShowResultModal(true);
    persistSession(guesses, 'LOST', true);
    finalizeOutcome(false, guesses, true);
  };

  const handleKeyDown = (e) => {
    if (!dropdownOpen || suggestions.length === 0) {
      if (e.key === 'Enter' && suggestions.length > 0) {
        e.preventDefault();
        handleGuessMovie(suggestions[0]);
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (suggestions[selectedIndex]) {
        handleGuessMovie(suggestions[selectedIndex]);
      }
    } else if (e.key === 'Escape') {
      setDropdownOpen(false);
    }
  };

  const handleShare = () => {
    playClick();
    const clues = targetMovie?.clues || [];
    const openingTeaser = `${clues[0]?.emoji || '🎬'} ${clues[1]?.emoji || '✨'} ❓ ❓ ❓ ❓ ❓`;
    const lines = [];
    lines.push(`ReelQuest CineMoji #${activeDate}`);
    lines.push(openingTeaser);
    if (gameStatus === 'WON') {
      lines.push(`🎯 Solved on Attempt ${guesses.length}/${MAX_ATTEMPTS} (${Math.min(TOTAL_CLUES, guesses.length + 1)}/7 emojis)`);
    } else {
      lines.push(`❌ Unsolved (${MAX_ATTEMPTS}/${MAX_ATTEMPTS})`);
    }

    let blocks = '';
    for (let i = 0; i < MAX_ATTEMPTS; i++) {
      if (i < guesses.length) {
        const g = guesses[i];
        if (g.won) blocks += '🟩';
        else if (g.skipped) blocks += '🟨';
        else blocks += '🟥';
      } else {
        blocks += '⬛';
      }
    }
    lines.push(blocks);
    lines.push('Play: https://reelquest.io/cinemoji');

    navigator.clipboard.writeText(lines.join('\n'));
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2500);
  };

  const clues = targetMovie?.clues || [];
  const canUnlockEraGenre = isPro || gameStatus !== 'PLAYING' || guesses.length >= 2;
  const canUnlockTagline = isPro || gameStatus !== 'PLAYING' || guesses.length >= 3;
  const canUnlockDirector = isPro || gameStatus !== 'PLAYING' || guesses.length >= 4;
  const canUnlockLeadStar = isPro || gameStatus !== 'PLAYING' || guesses.length >= 5;
  const redactedTagline = useMemo(
    () => redactTitleInText(targetMovie?.tagline || '', targetMovie?.title || ''),
    [targetMovie]
  );
  const leadStar = targetMovie?.cast?.[0] || '';
  const formattedTimer = `${String(Math.floor(timerSeconds / 60)).padStart(2, '0')}:${String(timerSeconds % 60).padStart(2, '0')}`;

  return (
    <div className="mx-auto max-w-3xl space-y-4 pb-8 animate-fade-in">
      <DailyDateNavigator
        currentDate={activeDate}
        onSelectDate={(newDate) => {
          playClick();
          setActiveDate(newDate);
        }}
        onOpenArchive={() => {
          playClick();
          setShowArchiveModal(true);
        }}
        onOpenHowToPlay={() => {
          playClick();
          setShowHowToPlay(true);
        }}
        rightExtra={
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-mono text-cinema-muted">
              <Clock className="h-3.5 w-3.5 text-gold" />
              <span>{formattedTimer}</span>
            </span>
            {gameStatus !== 'PLAYING' && (
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setShowResultModal(true);
                }}
                className="flex h-7 items-center gap-1 rounded-lg bg-gold px-2.5 text-xs font-extrabold text-cinema-black hover:bg-amber-300 transition"
              >
                <Trophy className="h-3.5 w-3.5" />
                <span>Result</span>
              </button>
            )}
          </div>
        }
      />

      <div className="rounded-2xl border border-white/[0.1] bg-gradient-to-b from-cinema-surface via-[#121520] to-cinema-surface p-5 sm:p-6 shadow-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-gold/15 border border-gold/30 px-2.5 py-1 text-[11px] font-extrabold text-gold uppercase tracking-wider">
              <Smile className="h-3.5 w-3.5" />
              <span>
                {gameStatus === 'PLAYING'
                  ? `Attempt ${guesses.length + 1} of ${MAX_ATTEMPTS}`
                  : 'Complete Emoji Story'}
              </span>
            </span>
            <span className="text-xs text-cinema-muted">
              {gameStatus === 'PLAYING'
                ? `${unlockedCluesCount} of ${TOTAL_CLUES} story emojis unlocked`
                : `${targetMovie.title} (${targetMovie.year})`}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {Array.from({ length: MAX_ATTEMPTS }).map((_, idx) => {
              const g = guesses[idx];
              const isCurrent = gameStatus === 'PLAYING' && idx === guesses.length;
              return (
                <span
                  key={idx}
                  className={`h-2.5 w-2.5 rounded-full transition ${
                    g?.won
                      ? 'bg-emerald-400'
                      : g?.skipped
                        ? 'bg-amber-400'
                        : g
                          ? 'bg-rose-400'
                          : isCurrent
                            ? 'bg-gold ring-2 ring-gold/35'
                            : 'bg-white/15'
                  }`}
                />
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-7 gap-2 sm:gap-3 pt-1">
          {Array.from({ length: TOTAL_CLUES }).map((_, idx) => {
            const isUnlocked = idx < unlockedCluesCount;
            const isLatestRevealed = gameStatus === 'PLAYING' && (
              (guesses.length === 0 && idx <= 1) ||
              (guesses.length > 0 && idx === unlockedCluesCount - 1)
            );
            const clue = clues[idx];

            return (
              <div
                key={idx}
                className={`relative aspect-square rounded-2xl border flex flex-col items-center justify-center transition-all duration-300 select-none ${
                  isUnlocked
                    ? isLatestRevealed
                      ? 'border-gold bg-gold/[0.12] shadow-gold-glow scale-[1.03]'
                      : 'border-white/15 bg-cinema-card shadow-lg'
                    : 'border-white/[0.06] bg-cinema-black/55 opacity-55'
                }`}
              >
                <span className="absolute top-1.5 left-2 font-mono text-[9px] font-bold text-slate-400">
                  #{idx + 1}
                </span>

                {isUnlocked ? (
                  <span className="text-2xl sm:text-4xl leading-none pt-1 animate-tile-pop">
                    {clue?.emoji}
                  </span>
                ) : (
                  <Lock className="h-4 w-4 sm:h-5 sm:w-5 text-slate-500 mt-1" />
                )}
              </div>
            );
          })}
        </div>

        <p className="text-center text-xs text-cinema-muted">
          {gameStatus === 'PLAYING'
            ? 'Emojis follow the film’s key scenes and story pillars from left to right. Every wrong guess or skip unlocks the next emoji.'
            : 'Scroll below to read the exact scene meaning behind all 7 emojis.'}
        </p>
      </div>

      {gameStatus === 'PLAYING' ? (
        <div className="rounded-2xl border border-white/[0.1] bg-cinema-surface p-4 space-y-3 shadow-lg">
          <div className="flex flex-col sm:flex-row gap-2 relative">
            <div className="relative flex-1">
              <div className="relative flex items-center rounded-xl border border-white/[0.14] bg-cinema-black/60 px-3.5 transition focus-within:border-gold/70">
                <Search className="h-4 w-4 text-gold shrink-0 mr-2.5" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setDropdownOpen(true);
                    setSelectedIndex(0);
                  }}
                  onFocus={() => setDropdownOpen(true)}
                  onKeyDown={handleKeyDown}
                  placeholder={`Guess the film from the emojis (Attempt ${guesses.length + 1} of ${MAX_ATTEMPTS})...`}
                  className="w-full bg-transparent py-2.5 text-sm font-medium text-white placeholder-slate-500 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setDropdownOpen(false);
                    }}
                    className="p-1 text-cinema-muted hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {dropdownOpen && suggestions.length > 0 && (
                <div
                  ref={dropdownListRef}
                  className="absolute left-0 right-0 top-full z-40 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-white/15 bg-[#161922] p-1.5 shadow-[0_24px_60px_rgba(0,0,0,0.92)]"
                >
                  {suggestions.map((movie, idx) => {
                    const isSelected = idx === selectedIndex;
                    const alreadyGuessed = guesses.some(
                      (g) => !g.skipped && g.title.toLowerCase() === movie.title.toLowerCase()
                    );

                    return (
                      <div
                        key={movie.id}
                        data-active={isSelected ? 'true' : 'false'}
                        onMouseEnter={() => setSelectedIndex(idx)}
                        onClick={() => {
                          if (!alreadyGuessed) {
                            handleGuessMovie(movie);
                          }
                        }}
                        className={`flex items-center justify-between p-2 rounded-lg transition cursor-pointer ${
                          isSelected
                            ? 'bg-gold/15 text-white'
                            : 'hover:bg-white/[0.05] text-slate-200'
                        } ${alreadyGuessed ? 'opacity-40 cursor-not-allowed' : ''}`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="h-9 w-6 shrink-0 overflow-hidden rounded bg-black/50 border border-white/10">
                            {movie.posterPath ? (
                              <img
                                src={getTmdbImageUrl(movie.posterPath)}
                                alt={movie.title}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <Film className="h-full w-full p-1 text-cinema-muted" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <span className="text-xs sm:text-sm font-semibold block truncate text-white">
                              {movie.title}
                            </span>
                            <span className="text-[11px] text-cinema-muted">{movie.year}</span>
                          </div>
                        </div>

                        {alreadyGuessed ? (
                          <span className="text-[11px] font-semibold text-cinema-muted">Guessed</span>
                        ) : (
                          <span className="text-[11px] font-bold text-gold">Select</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleSkipEmoji}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-cinema-black/60 hover:border-white/25 hover:text-white text-slate-200 px-3.5 py-2.5 text-xs font-semibold transition active:scale-95"
                title="Skip attempt and reveal next emoji"
              >
                <SkipForward className="h-3.5 w-3.5 text-gold" />
                <span>Next Emoji</span>
              </button>

              <button
                type="button"
                onClick={handleGiveUp}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-cinema-black/60 hover:border-rose-500/40 hover:bg-rose-500/10 text-rose-400 px-3.5 py-2.5 text-xs font-semibold transition active:scale-95"
                title="Give up and reveal movie + emoji explanations"
              >
                <Flag className="h-3.5 w-3.5" />
                <span>Give Up</span>
              </button>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <div className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 ${
                canUnlockEraGenre
                  ? 'border-gold/30 bg-gold/[0.07] text-slate-100'
                  : 'border-white/[0.07] bg-cinema-black/45 text-cinema-muted'
              }`}>
                {canUnlockEraGenre ? (
                  <>
                    <Sparkles className="h-3 w-3 text-gold shrink-0" />
                    <span className="font-semibold">
                      {Math.floor(targetMovie.year / 10) * 10}s • {(targetMovie.genres || []).join(', ')}
                    </span>
                  </>
                ) : (
                  <>
                    <Lock className="h-3 w-3 text-slate-500 shrink-0" />
                    <span>Era &amp; Genre at Attempt 3</span>
                  </>
                )}
              </div>

              {redactedTagline && (
                <div className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 ${
                  canUnlockTagline
                    ? 'border-gold/30 bg-gold/[0.07] text-slate-100'
                    : 'border-white/[0.07] bg-cinema-black/45 text-cinema-muted'
                }`}>
                  {canUnlockTagline ? (
                    <>
                      <Sparkles className="h-3 w-3 text-gold shrink-0" />
                      <span className="italic text-slate-200">&ldquo;{redactedTagline}&rdquo;</span>
                    </>
                  ) : (
                    <>
                      <Lock className="h-3 w-3 text-slate-500 shrink-0" />
                      <span>Tagline at Attempt 4</span>
                    </>
                  )}
                </div>
              )}

              <div className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 ${
                canUnlockDirector
                  ? 'border-gold/30 bg-gold/[0.07] text-slate-100'
                  : 'border-white/[0.07] bg-cinema-black/45 text-cinema-muted'
              }`}>
                {canUnlockDirector ? (
                  <>
                    <Sparkles className="h-3 w-3 text-gold shrink-0" />
                    <span className="font-semibold">Dir. {targetMovie.director}</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-3 w-3 text-slate-500 shrink-0" />
                    <span>Director at Attempt 5</span>
                  </>
                )}
              </div>

              {leadStar && (
                <div className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 ${
                  canUnlockLeadStar
                    ? 'border-gold/30 bg-gold/[0.07] text-slate-100'
                    : 'border-white/[0.07] bg-cinema-black/45 text-cinema-muted'
                }`}>
                  {canUnlockLeadStar ? (
                    <>
                      <User className="h-3 w-3 text-gold shrink-0" />
                      <span className="font-semibold">Star: {leadStar}</span>
                    </>
                  ) : (
                    <>
                      <Lock className="h-3 w-3 text-slate-500 shrink-0" />
                      <span>Lead Star at Attempt 6</span>
                    </>
                  )}
                </div>
              )}
            </div>

            {guesses.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap text-xs text-cinema-muted">
                <span>Tried:</span>
                {guesses.map((g, i) => (
                  <span
                    key={i}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                      g.skipped
                        ? 'bg-white/[0.05] text-slate-400'
                        : 'bg-rose-500/15 text-rose-300'
                    }`}
                  >
                    {g.skipped ? `Skip #${i + 1}` : g.title}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div
            className={`rounded-2xl border p-4 flex flex-col sm:flex-row items-center justify-between gap-4 ${
              gameStatus === 'WON'
                ? 'border-emerald-500/35 bg-emerald-500/[0.08]'
                : 'border-rose-500/35 bg-rose-500/[0.08]'
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
                  gameStatus === 'WON'
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                }`}
              >
                {gameStatus === 'WON' ? (
                  <Trophy className="h-5 w-5 text-gold" />
                ) : (
                  <Film className="h-5 w-5 text-rose-400" />
                )}
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-white">
                  {gameStatus === 'WON'
                    ? `Decoded on Attempt ${guesses.length} of ${MAX_ATTEMPTS}`
                    : gaveUp
                      ? 'Film & Emoji Meanings Revealed'
                      : 'Out of Attempts'}
                </h3>
                <p className="text-xs text-slate-300">
                  <strong className="text-white">{targetMovie.title}</strong> ({targetMovie.year}) • Dir. {targetMovie.director}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={handleShare}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 rounded-xl bg-gold px-4 py-2 text-xs font-extrabold text-cinema-black hover:bg-amber-300 transition active:scale-95"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>{copiedShare ? 'Copied!' : 'Share'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowResultModal(true)}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-cinema-surface px-3.5 py-2 text-xs font-semibold text-white hover:border-white/30 transition"
              >
                <span>Film Card</span>
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.1] bg-cinema-surface p-4 sm:p-5 space-y-3.5 shadow-xl">
            <div className="flex items-center justify-between border-b border-white/[0.07] pb-2.5">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-gold" />
                <h4 className="text-sm font-extrabold text-white">
                  Emoji Story Breakdown — {targetMovie.title} ({targetMovie.year})
                </h4>
              </div>
              <span className="text-[11px] font-mono text-cinema-muted">All 7 Clues Explained</span>
            </div>

            <EmojiBreakdownList
              clues={clues}
              gameStatus={gameStatus}
              solvedAttempt={guesses.length}
            />
          </div>

          <NextDailyGameBar
            currentMode="cinemoji"
            onSelectGame={onSelectGame}
            onOpenLeaderboard={onOpenLeaderboard}
          />
        </div>
      )}

      {showResultModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-xl rounded-2xl border border-white/15 bg-cinema-card p-6 shadow-2xl space-y-5 text-white max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <div className="flex items-center gap-2.5">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-xl border ${
                    gameStatus === 'WON'
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                      : 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                  }`}
                >
                  {gameStatus === 'WON' ? (
                    <Trophy className="h-4 w-4 text-gold" />
                  ) : (
                    <Film className="h-4 w-4 text-rose-400" />
                  )}
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white">
                    {gameStatus === 'WON'
                      ? `Solved on Attempt ${guesses.length}/${MAX_ATTEMPTS}`
                      : gaveUp
                        ? 'Secret Film Revealed'
                        : 'Out of Attempts'}
                  </h3>
                  <span className="text-xs text-cinema-muted">
                    CineMoji • {activeDate}
                  </span>
                </div>
              </div>
              <button
                onClick={() => setShowResultModal(false)}
                className="p-1.5 rounded-lg text-cinema-muted hover:bg-white/10 hover:text-white transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-start gap-3.5 rounded-xl border border-white/[0.08] bg-cinema-surface p-3.5">
              <img
                src={getTmdbImageUrl(targetMovie.posterPath)}
                alt={targetMovie.title}
                className="h-28 w-20 rounded-lg object-cover border border-white/10 shrink-0"
              />
              <div className="min-w-0 space-y-1">
                <h4 className="text-base font-extrabold text-white leading-tight">
                  {targetMovie.title}
                </h4>
                <div className="flex items-center gap-2 text-xs text-cinema-muted">
                  <span>{targetMovie.year}</span>
                  <span>•</span>
                  <span className="text-gold font-bold">★ {targetMovie.rating}</span>
                </div>
                <p className="text-xs text-slate-300">
                  Directed by <strong className="text-white">{targetMovie.director}</strong>
                </p>
                <div className="flex flex-wrap gap-1 pt-1">
                  {(targetMovie.genres || []).map((g, gIdx) => (
                    <span
                      key={gIdx}
                      className="rounded-md bg-cinema-card px-2 py-0.5 text-[11px] font-semibold text-slate-300 border border-white/[0.07]"
                    >
                      {g}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-gold block">
                What Each Emoji Meant
              </span>
              <EmojiBreakdownList
                clues={clues}
                gameStatus={gameStatus}
                solvedAttempt={guesses.length}
              />
            </div>

            <NextDailyGameBar
              currentMode="cinemoji"
              compact={true}
              onSelectGame={(modeId) => {
                setShowResultModal(false);
                onSelectGame?.(modeId);
              }}
              onOpenLeaderboard={() => {
                setShowResultModal(false);
                onOpenLeaderboard?.();
              }}
            />

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                onClick={handleShare}
                className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-gold hover:bg-amber-300 py-2.5 text-xs font-extrabold text-cinema-black transition active:scale-95"
              >
                <Share2 className="h-4 w-4" />
                <span>{copiedShare ? 'Copied!' : 'Share Result'}</span>
              </button>

              <button
                onClick={() => {
                  setShowResultModal(false);
                  setShowArchiveModal(true);
                }}
                className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-cinema-surface py-2.5 text-xs font-semibold text-slate-200 hover:border-white/25 hover:text-white transition"
              >
                <Calendar className="h-3.5 w-3.5 text-gold" />
                <span>Past Archive</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {showHowToPlay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-cinema-card p-6 shadow-2xl space-y-4 text-white">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <div className="flex items-center gap-2">
                <Smile className="h-4 w-4 text-gold" />
                <h3 className="text-sm font-extrabold text-white">How to Play CineMoji</h3>
              </div>
              <button
                onClick={() => setShowHowToPlay(false)}
                className="p-1 rounded-lg text-cinema-muted hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
              <p><strong className="text-white">Goal:</strong> Guess today&apos;s secret film in 6 attempts or fewer from its emoji story.</p>
              <p><strong className="text-white">Opening Pair + 5 Unlocks:</strong> Attempt 1 starts with 2 emojis already revealed so you have a clear connection right away. Each wrong guess or `Next Emoji` unlocks +1 new story emoji (up to 7 total).</p>
              <p><strong className="text-white">Progressive Clues &amp; Breakdown:</strong> Era/Genre, Tagline, Director, and Lead Star unlock from Attempts 3–6. After finishing, all 7 emojis reveal their exact scene explanations!</p>
            </div>

            <button
              onClick={() => setShowHowToPlay(false)}
              className="w-full rounded-xl bg-gold hover:bg-amber-300 py-2.5 text-xs font-extrabold text-cinema-black transition"
            >
              Got It
            </button>
          </div>
        </div>
      )}

      <CinemojiArchiveModal
        isOpen={showArchiveModal}
        onClose={() => setShowArchiveModal(false)}
        currentDate={activeDate}
        onSelectDate={(newDate) => {
          setActiveDate(newDate);
        }}
      />
    </div>
  );
}
