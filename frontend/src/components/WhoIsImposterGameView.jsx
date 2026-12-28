import { useState, useEffect, useMemo } from 'react';
import confetti from 'canvas-confetti';
import {
  UserX,
  Check,
  X,
  Clock,
  Trophy,
  Share2,
  Flag,
  RotateCcw,
  Film,
  Sparkles,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getTmdbImageUrl } from '../api/client';
import { saveDetailedMatch } from '../api/matchHistory';
import { recordScoreToLeaderboard } from '../api/leaderboardService';
import {
  getImpostorPuzzleForDate,
  getOrderedImpostorActors
} from '../data/impostorPuzzles';
import { DailyDateNavigator } from './DailyDateNavigator';
import { ImpostorArchiveModal } from './ImpostorArchiveModal';
import { HowToPlayModal } from './HowToPlayModal';
import { NextDailyGameBar } from './NextDailyGameBar';
import { getScopedGameKey } from '../utils/sessionStorageScope';
import { notifyDailyProgressChanged } from '../utils/dailyProgress';
import { playClick, playVictory, playDefeat } from '../utils/soundEffects';

let cachedActorPortraitMap = null;

async function loadActorPortraitMap() {
  if (cachedActorPortraitMap) return cachedActorPortraitMap;
  try {
    const res = await fetch('/popular-actors.json');
    if (res.ok) {
      const list = await res.json();
      const map = new Map();
      for (const a of list) {
        if (a?.name && a?.profilePath) {
          map.set(a.name.toLowerCase(), a.profilePath);
        }
      }
      cachedActorPortraitMap = map;
      return map;
    }
  } catch {}
  return new Map();
}

function getInitials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

export function WhoIsImposterGameView({ onSelectGame }) {
  const { user, stats, recordMatchStats } = useAuth();
  const todayStr = new Date().toISOString().slice(0, 10);

  const [activeDate, setActiveDate] = useState(todayStr);
  const [selectedNames, setSelectedNames] = useState([]);
  const [gameStatus, setGameStatus] = useState('PLAYING');
  const [gaveUp, setGaveUp] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [showResultModal, setShowResultModal] = useState(false);
  const [showArchiveModal, setShowArchiveModal] = useState(false);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [portraitMap, setPortraitMap] = useState(() => cachedActorPortraitMap || new Map());

  const puzzle = useMemo(() => getImpostorPuzzleForDate(activeDate), [activeDate]);
  const orderedActors = useMemo(
    () => getOrderedImpostorActors(puzzle, activeDate),
    [puzzle, activeDate]
  );
  const isToday = activeDate === todayStr;

  useEffect(() => {
    if (cachedActorPortraitMap) {
      setPortraitMap(cachedActorPortraitMap);
      return;
    }
    let mounted = true;
    loadActorPortraitMap().then((map) => {
      if (mounted) setPortraitMap(map);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let restored = false;
    try {
      const raw = localStorage.getItem(
        getScopedGameKey('reelquest_impostor', activeDate, user?.id)
      );
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.date === activeDate) {
          setSelectedNames(Array.isArray(parsed.selectedNames) ? parsed.selectedNames : []);
          setGameStatus(parsed.status || 'PLAYING');
          setGaveUp(Boolean(parsed.gaveUp));
          setTimerSeconds(Number(parsed.timerSeconds || 0));
          setShowResultModal(parsed.status === 'WON' || parsed.status === 'LOST');
          restored = true;
        }
      }
    } catch {}

    if (!restored) {
      setSelectedNames([]);
      setGameStatus('PLAYING');
      setGaveUp(false);
      setTimerSeconds(0);
      setShowResultModal(false);
    }
  }, [activeDate, user?.id]);

  useEffect(() => {
    if (gameStatus !== 'PLAYING') return;
    const interval = setInterval(() => {
      setTimerSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [gameStatus]);

  const persistSession = (nextSelected, nextStatus, forfeitedFlag, finalDur) => {
    try {
      localStorage.setItem(
        getScopedGameKey('reelquest_impostor', activeDate, user?.id),
        JSON.stringify({
          date: activeDate,
          selectedNames: nextSelected,
          status: nextStatus,
          gaveUp: forfeitedFlag,
          timerSeconds: finalDur,
          updatedAt: new Date().toISOString()
        })
      );
      notifyDailyProgressChanged();
    } catch {}
  };

  const evaluateSelection = (pickedList) => {
    const pickedSet = new Set(pickedList);
    let correctCount = 0;
    for (const actor of orderedActors) {
      const picked = pickedSet.has(actor.name);
      if ((picked && actor.inMovie) || (!picked && !actor.inMovie)) {
        correctCount++;
      }
    }
    return correctCount;
  };

  const finalizeOutcome = (finalSelected, forfeited = false) => {
    const finalDuration = Math.max(1, timerSeconds);
    const correctCount = forfeited ? 0 : evaluateSelection(finalSelected);
    const won = !forfeited && correctCount >= 8;
    const nextStatus = won ? 'WON' : 'LOST';
    const hopsMetric = Math.max(1, 11 - correctCount);
    const computedScore = won ? correctCount * 100 : 0;

    setGameStatus(nextStatus);
    setGaveUp(forfeited);
    persistSession(finalSelected, nextStatus, forfeited, finalDuration);

    saveDetailedMatch(user?.id, {
      id: `impostor_${activeDate}_${user?.id || 'guest'}`,
      gameMode: 'impostor',
      subMode: isToday ? 'daily' : 'archive',
      date: activeDate,
      won,
      forfeited,
      hops: hopsMetric,
      optimalHops: 1,
      durationSeconds: finalDuration,
      score: computedScore,
      targetMovie: {
        id: puzzle.id,
        title: `${puzzle.title} (${correctCount}/10)`,
        year: puzzle.year,
        director: puzzle.director,
        posterPath: puzzle.posterPath
      }
    });

    if (user?.id) {
      recordMatchStats({
        won,
        hops: hopsMetric,
        durationSeconds: finalDuration,
        score: computedScore,
        date: activeDate,
        subMode: isToday ? 'daily' : 'archive',
        gameMode: 'impostor'
      });

      recordScoreToLeaderboard('impostor', {
        userId: user.id,
        username: user.username || 'Guest Cinephile',
        isPro: Boolean(user.isPro),
        avatarId: user.avatarId,
        customAvatarUrl: user.customAvatarUrl,
        countryCode: user.countryCode,
        won,
        forfeited,
        hops: hopsMetric,
        moves: hopsMetric,
        metricValue: `${correctCount}/10 Cast`,
        durationSeconds: finalDuration,
        score: computedScore,
        date: activeDate,
        subMode: isToday ? 'daily' : 'archive',
        streak: stats?.streak || 1,
        targetMovie: {
          id: puzzle.id,
          title: `${puzzle.title} (${correctCount}/10)`,
          year: puzzle.year,
          director: puzzle.director,
          posterPath: puzzle.posterPath
        }
      });
    }

    if (won) {
      playVictory();
      confetti({ particleCount: 110, spread: 75, origin: { y: 0.6 } });
    } else {
      playDefeat();
    }
    setShowResultModal(true);
  };

  const toggleActor = (actorName) => {
    if (gameStatus !== 'PLAYING') return;
    playClick();
    setSelectedNames((prev) =>
      prev.includes(actorName)
        ? prev.filter((n) => n !== actorName)
        : [...prev, actorName]
    );
  };

  const handleSubmit = () => {
    if (gameStatus !== 'PLAYING') return;
    finalizeOutcome(selectedNames, false);
  };

  const handleGiveUp = () => {
    if (gameStatus !== 'PLAYING') return;
    finalizeOutcome(selectedNames, true);
  };

  const handleClear = () => {
    if (gameStatus !== 'PLAYING' || selectedNames.length === 0) return;
    playClick();
    setSelectedNames([]);
  };

  const handleShare = () => {
    playClick();
    const pickedSet = new Set(selectedNames);
    const correctCount = gaveUp ? 0 : evaluateSelection(selectedNames);
    const blocks = orderedActors
      .map((a) => {
        const picked = pickedSet.has(a.name);
        return (picked && a.inMovie) || (!picked && !a.inMovie) ? '🟩' : '🟥';
      })
      .join('');
    const lines = [
      `ReelQuest Who Is Imposter? #${activeDate}`,
      `🎬 ${puzzle.title} (${puzzle.year})`,
      gameStatus === 'WON'
        ? `🕵️ ${correctCount}/10 Cast Identified (${formattedTimer})`
        : `❌ ${correctCount}/10 (${formattedTimer})`,
      `${blocks.slice(0, 5)}\n${blocks.slice(5)}`,
      'Play: https://reelquest.io/impostor'
    ];
    navigator.clipboard.writeText(lines.join('\n'));
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2500);
  };

  const formattedTimer = `${String(Math.floor(timerSeconds / 60)).padStart(2, '0')}:${String(timerSeconds % 60).padStart(2, '0')}`;
  const selectedSet = useMemo(() => new Set(selectedNames), [selectedNames]);
  const correctCount = useMemo(
    () => (gaveUp ? 0 : evaluateSelection(selectedNames)),
    [selectedNames, gaveUp, orderedActors]
  );

  const ORBIT_CX = 50;
  const ORBIT_CY = 47.5;
  const ORBIT_RX = 40.5;
  const ORBIT_RY = 36;

  const orbitCoords = useMemo(() => {
    return orderedActors.map((_, idx) => {
      const deg = -90 + idx * 36;
      const rad = (deg * Math.PI) / 180;
      return {
        x: ORBIT_CX + ORBIT_RX * Math.cos(rad),
        y: ORBIT_CY + ORBIT_RY * Math.sin(rad)
      };
    });
  }, [orderedActors]);

  const getSpokeColor = (actor) => {
    const isPicked = selectedSet.has(actor.name);
    const finished = gameStatus !== 'PLAYING';
    if (!finished) {
      return isPicked
        ? { stroke: 'rgba(52, 211, 153, 0.72)', dash: '', width: 2 }
        : { stroke: 'rgba(255, 255, 255, 0.1)', dash: '1.5 1.8', width: 1.2 };
    }
    if (actor.inMovie && isPicked) {
      return { stroke: 'rgba(52, 211, 153, 0.78)', dash: '', width: 2 };
    }
    if (!actor.inMovie && !isPicked) {
      return { stroke: 'rgba(52, 211, 153, 0.25)', dash: '1.5 1.8', width: 1.2 };
    }
    if (actor.inMovie && !isPicked) {
      return { stroke: 'rgba(251, 191, 36, 0.7)', dash: '2 1.2', width: 1.8 };
    }
    return { stroke: 'rgba(244, 63, 94, 0.75)', dash: '', width: 2 };
  };

  const renderActorOrbitNode = (actor, sizeClass = 'h-[72px] w-[72px]') => {
    const isPicked = selectedSet.has(actor.name);
    const portrait = portraitMap.get(actor.name.toLowerCase());
    const finished = gameStatus !== 'PLAYING';

    let ringClass =
      'border-white/25 ring-2 ring-white/5 shadow-[0_8px_24px_rgba(0,0,0,0.65)] group-hover:border-gold/80 group-hover:ring-4 group-hover:ring-gold/20 group-hover:shadow-[0_0_24px_rgba(251,191,36,0.35)]';
    let imgTone = '';
    let namePillClass =
      'border-white/10 bg-cinema-black/80 text-white group-hover:border-gold/40 group-hover:text-gold';
    let cornerIcon = null;
    let rolePill = null;

    if (!finished) {
      if (isPicked) {
        ringClass =
          'border-emerald-400 ring-4 ring-emerald-400/35 shadow-[0_0_28px_rgba(52,211,153,0.45)]';
        namePillClass =
          'border-emerald-400/50 bg-emerald-950/90 text-emerald-200';
        cornerIcon = (
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border-2 border-cinema-black bg-emerald-400 text-cinema-black shadow-lg">
            <Check className="h-3.5 w-3.5 stroke-[3]" />
          </span>
        );
      }
    } else if (actor.inMovie && isPicked) {
      ringClass =
        'border-emerald-400 ring-4 ring-emerald-400/30 shadow-[0_0_22px_rgba(52,211,153,0.4)]';
      namePillClass = 'border-emerald-400/50 bg-emerald-950/90 text-emerald-200';
      cornerIcon = (
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border-2 border-cinema-black bg-emerald-400 text-cinema-black shadow">
          <Check className="h-3.5 w-3.5 stroke-[3]" />
        </span>
      );
      rolePill = (
        <span className="rounded-full bg-emerald-500/25 border border-emerald-400/40 px-2 py-0.5 text-[9px] font-extrabold text-emerald-200 whitespace-nowrap max-w-[132px] truncate">
          {actor.roleType} • {actor.role}
        </span>
      );
    } else if (!actor.inMovie && !isPicked) {
      ringClass = 'border-emerald-500/45 ring-2 ring-emerald-500/15';
      imgTone = 'grayscale-[45%] opacity-70';
      namePillClass = 'border-emerald-500/30 bg-cinema-black/85 text-slate-300';
      cornerIcon = (
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border-2 border-cinema-black bg-emerald-500/90 text-cinema-black shadow">
          <Check className="h-3 w-3 stroke-[3]" />
        </span>
      );
      rolePill = (
        <span className="rounded-full bg-slate-800/90 border border-emerald-400/35 px-2 py-0.5 text-[9px] font-extrabold text-emerald-300 whitespace-nowrap">
          Imposter Avoided
        </span>
      );
    } else if (actor.inMovie && !isPicked) {
      ringClass =
        'border-amber-400 ring-4 ring-amber-400/25 shadow-[0_0_20px_rgba(251,191,36,0.3)]';
      namePillClass = 'border-amber-400/45 bg-amber-950/90 text-amber-200';
      cornerIcon = (
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border-2 border-cinema-black bg-amber-400 text-cinema-black text-[11px] font-black shadow">
          !
        </span>
      );
      rolePill = (
        <span className="rounded-full bg-amber-500/20 border border-amber-400/45 px-2 py-0.5 text-[9px] font-extrabold text-amber-200 whitespace-nowrap max-w-[132px] truncate">
          Missed • {actor.role}
        </span>
      );
    } else {
      ringClass =
        'border-rose-500 ring-4 ring-rose-500/35 shadow-[0_0_24px_rgba(244,63,94,0.45)]';
      namePillClass = 'border-rose-400/55 bg-rose-950/90 text-rose-200';
      cornerIcon = (
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border-2 border-cinema-black bg-rose-500 text-white shadow">
          <X className="h-3.5 w-3.5 stroke-[3]" />
        </span>
      );
      rolePill = (
        <span className="rounded-full bg-rose-500/25 border border-rose-400/45 px-2 py-0.5 text-[9px] font-extrabold text-rose-200 whitespace-nowrap">
          Imposter!
        </span>
      );
    }

    return (
      <button
        type="button"
        onClick={() => toggleActor(actor.name)}
        disabled={finished}
        className={`group relative flex flex-col items-center gap-1.5 bg-transparent focus:outline-none transition-transform duration-200 ${
          finished ? 'cursor-default' : 'cursor-pointer hover:scale-105 active:scale-95'
        }`}
        title={finished ? `${actor.name} — ${actor.role}` : `Toggle ${actor.name}`}
      >
        <div className="relative">
          {portrait ? (
            <img
              src={getTmdbImageUrl(portrait, 'w185')}
              alt={actor.name}
              className={`${sizeClass} rounded-full object-cover object-top border-[3px] bg-cinema-black transition-all duration-200 ${ringClass} ${imgTone}`}
            />
          ) : (
            <div
              className={`${sizeClass} flex items-center justify-center rounded-full border-[3px] bg-gradient-to-br from-slate-800 via-cinema-card to-amber-950/70 text-sm font-extrabold text-gold tracking-wider transition-all duration-200 ${ringClass} ${imgTone}`}
            >
              {getInitials(actor.name)}
            </div>
          )}
          {cornerIcon && (
            <div className="absolute -top-0.5 -right-0.5">{cornerIcon}</div>
          )}
        </div>

        <div className="flex flex-col items-center gap-0.5">
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold leading-tight whitespace-nowrap max-w-[144px] truncate backdrop-blur-sm shadow transition-colors ${namePillClass}`}
          >
            {actor.name}
          </span>
          {rolePill}
        </div>
      </button>
    );
  };

  const renderCenterMedallion = () => (
    <div className="relative h-[204px] w-[204px] sm:h-[218px] sm:w-[218px] rounded-full border-[3px] border-gold/55 bg-cinema-card shadow-[0_0_55px_rgba(244,63,94,0.22),0_0_24px_rgba(251,191,36,0.2)] overflow-hidden flex flex-col items-center justify-center text-center p-4">
      {puzzle.posterPath && (
        <img
          src={getTmdbImageUrl(puzzle.posterPath, 'w342')}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.22] blur-[2px] scale-110"
        />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-cinema-black/55 via-cinema-black/75 to-cinema-black/95" />

      <div className="relative z-10 flex flex-col items-center gap-1.5">
        {puzzle.posterPath ? (
          <img
            src={getTmdbImageUrl(puzzle.posterPath, 'w185')}
            alt={puzzle.title}
            className="h-[68px] w-[46px] rounded-lg object-cover border border-gold/55 shadow-lg"
          />
        ) : (
          <div className="flex h-12 w-12 items-center justify-center rounded-full border border-gold/40 bg-cinema-black/80 text-gold">
            <Film className="h-5 w-5" />
          </div>
        )}

        <h2 className="font-cinema text-sm sm:text-base font-extrabold text-white leading-tight line-clamp-2 max-w-[168px] drop-shadow">
          {puzzle.title}
        </h2>

        <p className="text-[10px] font-bold text-gold tracking-wide max-w-[164px] truncate">
          {puzzle.year} • {puzzle.director}
        </p>

        {gameStatus === 'PLAYING' ? (
          <span className="mt-0.5 rounded-full border border-white/15 bg-white/[0.08] px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-200">
            Pick All Real Cast
          </span>
        ) : (
          <span className="mt-0.5 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-0.5 text-[9px] font-extrabold text-emerald-200">
            {puzzle.realCount} Real • {puzzle.imposterCount} {puzzle.imposterCount === 1 ? 'Imp' : 'Imps'}
          </span>
        )}
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-5xl space-y-3 pb-8 animate-fade-in">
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

      <div className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[radial-gradient(ellipse_at_center,rgba(244,63,94,0.08)_0%,rgba(16,20,32,0.92)_48%,rgba(10,12,18,0.98)_100%)] p-4 sm:p-5 shadow-2xl space-y-2">
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 border border-rose-400/35 px-3 py-1 font-marquee text-sm text-rose-300 uppercase tracking-wider">
              <UserX className="h-3.5 w-3.5" />
              <span>Who Is Imposter?</span>
            </span>
            <span className="text-xs font-semibold text-cinema-muted">
              {gameStatus === 'PLAYING'
                ? `${selectedNames.length}/10 selected • leads & cameos count`
                : `Score: ${correctCount}/10 accurate`}
            </span>
          </div>

          {gameStatus === 'PLAYING' && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClear}
                disabled={selectedNames.length === 0}
                className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11px] font-bold text-slate-300 hover:text-white disabled:opacity-40 transition"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Clear</span>
              </button>
              <button
                type="button"
                onClick={handleGiveUp}
                className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-[11px] font-bold text-rose-300 hover:bg-rose-500/20 transition"
              >
                <Flag className="h-3 w-3" />
                <span>Give Up</span>
              </button>
            </div>
          )}
        </div>

        <div className="md:hidden flex flex-col items-center gap-5 py-3">
          {renderCenterMedallion()}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-x-3 gap-y-4 w-full place-items-center">
            {orderedActors.map((actor) => (
              <div key={actor.name} className="flex justify-center">
                {renderActorOrbitNode(actor, 'h-16 w-16')}
              </div>
            ))}
          </div>
        </div>

        <div className="hidden md:block relative mx-auto w-full max-w-[820px] h-[610px]">
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <ellipse
              cx={ORBIT_CX}
              cy={ORBIT_CY}
              rx={ORBIT_RX}
              ry={ORBIT_RY}
              fill="none"
              stroke="rgba(255,255,255,0.09)"
              strokeWidth="1.2"
              strokeDasharray="3 4"
              vectorEffect="non-scaling-stroke"
            />
            <ellipse
              cx={ORBIT_CX}
              cy={ORBIT_CY}
              rx={16.5}
              ry={20.5}
              fill="none"
              stroke="rgba(251,191,36,0.12)"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
            {orderedActors.map((actor, idx) => {
              const coord = orbitCoords[idx];
              const style = getSpokeColor(actor);
              return (
                <line
                  key={actor.name}
                  x1={ORBIT_CX}
                  y1={ORBIT_CY}
                  x2={coord.x}
                  y2={coord.y}
                  stroke={style.stroke}
                  strokeWidth={style.width}
                  strokeDasharray={style.dash || undefined}
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}
          </svg>

          <div
            className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${ORBIT_CX}%`, top: `${ORBIT_CY}%` }}
          >
            {renderCenterMedallion()}
          </div>

          {orderedActors.map((actor, idx) => {
            const coord = orbitCoords[idx];
            return (
              <div
                key={actor.name}
                className="absolute z-20 -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${coord.x}%`, top: `${coord.y}%` }}
              >
                {renderActorOrbitNode(actor, 'h-[72px] w-[72px]')}
              </div>
            );
          })}
        </div>

        {gameStatus === 'PLAYING' ? (
          <div className="relative z-20 pt-1 flex justify-center">
            <button
              type="button"
              onClick={handleSubmit}
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-500 px-7 py-2.5 text-xs sm:text-sm font-black text-cinema-black shadow-[0_8px_28px_rgba(251,191,36,0.22)] hover:opacity-95 active:scale-95 transition"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Lock In Cast ({selectedNames.length}/10 Selected)</span>
            </button>
          </div>
        ) : (
          <div className="relative z-20 pt-1 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 rounded-full bg-gold px-5 py-2 text-xs font-extrabold text-cinema-black hover:bg-amber-300 transition"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>{copiedShare ? 'Copied!' : 'Share Result'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowResultModal(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-5 py-2 text-xs font-bold text-white hover:bg-white/[0.1] transition"
            >
              <Trophy className="h-3.5 w-3.5 text-gold" />
              <span>View Breakdown</span>
            </button>
          </div>
        )}
      </div>

      {gameStatus !== 'PLAYING' && (
        <NextDailyGameBar currentGameId="impostor" onSelectGame={onSelectGame} />
      )}

      {showResultModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
          <div className="pointer-events-auto w-full max-w-xl rounded-2xl border border-rose-400/40 bg-cinema-card/95 backdrop-blur-xl p-5 sm:p-6 shadow-[0_24px_60px_rgba(0,0,0,0.65)] space-y-4 animate-fade-in">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl border ${
                    gameStatus === 'WON'
                      ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-rose-400/40 bg-rose-500/15 text-rose-300'
                  }`}
                >
                  {gameStatus === 'WON' ? (
                    <Sparkles className="h-5 w-5" />
                  ) : (
                    <AlertTriangle className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <h3 className="font-cinema text-xl font-extrabold text-white">
                    {gameStatus === 'WON'
                      ? correctCount === 10
                        ? 'Perfect Cast Radar!'
                        : 'Imposters Exposed!'
                      : gaveUp
                        ? 'Challenge Forfeited'
                        : 'Foiled by the Imposters!'}
                  </h3>
                  <p className="text-xs text-cinema-muted">
                    {puzzle.title} ({puzzle.year}) • {correctCount}/10 Accurate • {formattedTimer}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowResultModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-white transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
              {orderedActors.map((actor) => (
                <div
                  key={actor.name}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                    actor.inMovie
                      ? 'border-emerald-500/30 bg-emerald-500/10'
                      : 'border-rose-500/30 bg-rose-500/10'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-bold text-white truncate">{actor.name}</p>
                    <p className="text-[10px] text-slate-300 truncate">{actor.role}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase ${
                      actor.inMovie
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {actor.inMovie ? actor.roleType : 'Imposter'}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gold px-4 py-2 text-xs font-extrabold text-cinema-black hover:bg-amber-300 transition"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>{copiedShare ? 'Copied!' : 'Share Result'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowResultModal(false)}
                className="rounded-xl border border-white/15 px-4 py-2 text-xs font-bold text-slate-200 hover:bg-white/[0.06] transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <ImpostorArchiveModal
        isOpen={showArchiveModal}
        onClose={() => setShowArchiveModal(false)}
        currentDate={activeDate}
        onSelectDate={(d) => setActiveDate(d)}
      />

      <HowToPlayModal
        isOpen={showHowToPlay}
        onClose={() => setShowHowToPlay(false)}
        initialTab="impostor"
      />
    </div>
  );
}
