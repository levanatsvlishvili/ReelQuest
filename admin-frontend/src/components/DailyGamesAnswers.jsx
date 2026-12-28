import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Zap,
  Search,
  Camera,
  Clock,
  TrendingUp,
  Film,
  User,
  Star,
  Copy,
  Check,
  ArrowRight,
  ArrowUpCircle,
  ArrowDownCircle,
  Sparkles,
  Smile,
  Grid3X3,
  Layers,
  UserX
} from 'lucide-react';
import { fetchAdminDailyOtara, getTmdbImageUrl } from '../api/adminClient';
import { getSpotleMovieForDate } from '../../../frontend/src/data/spotleCuratedDaily';
import { getFrameSleuthMovieForDate, getFrameImageUrl } from '../../../frontend/src/data/frameSleuthMovies';
import { getTimecodeMovieForDate } from '../../../frontend/src/data/timecodeMovies';
import { getCinemojiMovieForDate } from '../../../frontend/src/data/cinemojiMovies';
import { getTopTenPuzzleForDate } from '../../../frontend/src/data/topTenMovies';
import { getCinegridPuzzleForDate } from '../../../frontend/src/data/cinegridPuzzles';
import { getConnectionsPuzzleForDate } from '../../../frontend/src/data/connectionsPuzzles';
import { getImpostorPuzzleForDate } from '../../../frontend/src/data/impostorPuzzles';
import {
  getDailyBoxOfficeMatchups,
  formatFullRevenue,
  formatShortRevenue
} from '../../../frontend/src/data/boxOfficeMovies';

function shiftUtcDate(dateStr, offsetDays) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
  return dt.toISOString().slice(0, 10);
}

function formatHms(totalSeconds) {
  const sec = Math.max(0, Math.floor(totalSeconds || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function DailyGamesAnswers() {
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [otaraData, setOtaraData] = useState(null);
  const [otaraLoading, setOtaraLoading] = useState(true);
  const [copiedKey, setCopiedKey] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setOtaraLoading(true);
    fetchAdminDailyOtara(selectedDate)
      .then((res) => {
        if (!cancelled) {
          setOtaraData(res);
          setOtaraLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setOtaraData(null);
          setOtaraLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedDate]);

  const spotleMovie = useMemo(() => getSpotleMovieForDate(selectedDate), [selectedDate]);
  const frameSleuthMovie = useMemo(() => getFrameSleuthMovieForDate(selectedDate), [selectedDate]);
  const timecodeMovie = useMemo(() => getTimecodeMovieForDate(selectedDate), [selectedDate]);
  const cinemojiMovie = useMemo(() => getCinemojiMovieForDate(selectedDate), [selectedDate]);
  const top10Rating = useMemo(() => getTopTenPuzzleForDate(selectedDate, 'top10-rating'), [selectedDate]);
  const top10Year = useMemo(() => getTopTenPuzzleForDate(selectedDate, 'top10-year'), [selectedDate]);
  const cinegridPuzzle = useMemo(() => getCinegridPuzzleForDate(selectedDate), [selectedDate]);
  const connectionsPuzzle = useMemo(() => getConnectionsPuzzleForDate(selectedDate), [selectedDate]);
  const impostorPuzzle = useMemo(() => getImpostorPuzzleForDate(selectedDate), [selectedDate]);
  const boxOfficeRounds = useMemo(() => getDailyBoxOfficeMatchups(selectedDate), [selectedDate]);

  const quickDates = useMemo(() => {
    const list = [];
    for (let offset = -5; offset <= 9; offset++) {
      const dStr = shiftUtcDate(todayStr, offset);
      const dt = new Date(dStr + 'T00:00:00Z');
      list.push({
        dateStr: dStr,
        isToday: dStr === todayStr,
        dayNum: dt.getUTCDate(),
        monthShort: dt.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }),
        weekdayShort: dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })
      });
    }
    return list;
  }, [todayStr]);

  const scheduleRows = useMemo(() => {
    const rows = [];
    for (let offset = -4; offset <= 10; offset++) {
      const dStr = shiftUtcDate(selectedDate, offset);
      const sp = getSpotleMovieForDate(dStr);
      const fs = getFrameSleuthMovieForDate(dStr);
      const tc = getTimecodeMovieForDate(dStr);
      const cm = getCinemojiMovieForDate(dStr);
      const t10r = getTopTenPuzzleForDate(dStr, 'top10-rating');
      const t10y = getTopTenPuzzleForDate(dStr, 'top10-year');
      const cg = getCinegridPuzzleForDate(dStr);
      const conn = getConnectionsPuzzleForDate(dStr);
      const imp = getImpostorPuzzleForDate(dStr);
      const bo = getDailyBoxOfficeMatchups(dStr).map((r) =>
        r.movieB.revenue >= r.movieA.revenue ? 'H' : 'L'
      );
      const openingPair = (cm.clues || []).slice(0, 2).map((c) => c.emoji).join('');
      rows.push({
        dateStr: dStr,
        isToday: dStr === todayStr,
        isActive: dStr === selectedDate,
        spotleTitle: `${sp.title} (${sp.year})`,
        frameTitle: `${fs.title} (${fs.year})`,
        timecodeTitle: `${tc.title} (${tc.year})`,
        cinemojiTitle: `${openingPair} ${cm.title} (${cm.year})`,
        top10RatingTitle: `#1 ${t10r.correctOrder[0].title} (★${t10r.correctOrder[0].rating})`,
        top10YearTitle: `#1 ${t10y.correctOrder[0].title} (${t10y.correctOrder[0].year})`,
        cinegridSummary: `${cg.rows.map((r) => r.label).join('/')} × ${cg.cols.map((c) => c.label).join('/')}`,
        connectionsSummary: conn.groups.map((g) => g.category).join(' · '),
        impostorSummary: `${imp.title} (${imp.imposterCount} imp)`,
        boPattern: bo.join(' • ')
      });
    }
    return rows;
  }, [selectedDate, todayStr]);

  const handleCopy = (key, text) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const formattedHeadlineDate = useMemo(() => {
    const dt = new Date(selectedDate + 'T00:00:00Z');
    return dt.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC'
    });
  }, [selectedDate]);

  const dateRelationBadge = selectedDate === todayStr
    ? { label: 'LIVE TODAY', style: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' }
    : selectedDate > todayStr
      ? { label: 'UPCOMING DATE', style: 'bg-sky-500/20 text-sky-300 border-sky-500/40' }
      : { label: 'PAST ARCHIVE', style: 'bg-amber-500/20 text-amber-300 border-amber-500/40' };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-cinema-border/80 bg-cinema-card p-5 shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-xl font-extrabold text-white tracking-tight">
                Daily Games Navigator &amp; Official Answers
              </h2>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${dateRelationBadge.style}`}>
                {dateRelationBadge.label}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {formattedHeadlineDate} &bull; Inspect exact answers and puzzle details across all 11 daily games for any past, current, or future date.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setSelectedDate((prev) => shiftUtcDate(prev, -1))}
              className="flex h-9 items-center gap-1 rounded-xl border border-cinema-border bg-cinema-surface px-3 text-xs font-bold text-slate-200 hover:border-gold/50 hover:text-gold transition"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Prev</span>
            </button>

            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gold pointer-events-none" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) setSelectedDate(e.target.value);
                }}
                className="h-9 rounded-xl border border-cinema-border bg-[#0b0e17] pl-9 pr-3 text-xs font-mono font-bold text-white focus:border-gold focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setSelectedDate(todayStr)}
              disabled={selectedDate === todayStr}
              className="h-9 rounded-xl border border-gold/40 bg-gold/15 px-3.5 text-xs font-extrabold text-gold hover:bg-gold hover:text-cinema-black disabled:opacity-40 transition"
            >
              Today
            </button>

            <button
              type="button"
              onClick={() => setSelectedDate((prev) => shiftUtcDate(prev, 1))}
              className="flex h-9 items-center gap-1 rounded-xl border border-cinema-border bg-cinema-surface px-3 text-xs font-bold text-slate-200 hover:border-gold/50 hover:text-gold transition"
            >
              <span>Next</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {quickDates.map((d) => {
            const isSelected = d.dateStr === selectedDate;
            return (
              <button
                key={d.dateStr}
                type="button"
                onClick={() => setSelectedDate(d.dateStr)}
                className={`flex flex-col items-center justify-center min-w-[60px] rounded-xl border py-2 px-2.5 text-center transition shrink-0 ${
                  isSelected
                    ? 'border-gold bg-gold text-cinema-black font-black shadow-gold-glow'
                    : d.isToday
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:border-gold/50'
                      : 'border-cinema-border/70 bg-cinema-surface/50 text-slate-300 hover:border-gold/40 hover:text-white'
                }`}
              >
                <span className={`text-[9px] font-extrabold uppercase ${isSelected ? 'text-cinema-black' : 'text-slate-400'}`}>
                  {d.isToday ? 'TODAY' : d.weekdayShort}
                </span>
                <span className="text-sm font-black leading-tight mt-0.5">
                  {d.monthShort} {d.dayNum}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-gold/35 bg-cinema-card p-5 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-cinema-border/60 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gold/15 border border-gold/40 text-gold">
                <Zap className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-white">1. Beat Otara (Six Degrees)</h3>
                <span className="text-[11px] text-slate-400 font-mono">{selectedDate}</span>
              </div>
            </div>
            {otaraData?.optimalDegrees && (
              <span className="rounded-full bg-gold/15 border border-gold/40 px-2.5 py-0.5 text-[11px] font-extrabold text-gold">
                Par: {otaraData.optimalDegrees} Hops
              </span>
            )}
          </div>

          {otaraLoading ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Loading Beat Otara pair &amp; optimal winning path...
            </div>
          ) : !otaraData?.startActor ? (
            <div className="rounded-xl border border-cinema-border/60 bg-cinema-surface/40 p-4 text-xs text-slate-400">
              Beat Otara pair for {selectedDate} will be available once the backend endpoint is deployed (or select today / a past date).
            </div>
          ) : (
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-[1fr,auto,1fr] items-center gap-3 rounded-xl border border-cinema-border/70 bg-cinema-surface/50 p-3.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={getTmdbImageUrl(otaraData.startActor.profilePath)}
                    alt={otaraData.startActor.name}
                    className="h-12 w-12 rounded-xl object-cover border border-emerald-400/50 shrink-0"
                  />
                  <div className="min-w-0">
                    <span className="text-[10px] font-extrabold uppercase text-emerald-400 block">Start Star</span>
                    <span className="text-xs font-black text-white block truncate">{otaraData.startActor.name}</span>
                    <span className="text-[10px] font-mono text-slate-500">ID: {otaraData.startActor.id}</span>
                  </div>
                </div>

                <ArrowRight className="h-4 w-4 text-gold mx-auto hidden sm:block" />

                <div className="flex items-center gap-2.5 min-w-0 sm:justify-end">
                  <img
                    src={getTmdbImageUrl(otaraData.targetActor.profilePath)}
                    alt={otaraData.targetActor.name}
                    className="h-12 w-12 rounded-xl object-cover border border-gold/50 shrink-0 sm:order-2"
                  />
                  <div className="min-w-0 sm:text-right sm:order-1">
                    <span className="text-[10px] font-extrabold uppercase text-gold block">Target Star</span>
                    <span className="text-xs font-black text-white block truncate">{otaraData.targetActor.name}</span>
                    <span className="text-[10px] font-mono text-slate-500">ID: {otaraData.targetActor.id}</span>
                  </div>
                </div>
              </div>

              {Array.isArray(otaraData.optimalPath) && otaraData.optimalPath.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">
                    Exact Winning Path (Otara Solution)
                  </span>
                  <div className="space-y-1.5">
                    {otaraData.optimalPath.map((step, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap items-center gap-2 rounded-xl border border-cinema-border/60 bg-[#0b0e17] px-3 py-2 text-xs"
                      >
                        <span className="font-mono text-[10px] font-extrabold text-gold">#{idx + 1}</span>
                        <span className="font-bold text-white">{step.fromActorName}</span>
                        <span className="text-slate-500">➔</span>
                        <span className="rounded-md bg-gold/15 border border-gold/30 px-2 py-0.5 text-[11px] font-bold text-gold">
                          {step.movieTitle}
                        </span>
                        <span className="text-slate-500">➔</span>
                        <span className="font-bold text-emerald-300">{step.toActorName}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-cyan-500/35 bg-cinema-card p-5 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-cinema-border/60 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15 border border-cyan-500/40 text-cyan-300">
                <Search className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-white">2. Spotle (Mystery Film)</h3>
                <span className="text-[11px] text-slate-400 font-mono">{selectedDate}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('spotle', spotleMovie.title)}
              className="flex items-center gap-1 rounded-lg border border-cinema-border bg-cinema-surface px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:border-gold/50 hover:text-gold transition"
            >
              {copiedKey === 'spotle' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
              <span>{copiedKey === 'spotle' ? 'Copied' : 'Copy Answer'}</span>
            </button>
          </div>

          <div className="flex items-start gap-3.5">
            <img
              src={getTmdbImageUrl(spotleMovie.posterPath)}
              alt={spotleMovie.title}
              className="h-28 w-20 rounded-xl object-cover border border-cyan-500/30 shrink-0"
            />
            <div className="min-w-0 flex-1 space-y-1.5 text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="rounded bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 text-[10px] font-black text-emerald-300 uppercase">
                  Answer
                </span>
                <h4 className="text-base font-black text-white">
                  {spotleMovie.title} ({spotleMovie.year})
                </h4>
              </div>
              <div className="flex items-center gap-3 text-slate-300 flex-wrap">
                <span className="flex items-center gap-1">
                  <User className="h-3 w-3 text-gold" />
                  <strong>{spotleMovie.director}</strong>
                </span>
                <span className="flex items-center gap-1">
                  <Star className="h-3 w-3 text-gold fill-gold" />
                  <strong>{spotleMovie.rating}/10</strong>
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                {(spotleMovie.genres || []).map((g) => (
                  <span key={g} className="rounded-md bg-cinema-surface border border-cinema-border/70 px-2 py-0.5 text-[10px] font-bold text-cyan-200">
                    {g}
                  </span>
                ))}
              </div>
              <p className="text-[11px] text-slate-300">
                <strong className="text-slate-400">Top Cast:</strong> {(spotleMovie.cast || []).slice(0, 4).join(', ')}
              </p>
              {spotleMovie.tagline && (
                <p className="text-[11px] text-slate-400 italic truncate">
                  &ldquo;{spotleMovie.tagline}&rdquo;
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-violet-500/35 bg-cinema-card p-5 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-cinema-border/60 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/15 border border-violet-500/40 text-violet-300">
                <Camera className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-white">3. Frame Sleuth (6 Camera Steps)</h3>
                <span className="text-[11px] text-slate-400 font-mono">{selectedDate}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('framesleuth', frameSleuthMovie.title)}
              className="flex items-center gap-1 rounded-lg border border-cinema-border bg-cinema-surface px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:border-gold/50 hover:text-gold transition"
            >
              {copiedKey === 'framesleuth' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
              <span>{copiedKey === 'framesleuth' ? 'Copied' : 'Copy Answer'}</span>
            </button>
          </div>

          <div className="flex items-start gap-3.5">
            <img
              src={getTmdbImageUrl(frameSleuthMovie.posterPath)}
              alt={frameSleuthMovie.title}
              className="h-24 w-16 rounded-xl object-cover border border-violet-500/30 shrink-0"
            />
            <div className="min-w-0 flex-1 space-y-1 text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="rounded bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 text-[10px] font-black text-emerald-300 uppercase">
                  Answer
                </span>
                <h4 className="text-base font-black text-white">
                  {frameSleuthMovie.title} ({frameSleuthMovie.year})
                </h4>
              </div>
              <p className="text-slate-300">
                Dir. <strong className="text-white">{frameSleuthMovie.director}</strong> &bull; {frameSleuthMovie.runtime}m &bull; ★ {frameSleuthMovie.rating}
              </p>
              <p className="text-[11px] text-slate-400">
                {(frameSleuthMovie.genres || []).join(' • ')}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
            {(frameSleuthMovie.framePlan || frameSleuthMovie.frames || []).slice(0, 6).map((step, idx) => (
              <div key={idx} className="relative aspect-video rounded-lg overflow-hidden border border-cinema-border bg-black">
                <img
                  src={getFrameImageUrl(step, 'w300')}
                  alt={`Frame ${idx + 1}`}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
                <span className="absolute bottom-0.5 left-0.5 rounded bg-black/80 px-1 py-0.2 text-[9px] font-mono font-bold text-gold">
                  F{idx + 1} {step?.zoom ? `${step.zoom}×` : ''}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-amber-500/35 bg-cinema-card p-5 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-cinema-border/60 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 border border-amber-500/40 text-gold">
                <Clock className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-white">4. Timecode (Screenplay Timeline)</h3>
                <span className="text-[11px] text-slate-400 font-mono">{selectedDate}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('timecode', timecodeMovie.title)}
              className="flex items-center gap-1 rounded-lg border border-cinema-border bg-cinema-surface px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:border-gold/50 hover:text-gold transition"
            >
              {copiedKey === 'timecode' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
              <span>{copiedKey === 'timecode' ? 'Copied' : 'Copy Answer'}</span>
            </button>
          </div>

          <div className="flex items-start gap-3.5">
            <img
              src={getTmdbImageUrl(timecodeMovie.posterPath)}
              alt={timecodeMovie.title}
              className="h-28 w-20 rounded-xl object-cover border border-gold/30 shrink-0"
            />
            <div className="min-w-0 flex-1 space-y-1.5 text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="rounded bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 text-[10px] font-black text-emerald-300 uppercase">
                  Answer
                </span>
                <h4 className="text-base font-black text-white">
                  {timecodeMovie.title} ({timecodeMovie.year})
                </h4>
              </div>
              <p className="text-slate-300">
                Dir. <strong className="text-white">{timecodeMovie.director}</strong> &bull; ★ {timecodeMovie.rating}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <span className="rounded-lg bg-[#0b0e17] border border-cinema-border px-2.5 py-1 font-mono text-[11px] text-gold font-bold">
                  Max Timecode: {formatHms(timecodeMovie.playableSeconds || timecodeMovie.runtime * 60)}
                </span>
                <span className="rounded-lg bg-[#0b0e17] border border-cinema-border px-2.5 py-1 font-mono text-[11px] text-slate-300">
                  {timecodeMovie.characterCount || 0} Speakers
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                {(timecodeMovie.genres || []).join(' • ')} &bull; Script: <span className="font-mono">{timecodeMovie.scriptKey}</span>
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-pink-500/35 bg-cinema-card p-5 shadow-xl space-y-4 xl:col-span-2">
          <div className="flex items-center justify-between border-b border-cinema-border/60 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-pink-500/15 border border-pink-500/40 text-pink-300">
                <Smile className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-white">5. CineMoji (7 Story Emojis &amp; Scene Breakdown)</h3>
                <span className="text-[11px] text-slate-400 font-mono">{selectedDate}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('cinemoji', cinemojiMovie.title)}
              className="flex items-center gap-1 rounded-lg border border-cinema-border bg-cinema-surface px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:border-gold/50 hover:text-gold transition"
            >
              {copiedKey === 'cinemoji' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
              <span>{copiedKey === 'cinemoji' ? 'Copied' : 'Copy Answer'}</span>
            </button>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-start gap-4">
            <div className="flex items-start gap-3.5 lg:w-80 shrink-0">
              <img
                src={getTmdbImageUrl(cinemojiMovie.posterPath)}
                alt={cinemojiMovie.title}
                className="h-28 w-20 rounded-xl object-cover border border-pink-500/30 shrink-0"
              />
              <div className="min-w-0 flex-1 space-y-1.5 text-xs">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="rounded bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 text-[10px] font-black text-emerald-300 uppercase">
                    Answer
                  </span>
                  <h4 className="text-base font-black text-white">
                    {cinemojiMovie.title} ({cinemojiMovie.year})
                  </h4>
                </div>
                <p className="text-slate-300">
                  Dir. <strong className="text-white">{cinemojiMovie.director}</strong> &bull; ★ {cinemojiMovie.rating}
                </p>
                <div className="flex flex-wrap gap-1">
                  {(cinemojiMovie.genres || []).map((g) => (
                    <span key={g} className="rounded-md bg-cinema-surface border border-cinema-border/70 px-2 py-0.5 text-[10px] font-bold text-pink-200">
                      {g}
                    </span>
                  ))}
                </div>
                <p className="text-[11px] text-slate-400">
                  <strong className="text-slate-300">Opening Pair:</strong>{' '}
                  {(cinemojiMovie.clues || []).slice(0, 2).map((c) => c.emoji).join(' ')}
                </p>
              </div>
            </div>

            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-2">
              {(cinemojiMovie.clues || []).map((clue, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-cinema-border/80 bg-[#0b0e17] p-2.5 flex flex-col justify-between gap-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-extrabold text-pink-300">
                      #{idx + 1} {idx < 2 ? '(Start)' : `(Att ${idx})`}
                    </span>
                    <span className="text-xl leading-none">{clue.emoji}</span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-snug">
                    {clue.meaning}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-emerald-500/35 bg-cinema-card p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-cinema-border/60 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300">
              <TrendingUp className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-white">6. Box Office Clash (All 5 Daily Rounds &amp; Winning Choices)</h3>
              <span className="text-[11px] text-slate-400 font-mono">{selectedDate}</span>
            </div>
          </div>
          <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-300">
            5 Rounds
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {boxOfficeRounds.map((item) => {
            const isHigher = item.movieB.revenue >= item.movieA.revenue;
            return (
              <div
                key={item.round}
                className="rounded-xl border border-cinema-border/80 bg-[#0b0e17] p-3.5 flex flex-col justify-between space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-extrabold uppercase text-slate-400">
                      Round {item.round}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black uppercase border ${
                        isHigher
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                          : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                      }`}
                    >
                      {isHigher ? <ArrowUpCircle className="h-3 w-3" /> : <ArrowDownCircle className="h-3 w-3" />}
                      <span>{isHigher ? 'HIGHER' : 'LOWER'}</span>
                    </span>
                  </div>

                  <div className="rounded-lg bg-cinema-surface/60 p-2 border border-cinema-border/50">
                    <span className="text-[9px] font-bold uppercase text-slate-400 block">Benchmark (A)</span>
                    <span className="text-xs font-bold text-white block truncate" title={item.movieA.title}>
                      {item.movieA.title} ({item.movieA.year})
                    </span>
                    <span className="font-mono text-[11px] font-bold text-gold" title={formatFullRevenue(item.movieA.revenue)}>
                      {formatShortRevenue(item.movieA.revenue)}
                    </span>
                  </div>

                  <div className="rounded-lg bg-cinema-surface/60 p-2 border border-cinema-border/50">
                    <span className="text-[9px] font-bold uppercase text-slate-400 block">Contender (B)</span>
                    <span className="text-xs font-bold text-white block truncate" title={item.movieB.title}>
                      {item.movieB.title} ({item.movieB.year})
                    </span>
                    <span
                      className={`font-mono text-[11px] font-bold ${isHigher ? 'text-emerald-400' : 'text-rose-400'}`}
                      title={formatFullRevenue(item.movieB.revenue)}
                    >
                      {formatShortRevenue(item.movieB.revenue)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {[
            { num: 7, title: '7. Top 10: IMDb Rating', data: top10Rating, isRating: true, border: 'border-amber-500/35', badge: 'text-amber-300 border-amber-500/40 bg-amber-500/15' },
            { num: 8, title: '8. Top 10: Release Year', data: top10Year, isRating: false, border: 'border-sky-500/35', badge: 'text-sky-300 border-sky-500/40 bg-sky-500/15' }
          ].map((block) => (
            <div key={block.num} className={`rounded-2xl border ${block.border} bg-cinema-card p-5 shadow-xl space-y-4`}>
              <div className="flex items-center justify-between border-b border-cinema-border/60 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className={`flex h-9 w-9 items-center justify-center rounded-xl border ${block.badge}`}>
                    {block.isRating ? <Star className="h-4 w-4" /> : <Calendar className="h-4 w-4" />}
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-white">{block.title}</h3>
                    <span className="text-[11px] text-slate-400 font-mono">{selectedDate} &bull; {block.data.theme}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(`top10_${block.num}`, block.data.correctOrder.map((m, i) => `#${i + 1} ${m.title} (${block.isRating ? m.rating : m.year})`).join('\n'))}
                  className="flex items-center gap-1 rounded-lg border border-cinema-border bg-cinema-surface px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:border-gold/50 hover:text-gold transition"
                >
                  {copiedKey === `top10_${block.num}` ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  <span>{copiedKey === `top10_${block.num}` ? 'Copied' : 'Copy Top 10'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {block.data.correctOrder.map((m, idx) => (
                  <div key={m.id} className="flex items-center justify-between gap-2 rounded-lg border border-cinema-border/70 bg-[#0b0e17] px-2.5 py-1.5 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[10px] font-black text-gold w-5 shrink-0">#{idx + 1}</span>
                      <span className="font-bold text-white truncate">{m.title}</span>
                    </div>
                    <span className="font-mono text-[11px] font-extrabold text-emerald-300 shrink-0">
                      {block.isRating ? `★ ${m.rating.toFixed(1)}` : m.year}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-indigo-500/35 bg-cinema-card p-5 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-cinema-border/60 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-500/40 bg-indigo-500/15 text-indigo-300">
                <Grid3X3 className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-white">9. CineGrid (3×3 Matrix &amp; Sample Valid Films)</h3>
                <span className="text-[11px] text-slate-400 font-mono">{selectedDate}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-[120px,1fr,1fr,1fr] gap-2 text-xs">
            <div className="rounded-lg bg-[#0b0e17] p-2 text-center font-bold text-slate-400">Row × Col</div>
            {cinegridPuzzle.cols.map((c) => (
              <div key={c.id} className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 p-2 text-center font-bold text-white">
                {c.label}
              </div>
            ))}
            {cinegridPuzzle.rows.map((r, rIdx) => (
              <React.Fragment key={r.id}>
                <div className="rounded-lg border border-gold/30 bg-gold/10 p-2 flex items-center justify-center text-center font-bold text-gold">
                  {r.label}
                </div>
                {cinegridPuzzle.cols.map((c, cIdx) => {
                  const cell = cinegridPuzzle.cells[rIdx * 3 + cIdx];
                  return (
                    <div key={`${r.id}_${c.id}`} className="rounded-lg border border-cinema-border/70 bg-[#0b0e17] p-2 space-y-1">
                      <span className="text-[10px] font-mono font-bold text-emerald-300 block">{cell?.matchCount || 0} valid</span>
                      <span className="text-[11px] text-slate-200 block leading-snug">
                        {(cell?.sampleAnswers || []).join(', ')}
                      </span>
                    </div>
                  );
                })}
              </React.Fragment>
            ))}
          </div>
        </div>

      <div className="rounded-2xl border border-purple-500/30 bg-cinema-card p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-purple-500/20 border border-purple-500/40 text-purple-300">
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-white">10. Reel Connections (4×4 Hidden Groups)</h3>
              <span className="text-[11px] text-slate-400">Yellow (Easy) → Green (Medium) → Blue (Hard) → Purple (Tricky)</span>
            </div>
          </div>
          <button
            onClick={() =>
              handleCopy(
                'connections',
                connectionsPuzzle.groups.map((g) => `${g.difficulty.toUpperCase()}: ${g.category} [${g.items.join(', ')}]`).join('\n')
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-cinema-border bg-cinema-surface px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:border-purple-400"
          >
            {copiedKey === 'connections' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedKey === 'connections' ? 'Copied' : 'Copy Groups'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {connectionsPuzzle.groups.map((grp) => {
            const diffStyle =
              grp.difficulty === 'yellow'
                ? 'border-amber-400/40 bg-amber-500/10 text-amber-200'
                : grp.difficulty === 'green'
                  ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
                  : grp.difficulty === 'blue'
                    ? 'border-sky-400/40 bg-sky-500/10 text-sky-200'
                    : 'border-purple-400/40 bg-purple-500/10 text-purple-200';
            return (
              <div key={grp.difficulty} className={`rounded-xl border p-3 ${diffStyle}`}>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs font-extrabold uppercase tracking-wide">{grp.category}</span>
                  <span className="text-[10px] font-mono uppercase opacity-80">{grp.difficulty}</span>
                </div>
                <p className="text-xs font-semibold text-white">
                  {grp.items.join(' • ')}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-rose-500/30 bg-cinema-card p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300">
              <UserX className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-white">11. Who Is Imposter? ({impostorPuzzle.title} • {impostorPuzzle.year})</h3>
              <span className="text-[11px] text-slate-400">
                {impostorPuzzle.realCount} Real Cast &amp; Cameos • {impostorPuzzle.imposterCount} {impostorPuzzle.imposterCount === 1 ? 'Imposter' : 'Imposters'}
              </span>
            </div>
          </div>
          <button
            onClick={() =>
              handleCopy(
                'impostor',
                `${impostorPuzzle.title} (${impostorPuzzle.year})\nREAL: ${impostorPuzzle.actors.filter((a) => a.inMovie).map((a) => a.name).join(', ')}\nIMPOSTERS: ${impostorPuzzle.actors.filter((a) => !a.inMovie).map((a) => a.name).join(', ') || 'None'}`
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-cinema-border bg-cinema-surface px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:border-rose-400"
          >
            {copiedKey === 'impostor' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedKey === 'impostor' ? 'Copied' : 'Copy Cast'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {impostorPuzzle.actors.map((actor) => (
            <div
              key={actor.name}
              className={`rounded-xl border p-2.5 text-xs ${
                actor.inMovie
                  ? 'border-emerald-500/35 bg-emerald-500/10'
                  : 'border-rose-500/35 bg-rose-500/10'
              }`}
            >
              <p className="font-bold text-white truncate">{actor.name}</p>
              <p className={`text-[10px] font-extrabold uppercase mt-0.5 ${actor.inMovie ? 'text-emerald-300' : 'text-rose-300'}`}>
                {actor.inMovie ? `${actor.roleType} • ${actor.role}` : 'IMPOSTER'}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-cinema-border/80 bg-cinema-card overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-cinema-border/70 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-gold" />
            <h3 className="text-sm font-extrabold text-white">
              Multi-Day Schedule Overview (Click Any Row to Inspect Full Details)
            </h3>
          </div>
          <span className="text-[11px] text-slate-400 font-mono">15-Day Window</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0b0e17] border-b border-cinema-border/80 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Spotle</th>
                <th className="py-3 px-4">Frame Sleuth</th>
                <th className="py-3 px-4">Timecode</th>
                <th className="py-3 px-4">CineMoji</th>
                <th className="py-3 px-4">IMDb Top 10</th>
                <th className="py-3 px-4">Year Top 10</th>
                <th className="py-3 px-4">CineGrid</th>
                <th className="py-3 px-4">Connections</th>
                <th className="py-3 px-4">Who Is Imposter?</th>
                <th className="py-3 px-4">Box Office (R1–R5)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cinema-border/40 text-slate-300">
              {scheduleRows.map((row) => (
                <tr
                  key={row.dateStr}
                  onClick={() => setSelectedDate(row.dateStr)}
                  className={`cursor-pointer transition ${
                    row.isActive
                      ? 'bg-gold/15 text-white'
                      : 'hover:bg-cinema-surface/60'
                  }`}
                >
                  <td className="py-3 px-4 font-mono font-bold whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <span className={row.isActive ? 'text-gold' : 'text-white'}>{row.dateStr}</span>
                      {row.isToday && (
                        <span className="rounded-full bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.2 text-[9px] font-black text-emerald-300">
                          TODAY
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-semibold text-white">{row.spotleTitle}</td>
                  <td className="py-3 px-4 font-semibold text-slate-200">{row.frameTitle}</td>
                  <td className="py-3 px-4 font-semibold text-slate-200">{row.timecodeTitle}</td>
                  <td className="py-3 px-4 font-semibold text-pink-200">{row.cinemojiTitle}</td>
                  <td className="py-3 px-4 font-semibold text-amber-200">{row.top10RatingTitle}</td>
                  <td className="py-3 px-4 font-semibold text-sky-200">{row.top10YearTitle}</td>
                  <td className="py-3 px-4 font-semibold text-indigo-200">{row.cinegridSummary}</td>
                  <td className="py-3 px-4 font-semibold text-purple-200 max-w-[260px] truncate" title={row.connectionsSummary}>
                    {row.connectionsSummary}
                  </td>
                  <td className="py-3 px-4 font-semibold text-rose-200 whitespace-nowrap">
                    {row.impostorSummary}
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] font-bold text-emerald-300 whitespace-nowrap">
                    {row.boPattern}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
