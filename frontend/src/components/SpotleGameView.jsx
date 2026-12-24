import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Film,
  Search,
  Calendar,
  History,
  Sparkles,
  Trophy,
  ArrowUp,
  ArrowDown,
  Check,
  X,
  Share2,
  Lightbulb,
  Lock,
  User,
  Star,
  Flag
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { SPOTLE_MOVIES, getSpotleMovieForDate, compareSpotleMovies } from '../data/spotleMovies';
import { saveDetailedMatch, getStoredMatchHistory } from '../api/matchHistory';
import { recordLeaderboardScore } from '../api/leaderboardService';
import { useAuth } from '../context/AuthContext';
import { getTmdbImageUrl } from '../api/client';
import { SpotleArchiveModal } from './SpotleArchiveModal';
import { DailyDateNavigator } from './DailyDateNavigator';
import { NextDailyGameBar } from './NextDailyGameBar';
import { getScopedGameKey, isAuthenticatedUserId } from '../utils/sessionStorageScope';
import { notifyDailyProgressChanged } from '../utils/dailyProgress';
import {
  playClick,
  playNodeConnect,
  playVictory,
  playDefeat,
  playHintWhisper
} from '../utils/soundEffects';

const MAX_GUESSES = 10;

function CastMemberChip({ actor, isMatch }) {
  const [showTooltip, setShowTooltip] = useState(false);

  return (
    <div
      className="relative w-full max-w-[104px]"
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
      onClick={() => setShowTooltip((prev) => !prev)}
    >
      <span
        className={`flex items-center justify-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-bold cursor-pointer transition select-none truncate w-full ${
          isMatch
            ? 'bg-black/50 text-emerald-300 border border-emerald-300/50 shadow-sm'
            : 'bg-black/25 text-slate-300 hover:text-white border border-white/5'
        }`}
      >
        <span className="truncate">{actor}</span>
      </span>

      {showTooltip && (
        <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-1.5 z-30 min-w-[130px] max-w-[210px] rounded-xl border border-cinema-border/90 bg-cinema-black/95 p-2 shadow-2xl backdrop-blur-md text-center pointer-events-none animate-fade-in">
          <div className="text-[11px] font-black text-white truncate flex items-center justify-center gap-1">
            <User className="h-3 w-3 text-gold shrink-0" />
            <span>{actor}</span>
          </div>
          <div className="mt-1">
            {isMatch ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-extrabold text-emerald-400 border border-emerald-500/30">
                <Check className="h-2.5 w-2.5" />
                Matched Star
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-cinema-surface px-2 py-0.5 text-[11px] font-medium text-cinema-muted border border-cinema-border">
                Different Cast
              </span>
            )}
          </div>
          <div className="absolute left-1/2 -bottom-1 -translate-x-1/2 border-4 border-transparent border-t-cinema-black/95" />
        </div>
      )}
    </div>
  );
}

export function SpotleGameView({ onOpenPro, onOpenAuth, onSelectGame, onOpenLeaderboard }) {
  const { user } = useAuth();
  const isPro = Boolean(user?.isPro);
  const todayStr = new Date().toISOString().slice(0, 10);

  const [activeDate, setActiveDate] = useState(todayStr);
  const [targetMovie, setTargetMovie] = useState(() => getSpotleMovieForDate(todayStr));
  const [isArchiveModalOpen, setIsArchiveModalOpen] = useState(false);
  const [showLegend, setShowLegend] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const [guesses, setGuesses] = useState([]);
  const [animatingGuessNum, setAnimatingGuessNum] = useState(null);
  const [gameStatus, setGameStatus] = useState('PLAYING');
  const [gaveUp, setGaveUp] = useState(false);
  const [showResultModal, setShowResultModal] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [revealedClues, setRevealedClues] = useState({ tagline: false, cast: false });
  const [timerSeconds, setTimerSeconds] = useState(0);

  const searchInputRef = useRef(null);
  const dropdownListRef = useRef(null);
  const timerRef = useRef(null);
  const winModalTimeoutRef = useRef(null);

  const isToday = activeDate === todayStr;

  useEffect(() => {
    if (winModalTimeoutRef.current) {
      clearTimeout(winModalTimeoutRef.current);
      winModalTimeoutRef.current = null;
    }
    const movie = getSpotleMovieForDate(activeDate);
    setTargetMovie(movie);
    setSearchQuery('');
    setDropdownOpen(false);
    setAnimatingGuessNum(null);
    setShowResultModal(false);
    setCopiedShare(false);
    setGaveUp(false);
    setRevealedClues({ tagline: false, cast: false });
    setTimerSeconds(0);

    try {
      const storageKey = getScopedGameKey('reelquest_spotle', activeDate, user?.id);
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        setGuesses(parsed.guesses || []);
        setGameStatus(parsed.status || 'PLAYING');
        setGaveUp(Boolean(parsed.gaveUp));
        setTimerSeconds(parsed.timerSeconds || 0);
        if (parsed.revealedClues) {
          setRevealedClues({
            tagline: Boolean(parsed.revealedClues.tagline),
            cast: Boolean(parsed.revealedClues.cast)
          });
        }
        if (parsed.status === 'WON' || parsed.status === 'LOST') {
          setShowResultModal(true);
        }
        return () => {
          if (winModalTimeoutRef.current) clearTimeout(winModalTimeoutRef.current);
        };
      }

      if (isAuthenticatedUserId(user?.id)) {
        const remoteMatch = getStoredMatchHistory(user.id).find(
          (m) => m.gameMode === 'spotle' && String(m.date || '').replace(/^daily-/, '') === activeDate
        );
        if (remoteMatch) {
          const rebuiltGuesses = [];
          if (Array.isArray(remoteMatch.guesses) && remoteMatch.guesses.length > 0) {
            for (const gTitle of remoteMatch.guesses) {
              const found = SPOTLE_MOVIES.find(
                (sm) => sm.title.toLowerCase().trim() === String(gTitle || '').toLowerCase().trim()
              );
              if (found) {
                rebuiltGuesses.push(compareSpotleMovies(found, movie));
              }
            }
          }
          if (rebuiltGuesses.length === 0 && remoteMatch.won) {
            rebuiltGuesses.push(compareSpotleMovies(movie, movie));
          }
          setGuesses(rebuiltGuesses);
          setGameStatus(remoteMatch.won ? 'WON' : 'LOST');
          setGaveUp(Boolean(remoteMatch.forfeited));
          setTimerSeconds(remoteMatch.durationSeconds || 0);
          setShowResultModal(true);
          return () => {
            if (winModalTimeoutRef.current) clearTimeout(winModalTimeoutRef.current);
          };
        }
      }

      setGuesses([]);
      setGameStatus('PLAYING');
    } catch {
      setGuesses([]);
      setGameStatus('PLAYING');
    }

    return () => {
      if (winModalTimeoutRef.current) {
        clearTimeout(winModalTimeoutRef.current);
      }
    };
  }, [activeDate, user?.id]);

  useEffect(() => {
    if (gameStatus === 'PLAYING') {
      timerRef.current = setInterval(() => {
        setTimerSeconds((prev) => prev + 1);
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [gameStatus]);

  useEffect(() => {
    if (!dropdownOpen || !dropdownListRef.current) return;
    const activeEl = dropdownListRef.current.querySelector('[data-active="true"]');
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex, dropdownOpen]);

  const suggestions = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (q.length < 1) return [];
    const matched = [];
    for (let i = 0; i < SPOTLE_MOVIES.length; i++) {
      const m = SPOTLE_MOVIES[i];
      const titleLower = m.title.toLowerCase();
      if (titleLower.includes(q)) {
        matched.push({ movie: m, startsWith: titleLower.startsWith(q), exact: titleLower === q });
      }
    }
    matched.sort((a, b) => {
      if (a.exact !== b.exact) return a.exact ? -1 : 1;
      if (a.startsWith !== b.startsWith) return a.startsWith ? -1 : 1;
      return (b.movie.rating || 0) - (a.movie.rating || 0);
    });
    return matched.slice(0, 20).map((item) => item.movie);
  }, [searchQuery]);

  const saveSpotleSession = (payload) => {
    try {
      const storageKey = getScopedGameKey('reelquest_spotle', activeDate, user?.id);
      localStorage.setItem(storageKey, JSON.stringify(payload));
      notifyDailyProgressChanged();
    } catch {}
  };

  const handleSelectMovieGuess = (movie) => {
    if (gameStatus !== 'PLAYING') return;

    if (guesses.some((g) => g.guessedMovie.id === movie.id || g.guessedMovie.title.toLowerCase() === movie.title.toLowerCase())) {
      setSearchQuery('');
      setDropdownOpen(false);
      return;
    }

    const compared = compareSpotleMovies(movie, targetMovie);
    const newGuesses = [...guesses, compared];
    const isWin = compared.isExactWin;
    const isLoss = !isWin && newGuesses.length >= MAX_GUESSES;
    const nextStatus = isWin ? 'WON' : isLoss ? 'LOST' : 'PLAYING';

    setGuesses(newGuesses);
    setAnimatingGuessNum(newGuesses.length);
    setGameStatus(nextStatus);
    setSearchQuery('');
    setDropdownOpen(false);

    saveSpotleSession({
      date: activeDate,
      guesses: newGuesses,
      status: nextStatus,
      timerSeconds,
      revealedClues
    });

    if (isWin) {
      playNodeConnect();
      saveDetailedMatch(user?.id, {
        id: `spotle_${activeDate}_${user?.id || 'guest'}`,
        gameMode: 'spotle',
        subMode: isToday ? 'daily' : 'archive',
        date: activeDate,
        won: true,
        hops: newGuesses.length,
        optimalHops: 1,
        durationSeconds: timerSeconds,
        targetMovie: {
          id: targetMovie.id,
          title: targetMovie.title,
          year: targetMovie.year,
          director: targetMovie.director,
          posterPath: targetMovie.posterPath
        },
        guesses: newGuesses.map((g) => g.guessedMovie.title)
      });
      if (user?.id) {
        recordLeaderboardScore('spotle', {
          userId: user.id,
          username: user.username,
          isPro: user.isPro,
          hops: newGuesses.length,
          score: Math.max(100, 1000 - newGuesses.length * 100),
          durationSeconds: timerSeconds,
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
      winModalTimeoutRef.current = setTimeout(() => {
        playVictory();
        confetti({
          particleCount: 120,
          spread: 80,
          origin: { y: 0.6 }
        });
        setShowResultModal(true);
      }, 2400);
    } else if (isLoss) {
      playNodeConnect();
      saveDetailedMatch(user?.id, {
        id: `spotle_${activeDate}_${user?.id || 'guest'}`,
        gameMode: 'spotle',
        subMode: isToday ? 'daily' : 'archive',
        date: activeDate,
        won: false,
        hops: MAX_GUESSES,
        optimalHops: 1,
        durationSeconds: timerSeconds,
        targetMovie: {
          id: targetMovie.id,
          title: targetMovie.title,
          year: targetMovie.year,
          director: targetMovie.director,
          posterPath: targetMovie.posterPath
        },
        guesses: newGuesses.map((g) => g.guessedMovie.title)
      });
      if (user?.id) {
        recordLeaderboardScore('spotle', {
          userId: user.id,
          username: user.username,
          isPro: user.isPro,
          won: false,
          forfeited: false,
          hops: MAX_GUESSES,
          score: 0,
          durationSeconds: timerSeconds,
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
      winModalTimeoutRef.current = setTimeout(() => {
        playDefeat();
        setShowResultModal(true);
      }, 2250);
    } else {
      playNodeConnect();
    }
  };

  const handleGiveUp = () => {
    if (gameStatus !== 'PLAYING') return;

    setGameStatus('LOST');
    setGaveUp(true);
    setShowResultModal(true);
    playDefeat();

    saveSpotleSession({
      date: activeDate,
      guesses,
      status: 'LOST',
      gaveUp: true,
      timerSeconds,
      revealedClues
    });

    saveDetailedMatch(user?.id, {
      id: `spotle_${activeDate}_${user?.id || 'guest'}`,
      gameMode: 'spotle',
      subMode: isToday ? 'daily' : 'archive',
      date: activeDate,
      won: false,
      forfeited: true,
      hops: MAX_GUESSES,
      optimalHops: 1,
      durationSeconds: timerSeconds,
      targetMovie: {
        id: targetMovie.id,
        title: targetMovie.title,
        year: targetMovie.year,
        director: targetMovie.director,
        posterPath: targetMovie.posterPath
      },
      guesses: guesses.map((g) => g.guessedMovie.title)
    });
    if (user?.id) {
      recordLeaderboardScore('spotle', {
        userId: user.id,
        username: user.username,
        isPro: user.isPro,
        won: false,
        forfeited: true,
        hops: MAX_GUESSES,
        score: 0,
        durationSeconds: timerSeconds,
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

  const handleKeyDown = (e) => {
    if (!dropdownOpen || suggestions.length === 0) {
      if (e.key === 'Enter' && suggestions.length > 0) {
        e.preventDefault();
        handleSelectMovieGuess(suggestions[0]);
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
        handleSelectMovieGuess(suggestions[selectedIndex]);
      }
    } else if (e.key === 'Escape') {
      setDropdownOpen(false);
    }
  };

  const shiftDay = (days) => {
    playClick();
    const [y, m, d] = activeDate.split('-').map(Number);
    const dateUtc = new Date(Date.UTC(y, m - 1, d + days));
    const nextStr = dateUtc.toISOString().slice(0, 10);
    if (nextStr > todayStr) return;
    setActiveDate(nextStr);
  };

  const generateShareText = () => {
    const lines = [];
    lines.push(`ReelQuest Spotle #${activeDate} 🎬`);
    lines.push(gameStatus === 'WON' ? `Solved in ${guesses.length}/${MAX_GUESSES} guesses!` : `Unsolved (${MAX_GUESSES}/${MAX_GUESSES})`);
    lines.push('');

    guesses.forEach((g) => {
      const a = g.attributes;
      const dBox = a.director.status === 'EXACT' ? '🟩' : '⬛';
      const yBox = a.year.status === 'EXACT' ? '🟩' : a.year.status === 'CLOSE' ? '🟨' : '⬛';
      const gBox = a.genres.status === 'EXACT' ? '🟩' : a.genres.status === 'PARTIAL' ? '🟨' : '⬛';
      const cBox = a.cast.status === 'EXACT' ? '🟩' : a.cast.status === 'PARTIAL' ? '🟨' : '⬛';
      const sBox = a.rating.status === 'EXACT' ? '🟩' : a.rating.status === 'CLOSE' ? '🟨' : '⬛';
      const mBox = g.isExactWin ? '🟩' : '⬛';
      lines.push(`${dBox}${yBox}${gBox}${cBox}${sBox}${mBox}`);
    });

    lines.push('');
    lines.push('Play daily cinema mysteries at https://reelquest.io');
    return lines.join('\n');
  };

  const handleShare = () => {
    playClick();
    const text = generateShareText();
    navigator.clipboard.writeText(text);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2500);
  };

  const canUnlockTagline = isPro || guesses.length >= 3;
  const canUnlockCast = isPro || guesses.length >= 6;

  const handleToggleClue = (type) => {
    const canUnlock = type === 'tagline' ? canUnlockTagline : canUnlockCast;
    if (!canUnlock) return;
    const willReveal = !revealedClues[type];
    if (willReveal) {
      playHintWhisper();
    } else {
      playClick();
    }
    const nextClues = { ...revealedClues, [type]: willReveal };
    setRevealedClues(nextClues);
    saveSpotleSession({
      date: activeDate,
      guesses,
      status: gameStatus,
      gaveUp,
      timerSeconds,
      revealedClues: nextClues
    });
  };

  return (
    <div className="space-y-4 animate-fade-in max-w-4xl mx-auto pb-8">
      <DailyDateNavigator
        currentDate={activeDate}
        onSelectDate={(newDate) => {
          playClick();
          setActiveDate(newDate);
        }}
        onPrevDay={() => shiftDay(-1)}
        onNextDay={() => shiftDay(1)}
        onResetToToday={() => {
          playClick();
          setActiveDate(todayStr);
        }}
        onOpenArchive={() => {
          playClick();
          setIsArchiveModalOpen(true);
        }}
        onOpenHowToPlay={() => setShowLegend((prev) => !prev)}
        rightExtra={
          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            {gameStatus === 'PLAYING' && (
              <>
                <button
                  type="button"
                  disabled={!canUnlockTagline}
                  onClick={() => handleToggleClue('tagline')}
                  title={
                    canUnlockTagline
                      ? 'Reveal or hide Tagline hint'
                      : `Tagline hint unlocks in ${3 - guesses.length} more guesses`
                  }
                  className={`flex h-7 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition ${
                    revealedClues.tagline
                      ? 'border-gold bg-gold text-cinema-black font-extrabold'
                      : canUnlockTagline
                        ? 'border-gold/45 bg-gold/10 text-gold hover:bg-gold/20'
                        : 'border-white/[0.08] bg-cinema-black/40 text-cinema-muted opacity-70 cursor-not-allowed'
                  }`}
                >
                  {canUnlockTagline ? (
                    <Lightbulb className="h-3.5 w-3.5" />
                  ) : (
                    <Lock className="h-3 w-3 text-slate-500" />
                  )}
                  <span>
                    {canUnlockTagline ? 'Tagline' : `Tagline (${3 - guesses.length})`}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!canUnlockCast}
                  onClick={() => handleToggleClue('cast')}
                  title={
                    canUnlockCast
                      ? 'Reveal or hide Lead Cast hint'
                      : `Lead Cast hint unlocks in ${6 - guesses.length} more guesses`
                  }
                  className={`flex h-7 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition ${
                    revealedClues.cast
                      ? 'border-gold bg-gold text-cinema-black font-extrabold'
                      : canUnlockCast
                        ? 'border-gold/45 bg-gold/10 text-gold hover:bg-gold/20'
                        : 'border-white/[0.08] bg-cinema-black/40 text-cinema-muted opacity-70 cursor-not-allowed'
                  }`}
                >
                  {canUnlockCast ? (
                    <Sparkles className="h-3.5 w-3.5" />
                  ) : (
                    <Lock className="h-3 w-3 text-slate-500" />
                  )}
                  <span>
                    {canUnlockCast ? 'Lead Cast' : `Lead Cast (${6 - guesses.length})`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleGiveUp}
                  className="flex h-7 items-center gap-1 rounded-lg border border-white/[0.08] px-2.5 text-xs font-semibold text-rose-400 hover:border-rose-500/40 hover:bg-rose-500/10 transition"
                  title="Give up and reveal the secret movie"
                >
                  <Flag className="h-3 w-3" />
                  <span className="hidden sm:inline">Give Up</span>
                </button>
              </>
            )}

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

      {showLegend && (
        <div className="rounded-xl border border-white/10 bg-cinema-surface p-3.5 text-xs text-slate-300 space-y-2 animate-fade-in">
          <div className="flex items-center justify-between border-b border-white/[0.07] pb-2">
            <span className="font-bold text-white flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-gold" />
              Spotle Tile Guide
            </span>
            <button onClick={() => setShowLegend(false)} className="text-slate-400 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-0.5 text-xs">
            <div className="flex items-center gap-2">
              <span className="h-4 w-4 rounded bg-emerald-600 shrink-0" />
              <span><strong>Green:</strong> Exact match</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-4 w-4 rounded bg-amber-600 shrink-0" />
              <span><strong>Orange:</strong> Close (Year ±3y, Score ±0.8, partial)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-4 w-4 rounded bg-[#212534] border border-white/10 shrink-0" />
              <span><strong>Dark:</strong> No match</span>
            </div>
          </div>
        </div>
      )}

      {(revealedClues.tagline || revealedClues.cast) && gameStatus === 'PLAYING' && (
        <div className="flex flex-wrap items-center gap-2 animate-fade-in">
          {revealedClues.tagline && (
            <div className="inline-flex items-center gap-2 rounded-lg border border-gold/30 bg-gold/[0.07] px-3 py-1.5 text-xs">
              <Lightbulb className="h-3.5 w-3.5 text-gold shrink-0" />
              <span className="font-bold text-gold">Tagline:</span>
              <span className="text-slate-200 italic">
                &ldquo;{targetMovie.tagline || (targetMovie.overview ? targetMovie.overview.slice(0, 90) + '...' : targetMovie.title)}&rdquo;
              </span>
            </div>
          )}

          {revealedClues.cast && (
            <div className="inline-flex items-center gap-2 rounded-lg border border-gold/30 bg-gold/[0.07] px-3 py-1.5 text-xs">
              <User className="h-3.5 w-3.5 text-gold shrink-0" />
              <span className="font-bold text-gold">Lead Cast:</span>
              <span className="text-slate-100 font-semibold">
                {targetMovie.cast[0]} &amp; {targetMovie.cast[1]}
              </span>
            </div>
          )}
        </div>
      )}

      {gameStatus === 'PLAYING' ? (
        <div className="flex items-center gap-2.5 max-w-3xl mx-auto">
          <div className="relative z-20 flex-1 min-w-0">
            <div className="relative rounded-xl border border-white/[0.14] bg-cinema-surface p-1.5 focus-within:border-gold/70 transition flex items-center gap-2">
              <div className="flex items-center gap-2.5 px-2.5 flex-1 min-w-0">
                <Search className="h-4 w-4 text-gold shrink-0" />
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
                  placeholder={`Type a movie title (Guess ${guesses.length + 1} of ${MAX_GUESSES})...`}
                  className="w-full bg-transparent py-1.5 text-sm font-medium text-white placeholder-slate-500 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="rounded-lg p-1 text-slate-400 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (suggestions.length > 0) {
                    handleSelectMovieGuess(suggestions[selectedIndex] || suggestions[0]);
                  }
                }}
                disabled={suggestions.length === 0}
                className="shrink-0 rounded-lg bg-gold px-4 py-2 text-xs font-extrabold text-cinema-black hover:bg-amber-300 disabled:opacity-35 disabled:cursor-not-allowed transition active:scale-95"
              >
                Guess
              </button>
            </div>

            {dropdownOpen && suggestions.length > 0 && (
              <div
                ref={dropdownListRef}
                className="absolute left-0 right-0 top-full mt-1.5 overflow-hidden rounded-xl border border-white/15 bg-[#161922] shadow-[0_24px_60px_rgba(0,0,0,0.92)] divide-y divide-white/[0.06] animate-fade-in max-h-72 overflow-y-auto z-40"
              >
                {suggestions.map((movie, idx) => {
                  const isSelected = idx === selectedIndex;
                  const alreadyGuessed = guesses.some(
                    (g) => g.guessedMovie.id === movie.id || g.guessedMovie.title.toLowerCase() === movie.title.toLowerCase()
                  );

                  return (
                    <div
                      key={movie.id}
                      data-active={isSelected ? 'true' : 'false'}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => !alreadyGuessed && handleSelectMovieGuess(movie)}
                      className={`flex items-center justify-between p-2.5 transition cursor-pointer ${
                        alreadyGuessed
                          ? 'opacity-40 cursor-not-allowed bg-cinema-black/40'
                          : isSelected
                            ? 'bg-gold/15 text-gold'
                            : 'hover:bg-white/[0.05] text-white'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-10 w-7 shrink-0 overflow-hidden rounded border border-white/10 bg-cinema-surface">
                          {movie.posterPath ? (
                            <img
                              src={getTmdbImageUrl(movie.posterPath)}
                              alt={movie.title}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-[10px] text-slate-400">
                              FILM
                            </div>
                          )}
                        </div>
                        <span className="text-xs sm:text-sm font-semibold truncate text-white">{movie.title}</span>
                      </div>

                      <div className="shrink-0 pl-2">
                        {alreadyGuessed ? (
                          <span className="text-[11px] font-semibold text-cinema-muted">Guessed</span>
                        ) : (
                          <span className="text-[11px] font-bold text-gold">Select</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="shrink-0 rounded-xl border border-white/[0.08] bg-cinema-surface px-3 py-2.5 text-xs font-bold text-white tabular-nums">
            {guesses.length} <span className="text-slate-500 font-normal">/ {MAX_GUESSES}</span>
          </div>
        </div>
      ) : (
        <NextDailyGameBar
          currentMode="spotle"
          onSelectGame={onSelectGame}
          onOpenLeaderboard={onOpenLeaderboard}
        />
      )}

      <div className="w-full overflow-x-auto pb-4 scrollbar-none perspective-1000">
        <div className="min-w-[650px] max-w-4xl mx-auto space-y-2">
          <div className="grid grid-cols-6 gap-2 text-center select-none">
            {[
              { label: 'Director', icon: User },
              { label: 'Year', icon: Calendar },
              { label: 'Genres', icon: Sparkles },
              { label: 'Top Cast', icon: Star },
              { label: 'Score', icon: Trophy },
              { label: 'Movie', icon: Film }
            ].map((col, cIdx) => (
              <div
                key={cIdx}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-cinema-border/70 bg-cinema-surface/90 py-2.5 px-1 shadow-sm text-cinema-muted"
              >
                <col.icon className="h-3 w-3 text-gold shrink-0" />
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-200">
                  {col.label}
                </span>
              </div>
            ))}
          </div>

          {[...guesses]
            .map((g, idx) => ({
              ...g,
              attemptNum: idx + 1,
              shouldAnimate: animatingGuessNum === idx + 1
            }))
            .reverse()
            .map((g) => {
              const a = g.attributes;
              const { attemptNum, shouldAnimate } = g;

              return (
                <div
                  key={`${g.guessedMovie.id || g.guessedMovie.title}_${attemptNum}`}
                  className="grid grid-cols-6 gap-2"
                >
                  <div
                    className={`h-[88px] rounded-xl border p-2 flex flex-col items-center justify-center text-center transition-colors shadow-md overflow-hidden ${
                      shouldAnimate ? 'animate-tile-flip' : ''
                    } ${
                      a.director.status === 'EXACT'
                        ? 'bg-emerald-600/90 border-emerald-400 text-white shadow-emerald-500/30'
                        : 'bg-[#212534] border-cinema-border/80 text-slate-200'
                    }`}
                    style={{ animationDelay: shouldAnimate ? '0ms' : undefined }}
                  >
                    <span className="text-xs font-black leading-snug line-clamp-2 px-1">
                      {a.director.value}
                    </span>
                    {a.director.status === 'EXACT' && (
                      <span className="mt-1 flex items-center gap-0.5 text-[11px] font-extrabold text-emerald-200 bg-black/30 px-2 py-0.5 rounded-full">
                        <Check className="h-2.5 w-2.5" /> Match
                      </span>
                    )}
                  </div>

                  <div
                    className={`h-[88px] rounded-xl border p-2 flex flex-col items-center justify-center text-center transition-colors shadow-md overflow-hidden ${
                      shouldAnimate ? 'animate-tile-flip' : ''
                    } ${
                      a.year.status === 'EXACT'
                        ? 'bg-emerald-600/90 border-emerald-400 text-white shadow-emerald-500/30'
                        : a.year.status === 'CLOSE'
                          ? 'bg-amber-600/90 border-amber-400 text-white shadow-amber-500/30'
                          : 'bg-[#212534] border-cinema-border/80 text-slate-200'
                    }`}
                    style={{ animationDelay: shouldAnimate ? '280ms' : undefined }}
                  >
                    <span className="text-base font-black font-mono leading-tight">
                      {a.year.value}
                    </span>
                    <div className="flex items-center gap-1 mt-1 font-black text-xs">
                      {a.year.direction === 'HIGHER' && (
                        <span className="flex items-center gap-0.5 text-gold bg-black/35 px-2 py-0.5 rounded-full text-[11px]">
                          <ArrowUp className="h-3 w-3 animate-bounce" /> Newer
                        </span>
                      )}
                      {a.year.direction === 'LOWER' && (
                        <span className="flex items-center gap-0.5 text-gold bg-black/35 px-2 py-0.5 rounded-full text-[11px]">
                          <ArrowDown className="h-3 w-3 animate-bounce" /> Older
                        </span>
                      )}
                      {a.year.direction === 'EQUAL' && (
                        <span className="flex items-center gap-0.5 text-emerald-200 bg-black/30 px-2 py-0.5 rounded-full text-[11px]">
                          <Check className="h-3 w-3" /> Exact
                        </span>
                      )}
                    </div>
                  </div>

                  <div
                    className={`h-[88px] rounded-xl border p-1.5 flex flex-col items-center justify-center text-center transition-colors shadow-md overflow-hidden ${
                      shouldAnimate ? 'animate-tile-flip' : ''
                    } ${
                      a.genres.status === 'EXACT'
                        ? 'bg-emerald-600/90 border-emerald-400 text-white shadow-emerald-500/30'
                        : a.genres.status === 'PARTIAL'
                          ? 'bg-amber-600/90 border-amber-400 text-white shadow-amber-500/30'
                          : 'bg-[#212534] border-cinema-border/80 text-slate-200'
                    }`}
                    style={{ animationDelay: shouldAnimate ? '560ms' : undefined }}
                  >
                    <div className="flex flex-wrap items-center justify-center gap-1 max-w-full">
                      {a.genres.value.slice(0, 3).map((genre, gIdx) => {
                        const isMatch = (a.genres.matching || []).includes(genre);
                        return (
                          <span
                            key={gIdx}
                            className={`rounded px-1.5 py-0.5 text-[11px] font-black truncate max-w-[96px] ${
                              isMatch
                                ? 'bg-black/50 text-emerald-300 border border-emerald-300/40 shadow-sm'
                                : 'bg-black/25 text-slate-300 border border-white/5'
                            }`}
                          >
                            {genre}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  <div
                    className={`h-[88px] rounded-xl border p-1.5 flex flex-col items-center justify-center text-center transition-colors shadow-md overflow-hidden ${
                      shouldAnimate ? 'animate-tile-flip' : ''
                    } ${
                      a.cast.status === 'EXACT'
                        ? 'bg-emerald-600/90 border-emerald-400 text-white shadow-emerald-500/30'
                        : a.cast.status === 'PARTIAL'
                          ? 'bg-amber-600/90 border-amber-400 text-white shadow-amber-500/30'
                          : 'bg-[#212534] border-cinema-border/80 text-slate-200'
                    }`}
                    style={{ animationDelay: shouldAnimate ? '840ms' : undefined }}
                  >
                    <div className="flex flex-col items-center justify-center gap-1 w-full max-h-full">
                      {a.cast.value.slice(0, 3).map((actor, actIdx) => {
                        const isMatch = (a.cast.matching || []).includes(actor);
                        return (
                          <CastMemberChip
                            key={actIdx}
                            actor={actor}
                            isMatch={isMatch}
                          />
                        );
                      })}
                    </div>
                  </div>

                  <div
                    className={`h-[88px] rounded-xl border p-2 flex flex-col items-center justify-center text-center transition-colors shadow-md overflow-hidden ${
                      shouldAnimate ? 'animate-tile-flip' : ''
                    } ${
                      a.rating.status === 'EXACT'
                        ? 'bg-emerald-600/90 border-emerald-400 text-white shadow-emerald-500/30'
                        : a.rating.status === 'CLOSE'
                          ? 'bg-amber-600/90 border-amber-400 text-white shadow-amber-500/30'
                          : 'bg-[#212534] border-cinema-border/80 text-slate-200'
                    }`}
                    style={{ animationDelay: shouldAnimate ? '1120ms' : undefined }}
                  >
                    <div className="flex items-center gap-1 text-base font-black font-mono leading-tight">
                      <Star className="h-3.5 w-3.5 text-gold fill-gold" />
                      <span>{a.rating.value}</span>
                    </div>
                    <div className="flex items-center gap-1 mt-1 font-black text-xs">
                      {a.rating.direction === 'HIGHER' && (
                        <span className="flex items-center gap-0.5 text-gold bg-black/35 px-2 py-0.5 rounded-full text-[11px]">
                          <ArrowUp className="h-3 w-3" /> Higher
                        </span>
                      )}
                      {a.rating.direction === 'LOWER' && (
                        <span className="flex items-center gap-0.5 text-gold bg-black/35 px-2 py-0.5 rounded-full text-[11px]">
                          <ArrowDown className="h-3 w-3" /> Lower
                        </span>
                      )}
                      {a.rating.direction === 'EQUAL' && (
                        <span className="flex items-center gap-0.5 text-emerald-200 bg-black/30 px-2 py-0.5 rounded-full text-[11px]">
                          <Check className="h-3 w-3" /> Match
                        </span>
                      )}
                    </div>
                  </div>

                  <div
                    className={`h-[88px] rounded-xl border p-1.5 flex items-center gap-2 transition-colors shadow-md overflow-hidden ${
                      shouldAnimate ? 'animate-tile-flip' : ''
                    } ${
                      g.isExactWin
                        ? 'bg-emerald-600/90 border-emerald-400 text-white shadow-emerald-500/30'
                        : 'bg-cinema-card/95 border-cinema-border/80 text-white'
                    }`}
                    style={{ animationDelay: shouldAnimate ? '1400ms' : undefined }}
                  >
                    <div className="h-16 w-11 shrink-0 overflow-hidden rounded border border-white/20 bg-black/40">
                      {g.guessedMovie.posterPath ? (
                        <img
                          src={getTmdbImageUrl(g.guessedMovie.posterPath)}
                          alt={g.guessedMovie.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Film className="h-full w-full p-1 text-cinema-muted" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 pr-1">
                      <span className="text-[11px] font-extrabold uppercase text-gold/90 block leading-none mb-1">
                        #{attemptNum}
                      </span>
                      <h4 className="text-xs font-black line-clamp-2 leading-tight text-white">
                        {g.guessedMovie.title}
                      </h4>
                    </div>
                  </div>
                </div>
              );
            })}

          {guesses.length === 0 && (
            <div className="rounded-xl border border-dashed border-cinema-border/70 bg-cinema-card/40 p-8 text-center text-cinema-muted space-y-1">
              <p className="text-xs font-bold text-slate-300">
                Awaiting your opening guess.
              </p>
            </div>
          )}
        </div>
      </div>

      {showResultModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 pointer-events-none animate-fade-in">
          <div className="pointer-events-auto relative w-full max-w-2xl rounded-3xl border-2 border-gold/60 bg-gradient-to-b from-cinema-card via-cinema-surface to-cinema-black p-5 sm:p-6 shadow-[0_24px_80px_rgba(0,0,0,0.92)] text-center space-y-4">
            <button
              onClick={() => setShowResultModal(false)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-cinema-muted hover:bg-cinema-border hover:text-white transition"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-gold/25 via-amber-600/20 to-transparent border-2 border-gold/40 shadow-gold-glow/40 animate-fade-in">
              {gameStatus === 'WON' ? (
                <Trophy className="h-10 w-10 text-gold animate-bounce" />
              ) : (
                <Film className="h-10 w-10 text-cinema-muted" />
              )}
            </div>

            <div>
              <span className={`inline-block rounded-full px-3 py-1 text-xs font-black uppercase tracking-wider mb-2 border ${
                gameStatus === 'WON'
                  ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40 shadow-emerald-500/20'
                  : 'bg-rose-500/20 text-rose-400 border-rose-500/40'
              }`}>
                {gameStatus === 'WON'
                  ? `🏆 SOLVED IN ${guesses.length}/${MAX_GUESSES} GUESSES!`
                  : gaveUp
                    ? '🏳️ GAVE UP • ANSWER REVEALED'
                    : '🎬 OUT OF GUESSES'}
              </span>

              <h2 className="font-cinema text-2xl sm:text-3xl font-black tracking-wide text-white">
                {targetMovie.title} ({targetMovie.year})
              </h2>
              <p className="text-xs text-cinema-muted mt-1">
                Directed by <strong className="text-gold">{targetMovie.director}</strong> • Rating: {targetMovie.rating}/10
              </p>
            </div>

            <div className="flex items-center gap-3 text-left rounded-2xl border border-cinema-border/70 bg-cinema-black/60 p-3.5">
              <img
                src={getTmdbImageUrl(targetMovie.posterPath)}
                alt={targetMovie.title}
                className="h-20 w-14 rounded-lg object-cover border border-gold/40 shrink-0"
              />
              <div className="min-w-0 space-y-1">
                <span className="text-[11px] font-extrabold uppercase text-gold block">
                  {targetMovie.genres.join(' • ')}
                </span>
                <p className="text-xs text-slate-300 line-clamp-3 leading-snug">
                  {targetMovie.overview}
                </p>
              </div>
            </div>

            <NextDailyGameBar
              currentMode="spotle"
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

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
              <button
                onClick={handleShare}
                className="w-full sm:w-auto flex items-center justify-center gap-2 rounded-xl bg-gold px-6 py-2.5 text-xs font-extrabold text-cinema-black hover:bg-amber-300 transition active:scale-95"
              >
                {copiedShare ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
                <span>{copiedShare ? 'Results Copied!' : 'Share Grid'}</span>
              </button>

              <button
                onClick={() => {
                  playClick();
                  setIsArchiveModalOpen(true);
                  setShowResultModal(false);
                }}
                className="w-full sm:w-auto flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-cinema-surface px-5 py-2.5 text-xs font-semibold text-slate-200 hover:border-white/25 hover:text-white transition"
              >
                <History className="h-4 w-4 text-gold" />
                <span>Previous Day</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <SpotleArchiveModal
        isOpen={isArchiveModalOpen}
        onClose={() => setIsArchiveModalOpen(false)}
        currentDate={activeDate}
        onSelectDate={(newDate) => setActiveDate(newDate)}
      />
    </div>
  );
}
