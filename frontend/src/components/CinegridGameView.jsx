import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Grid3X3,
  Clock,
  Trophy,
  Search,
  X,
  Flag,
  Share2,
  Check,
  Film,
  Plus,
  Eye,
  User,
  Clapperboard,
  Calendar,
  Star
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getTmdbImageUrl } from '../api/client';
import { saveDetailedMatch, getStoredMatchHistory } from '../api/matchHistory';
import { recordScoreToLeaderboard } from '../api/leaderboardService';
import { SPOTLE_MOVIES } from '../data/spotleMovies';
import { getCinegridPuzzleForDate, isMovieValidForCell } from '../data/cinegridPuzzles';
import { DailyDateNavigator } from './DailyDateNavigator';
import { CinegridArchiveModal } from './CinegridArchiveModal';
import { HowToPlayModal } from './HowToPlayModal';
import { NextDailyGameBar } from './NextDailyGameBar';
import { notifyDailyProgressChanged } from '../utils/dailyProgress';
import { getScopedGameKey } from '../utils/sessionStorageScope';
import { playClick, playNodeConnect, playVictory, playDefeat } from '../utils/soundEffects';

const MAX_GUESSES = 11;

function getCategoryHeaderBadge(group) {
  switch (group) {
    case 'person':
      return { icon: User, tag: 'Actor' };
    case 'director':
      return { icon: Clapperboard, tag: 'Director' };
    case 'decade':
      return { icon: Calendar, tag: 'Era' };
    case 'rating':
      return { icon: Star, tag: 'IMDb' };
    case 'genre':
    default:
      return { icon: Film, tag: 'Genre' };
  }
}

export function CinegridGameView({ onSelectGame }) {
  const { user, stats, recordMatchStats } = useAuth();
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [activeDate, setActiveDate] = useState(todayStr);
  const puzzle = useMemo(() => getCinegridPuzzleForDate(activeDate), [activeDate]);

  const [cells, setCells] = useState(() => Array(9).fill(null));
  const [guessesUsed, setGuessesUsed] = useState(0);
  const [guessOutcomes, setGuessOutcomes] = useState([]);
  const [gameStatus, setGameStatus] = useState('PLAYING');
  const [gaveUp, setGaveUp] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [activeCellIdx, setActiveCellIdx] = useState(null);
  const [hoveredCellIdx, setHoveredCellIdx] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [feedbackNotice, setFeedbackNotice] = useState(null);
  const [showSampleAnswers, setShowSampleAnswers] = useState(false);
  const [showResultModal, setShowResultModal] = useState(false);
  const [showArchiveModal, setShowArchiveModal] = useState(false);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const searchInputRef = useRef(null);
  const dropdownListRef = useRef(null);
  const isToday = activeDate === todayStr;

  useEffect(() => {
    setActiveCellIdx(null);
    setHoveredCellIdx(null);
    setSearchQuery('');
    setSelectedIndex(0);
    setFeedbackNotice(null);
    setShowSampleAnswers(false);
    setCopiedShare(false);

    try {
      const savedRaw = localStorage.getItem(getScopedGameKey('reelquest_cinegrid', activeDate, user?.id));
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw);
        const restoredCells = Array.isArray(parsed.cells) && parsed.cells.length === 9
          ? parsed.cells
          : Array(9).fill(null);
        const restoredGuesses = typeof parsed.guessesUsed === 'number' ? parsed.guessesUsed : 0;
        const restoredOutcomes = Array.isArray(parsed.guessOutcomes)
          ? parsed.guessOutcomes
          : Array.from({ length: restoredGuesses }, (_, i) => i < restoredCells.filter(Boolean).length);
        setCells(restoredCells);
        setGuessesUsed(restoredGuesses);
        setGuessOutcomes(restoredOutcomes);
        setGameStatus(parsed.status || 'PLAYING');
        setGaveUp(Boolean(parsed.gaveUp));
        setTimerSeconds(typeof parsed.timerSeconds === 'number' ? parsed.timerSeconds : 0);
        setShowResultModal(parsed.status === 'WON' || parsed.status === 'LOST');
        return;
      }

      if (user?.id && !String(user.id).startsWith('guest')) {
        const remoteMatch = getStoredMatchHistory(user.id).find(
          (m) => m.gameMode === 'cinegrid' && m.date === activeDate
        );
        if (remoteMatch) {
          const gCount = remoteMatch.hops || 9;
          setCells(Array(9).fill(null));
          setGuessesUsed(gCount);
          setGuessOutcomes(Array.from({ length: gCount }, () => Boolean(remoteMatch.won)));
          setGameStatus(remoteMatch.won ? 'WON' : 'LOST');
          setGaveUp(Boolean(remoteMatch.forfeited));
          setTimerSeconds(remoteMatch.durationSeconds || 0);
          setShowSampleAnswers(true);
          setShowResultModal(true);
          return;
        }
      }
    } catch {}

    setCells(Array(9).fill(null));
    setGuessesUsed(0);
    setGuessOutcomes([]);
    setGameStatus('PLAYING');
    setGaveUp(false);
    setTimerSeconds(0);
    setShowResultModal(false);
  }, [activeDate, user?.id]);

  useEffect(() => {
    if (gameStatus !== 'PLAYING') return;
    const interval = setInterval(() => {
      setTimerSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [gameStatus]);

  useEffect(() => {
    if (activeCellIdx !== null) {
      setTimeout(() => searchInputRef.current?.focus(), 40);
    }
  }, [activeCellIdx]);

  useEffect(() => {
    if (!dropdownListRef.current) return;
    const activeEl = dropdownListRef.current.querySelector('[data-active="true"]');
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex, searchQuery]);

  const usedMovieIds = useMemo(() => {
    return new Set(cells.filter(Boolean).map((m) => String(m.id)));
  }, [cells]);

  const solvedCount = useMemo(() => cells.filter(Boolean).length, [cells]);

  const suggestions = useMemo(() => {
    if (activeCellIdx === null) return [];
    const q = searchQuery.toLowerCase().trim();
    if (q.length < 2) return [];
    const matched = [];
    for (let i = 0; i < SPOTLE_MOVIES.length; i++) {
      const m = SPOTLE_MOVIES[i];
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
    return matched.slice(0, 20).map((x) => x.movie);
  }, [searchQuery, activeCellIdx]);

  const persistSession = (nextCells, nextGuessesUsed, nextOutcomes, nextStatus, nextGaveUp = false) => {
    try {
      localStorage.setItem(
        getScopedGameKey('reelquest_cinegrid', activeDate, user?.id),
        JSON.stringify({
          date: activeDate,
          cells: nextCells,
          guessesUsed: nextGuessesUsed,
          guessOutcomes: nextOutcomes,
          status: nextStatus,
          gaveUp: nextGaveUp,
          timerSeconds: Math.max(1, timerSeconds),
          updatedAt: new Date().toISOString()
        })
      );
      notifyDailyProgressChanged();
    } catch {}
  };

  const finalizeOutcome = (won, finalCells, finalGuessesUsed, finalOutcomes, forfeited = false) => {
    const finalDuration = Math.max(1, timerSeconds);
    const computedScore = won ? Math.max(700, 1000 - Math.max(0, finalGuessesUsed - 9) * 150) : 0;
    const firstMovie = finalCells.find(Boolean);

    saveDetailedMatch(user?.id, {
      id: `cinegrid_${activeDate}_${user?.id || 'guest'}`,
      gameMode: 'cinegrid',
      subMode: isToday ? 'daily' : 'archive',
      date: activeDate,
      won,
      forfeited,
      hops: finalGuessesUsed,
      optimalHops: 9,
      durationSeconds: finalDuration,
      score: computedScore,
      targetMovie: {
        id: firstMovie?.id || `grid_${activeDate}`,
        title: `${puzzle.rows.map((r) => r.label).join(' / ')}`,
        year: firstMovie?.year || null,
        director: firstMovie?.director || null,
        posterPath: firstMovie?.posterPath || null
      }
    });

    if (user?.id) {
      recordMatchStats({
        won,
        hops: finalGuessesUsed,
        durationSeconds: finalDuration,
        score: computedScore,
        date: activeDate,
        subMode: isToday ? 'daily' : 'archive',
        gameMode: 'cinegrid'
      });
    }

    if (user?.id) {
      recordScoreToLeaderboard('cinegrid', {
        userId: user.id,
        username: user.username || 'Guest Cinephile',
        isPro: Boolean(user.isPro),
        avatarId: user.avatarId,
        customAvatarUrl: user.customAvatarUrl,
        countryCode: user.countryCode,
        won,
        forfeited,
        hops: finalGuessesUsed,
        moves: finalGuessesUsed,
        durationSeconds: finalDuration,
        score: computedScore,
        date: activeDate,
        subMode: isToday ? 'daily' : 'archive',
        streak: stats?.streak || 1,
        targetMovie: {
          id: firstMovie?.id || `grid_${activeDate}`,
          title: `${puzzle.rows.map((r) => r.label).join(' / ')}`,
          year: firstMovie?.year || null,
          director: firstMovie?.director || null,
          posterPath: firstMovie?.posterPath || null
        }
      });
    }

    persistSession(finalCells, finalGuessesUsed, finalOutcomes, won ? 'WON' : 'LOST', forfeited);
  };

  const handleSelectMovie = (movie) => {
    if (gameStatus !== 'PLAYING' || activeCellIdx === null) return;
    if (usedMovieIds.has(String(movie.id))) return;

    const rowIdx = Math.floor(activeCellIdx / 3);
    const colIdx = activeCellIdx % 3;
    const rowCrit = puzzle.rows[rowIdx];
    const colCrit = puzzle.cols[colIdx];
    const valid = isMovieValidForCell(movie, rowCrit, colCrit);
    const nextGuessesUsed = guessesUsed + 1;
    const nextOutcomes = [...guessOutcomes, valid];

    if (valid) {
      const nextCells = [...cells];
      nextCells[activeCellIdx] = {
        id: movie.id,
        title: movie.title,
        year: movie.year,
        director: movie.director,
        posterPath: movie.posterPath
      };
      const nextSolved = nextCells.filter(Boolean).length;
      setCells(nextCells);
      setGuessesUsed(nextGuessesUsed);
      setGuessOutcomes(nextOutcomes);
      setActiveCellIdx(null);
      setSearchQuery('');
      setFeedbackNotice(null);

      if (nextSolved === 9) {
        playVictory();
        setGameStatus('WON');
        setShowResultModal(true);
        finalizeOutcome(true, nextCells, nextGuessesUsed, nextOutcomes, false);
        return;
      }

      if (nextGuessesUsed >= MAX_GUESSES) {
        playDefeat();
        setGameStatus('LOST');
        setShowSampleAnswers(true);
        setShowResultModal(true);
        finalizeOutcome(false, nextCells, nextGuessesUsed, nextOutcomes, false);
        return;
      }

      playNodeConnect();
      persistSession(nextCells, nextGuessesUsed, nextOutcomes, 'PLAYING', false);
      return;
    }

    setGuessesUsed(nextGuessesUsed);
    setGuessOutcomes(nextOutcomes);
    setActiveCellIdx(null);
    setSearchQuery('');
    setSelectedIndex(0);
    setFeedbackNotice(`${movie.title} does not match ${rowCrit.label} + ${colCrit.label}`);

    if (nextGuessesUsed >= MAX_GUESSES) {
      playDefeat();
      setActiveCellIdx(null);
      setGameStatus('LOST');
      setShowSampleAnswers(true);
      setShowResultModal(true);
      finalizeOutcome(false, cells, nextGuessesUsed, nextOutcomes, false);
      return;
    }

    playClick();
    persistSession(cells, nextGuessesUsed, nextOutcomes, 'PLAYING', false);
  };

  const handleGiveUp = () => {
    if (gameStatus !== 'PLAYING') return;
    playDefeat();
    setGaveUp(true);
    setActiveCellIdx(null);
    setGameStatus('LOST');
    setShowSampleAnswers(true);
    setShowResultModal(true);
    finalizeOutcome(false, cells, guessesUsed, guessOutcomes, true);
  };

  const handleKeyDown = (e) => {
    if (suggestions.length === 0) {
      if (e.key === 'Escape') setActiveCellIdx(null);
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
      const chosen = suggestions[selectedIndex];
      if (chosen && !usedMovieIds.has(String(chosen.id))) {
        handleSelectMovie(chosen);
      }
    } else if (e.key === 'Escape') {
      setActiveCellIdx(null);
    }
  };

  const handleShare = () => {
    const rows = [0, 1, 2]
      .map((r) => [0, 1, 2].map((c) => (cells[r * 3 + c] ? '🟩' : '⬛')).join(''))
      .join('\n');
    const text = `ReelQuest CineGrid (${activeDate}) • ${solvedCount}/9 (${guessesUsed}/${MAX_GUESSES} guesses)\n${rows}\nhttps://reelquest.io/cinegrid`;
    navigator.clipboard.writeText(text);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  const formattedTimer = `${String(Math.floor(timerSeconds / 60)).padStart(2, '0')}:${String(timerSeconds % 60).padStart(2, '0')}`;
  const remainingGuesses = Math.max(0, MAX_GUESSES - guessesUsed);
  const focusCell = activeCellIdx !== null ? activeCellIdx : hoveredCellIdx;
  const focusRow = focusCell !== null ? Math.floor(focusCell / 3) : null;
  const focusCol = focusCell !== null ? focusCell % 3 : null;

  return (
    <div className="mx-auto max-w-5xl space-y-3 pb-4 animate-fade-in">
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

      <div className="relative overflow-hidden rounded-3xl border border-indigo-400/25 bg-gradient-to-b from-[#131826] via-[#0e121c] to-[#0b0d14] p-4 sm:p-6 shadow-[0_24px_80px_rgba(0,0,0,0.75)] space-y-4">
        <div className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 h-56 w-[480px] rounded-full bg-indigo-500/15 blur-3xl" />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/40 bg-indigo-500/15 px-3 py-1 font-marquee text-base tracking-wider text-indigo-200 uppercase shadow-sm">
              <Grid3X3 className="h-4 w-4 text-indigo-300" />
              <span>CineGrid</span>
            </span>

            <div className="flex items-center gap-1.5">
              {Array.from({ length: MAX_GUESSES }).map((_, idx) => {
                const outcome = guessOutcomes[idx];
                const isNext = gameStatus === 'PLAYING' && idx === guessesUsed;
                return (
                  <span
                    key={idx}
                    className={`h-2.5 w-2.5 rounded-full transition-all ${
                      outcome === true
                        ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]'
                        : outcome === false
                          ? 'bg-rose-500'
                          : isNext
                            ? 'bg-gold ring-2 ring-gold/40 scale-110'
                            : 'bg-white/15'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="rounded-lg border border-white/10 bg-black/40 px-2.5 py-1 text-xs font-bold text-slate-200">
              {gameStatus === 'PLAYING'
                ? `${remainingGuesses} Guesses Left`
                : `${solvedCount}/9 Solved`}
            </span>
            {gameStatus === 'PLAYING' ? (
              <button
                type="button"
                onClick={handleGiveUp}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-bold text-rose-400 hover:border-rose-500/40 hover:bg-rose-500/10 transition"
              >
                <Flag className="h-3.5 w-3.5" />
                <span>Give Up</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowSampleAnswers((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-gold/40 bg-gold/15 px-3 py-1.5 text-xs font-bold text-gold hover:bg-gold/25 transition"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>{showSampleAnswers ? 'Hide Answers' : 'Sample Answers'}</span>
              </button>
            )}
          </div>
        </div>

        {feedbackNotice && gameStatus === 'PLAYING' && (
          <div className="relative z-10 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2 text-xs font-bold text-rose-200 text-center animate-fade-in">
            {feedbackNotice}
          </div>
        )}

        <div className="relative z-10 grid grid-cols-[118px,1fr,1fr,1fr] sm:grid-cols-[168px,1fr,1fr,1fr] gap-2.5 items-stretch">
          <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-black/45 p-2 text-center shadow-inner">
            <span className="font-cinema text-xs sm:text-sm font-black text-gold tracking-wider">
              {solvedCount}/9
            </span>
            <span className="text-[9px] font-bold uppercase tracking-widest text-slate-400 mt-0.5">
              Matrix
            </span>
          </div>

          {puzzle.cols.map((col, cIdx) => {
            const meta = getCategoryHeaderBadge(col.group);
            const ColIcon = meta.icon;
            const isHighlighted = focusCol === cIdx;
            return (
              <div
                key={col.id}
                className={`flex flex-col items-center justify-center rounded-2xl border px-2 py-2.5 text-center transition-all duration-200 ${
                  isHighlighted
                    ? 'border-indigo-400 bg-indigo-500/20 shadow-[0_0_20px_rgba(99,102,241,0.3)] -translate-y-0.5'
                    : 'border-indigo-400/25 bg-indigo-500/[0.09]'
                }`}
              >
                <span className="inline-flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-widest text-indigo-300/90 mb-0.5">
                  <ColIcon className="h-2.5 w-2.5" />
                  <span>{meta.tag}</span>
                </span>
                <span className="text-xs sm:text-sm font-extrabold text-white leading-tight">
                  {col.label}
                </span>
              </div>
            );
          })}

          {puzzle.rows.map((row, rIdx) => {
            const rMeta = getCategoryHeaderBadge(row.group);
            const RowIcon = rMeta.icon;
            const isRowHighlighted = focusRow === rIdx;

            return (
              <React.Fragment key={row.id}>
                <div
                  className={`flex flex-col items-center justify-center rounded-2xl border px-2.5 py-3 text-center transition-all duration-200 ${
                    isRowHighlighted
                      ? 'border-gold bg-gold/20 shadow-gold-glow'
                      : 'border-gold/25 bg-gold/[0.08]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-widest text-gold/85 mb-0.5">
                    <RowIcon className="h-2.5 w-2.5" />
                    <span>{rMeta.tag}</span>
                  </span>
                  <span className="text-xs sm:text-sm font-extrabold text-white leading-tight">
                    {row.label}
                  </span>
                </div>

                {puzzle.cols.map((col, cIdx) => {
                  const cellIdx = rIdx * 3 + cIdx;
                  const filled = cells[cellIdx];
                  const cellMeta = puzzle.cells[cellIdx];
                  const isActive = activeCellIdx === cellIdx;

                  return (
                    <button
                      key={`${row.id}_${col.id}`}
                      type="button"
                      disabled={gameStatus !== 'PLAYING' || Boolean(filled)}
                      onMouseEnter={() => {
                        if (gameStatus === 'PLAYING' && !filled) setHoveredCellIdx(cellIdx);
                      }}
                      onMouseLeave={() => {
                        if (hoveredCellIdx === cellIdx) setHoveredCellIdx(null);
                      }}
                      onClick={() => {
                        playClick();
                        setActiveCellIdx(cellIdx);
                        setSearchQuery('');
                        setSelectedIndex(0);
                      }}
                      className={`group relative h-24 sm:h-28 rounded-2xl border overflow-hidden flex flex-col items-center justify-center p-2 transition-all duration-200 ${
                        filled
                          ? 'border-emerald-400/55 bg-emerald-500/10 shadow-[0_8px_24px_rgba(16,185,129,0.18)] animate-tile-pop cursor-default'
                          : isActive
                            ? 'border-gold bg-gold/15 shadow-gold-glow scale-[1.02]'
                            : gameStatus === 'PLAYING'
                              ? 'border-white/[0.12] bg-[#171c2b] shadow-inner hover:border-gold/60 hover:bg-[#1d2336] hover:-translate-y-0.5 hover:shadow-gold-glow cursor-pointer'
                              : 'border-white/[0.08] bg-black/55 cursor-default'
                      }`}
                    >
                      {filled ? (
                        <>
                          {filled.posterPath && (
                            <img
                              src={getTmdbImageUrl(filled.posterPath)}
                              alt={filled.title}
                              className="absolute inset-0 h-full w-full object-cover opacity-50 transition duration-300 group-hover:scale-105"
                            />
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/55 to-black/25" />
                          <span className="absolute top-1.5 right-1.5 z-10 inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-400 text-cinema-black shadow">
                            <Check className="h-3 w-3 stroke-[3]" />
                          </span>
                          <div className="relative z-10 mt-auto w-full text-left px-1 pb-0.5">
                            <p className="font-marquee text-sm sm:text-base tracking-wide text-white line-clamp-2 leading-none">
                              {filled.title}
                            </p>
                            <span className="text-[10px] font-mono font-bold text-emerald-300">
                              {filled.year}
                            </span>
                          </div>
                        </>
                      ) : showSampleAnswers && gameStatus !== 'PLAYING' ? (
                        <div className="text-center space-y-1 px-1">
                          <span className="rounded bg-gold/15 border border-gold/30 px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-gold inline-block">
                            {cellMeta?.matchCount} Valid
                          </span>
                          <p className="text-[10px] sm:text-[11px] text-slate-200 line-clamp-2 leading-tight font-semibold">
                            {cellMeta?.sampleAnswers?.[0]}
                          </p>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-1.5 text-slate-400 group-hover:text-gold transition">
                          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-black/35 group-hover:border-gold/50 group-hover:bg-gold/15 transition">
                            <Plus className="h-4 w-4" />
                          </span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </React.Fragment>
            );
          })}
        </div>

        {gameStatus !== 'PLAYING' && (
          <div className="relative z-10 pt-1 space-y-3">
            <NextDailyGameBar currentMode="cinegrid" onSelectGame={onSelectGame} />
          </div>
        )}
      </div>

      {activeCellIdx !== null && gameStatus === 'PLAYING' && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 sm:pt-28 p-4 pointer-events-none animate-fade-in">
          <div className="pointer-events-auto w-full max-w-lg rounded-2xl border-2 border-gold/50 bg-[#161922] p-4 shadow-[0_24px_80px_rgba(0,0,0,0.92)] space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-slate-200">
                <span className="text-gold">{puzzle.rows[Math.floor(activeCellIdx / 3)]?.label}</span>
                {' × '}
                <span className="text-indigo-300">{puzzle.cols[activeCellIdx % 3]?.label}</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveCellIdx(null)}
                className="rounded-lg p-1 text-cinema-muted hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative flex items-center rounded-xl border border-white/15 bg-cinema-black/70 px-3 focus-within:border-gold">
              <Search className="h-4 w-4 text-gold shrink-0 mr-2" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSelectedIndex(0);
                }}
                onKeyDown={handleKeyDown}
                placeholder="Type any movie title or director..."
                className="w-full bg-transparent py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none"
              />
            </div>

            {suggestions.length > 0 && (
              <div
                ref={dropdownListRef}
                className="max-h-60 overflow-y-auto rounded-xl border border-white/10 bg-cinema-black/80 p-1.5 space-y-0.5"
              >
                {suggestions.map((movie, idx) => {
                  const isSelected = idx === selectedIndex;
                  const alreadyUsed = usedMovieIds.has(String(movie.id));
                  return (
                    <div
                      key={movie.id}
                      data-active={isSelected ? 'true' : 'false'}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => {
                        if (!alreadyUsed) handleSelectMovie(movie);
                      }}
                      className={`flex items-center justify-between p-2 rounded-lg transition cursor-pointer ${
                        isSelected ? 'bg-gold/15 text-white' : 'hover:bg-white/[0.05] text-slate-200'
                      } ${alreadyUsed ? 'opacity-40 cursor-not-allowed' : ''}`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="h-8 w-6 shrink-0 overflow-hidden rounded bg-black/50 border border-white/10">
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
                          <p className="truncate text-xs sm:text-sm font-semibold text-white">
                            {movie.title}
                          </p>
                          <span className="text-[11px] text-cinema-muted">
                            {movie.year} • {movie.director}
                          </span>
                        </div>
                      </div>
                      <span className="text-[11px] font-bold text-gold shrink-0">
                        {alreadyUsed ? 'Used' : 'Select'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {showResultModal && gameStatus !== 'PLAYING' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none animate-fade-in">
          <div className="pointer-events-auto relative w-full max-w-2xl rounded-2xl border-2 border-gold/50 bg-gradient-to-b from-cinema-card via-cinema-surface to-cinema-black p-6 shadow-[0_24px_80px_rgba(0,0,0,0.92)] space-y-4">
            <button
              type="button"
              onClick={() => setShowResultModal(false)}
              className="absolute right-4 top-4 rounded-xl p-1.5 text-cinema-muted hover:bg-cinema-border hover:text-white transition"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="text-center space-y-2">
              <div className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border ${
                gameStatus === 'WON'
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                  : 'border-rose-500/40 bg-rose-500/15 text-rose-400'
              }`}>
                <Trophy className="h-6 w-6" />
              </div>
              <h3 className="font-cinema text-xl font-black tracking-wide text-white">
                {gameStatus === 'WON' ? '3×3 Matrix Complete!' : gaveUp ? 'Grid Revealed' : 'Out of Guesses'}
              </h3>
              <p className="text-xs text-cinema-muted">
                CineGrid • {activeDate}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl border border-white/10 bg-cinema-black/50 p-2.5">
                <span className="text-[10px] font-bold uppercase text-cinema-muted block">Cells</span>
                <span className="text-base font-black text-white">{solvedCount}/9</span>
              </div>
              <div className="rounded-xl border border-white/10 bg-cinema-black/50 p-2.5">
                <span className="text-[10px] font-bold uppercase text-cinema-muted block">Guesses</span>
                <span className="text-base font-black text-gold">{guessesUsed}/{MAX_GUESSES}</span>
              </div>
              <div className="rounded-xl border border-white/10 bg-cinema-black/50 p-2.5">
                <span className="text-[10px] font-bold uppercase text-cinema-muted block">Time</span>
                <span className="text-base font-black text-white font-mono">{formattedTimer}</span>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleShare}
                className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-gold py-2.5 text-xs font-black text-cinema-black shadow-gold-glow hover:bg-amber-300 transition"
              >
                {copiedShare ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
                <span>{copiedShare ? 'Copied!' : 'Share Grid'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowResultModal(false)}
                className="rounded-xl border border-white/15 bg-cinema-surface px-4 py-2.5 text-xs font-bold text-white hover:border-gold/50 transition"
              >
                View Matrix
              </button>
            </div>

            <NextDailyGameBar currentMode="cinegrid" onSelectGame={onSelectGame} />
          </div>
        </div>
      )}

      <CinegridArchiveModal
        isOpen={showArchiveModal}
        onClose={() => setShowArchiveModal(false)}
        onSelectDate={(newDate) => setActiveDate(newDate)}
        currentDate={activeDate}
      />

      <HowToPlayModal
        isOpen={showHowToPlay}
        onClose={() => setShowHowToPlay(false)}
        initialTab="cinegrid"
      />
    </div>
  );
}
