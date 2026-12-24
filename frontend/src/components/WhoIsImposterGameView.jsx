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

  const renderActorNode = (actor) => {
    const isPicked = selectedSet.has(actor.name);
    const portrait = portraitMap.get(actor.name.toLowerCase());
    const finished = gameStatus !== 'PLAYING';

    let cardStyle =
      'border-white/[0.1] bg-cinema-surface/85 hover:border-rose-300/45 hover:bg-white/[0.06]';
    let badge = null;

    if (!finished) {
      if (isPicked) {
        cardStyle =
          'border-emerald-400/75 bg-emerald-500/15 shadow-[0_0_18px_rgba(52,211,153,0.22)] ring-1 ring-emerald-400/40 scale-[1.02]';
        badge = (
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-400 text-cinema-black shadow">
            <Check className="h-3 w-3 stroke-[3]" />
          </span>
        );
      }
    } else {
      const isCorrectDecision =
        (isPicked && actor.inMovie) || (!isPicked && !actor.inMovie);
      if (actor.inMovie && isPicked) {
        cardStyle = 'border-emerald-400/70 bg-emerald-500/15';
        badge = (
          <span className="rounded-full bg-emerald-500/25 border border-emerald-400/40 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-300">
            ✓ IN FILM
          </span>
        );
      } else if (!actor.inMovie && !isPicked) {
        cardStyle = 'border-emerald-500/40 bg-cinema-surface/70';
        badge = (
          <span className="rounded-full bg-slate-700/70 border border-emerald-400/30 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-300">
            ✓ IMPOSTER
          </span>
        );
      } else if (actor.inMovie && !isPicked) {
        cardStyle = 'border-amber-400/65 bg-amber-500/10';
        badge = (
          <span className="rounded-full bg-amber-500/20 border border-amber-400/40 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-300">
            MISSED • IN FILM
          </span>
        );
      } else {
        cardStyle = 'border-rose-500/75 bg-rose-500/15';
        badge = (
          <span className="rounded-full bg-rose-500/25 border border-rose-400/40 px-1.5 py-0.5 text-[9px] font-extrabold text-rose-300">
            ✗ IMPOSTER
          </span>
        );
      }
      if (!isCorrectDecision) {
        cardStyle += ' ring-1 ring-rose-500/40';
      }
    }

    return (
      <button
        type="button"
        key={actor.name}
        onClick={() => toggleActor(actor.name)}
        disabled={finished}
        className={`group relative w-full h-full flex flex-col items-center justify-center gap-1.5 rounded-2xl border p-2.5 text-center transition-all duration-150 ${cardStyle} ${
          finished ? 'cursor-default' : 'cursor-pointer active:scale-95'
        }`}
      >
        <div className="relative">
          {portrait ? (
            <img
              src={getTmdbImageUrl(portrait, 'w185')}
              alt={actor.name}
              className="h-12 w-12 sm:h-14 sm:w-14 rounded-full object-cover border-2 border-white/15 bg-cinema-black"
            />
          ) : (
            <div className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-full border-2 border-white/15 bg-cinema-card text-xs font-extrabold text-gold">
              {getInitials(actor.name)}
            </div>
          )}
          {!finished && badge && (
            <div className="absolute -top-1 -right-1">{badge}</div>
          )}
        </div>

        <span className="text-[11px] sm:text-xs font-bold text-white leading-tight line-clamp-2">
          {actor.name}
        </span>

        {finished && (
          <div className="flex flex-col items-center gap-0.5">
            {badge}
            <span className="text-[9px] text-cinema-muted leading-tight line-clamp-1">
              {actor.inMovie ? `${actor.roleType}: ${actor.role}` : actor.role}
            </span>
          </div>
        )}
      </button>
    );
  };

  const renderCenterMovie = () => (
    <div className="relative w-full h-full flex flex-col items-center justify-center rounded-2xl border border-rose-400/35 bg-gradient-to-b from-rose-950/35 via-cinema-card to-cinema-surface p-3.5 sm:p-4 text-center shadow-[0_0_32px_rgba(244,63,94,0.14)]">
      <div className="flex items-center gap-3 w-full justify-center">
        {puzzle.posterPath ? (
          <img
            src={getTmdbImageUrl(puzzle.posterPath, 'w185')}
            alt={puzzle.title}
            className="h-20 w-14 sm:h-24 sm:w-16 rounded-xl object-cover border border-gold/40 shadow-lg shrink-0"
          />
        ) : (
          <div className="flex h-20 w-14 items-center justify-center rounded-xl border border-gold/30 bg-cinema-black text-gold shrink-0">
            <Film className="h-6 w-6" />
          </div>
        )}
        <div className="text-left min-w-0">
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 border border-rose-400/35 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-rose-200 mb-1">
            <UserX className="h-2.5 w-2.5" />
            <span>Target Film</span>
          </span>
          <h2 className="font-cinema text-base sm:text-lg font-extrabold text-white leading-snug">
            {puzzle.title}
          </h2>
          <p className="text-[11px] font-semibold text-gold">
            {puzzle.year} • {puzzle.director}
          </p>
          {gameStatus !== 'PLAYING' && (
            <p className="mt-1 text-[10px] font-bold text-emerald-300">
              {puzzle.realCount} Real Cast • {puzzle.imposterCount} {puzzle.imposterCount === 1 ? 'Imposter' : 'Imposters'}
            </p>
          )}
        </div>
      </div>

      <p className="mt-2.5 text-[11px] text-slate-300 leading-snug">
        Select <strong className="text-white">all actors</strong> who appeared in this movie (leads &amp; cameos). Leave imposters unselected!
      </p>
    </div>
  );

  const topActors = orderedActors.slice(0, 4);
  const leftActor = orderedActors[4];
  const rightActor = orderedActors[5];
  const bottomActors = orderedActors.slice(6, 10);

  return (
    <div className="mx-auto max-w-4xl space-y-3.5 pb-8 animate-fade-in">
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

      <div className="rounded-2xl border border-white/[0.1] bg-gradient-to-b from-cinema-surface via-[#121520] to-cinema-surface p-4 sm:p-5 shadow-2xl space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/15 border border-rose-400/35 px-2.5 py-1 font-marquee text-sm text-rose-300 uppercase tracking-wider">
              <UserX className="h-3.5 w-3.5" />
              <span>Who Is Imposter?</span>
            </span>
            <span className="text-xs font-semibold text-cinema-muted">
              {gameStatus === 'PLAYING'
                ? `${selectedNames.length} of 10 selected as cast`
                : `Score: ${correctCount}/10 correct`}
            </span>
          </div>

          {gameStatus === 'PLAYING' && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClear}
                disabled={selectedNames.length === 0}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] font-bold text-slate-300 hover:text-white disabled:opacity-40 transition"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Clear</span>
              </button>
              <button
                type="button"
                onClick={handleGiveUp}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-bold text-rose-300 hover:bg-rose-500/20 transition"
              >
                <Flag className="h-3 w-3" />
                <span>Give Up</span>
              </button>
            </div>
          )}
        </div>

        <div className="lg:hidden space-y-3">
          {renderCenterMovie()}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {orderedActors.map((actor) => renderActorNode(actor))}
          </div>
        </div>

        <div className="hidden lg:block space-y-3">
          <div className="grid grid-cols-4 gap-3">
            {topActors.map((actor) => renderActorNode(actor))}
          </div>

          <div className="grid grid-cols-4 gap-3 items-stretch">
            <div className="flex">{leftActor && renderActorNode(leftActor)}</div>
            <div className="col-span-2 flex">{renderCenterMovie()}</div>
            <div className="flex">{rightActor && renderActorNode(rightActor)}</div>
          </div>

          <div className="grid grid-cols-4 gap-3">
            {bottomActors.map((actor) => renderActorNode(actor))}
          </div>
        </div>

        {gameStatus === 'PLAYING' ? (
          <div className="pt-1 flex justify-center">
            <button
              type="button"
              onClick={handleSubmit}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-500 px-6 py-2.5 text-xs sm:text-sm font-black text-cinema-black shadow-lg hover:opacity-95 active:scale-95 transition"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Lock In Cast ({selectedNames.length}/10 Selected)</span>
            </button>
          </div>
        ) : (
          <div className="pt-1 flex flex-wrap items-center justify-center gap-2.5">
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
              onClick={() => setShowResultModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-bold text-white hover:bg-white/[0.1] transition"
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
