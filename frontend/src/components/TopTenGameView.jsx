import React, { useState, useEffect, useMemo } from 'react';
import {
  Star,
  Calendar,
  Clock,
  Trophy,
  Check,
  Lock,
  ArrowUp,
  ArrowDown,
  GripVertical,
  Flag,
  Share2,
  X,
  Film,
  Sparkles,
  ListOrdered
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getTmdbImageUrl } from '../api/client';
import { saveDetailedMatch, getStoredMatchHistory } from '../api/matchHistory';
import { recordScoreToLeaderboard } from '../api/leaderboardService';
import { getTopTenPuzzleForDate } from '../data/topTenMovies';
import { DailyDateNavigator } from './DailyDateNavigator';
import { TopTenArchiveModal } from './TopTenArchiveModal';
import { HowToPlayModal } from './HowToPlayModal';
import { NextDailyGameBar } from './NextDailyGameBar';
import { notifyDailyProgressChanged } from '../utils/dailyProgress';
import { getScopedGameKey } from '../utils/sessionStorageScope';
import { playClick, playVictory, playDefeat, playNodeConnect } from '../utils/soundEffects';

const MAX_ATTEMPTS = 3;

export function TopTenGameView({ mode = 'top10-rating', onSelectGame }) {
  const { user, stats, recordMatchStats } = useAuth();
  const isRating = mode === 'top10-rating';
  const storagePrefix = isRating ? 'reelquest_top10_rating' : 'reelquest_top10_year';

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [activeDate, setActiveDate] = useState(todayStr);
  const puzzle = useMemo(() => getTopTenPuzzleForDate(activeDate, mode), [activeDate, mode]);

  const [order, setOrder] = useState(() => puzzle.initialOrder);
  const [lockedIds, setLockedIds] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [gameStatus, setGameStatus] = useState('PLAYING');
  const [gaveUp, setGaveUp] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [draggedSlot, setDraggedSlot] = useState(null);
  const [dragOverSlot, setDragOverSlot] = useState(null);
  const [justSwapped, setJustSwapped] = useState([]);
  const [viewTrueOrder, setViewTrueOrder] = useState(false);
  const [showResultModal, setShowResultModal] = useState(false);
  const [showArchiveModal, setShowArchiveModal] = useState(false);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const isToday = activeDate === todayStr;

  useEffect(() => {
    setSelectedSlot(null);
    setDraggedSlot(null);
    setDragOverSlot(null);
    setJustSwapped([]);
    setViewTrueOrder(false);
    setCopiedShare(false);

    try {
      const savedRaw = localStorage.getItem(getScopedGameKey(storagePrefix, activeDate, user?.id));
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw);
        const movieById = new Map(puzzle.correctOrder.map((m) => [m.id, m]));
        const restoredOrder = Array.isArray(parsed.orderIds)
          ? parsed.orderIds.map((id) => movieById.get(id)).filter(Boolean)
          : [];

        setOrder(restoredOrder.length === 10 ? restoredOrder : puzzle.initialOrder);
        setLockedIds(Array.isArray(parsed.lockedIds) ? parsed.lockedIds : []);
        setAttempts(Array.isArray(parsed.attempts) ? parsed.attempts : []);
        setGameStatus(parsed.status || 'PLAYING');
        setGaveUp(Boolean(parsed.gaveUp));
        setTimerSeconds(typeof parsed.timerSeconds === 'number' ? parsed.timerSeconds : 0);
        setShowResultModal(parsed.status === 'WON' || parsed.status === 'LOST');
        return;
      }

      if (user?.id && !String(user.id).startsWith('guest')) {
        const remoteMatch = getStoredMatchHistory(user.id).find(
          (m) => m.gameMode === mode && m.date === activeDate
        );
        if (remoteMatch) {
          const attemptsUsed = Math.max(1, Math.min(MAX_ATTEMPTS, remoteMatch.hops || 1));
          const placeholderAttempts = Array.from({ length: attemptsUsed }, (_, idx) => ({
            exactCount: remoteMatch.won && idx === attemptsUsed - 1 ? 10 : 0,
            statuses: Array(10).fill(remoteMatch.won && idx === attemptsUsed - 1 ? 'exact' : 'misplaced')
          }));
          setOrder(puzzle.correctOrder);
          setLockedIds(remoteMatch.won ? puzzle.correctOrder.map((m) => m.id) : []);
          setAttempts(placeholderAttempts);
          setGameStatus(remoteMatch.won ? 'WON' : 'LOST');
          setGaveUp(Boolean(remoteMatch.forfeited));
          setTimerSeconds(remoteMatch.durationSeconds || 0);
          setShowResultModal(true);
          return;
        }
      }
    } catch {}

    setOrder(puzzle.initialOrder);
    setLockedIds([]);
    setAttempts([]);
    setGameStatus('PLAYING');
    setGaveUp(false);
    setTimerSeconds(0);
    setShowResultModal(false);
  }, [activeDate, mode, storagePrefix, puzzle, user?.id]);

  useEffect(() => {
    if (gameStatus !== 'PLAYING') return;
    const interval = setInterval(() => {
      setTimerSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [gameStatus]);

  const lockedSet = useMemo(() => new Set(lockedIds), [lockedIds]);
  const lastAttempt = attempts.length > 0 ? attempts[attempts.length - 1] : null;

  const exactMatchCount = useMemo(() => {
    return order.reduce((count, m, idx) => {
      return count + (m.id === puzzle.correctOrder[idx]?.id ? 1 : 0);
    }, 0);
  }, [order, puzzle.correctOrder]);

  const persistSession = (nextOrder, nextLockedIds, nextAttempts, nextStatus, nextGaveUp = false) => {
    try {
      const exactCount = nextOrder.reduce(
        (count, m, idx) => count + (m.id === puzzle.correctOrder[idx]?.id ? 1 : 0),
        0
      );
      localStorage.setItem(
        getScopedGameKey(storagePrefix, activeDate, user?.id),
        JSON.stringify({
          date: activeDate,
          orderIds: nextOrder.map((m) => m.id),
          lockedIds: nextLockedIds,
          attempts: nextAttempts,
          exactCount,
          status: nextStatus,
          gaveUp: nextGaveUp,
          timerSeconds: Math.max(1, timerSeconds),
          updatedAt: new Date().toISOString()
        })
      );
      notifyDailyProgressChanged();
    } catch {}
  };

  const finalizeOutcome = (won, finalOrder, finalLockedIds, finalAttempts, forfeited = false) => {
    const finalDuration = Math.max(1, timerSeconds);
    const attemptsUsed = won ? Math.max(1, finalAttempts.length) : MAX_ATTEMPTS;
    const computedScore = won ? Math.max(600, 1000 - (attemptsUsed - 1) * 200) : 0;

    saveDetailedMatch(user?.id, {
      id: `${mode}_${activeDate}_${user?.id || 'guest'}`,
      gameMode: mode,
      subMode: isToday ? 'daily' : 'archive',
      date: activeDate,
      won,
      forfeited,
      hops: attemptsUsed,
      optimalHops: 1,
      durationSeconds: finalDuration,
      score: computedScore,
      targetMovie: {
        id: puzzle.correctOrder[0].id,
        title: `${puzzle.theme} (#1: ${puzzle.correctOrder[0].title})`,
        year: puzzle.correctOrder[0].year,
        director: puzzle.correctOrder[0].director,
        posterPath: puzzle.correctOrder[0].posterPath
      }
    });

    if (user?.id) {
      recordMatchStats({
        won,
        hops: attemptsUsed,
        durationSeconds: finalDuration,
        score: computedScore,
        date: activeDate,
        subMode: isToday ? 'daily' : 'archive',
        gameMode: mode
      });
    }

    if (user?.id) {
      recordScoreToLeaderboard(mode, {
        userId: user.id,
        username: user.username || 'Guest Cinephile',
        isPro: Boolean(user.isPro),
        avatarId: user.avatarId,
        customAvatarUrl: user.customAvatarUrl,
        countryCode: user.countryCode,
        won,
        forfeited,
        hops: attemptsUsed,
        moves: attemptsUsed,
        durationSeconds: finalDuration,
        score: computedScore,
        date: activeDate,
        subMode: isToday ? 'daily' : 'archive',
        streak: stats?.streak || 1,
        targetMovie: {
          id: puzzle.correctOrder[0].id,
          title: `${puzzle.theme} (#1: ${puzzle.correctOrder[0].title})`,
          year: puzzle.correctOrder[0].year,
          director: puzzle.correctOrder[0].director,
          posterPath: puzzle.correctOrder[0].posterPath
        }
      });
    }

    persistSession(finalOrder, finalLockedIds, finalAttempts, won ? 'WON' : 'LOST', forfeited);
  };

  const swapSlots = (idxA, idxB) => {
    if (gameStatus !== 'PLAYING') return;
    if (idxA === idxB || idxA < 0 || idxB < 0 || idxA >= 10 || idxB >= 10) return;
    if (lockedSet.has(order[idxA]?.id) || lockedSet.has(order[idxB]?.id)) return;

    playClick();
    const nextOrder = [...order];
    [nextOrder[idxA], nextOrder[idxB]] = [nextOrder[idxB], nextOrder[idxA]];
    setOrder(nextOrder);
    setSelectedSlot(null);
    setJustSwapped([idxA, idxB]);
    setTimeout(() => setJustSwapped([]), 320);
    persistSession(nextOrder, lockedIds, attempts, 'PLAYING', false);
  };

  const moveSlotBy = (idx, direction) => {
    if (gameStatus !== 'PLAYING') return;
    if (lockedSet.has(order[idx]?.id)) return;

    let targetIdx = idx + direction;
    while (targetIdx >= 0 && targetIdx < 10 && lockedSet.has(order[targetIdx]?.id)) {
      targetIdx += direction;
    }
    if (targetIdx < 0 || targetIdx >= 10) return;
    swapSlots(idx, targetIdx);
  };

  const handleRowClick = (idx) => {
    if (gameStatus !== 'PLAYING') return;
    if (lockedSet.has(order[idx]?.id)) return;

    if (selectedSlot === null) {
      playClick();
      setSelectedSlot(idx);
      return;
    }
    if (selectedSlot === idx) {
      setSelectedSlot(null);
      return;
    }
    swapSlots(selectedSlot, idx);
  };

  const handleSubmitOrder = () => {
    if (gameStatus !== 'PLAYING') return;

    const nextLocked = new Set(lockedIds);
    const hintsByMovieId = {};
    const statuses = order.map((movie, idx) => {
      const correctMovie = puzzle.correctOrder[idx];
      if (movie.id === correctMovie.id) {
        nextLocked.add(movie.id);
        hintsByMovieId[movie.id] = { status: 'exact', checkedRank: idx + 1 };
        return 'exact';
      }
      const targetRankIdx = movie.correctRank - 1;
      const dir = targetRankIdx < idx ? 'higher' : 'lower';
      hintsByMovieId[movie.id] = { status: dir, checkedRank: idx + 1 };
      return dir;
    });

    const exactCount = statuses.filter((s) => s === 'exact').length;
    const nextAttempts = [...attempts, { exactCount, statuses, hintsByMovieId }];
    const nextLockedArr = Array.from(nextLocked);

    setLockedIds(nextLockedArr);
    setAttempts(nextAttempts);
    setSelectedSlot(null);

    if (exactCount === 10) {
      playVictory();
      setGameStatus('WON');
      setShowResultModal(true);
      finalizeOutcome(true, order, nextLockedArr, nextAttempts, false);
      return;
    }

    if (nextAttempts.length >= MAX_ATTEMPTS) {
      playDefeat();
      setGameStatus('LOST');
      setShowResultModal(true);
      finalizeOutcome(false, order, nextLockedArr, nextAttempts, false);
      return;
    }

    playNodeConnect();
    persistSession(order, nextLockedArr, nextAttempts, 'PLAYING', false);
  };

  const handleGiveUp = () => {
    if (gameStatus !== 'PLAYING') return;
    playDefeat();
    setGaveUp(true);
    setGameStatus('LOST');
    setSelectedSlot(null);
    setViewTrueOrder(true);
    setShowResultModal(true);
    finalizeOutcome(false, order, lockedIds, attempts, true);
  };

  const handleShare = () => {
    const label = isRating ? 'IMDb Top 10' : 'Release Year Top 10';
    const resultTag = gameStatus === 'WON' ? `${attempts.length}/${MAX_ATTEMPTS}` : `X/${MAX_ATTEMPTS}`;
    const rows = attempts
      .map((a) =>
        a.statuses
          .map((s) => (s === 'exact' ? '🟩' : s === 'higher' ? '🔼' : '🔽'))
          .join('')
      )
      .join('\n');

    const text = `ReelQuest ${label} (${activeDate}) • ${resultTag}\n${puzzle.theme}\n${rows}\nhttps://reelquest.io${isRating ? '/top-10-rating' : '/top-10-year'}`;
    navigator.clipboard.writeText(text);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  const displayedList = gameStatus !== 'PLAYING' && viewTrueOrder ? puzzle.correctOrder : order;
  const formattedTimer = `${String(Math.floor(timerSeconds / 60)).padStart(2, '0')}:${String(timerSeconds % 60).padStart(2, '0')}`;

  return (
    <div className="mx-auto max-w-6xl space-y-3 pb-4 animate-fade-in">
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

      <div className="rounded-2xl border border-white/[0.1] bg-gradient-to-b from-cinema-surface via-[#121520] to-cinema-surface p-4 sm:p-6 shadow-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-marquee text-sm tracking-wider uppercase ${
              isRating
                ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                : 'bg-sky-500/15 border-sky-500/35 text-sky-300'
            }`}>
              {isRating ? <Star className="h-3.5 w-3.5" /> : <Calendar className="h-3.5 w-3.5" />}
              <span>{isRating ? 'IMDb Top 10' : 'Release Year Top 10'}</span>
            </span>

            <span className="inline-flex items-center gap-1 rounded-lg bg-white/[0.05] border border-white/[0.08] px-2.5 py-1 text-[11px] font-bold text-slate-200">
              <Sparkles className="h-3 w-3 text-gold" />
              <span>{puzzle.theme}</span>
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-xs font-bold text-cinema-muted">
              {gameStatus === 'PLAYING'
                ? `Attempt ${attempts.length + 1}/${MAX_ATTEMPTS}`
                : `${exactMatchCount}/10 Exact`}
            </span>
            <div className="flex items-center gap-1.5">
              {Array.from({ length: MAX_ATTEMPTS }).map((_, idx) => {
                const att = attempts[idx];
                const isCurrent = gameStatus === 'PLAYING' && idx === attempts.length;
                return (
                  <span
                    key={idx}
                    className={`h-2.5 w-2.5 rounded-full transition ${
                      att?.exactCount === 10
                        ? 'bg-emerald-400'
                        : att
                          ? 'bg-amber-400'
                          : isCurrent
                            ? 'bg-gold ring-2 ring-gold/35'
                            : 'bg-white/15'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-cinema-muted px-1">
          <span>{isRating ? '#1 Highest Rated' : '#1 Newest'}</span>
          {gameStatus !== 'PLAYING' ? (
            <div className="inline-flex rounded-lg border border-white/10 bg-cinema-black/60 p-0.5">
              <button
                type="button"
                onClick={() => setViewTrueOrder(false)}
                className={`rounded-md px-2.5 py-1 text-[10px] font-bold transition ${
                  !viewTrueOrder ? 'bg-gold text-cinema-black' : 'text-slate-300 hover:text-white'
                }`}
              >
                Your Order
              </button>
              <button
                type="button"
                onClick={() => setViewTrueOrder(true)}
                className={`rounded-md px-2.5 py-1 text-[10px] font-bold transition ${
                  viewTrueOrder ? 'bg-gold text-cinema-black' : 'text-slate-300 hover:text-white'
                }`}
              >
                True Top 10
              </button>
            </div>
          ) : (
            <span>{isRating ? '#10 Lowest Rated' : '#10 Oldest'}</span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 md:grid-flow-col md:grid-rows-5 gap-2">
          {displayedList.map((movie, idx) => {
            const isLocked = gameStatus === 'PLAYING' && lockedSet.has(movie.id);
            const isExactNow = movie.correctRank === idx + 1;
            const isSelected = selectedSlot === idx;
            const isDragging = draggedSlot === idx;
            const isDragTarget = dragOverSlot === idx && draggedSlot !== null && draggedSlot !== idx && !isLocked;
            const wasJustSwapped = justSwapped.includes(idx);
            const movieHint = lastAttempt?.hintsByMovieId?.[movie.id];
            const lastStatus = movieHint ? movieHint.status : lastAttempt?.statuses?.[idx];
            const checkedRank = movieHint?.checkedRank;
            const showValue = gameStatus !== 'PLAYING' || isLocked;

            return (
              <div
                key={movie.id}
                draggable={gameStatus === 'PLAYING' && !isLocked}
                onDragStart={(e) => {
                  setDraggedSlot(idx);
                  if (e.dataTransfer) {
                    e.dataTransfer.effectAllowed = 'move';
                  }
                }}
                onDragEnter={(e) => {
                  if (gameStatus === 'PLAYING' && !isLocked && draggedSlot !== null && draggedSlot !== idx) {
                    e.preventDefault();
                    setDragOverSlot(idx);
                  }
                }}
                onDragOver={(e) => {
                  if (gameStatus === 'PLAYING' && !isLocked) {
                    e.preventDefault();
                    if (dragOverSlot !== idx) setDragOverSlot(idx);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverSlot === idx) setDragOverSlot(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggedSlot !== null && draggedSlot !== idx) {
                    swapSlots(draggedSlot, idx);
                  }
                  setDraggedSlot(null);
                  setDragOverSlot(null);
                }}
                onDragEnd={() => {
                  setDraggedSlot(null);
                  setDragOverSlot(null);
                }}
                onClick={() => handleRowClick(idx)}
                className={`flex items-center justify-between gap-2 rounded-xl border p-2 sm:px-3 transition-all duration-200 select-none ${
                  isLocked || (gameStatus !== 'PLAYING' && isExactNow)
                    ? 'border-emerald-500/45 bg-emerald-500/[0.08]'
                    : gameStatus !== 'PLAYING'
                      ? 'border-rose-500/30 bg-rose-500/[0.05]'
                      : isDragging
                        ? 'opacity-45 scale-[0.98] border-dashed border-gold/60 bg-gold/10 cursor-grabbing'
                        : isDragTarget
                          ? 'scale-[1.02] border-gold bg-gold/15 shadow-gold-glow'
                          : isSelected
                            ? 'border-gold bg-gold/15 shadow-gold-glow cursor-pointer'
                            : wasJustSwapped
                              ? 'animate-tile-pop border-emerald-400/60 bg-cinema-card cursor-grab'
                              : 'border-white/[0.09] bg-cinema-card/85 hover:border-gold/40 cursor-grab active:cursor-grabbing'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  {gameStatus === 'PLAYING' && !isLocked ? (
                    <GripVertical className="h-4 w-4 text-slate-500 shrink-0 hidden sm:block" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-emerald-400 shrink-0 hidden sm:block" />
                  )}

                  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-black border ${
                    isLocked || (gameStatus !== 'PLAYING' && isExactNow)
                      ? 'border-emerald-500/40 bg-emerald-500/20 text-emerald-300'
                      : idx < 3
                        ? 'border-gold/40 bg-gold/15 text-gold'
                        : 'border-white/10 bg-cinema-black/60 text-slate-300'
                  }`}>
                    #{idx + 1}
                  </span>

                  <div className="h-10 w-7 shrink-0 overflow-hidden rounded-md border border-white/10 bg-black/50">
                    {movie.posterPath ? (
                      <img
                        src={getTmdbImageUrl(movie.posterPath)}
                        alt={movie.title}
                        className="h-full w-full object-cover pointer-events-none"
                        loading="lazy"
                      />
                    ) : (
                      <Film className="h-full w-full p-1 text-cinema-muted" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h4 className="truncate text-xs sm:text-[13px] font-bold text-white">
                      {movie.title}
                    </h4>
                    <div className="flex items-center gap-1.5 text-[10px] text-cinema-muted truncate">
                      <span>{movie.director}</span>
                      {movie.genres?.[0] && <span>• {movie.genres[0]}</span>}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  {showValue ? (
                    <div className="flex items-center gap-1.5">
                      <span className={`rounded-lg border px-2 py-1 font-mono text-xs font-black ${
                        isExactNow
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                          : 'border-white/10 bg-cinema-black/60 text-gold'
                      }`}>
                        {isRating ? `★ ${movie.rating.toFixed(1)}` : movie.year}
                      </span>
                      {gameStatus !== 'PLAYING' && !viewTrueOrder && !isExactNow && (
                        <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-300">
                          True #{movie.correctRank}
                        </span>
                      )}
                    </div>
                  ) : (
                    <>
                      {lastStatus === 'higher' && (
                        <span className="rounded-md border border-amber-500/35 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-300 whitespace-nowrap">
                          {isRating ? '↑ Higher' : '↑ Newer'}{checkedRank ? ` than #${checkedRank}` : ''}
                        </span>
                      )}
                      {lastStatus === 'lower' && (
                        <span className="rounded-md border border-sky-500/35 bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-extrabold text-sky-300 whitespace-nowrap">
                          {isRating ? '↓ Lower' : '↓ Older'}{checkedRank ? ` than #${checkedRank}` : ''}
                        </span>
                      )}

                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => moveSlotBy(idx, -1)}
                          disabled={idx === 0}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-cinema-black/60 text-slate-300 hover:border-gold/50 hover:text-gold disabled:opacity-25 transition"
                          aria-label="Move up"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveSlotBy(idx, 1)}
                          disabled={idx === 9}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-cinema-black/60 text-slate-300 hover:border-gold/50 hover:text-gold disabled:opacity-25 transition"
                          aria-label="Move down"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {gameStatus === 'PLAYING' && (
          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <button
              type="button"
              onClick={handleSubmitOrder}
              className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold via-amber-400 to-gold-dark py-3 text-sm font-black text-cinema-black shadow-gold-glow hover:opacity-95 transition active:scale-[0.99]"
            >
              <ListOrdered className="h-4 w-4" />
              <span>Submit Order ({attempts.length + 1}/{MAX_ATTEMPTS})</span>
            </button>

            <button
              type="button"
              onClick={handleGiveUp}
              className="sm:w-32 flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-cinema-black/60 py-3 text-xs font-bold text-rose-400 hover:border-rose-500/40 hover:bg-rose-500/10 transition"
            >
              <Flag className="h-3.5 w-3.5" />
              <span>Give Up</span>
            </button>
          </div>
        )}

        {gameStatus !== 'PLAYING' && (
          <div className="pt-2 space-y-3">
            <div className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              gameStatus === 'WON'
                ? 'border-emerald-500/35 bg-emerald-500/10'
                : 'border-rose-500/35 bg-rose-500/10'
            }`}>
              <div>
                <h4 className="text-sm font-extrabold text-white">
                  {gameStatus === 'WON'
                    ? `Perfect Top 10 in ${attempts.length}/${MAX_ATTEMPTS} attempts!`
                    : gaveUp
                      ? 'Challenge Revealed'
                      : `Finished with ${exactMatchCount}/10 exact ranks`}
                </h4>
                <p className="text-xs text-cinema-muted">
                  #1 {puzzle.correctOrder[0].title} ({isRating ? `★ ${puzzle.correctOrder[0].rating}` : puzzle.correctOrder[0].year}) • {formattedTimer}
                </p>
              </div>

              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gold px-4 py-2 text-xs font-extrabold text-cinema-black hover:bg-amber-300 transition shrink-0"
              >
                {copiedShare ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
                <span>{copiedShare ? 'Copied!' : 'Share'}</span>
              </button>
            </div>

            <NextDailyGameBar currentMode={mode} onSelectGame={onSelectGame} />
          </div>
        )}
      </div>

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
                {gameStatus === 'WON' ? 'Top 10 Mastered!' : 'Round Complete'}
              </h3>
              <p className="text-xs text-cinema-muted">
                {isRating ? 'IMDb Rating Top 10' : 'Release Year Top 10'} • {puzzle.theme}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl border border-white/10 bg-cinema-black/50 p-2.5">
                <span className="text-[10px] font-bold uppercase text-cinema-muted block">Exact</span>
                <span className="text-base font-black text-white">{exactMatchCount}/10</span>
              </div>
              <div className="rounded-xl border border-white/10 bg-cinema-black/50 p-2.5">
                <span className="text-[10px] font-bold uppercase text-cinema-muted block">Attempts</span>
                <span className="text-base font-black text-gold">{attempts.length}/{MAX_ATTEMPTS}</span>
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
                <span>{copiedShare ? 'Copied!' : 'Share Result'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowResultModal(false)}
                className="rounded-xl border border-white/15 bg-cinema-surface px-4 py-2.5 text-xs font-bold text-white hover:border-gold/50 transition"
              >
                View Board
              </button>
            </div>

            <NextDailyGameBar currentMode={mode} onSelectGame={onSelectGame} />
          </div>
        </div>
      )}

      <TopTenArchiveModal
        isOpen={showArchiveModal}
        onClose={() => setShowArchiveModal(false)}
        onSelectDate={(newDate) => setActiveDate(newDate)}
        currentDate={activeDate}
        mode={mode}
      />

      <HowToPlayModal
        isOpen={showHowToPlay}
        onClose={() => setShowHowToPlay(false)}
        initialTab={mode}
      />
    </div>
  );
}
