import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  TrendingUp,
  Flame,
  Calendar,
  Sparkles,
  Trophy,
  ArrowUpCircle,
  ArrowDownCircle,
  Check,
  X,
  Share2,
  RotateCcw,
  Film,
  HelpCircle,
  Clock,
  ChevronRight,
  DollarSign
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { calculateGameStreak } from '../api/auth';
import { getTmdbImageUrl } from '../api/client';
import { saveDetailedMatch, getStoredMatchHistory } from '../api/matchHistory';
import { recordLeaderboardScore } from '../api/leaderboardService';
import { getScopedGameKey, isAuthenticatedUserId } from '../utils/sessionStorageScope';
import { notifyDailyProgressChanged } from '../utils/dailyProgress';
import {
  BOX_OFFICE_MOVIES,
  formatFullRevenue,
  formatShortRevenue,
  getDailyBoxOfficeMatchups,
  getRandomContender
} from '../data/boxOfficeMovies';
import { DailyDateNavigator } from './DailyDateNavigator';
import { NextDailyGameBar } from './NextDailyGameBar';
import {
  playClick,
  playNodeConnect,
  playVictory,
  playDefeat
} from '../utils/soundEffects';

export function BoxOfficeClashView({ onOpenPro, onOpenAuth, onSelectGame, onOpenLeaderboard }) {
  const { user, isAuthenticated, stats } = useAuth();

  const [subMode, setSubMode] = useState('daily');

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [activeDate, setActiveDate] = useState(todayStr);
  const boDailyStreak = calculateGameStreak('box-office', user?.id);
  const isToday = activeDate === todayStr;

  const [currentStreak, setCurrentStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);

  useEffect(() => {
    try {
      const streakKey = getScopedGameKey('reelquest_bo_best_streak', 'endless', user?.id);
      setBestStreak(parseInt(localStorage.getItem(streakKey) || '0', 10));
    } catch {
      setBestStreak(0);
    }
    setCurrentStreak(0);
    setEndlessRevealed(false);
    setEndlessLastResult(null);
    setEndlessGameOver(false);
    setEndlessHistory([]);
  }, [user?.id]);

  const [endlessMovieA, setEndlessMovieA] = useState(() => BOX_OFFICE_MOVIES[0]);
  const [endlessMovieB, setEndlessMovieB] = useState(() => BOX_OFFICE_MOVIES[1]);
  const [endlessRevealed, setEndlessRevealed] = useState(false);
  const [endlessLastResult, setEndlessLastResult] = useState(null);
  const [endlessGameOver, setEndlessGameOver] = useState(false);
  const [endlessHistory, setEndlessHistory] = useState([]);

  const dailyMatchups = useMemo(() => {
    return getDailyBoxOfficeMatchups(activeDate);
  }, [activeDate]);

  const [dailyRound, setDailyRound] = useState(0);
  const [dailyGuesses, setDailyGuesses] = useState([]);
  const [dailyRevealed, setDailyRevealed] = useState(false);
  const [dailyComplete, setDailyComplete] = useState(false);
  const [dailyTimerSeconds, setDailyTimerSeconds] = useState(0);

  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [animatingNext, setAnimatingNext] = useState(false);

  useEffect(() => {
    if (subMode !== 'daily') return;
    try {
      const storageKey = getScopedGameKey('reelquest_bo_daily', activeDate, user?.id);
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        setDailyGuesses(parsed.guesses || []);
        setDailyComplete(Boolean(parsed.complete));
        setDailyRound(parsed.guesses ? Math.min(4, parsed.guesses.length) : 0);
        setDailyTimerSeconds(parsed.timerSeconds || 0);
        setDailyRevealed(false);
        return;
      }

      if (isAuthenticatedUserId(user?.id)) {
        const remoteMatch = getStoredMatchHistory(user.id).find(
          (m) => m.gameMode === 'box-office' && m.subMode !== 'streak' && String(m.date || '').replace(/^daily-/, '') === activeDate
        );
        if (remoteMatch) {
          const score = Math.max(0, Math.min(5, Number(remoteMatch.boxOfficeScore ?? remoteMatch.hops ?? 0)));
          const rebuilt = dailyMatchups.map((mu, idx) => ({
            round: idx + 1,
            chosen: 'HIGHER',
            correct: idx < score,
            movieA: mu.movieA,
            movieB: mu.movieB
          }));
          setDailyGuesses(rebuilt);
          setDailyComplete(true);
          setDailyRound(4);
          setDailyTimerSeconds(remoteMatch.durationSeconds || 0);
          setDailyRevealed(false);
          return;
        }
      }

      setDailyGuesses([]);
      setDailyComplete(false);
      setDailyRound(0);
      setDailyTimerSeconds(0);
      setDailyRevealed(false);
    } catch {
      setDailyGuesses([]);
      setDailyComplete(false);
      setDailyRound(0);
      setDailyTimerSeconds(0);
      setDailyRevealed(false);
    }
  }, [activeDate, subMode, user?.id, dailyMatchups]);

  useEffect(() => {
    if (subMode !== 'daily' || dailyComplete) return;
    const interval = setInterval(() => {
      setDailyTimerSeconds(prev => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [subMode, dailyComplete]);

  const handleStartNewEndless = () => {
    playClick();
    const firstA = getRandomContender();
    const firstB = getRandomContender([firstA.id]);
    setEndlessMovieA(firstA);
    setEndlessMovieB(firstB);
    setCurrentStreak(0);
    setEndlessRevealed(false);
    setEndlessLastResult(null);
    setEndlessGameOver(false);
    setEndlessHistory([]);
  };

  const handleEndlessGuess = (choice) => {
    if (endlessRevealed || endlessGameOver) return;
    playClick();

    const revA = endlessMovieA.revenue;
    const revB = endlessMovieB.revenue;

    const isHigher = revB >= revA;
    const isCorrect = (choice === 'HIGHER' && isHigher) || (choice === 'LOWER' && !isHigher);

    setEndlessRevealed(true);
    setEndlessLastResult(isCorrect ? 'CORRECT' : 'WRONG');

    if (isCorrect) {
      playVictory();
      const nextStreak = currentStreak + 1;
      setCurrentStreak(nextStreak);
      if (nextStreak > bestStreak) {
        setBestStreak(nextStreak);
        try {
          const streakKey = getScopedGameKey('reelquest_bo_best_streak', 'endless', user?.id);
          localStorage.setItem(streakKey, String(nextStreak));
        } catch {}
      }

      setEndlessHistory(prev => [
        ...prev,
        {
          movieA: endlessMovieA,
          movieB: endlessMovieB,
          choice,
          correct: true
        }
      ]);

      setTimeout(() => {
        setAnimatingNext(true);
        setTimeout(() => {
          setEndlessMovieA(endlessMovieB);
          const nextContender = getRandomContender([endlessMovieA.id, endlessMovieB.id]);
          setEndlessMovieB(nextContender);
          setEndlessRevealed(false);
          setEndlessLastResult(null);
          setAnimatingNext(false);
          playNodeConnect();
        }, 300);
      }, 1400);
    } else {
      playDefeat();
      setEndlessGameOver(true);

      saveDetailedMatch(user?.id, {
        id: `bo_streak_${Date.now()}_${user?.id || 'guest'}`,
        gameMode: 'box-office',
        subMode: 'streak',
        date: todayStr,
        won: currentStreak >= 5,
        forfeited: false,
        hops: currentStreak,
        optimalHops: 10,
        boxOfficeScore: currentStreak,
        targetMovie: {
          id: endlessMovieB.id,
          title: `${endlessMovieA.title} vs ${endlessMovieB.title}`,
          year: endlessMovieB.year,
          director: endlessMovieB.director,
          posterPath: endlessMovieB.posterPath
        },
        guesses: [`Streak: ${currentStreak}`]
      });
      if (user?.id && currentStreak >= 3) {
        recordLeaderboardScore('box-office', {
          userId: user.id,
          username: user.username,
          isPro: user.isPro,
          hops: currentStreak,
          score: currentStreak * 150,
          durationSeconds: currentStreak * 14,
          date: todayStr
        });
      }
    }
  };

  const handleDailyGuess = (choice) => {
    if (dailyRevealed || dailyComplete) return;
    playClick();

    const currentMatchup = dailyMatchups[dailyRound];
    if (!currentMatchup) return;

    const revA = currentMatchup.movieA.revenue;
    const revB = currentMatchup.movieB.revenue;

    const isHigher = revB >= revA;
    const isCorrect = (choice === 'HIGHER' && isHigher) || (choice === 'LOWER' && !isHigher);

    if (isCorrect) playVictory();
    else playDefeat();

    setDailyRevealed(true);

    const newGuess = {
      round: dailyRound + 1,
      chosen: choice,
      correct: isCorrect,
      movieA: currentMatchup.movieA,
      movieB: currentMatchup.movieB
    };

    const updatedGuesses = [...dailyGuesses, newGuess];
    setDailyGuesses(updatedGuesses);

    const isFinished = updatedGuesses.length >= 5;
    if (!isFinished) {
      try {
        const storageKey = getScopedGameKey('reelquest_bo_daily', activeDate, user?.id);
        localStorage.setItem(storageKey, JSON.stringify({
          date: activeDate,
          guesses: updatedGuesses,
          complete: false,
          score: updatedGuesses.filter(g => g.correct).length,
          timerSeconds: Math.max(1, dailyTimerSeconds),
          updatedAt: new Date().toISOString()
        }));
      } catch {}
    }
    if (isFinished) {
      setDailyComplete(true);
      const totalCorrect = updatedGuesses.filter(g => g.correct).length;
      const finalDuration = Math.max(1, dailyTimerSeconds);

      try {
        const storageKey = getScopedGameKey('reelquest_bo_daily', activeDate, user?.id);
        localStorage.setItem(storageKey, JSON.stringify({
          date: activeDate,
          guesses: updatedGuesses,
          complete: true,
          score: totalCorrect,
          timerSeconds: finalDuration,
          updatedAt: new Date().toISOString()
        }));
        notifyDailyProgressChanged();
      } catch {}

      saveDetailedMatch(user?.id, {
        id: `bo_daily_${activeDate}_${user?.id || 'guest'}`,
        gameMode: 'box-office',
        subMode: isToday ? 'daily' : 'archive',
        date: activeDate,
        won: totalCorrect >= 3,
        forfeited: false,
        hops: totalCorrect,
        optimalHops: 5,
        boxOfficeScore: totalCorrect,
        durationSeconds: finalDuration,
        targetMovie: {
          id: currentMatchup.movieB.id,
          title: `Daily Box Office (${totalCorrect}/5)`,
          year: currentMatchup.movieB.year,
          director: currentMatchup.movieB.director,
          posterPath: currentMatchup.movieB.posterPath
        },
        guesses: updatedGuesses.map(g => `${g.movieA.title} vs ${g.movieB.title}: ${g.correct ? 'PASS' : 'FAIL'}`)
      });
      if (user?.id) {
        recordLeaderboardScore('box-office', {
          userId: user.id,
          username: user.username,
          isPro: user.isPro,
          hops: totalCorrect,
          score: totalCorrect * 200,
          durationSeconds: finalDuration,
          date: activeDate
        });
      }
    }
  };

  const handleNextDailyRound = () => {
    playClick();
    if (dailyRound < 4) {
      setDailyRound(prev => prev + 1);
      setDailyRevealed(false);
      playNodeConnect();
    }
  };

  const handleShare = () => {
    playClick();
    const lines = [];
    if (subMode === 'endless') {
      lines.push(`ReelQuest Box Office Clash 💰`);
      lines.push(`🔥 Endless Streak: ${currentStreak} Movies in a Row!`);
      lines.push(`Best: ${bestStreak}`);
    } else {
      const correctCount = dailyGuesses.filter(g => g.correct).length;
      lines.push(`ReelQuest Daily Box Office Clash #${activeDate} 💰`);
      lines.push(`🏆 Score: ${correctCount}/5 Correct!`);
      const blocks = dailyGuesses.map(g => g.correct ? '🟩' : '🟥').join('');
      lines.push(blocks);
    }
    lines.push('');
    lines.push('Play: https://reelquest.io');

    navigator.clipboard.writeText(lines.join('\n'));
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2500);
  };

  const activeDailyMatchup = dailyMatchups[dailyRound] || dailyMatchups[0];

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-8 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-3">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="inline-flex items-center rounded-lg border border-white/[0.08] bg-cinema-surface p-0.5">
            <button
              type="button"
              onClick={() => {
                playClick();
                setSubMode('daily');
              }}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-bold transition ${
                subMode === 'daily'
                  ? 'bg-white/[0.1] text-white'
                  : 'text-cinema-muted hover:text-white'
              }`}
            >
              <Calendar className="h-3 w-3 text-gold" />
              <span>Daily 5</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playClick();
                setSubMode('endless');
              }}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-bold transition ${
                subMode === 'endless'
                  ? 'bg-white/[0.1] text-white'
                  : 'text-cinema-muted hover:text-white'
              }`}
            >
              <Flame className="h-3 w-3 text-gold" />
              <span>Endless</span>
            </button>
          </div>

          {subMode === 'daily' ? (
            <DailyDateNavigator
              currentDate={activeDate}
              onSelectDate={(newDate) => {
                playClick();
                setActiveDate(newDate);
              }}
              compact={true}
              embedded={true}
            />
          ) : (
            <div className="flex items-center gap-3 text-xs text-cinema-muted">
              <span>
                Streak: <strong className="text-white font-mono">{currentStreak}</strong>
              </span>
              <span className="text-slate-600">•</span>
              <span>
                Best: <strong className="text-gold font-mono">{bestStreak}</strong>
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {subMode === 'daily' ? (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5">
                {Array.from({ length: 5 }).map((_, idx) => {
                  const guess = dailyGuesses[idx];
                  const isCurrent = idx === dailyRound && !dailyComplete;
                  return (
                    <span
                      key={idx}
                      className={`h-2.5 w-2.5 rounded-full transition ${
                        guess?.correct
                          ? 'bg-emerald-400'
                          : guess && !guess.correct
                            ? 'bg-rose-400'
                            : isCurrent
                              ? 'bg-gold ring-2 ring-gold/30'
                              : 'bg-white/15'
                      }`}
                      title={`Round ${idx + 1}`}
                    />
                  );
                })}
              </div>
              <span className="text-xs font-semibold text-cinema-muted tabular-nums">
                {dailyComplete ? `${dailyGuesses.filter(g => g.correct).length}/5` : `Round ${dailyRound + 1}/5`}
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleStartNewEndless}
              className="flex h-7 items-center gap-1 rounded-lg border border-white/[0.08] px-2.5 text-xs font-semibold text-slate-300 hover:border-white/20 hover:text-white transition"
            >
              <RotateCcw className="h-3 w-3" />
              <span>New Run</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              playClick();
              setShowHowToPlay(true);
            }}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.08] text-cinema-muted hover:border-white/20 hover:text-white transition"
            title="How to Play"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {(() => {
        const movieA = subMode === 'endless' ? endlessMovieA : activeDailyMatchup?.movieA;
        const movieB = subMode === 'endless' ? endlessMovieB : activeDailyMatchup?.movieB;
        const isRevealed = subMode === 'endless' ? endlessRevealed : dailyRevealed;
        const lastResult = subMode === 'endless'
          ? endlessLastResult
          : dailyGuesses[dailyRound]?.correct ? 'CORRECT' : dailyRevealed ? 'WRONG' : null;

        return (
          <div className="relative grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch transition-all duration-300">
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-30 hidden md:flex h-12 w-12 items-center justify-center rounded-full bg-cinema-card border-2 border-gold shadow-2xl text-gold font-black text-sm">
              VS
            </div>

            <div className="relative overflow-hidden rounded-3xl border border-cinema-border/80 bg-cinema-card shadow-2xl flex flex-col justify-between h-full min-h-[380px] sm:min-h-[430px] group">
              <div
                className="absolute inset-0 bg-cover bg-center opacity-30 transition duration-500 group-hover:scale-105"
                style={{
                  backgroundImage: movieA?.backdropPath
                    ? `url(https://image.tmdb.org/t/p/w780${movieA.backdropPath})`
                    : `url(${getTmdbImageUrl(movieA?.posterPath)})`
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/80 to-black/40 z-10" />

              <div className="relative z-20 p-5 sm:p-6 space-y-2 flex-1">
                <span className="inline-block rounded-full bg-gold/20 px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-gold border border-gold/30">
                  Benchmark Film
                </span>
                <h3 className="font-marquee text-2xl sm:text-3xl tracking-wide text-white leading-none line-clamp-2 pt-0.5">
                  {movieA?.title}
                </h3>
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <span>{movieA?.year}</span>
                  <span>•</span>
                  <span>Dir. {movieA?.director}</span>
                </div>
              </div>

              <div className="relative z-20 p-5 sm:p-6 text-center flex flex-col items-center justify-center min-h-[168px] space-y-1 border-t border-white/10 bg-black/65 backdrop-blur-md">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-300 block">
                  Worldwide Box Office Gross
                </span>
                <div className="text-2xl sm:text-4xl font-black font-mono text-gold drop-shadow-md">
                  {formatFullRevenue(movieA?.revenue)}
                </div>
                <span className="text-xs text-slate-300 font-semibold block">
                  ({formatShortRevenue(movieA?.revenue)})
                </span>
              </div>
            </div>

            <div
              className={`relative overflow-hidden rounded-3xl border shadow-2xl flex flex-col justify-between h-full min-h-[380px] sm:min-h-[430px] transition-all duration-300 ${
                isRevealed && lastResult === 'CORRECT'
                  ? 'border-emerald-500 bg-emerald-950/20 shadow-emerald-500/20'
                  : isRevealed && lastResult === 'WRONG'
                    ? 'border-rose-500 bg-rose-950/20 shadow-rose-500/20'
                    : 'border-cinema-border/80 bg-cinema-card'
              }`}
            >
              <div
                className="absolute inset-0 bg-cover bg-center opacity-30 transition duration-500"
                style={{
                  backgroundImage: movieB?.backdropPath
                    ? `url(https://image.tmdb.org/t/p/w780${movieB.backdropPath})`
                    : `url(${getTmdbImageUrl(movieB?.posterPath)})`
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/80 to-black/40 z-10" />

              <div className="relative z-20 p-5 sm:p-6 space-y-2 flex-1">
                <span className="inline-block rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-emerald-300 border border-emerald-500/30">
                  The Contender
                </span>
                <h3 className="font-marquee text-2xl sm:text-3xl tracking-wide text-white leading-none line-clamp-2 pt-0.5">
                  {movieB?.title}
                </h3>
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <span>{movieB?.year}</span>
                  <span>•</span>
                  <span>Dir. {movieB?.director}</span>
                </div>
              </div>

              <div className="relative z-20 p-5 sm:p-6 border-t border-white/10 bg-black/65 backdrop-blur-md flex flex-col items-center justify-center min-h-[168px]">
                {!isRevealed ? (
                  <div className="w-full space-y-3">
                    <span className="text-xs font-black uppercase tracking-wider text-slate-300 text-center block">
                      Has a box office gross...
                    </span>

                    <div className="grid grid-cols-2 gap-3 w-full">
                      <button
                        type="button"
                        onClick={() => {
                          if (subMode === 'endless') handleEndlessGuess('HIGHER');
                          else handleDailyGuess('HIGHER');
                        }}
                        className="group flex flex-col items-center justify-center gap-1 rounded-2xl bg-emerald-600 hover:bg-emerald-500 py-3.5 px-3 text-white transition active:scale-95 shadow-lg shadow-emerald-600/30 border border-emerald-400/40"
                      >
                        <ArrowUpCircle className="h-6 w-6 text-white group-hover:scale-110 transition" />
                        <span className="text-sm font-black uppercase tracking-wider">HIGHER</span>
                        <span className="text-[11px] text-emerald-100">More than {formatShortRevenue(movieA?.revenue)}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (subMode === 'endless') handleEndlessGuess('LOWER');
                          else handleDailyGuess('LOWER');
                        }}
                        className="group flex flex-col items-center justify-center gap-1 rounded-2xl bg-rose-600 hover:bg-rose-500 py-3.5 px-3 text-white transition active:scale-95 shadow-lg shadow-rose-600/30 border border-rose-400/40"
                      >
                        <ArrowDownCircle className="h-6 w-6 text-white group-hover:scale-110 transition" />
                        <span className="text-sm font-black uppercase tracking-wider">LOWER</span>
                        <span className="text-[11px] text-rose-100">Less than {formatShortRevenue(movieA?.revenue)}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="text-center space-y-2 animate-fade-in w-full">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-300 block">
                      Worldwide Box Office Gross
                    </span>

                    <div
                      className={`text-2xl sm:text-4xl font-black font-mono drop-shadow-md ${
                        lastResult === 'CORRECT' ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {formatFullRevenue(movieB?.revenue)}
                    </div>

                    <div className="flex items-center justify-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-xs font-black uppercase ${
                          lastResult === 'CORRECT'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        }`}
                      >
                        {lastResult === 'CORRECT' ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                        {lastResult === 'CORRECT' ? 'CORRECT GUESS!' : 'INCORRECT!'}
                      </span>
                    </div>

                    {subMode === 'daily' && !dailyComplete && (
                      <button
                        type="button"
                        onClick={handleNextDailyRound}
                        className="mt-2 flex items-center justify-center gap-1.5 rounded-xl bg-gold hover:bg-gold/90 text-cinema-black font-black text-xs px-5 py-2.5 transition active:scale-95 shadow-md mx-auto"
                      >
                        <span>Next Matchup (Round {dailyRound + 2}/5)</span>
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {subMode === 'endless' && endlessGameOver && (
        <div className="rounded-3xl border border-rose-500/40 bg-cinema-card p-6 shadow-2xl text-center space-y-4 animate-fade-in">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/30 mx-auto">
            <Trophy className="h-7 w-7 text-rose-400" />
          </div>

          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-rose-400">
              Streak Ended
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-white">
              You Reached a Streak of {currentStreak}!
            </h2>
            <p className="text-xs text-cinema-muted mt-1">
              {currentStreak >= 10
                ? '⭐ Sensational Box Office Mastery! Hollywood Mogul status.'
                : currentStreak >= 5
                  ? '👏 Great eye for cinema revenues!'
                  : 'Better luck on your next run!'}
            </p>
          </div>

          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              onClick={handleStartNewEndless}
              className="flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-3 text-xs font-black text-white transition active:scale-95 shadow-lg shadow-emerald-600/30"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Play Again</span>
            </button>

            <button
              onClick={handleShare}
              className="flex items-center gap-2 rounded-xl border border-cinema-border bg-cinema-surface px-5 py-3 text-xs font-black text-slate-200 hover:text-white transition"
            >
              <Share2 className="h-4 w-4" />
              <span>{copiedShare ? 'Copied! 📋' : 'Share Streak'}</span>
            </button>
          </div>
        </div>
      )}

      {subMode === 'daily' && dailyComplete && (
        <div className="space-y-3 animate-fade-in">
          <div className="rounded-2xl border border-white/15 bg-cinema-surface p-6 text-center space-y-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-gold">
                Daily Challenge Complete
              </span>
              <h2 className="text-2xl font-extrabold text-white mt-1">
                {dailyGuesses.filter(g => g.correct).length} of 5 Correct
              </h2>
              <p className="text-xs text-cinema-muted mt-1">
                Challenge #{activeDate} locked in.
              </p>
            </div>

            <div className="flex items-center justify-center gap-2 flex-wrap">
              {dailyGuesses.map((g, idx) => (
                <div
                  key={idx}
                  className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold border ${
                    g.correct
                      ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                      : 'border-rose-500/35 bg-rose-500/15 text-rose-300'
                  }`}
                >
                  {g.correct ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                  <span>R{idx + 1}</span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-center gap-2.5 pt-1">
              <button
                onClick={handleShare}
                className="flex items-center gap-2 rounded-xl bg-gold hover:bg-amber-300 px-5 py-2.5 text-xs font-extrabold text-cinema-black transition active:scale-95"
              >
                <Share2 className="h-4 w-4" />
                <span>{copiedShare ? 'Copied!' : 'Share Result'}</span>
              </button>
              <button
                onClick={() => {
                  playClick();
                  setSubMode('endless');
                }}
                className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-cinema-card px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-white/25 hover:text-white transition"
              >
                <Flame className="h-3.5 w-3.5 text-gold" />
                <span>Try Endless</span>
              </button>
            </div>
          </div>

          <NextDailyGameBar
            currentMode="box-office"
            onSelectGame={onSelectGame}
            onOpenLeaderboard={onOpenLeaderboard}
          />
        </div>
      )}

      {showHowToPlay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-md rounded-3xl border border-emerald-500/40 bg-cinema-card p-6 shadow-2xl space-y-4 text-white">
            <div className="flex items-center justify-between pb-3 border-b border-cinema-border/70">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-emerald-400" />
                <h3 className="text-base font-black text-white">How to Play Box Office Clash</h3>
              </div>
              <button
                onClick={() => setShowHowToPlay(false)}
                className="p-1 rounded-lg text-cinema-muted hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
              <p>
                💰 <strong>The Premise:</strong> Test your knowledge of worldwide box office revenues. Did Film B gross higher or lower than Film A?
              </p>
              <p>
                🔥 <strong>Endless Streak Mode:</strong> Keep guessing consecutive matchups. Every correct answer adds +1 to your streak. One mistake and your run ends!
              </p>
              <p>
                📅 <strong>Daily 5-Round Challenge:</strong> 5 curated daily matchups. See how many you can get right out of 5!
              </p>
              <p>
                📊 <strong>Verified Data:</strong> Box office grosses are based on verified global theatrical earnings from TMDB.
              </p>
            </div>

            <button
              onClick={() => setShowHowToPlay(false)}
              className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 py-2.5 text-xs font-black text-white transition active:scale-95"
            >
              Got It, Let's Clash!
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
