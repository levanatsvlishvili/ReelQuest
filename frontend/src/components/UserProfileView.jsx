import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ArrowLeft,
  Crown,
  Flame,
  Trophy,
  Footprints,
  Sparkles,
  Check,
  Clock,
  Lock,
  History,
  Film,
  Swords,
  Target,
  Zap,
  Award,
  ArrowRight,
  User,
  Calendar,
  Camera,
  TrendingUp,
  Smile,
  Star,
  Grid3X3,
  Layers,
  UserX,
  Shield,
  ShieldCheck,
  Save,
  CheckCircle2,
  Edit3,
  CreditCard,
  AlertTriangle,
  Upload,
  Trash2,
  Receipt,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { calculateGameStreak, fetchUserProfile } from '../api/auth';
import { getTmdbImageUrl } from '../api/client';
import { getDetailedMatchHistory, fetchAndMergeUserHistory } from '../api/matchHistory';
import {
  evaluateAchievements,
  ACHIEVEMENT_TIERS,
  GAME_MODE_FILTERS
} from '../utils/achievements';
import {
  CINEMA_AVATARS,
  getAvatarById,
  calculateCinemaLevel
} from '../utils/cinemaLevels';
import { getCountryByCode } from '../utils/countries';
import { CountrySelect } from './CountrySelect';
import {
  getSubscription,
  getDefaultCard,
  addPaymentMethod,
  setDefaultPaymentMethod,
  removePaymentMethod,
  processSubscriptionCharge,
  setAutoRenew
} from '../utils/billingService';
import { processAvatarImage } from '../utils/imageUpload';
import { CinemaActivityHeatmap } from './CinemaActivityHeatmap';

const ICON_COMPONENTS = {
  Footprints,
  Target,
  Crown,
  Clock,
  Film,
  History,
  Sparkles,
  Trophy,
  Swords,
  Zap,
  Flame,
  Award,
  Camera,
  TrendingUp,
  Smile,
  Star,
  Grid3X3,
  Layers,
  UserX,
  ShieldCheck
};

export function UserProfileView({ onBack, targetUser = null, onOpenPro, initialTabRequest = null }) {
  const { user: currentUser, stats: currentStats, updateUserProfile, setProStatus } = useAuth();

  const isOwnProfile = !targetUser || (currentUser && targetUser.id === currentUser.id);
  const [remoteProfile, setRemoteProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setRemoteProfile(null);
    if (isOwnProfile || !targetUser?.id || String(targetUser.id).startsWith('guest')) {
      setProfileLoading(false);
      return;
    }
    setProfileLoading(true);
    fetchUserProfile(targetUser.id)
      .then((profile) => {
        if (!cancelled && profile) {
          setRemoteProfile(profile);
        }
      })
      .finally(() => {
        if (!cancelled) setProfileLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOwnProfile, targetUser?.id]);

  const profileUser = useMemo(() => {
    if (isOwnProfile) {
      return currentUser || { username: 'Guest Cinephile', id: 'guest', isPro: false };
    }
    const cleanRemote = {};
    if (remoteProfile && typeof remoteProfile === 'object') {
      for (const [k, v] of Object.entries(remoteProfile)) {
        if (v !== undefined && v !== null && v !== '') {
          cleanRemote[k] = v;
        }
      }
    }
    return {
      ...targetUser,
      ...cleanRemote,
      id: targetUser?.id || cleanRemote.id || cleanRemote.userId,
      username: cleanRemote.username || targetUser?.username || 'Cinephile',
      isPro: Boolean(remoteProfile?.tier === 'PRO' || remoteProfile?.isPro || targetUser?.isPro)
    };
  }, [isOwnProfile, currentUser, targetUser, remoteProfile]);

  const resolveRequestedTab = (tabName) => {
    if (!tabName) return 'overview';
    if (!isOwnProfile && (tabName === 'billing' || tabName === 'edit')) return 'overview';
    return tabName;
  };

  const [activeTab, setActiveTab] = useState(() => resolveRequestedTab(initialTabRequest?.tab));
  const [trophyFilter, setTrophyFilter] = useState('all');
  const [historyFilter, setHistoryFilter] = useState('all');
  const [visibleMatchCount, setVisibleMatchCount] = useState(10);
  const [matchHistory, setMatchHistory] = useState(() =>
    isOwnProfile ? getDetailedMatchHistory(profileUser?.id) : []
  );
  const [historyLoading, setHistoryLoading] = useState(false);

  const [editAvatarId, setEditAvatarId] = useState(profileUser?.avatarId || 'avatar-director');
  const [customAvatarUrl, setCustomAvatarUrl] = useState(profileUser?.customAvatarUrl || null);
  const [uploadError, setUploadError] = useState(null);
  const fileInputRef = useRef(null);

  const [editFirstName, setEditFirstName] = useState(profileUser?.firstName || '');
  const [editLastName, setEditLastName] = useState(profileUser?.lastName || '');
  const [editUsername, setEditUsername] = useState(profileUser?.username || '');
  const [editCountryCode, setEditCountryCode] = useState(profileUser?.countryCode || 'GE');
  const [editBio, setEditBio] = useState(profileUser?.bio || '');
  const [editFavoriteDirector, setEditFavoriteDirector] = useState(profileUser?.favoriteDirector || '');
  const [editFavoriteMovie, setEditFavoriteMovie] = useState(profileUser?.favoriteMovie || '');
  const [editFavoriteGenre, setEditFavoriteGenre] = useState(profileUser?.favoriteGenre || 'Sci-Fi');
  const [saveSuccess, setSaveSuccess] = useState(false);

  const [subscription, setSubscription] = useState(() =>
    isOwnProfile ? getSubscription(profileUser?.id, profileUser?.email, profileUser?.isPro) : null
  );
  const [billingNotice, setBillingNotice] = useState(null);
  const [showCardModal, setShowCardModal] = useState(false);
  const [makeDefaultCheck, setMakeDefaultCheck] = useState(true);
  const [cardHolder, setCardHolder] = useState(profileUser?.username || 'Cinephile');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExp, setCardExp] = useState('');
  const [cardCvc, setCardCvc] = useState('');

  useEffect(() => {
    if (!initialTabRequest?.tab) return;
    setActiveTab(resolveRequestedTab(initialTabRequest.tab));
  }, [initialTabRequest?.tab, initialTabRequest?.seq, isOwnProfile]);

  useEffect(() => {
    setVisibleMatchCount(10);
  }, [historyFilter, profileUser?.id]);

  useEffect(() => {
    if (profileUser) {
      setEditAvatarId(profileUser.avatarId || 'avatar-director');
      setCustomAvatarUrl(profileUser.customAvatarUrl || null);
      setEditFirstName(profileUser.firstName || '');
      setEditLastName(profileUser.lastName || '');
      setEditUsername(profileUser.username || '');
      setEditCountryCode(profileUser.countryCode || 'GE');
      setEditBio(profileUser.bio || '');
      setEditFavoriteDirector(profileUser.favoriteDirector || '');
      setEditFavoriteMovie(profileUser.favoriteMovie || '');
      setEditFavoriteGenre(profileUser.favoriteGenre || 'Sci-Fi');
      setCardHolder(profileUser.username || 'Cinephile');

      if (isOwnProfile) {
        const sub = getSubscription(profileUser.id, profileUser.email, profileUser.isPro);
        setSubscription(sub);
      } else {
        setSubscription(null);
      }
    }
  }, [profileUser, isOwnProfile]);

  useEffect(() => {
    const userId = profileUser?.id || 'guest';
    const localMatches = isOwnProfile ? getDetailedMatchHistory(userId) : [];
    setMatchHistory(localMatches);

    if (profileUser?.id && !String(profileUser.id).startsWith('guest')) {
      let cancelled = false;
      setHistoryLoading(true);
      fetchAndMergeUserHistory(profileUser.id, isOwnProfile)
        .then(merged => {
          if (!cancelled && Array.isArray(merged)) {
            setMatchHistory(merged);
          }
        })
        .finally(() => {
          if (!cancelled) setHistoryLoading(false);
        });
      return () => {
        cancelled = true;
      };
    }
  }, [profileUser?.id, isOwnProfile]);

  const activeStats = useMemo(() => {
    if (isOwnProfile) return currentStats || {};
    const wonFromHistory = matchHistory.filter(m => m.won).length;
    const playedFromHistory = matchHistory.length;
    const streak = remoteProfile?.streak ?? targetUser?.streak ?? 0;
    const longestStreak = Math.max(remoteProfile?.longestStreak ?? 0, streak, targetUser?.longestStreak ?? 0);
    return {
      streak,
      longestStreak,
      gamesPlayed: Math.max(remoteProfile?.gamesPlayed ?? 0, playedFromHistory, wonFromHistory),
      gamesWon: Math.max(remoteProfile?.gamesWon ?? 0, wonFromHistory),
      duelsWon: remoteProfile?.duelsWon ?? 0,
      totalScore: Math.max(remoteProfile?.totalScore ?? 0, targetUser?.score ?? 0),
      bestHops: remoteProfile?.bestHops ?? 0,
      isPro: Boolean(profileUser?.isPro)
    };
  }, [isOwnProfile, currentStats, targetUser, remoteProfile, matchHistory, profileUser?.isPro]);

  const perGameStreaks = useMemo(() => {
    if (!profileUser?.id || String(profileUser.id).startsWith('guest')) {
      return [];
    }
    const todayStr = new Date().toISOString().slice(0, 10);
    const historyArg = isOwnProfile ? null : matchHistory;
    return [
      { id: 'six-degrees', label: 'Beat Otara', streak: calculateGameStreak('six-degrees', profileUser.id, todayStr, historyArg), accent: 'text-gold border-gold/30 bg-gold/10' },
      { id: 'frame-sleuth', label: 'Frame Sleuth', streak: calculateGameStreak('frame-sleuth', profileUser.id, todayStr, historyArg), accent: 'text-violet-300 border-violet-500/30 bg-violet-500/10' },
      { id: 'timecode', label: 'Timecode', streak: calculateGameStreak('timecode', profileUser.id, todayStr, historyArg), accent: 'text-amber-300 border-amber-500/30 bg-amber-500/10' },
      { id: 'cinemoji', label: 'CineMoji', streak: calculateGameStreak('cinemoji', profileUser.id, todayStr, historyArg), accent: 'text-pink-300 border-pink-500/30 bg-pink-500/10' },
      { id: 'top10-rating', label: 'IMDb Top 10', streak: calculateGameStreak('top10-rating', profileUser.id, todayStr, historyArg), accent: 'text-amber-300 border-amber-500/30 bg-amber-500/10' },
      { id: 'top10-year', label: 'Year Top 10', streak: calculateGameStreak('top10-year', profileUser.id, todayStr, historyArg), accent: 'text-sky-300 border-sky-500/30 bg-sky-500/10' },
      { id: 'cinegrid', label: 'CineGrid', streak: calculateGameStreak('cinegrid', profileUser.id, todayStr, historyArg), accent: 'text-indigo-300 border-indigo-500/30 bg-indigo-500/10' },
      { id: 'connections', label: 'Connections', streak: calculateGameStreak('connections', profileUser.id, todayStr, historyArg), accent: 'text-purple-300 border-purple-500/30 bg-purple-500/10' },
      { id: 'impostor', label: 'Imposter', streak: calculateGameStreak('impostor', profileUser.id, todayStr, historyArg), accent: 'text-rose-300 border-rose-500/30 bg-rose-500/10' },
      { id: 'spotle', label: 'Spotle', streak: calculateGameStreak('spotle', profileUser.id, todayStr, historyArg), accent: 'text-cyan-300 border-cyan-500/30 bg-cyan-500/10' },
      { id: 'box-office', label: 'Box Office', streak: calculateGameStreak('box-office', profileUser.id, todayStr, historyArg), accent: 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10' }
    ];
  }, [isOwnProfile, profileUser?.id, matchHistory]);

  const bestDisplayStreak = useMemo(() => {
    const maxModeStreak = perGameStreaks.reduce((max, s) => Math.max(max, s.streak || 0), 0);
    return Math.max(activeStats?.streak || 0, maxModeStreak);
  }, [activeStats?.streak, perGameStreaks]);

  const levelInfo = useMemo(() => {
    return calculateCinemaLevel({ ...activeStats, isPro: Boolean(profileUser?.isPro) }, matchHistory);
  }, [activeStats, matchHistory, profileUser?.isPro]);

  const trophyData = useMemo(() => {
    return evaluateAchievements(profileUser?.id, profileUser, activeStats, matchHistory, isOwnProfile);
  }, [profileUser, activeStats, matchHistory, isOwnProfile]);

  const avatar = getAvatarById(isOwnProfile ? (profileUser?.avatarId || editAvatarId) : profileUser?.avatarId);
  const activeCountry = getCountryByCode(profileUser?.countryCode || editCountryCode);

  const filteredAchievements = useMemo(() => {
    return trophyData.achievements
      .filter(ach => {
        if (trophyFilter === 'all') return true;
        return ach.gameMode === trophyFilter;
      })
      .sort((a, b) => {
        if (a.isComingSoon !== b.isComingSoon) return a.isComingSoon ? 1 : -1;
        if (a.isUnlocked !== b.isUnlocked) return a.isUnlocked ? -1 : 1;
        const pctA = a.maxProgress > 0 ? (a.progress || 0) / a.maxProgress : 0;
        const pctB = b.maxProgress > 0 ? (b.progress || 0) / b.maxProgress : 0;
        return pctB - pctA;
      });
  }, [trophyData.achievements, trophyFilter]);

  const filteredMatches = useMemo(() => {
    return matchHistory.filter(m => {
      if (historyFilter === 'all') return true;
      if (historyFilter === 'daily') return m.gameMode === 'six-degrees' && m.subMode === 'daily';
      if (historyFilter === 'spotle') return m.gameMode === 'spotle';
      if (historyFilter === 'frame-sleuth') return m.gameMode === 'frame-sleuth';
      if (historyFilter === 'timecode') return m.gameMode === 'timecode';
      if (historyFilter === 'cinemoji') return m.gameMode === 'cinemoji';
      if (historyFilter === 'top10-rating') return m.gameMode === 'top10-rating';
      if (historyFilter === 'top10-year') return m.gameMode === 'top10-year';
      if (historyFilter === 'cinegrid') return m.gameMode === 'cinegrid';
      if (historyFilter === 'connections') return m.gameMode === 'connections';
      if (historyFilter === 'impostor') return m.gameMode === 'impostor';
      if (historyFilter === 'box-office') return m.gameMode === 'box-office';
      if (historyFilter === 'archive') return m.subMode === 'archive' || m.subMode === 'custom';
      if (historyFilter === 'duels') return m.gameMode === 'duels';
      return m.gameMode === historyFilter;
    });
  }, [matchHistory, historyFilter]);

  const visibleMatches = useMemo(() => {
    return filteredMatches.slice(0, visibleMatchCount);
  }, [filteredMatches, visibleMatchCount]);

  const unlockedShowcase = trophyData.achievements.filter(a => a.isUnlocked && !a.isComingSoon).slice(0, 3);
  const winRate = activeStats?.gamesPlayed > 0 ? Math.round((activeStats.gamesWon / activeStats.gamesPlayed) * 100) : 0;

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    try {
      const processed = await processAvatarImage(file);
      setCustomAvatarUrl(processed.dataUrl);
      if (updateUserProfile) {
        updateUserProfile({ customAvatarUrl: processed.dataUrl });
      }
    } catch (err) {
      setUploadError(err.message || 'Failed to upload avatar image.');
    }
  };

  const handleRemoveCustomAvatar = () => {
    setCustomAvatarUrl(null);
    if (updateUserProfile) {
      updateUserProfile({ customAvatarUrl: null });
    }
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    if (!updateUserProfile) return;

    const selectedCountry = getCountryByCode(editCountryCode);

    updateUserProfile({
      avatarId: editAvatarId,
      customAvatarUrl,
      firstName: editFirstName.trim(),
      lastName: editLastName.trim(),
      countryCode: selectedCountry.code,
      nationality: selectedCountry.name,
      countryFlag: selectedCountry.flag,
      username: editUsername.trim() || profileUser.username,
      bio: editBio.trim(),
      favoriteDirector: editFavoriteDirector.trim(),
      favoriteMovie: editFavoriteMovie.trim(),
      favoriteGenre: editFavoriteGenre.trim()
    });

    setSaveSuccess(true);
    setTimeout(() => {
      setSaveSuccess(false);
      setActiveTab('overview');
    }, 1000);
  };

  const handleUpdateCardSubmit = (e) => {
    e.preventDefault();
    const cleanNumber = cardNumber.replace(/\D/g, '');
    const last4 = cleanNumber.slice(-4) || '4242';
    const brand = cardNumber.startsWith('3') ? 'Amex' : cardNumber.startsWith('5') ? 'Mastercard' : 'Visa';
    const [expMonth, expYear] = cardExp.split('/').map(s => s.trim());

    const { updatedSubscription } = addPaymentMethod(profileUser.id, profileUser.email, {
      cardholderName: cardHolder,
      brand,
      last4,
      number: cleanNumber,
      expMonth: parseInt(expMonth, 10) || 12,
      expYear: parseInt(expYear, 10) || 2028
    }, makeDefaultCheck);

    setSubscription(updatedSubscription);
    setShowCardModal(false);
    setCardNumber('');
    setCardExp('');
    setCardCvc('');
    setBillingNotice({
      type: 'success',
      text: `Saved card ${brand} ending in ${last4} ${makeDefaultCheck ? 'as your default charge card' : ''}!`
    });
    setTimeout(() => setBillingNotice(null), 4000);
  };

  const handleSetDefaultCard = (cardId) => {
    const updated = setDefaultPaymentMethod(profileUser.id, cardId);
    setSubscription(updated);
    setBillingNotice({ type: 'success', text: 'Default payment card updated.' });
    setTimeout(() => setBillingNotice(null), 3500);
  };

  const handleRemoveCard = (cardId) => {
    if (!window.confirm('Are you sure you want to remove this saved card?')) return;
    const updated = removePaymentMethod(profileUser.id, cardId);
    setSubscription(updated);
    setBillingNotice({ type: 'info', text: 'Card removed from your saved payment methods.' });
    setTimeout(() => setBillingNotice(null), 3500);
  };

  const handleRetryBilling = () => {
    const res = processSubscriptionCharge(profileUser.id, profileUser.email, { isRetry: true });
    setSubscription(res.subscription);
    if (res.success) {
      setProStatus?.(true);
      setBillingNotice({ type: 'success', text: 'Payment successful! Monthly PRO subscription has been restored.' });
    } else {
      setBillingNotice({
        type: 'error',
        text: `Payment attempt failed (${res.subscription.retryCount}/3). ${res.subscription.status === 'SUSPENDED' ? 'Subscription is now SUSPENDED.' : 'Please update your card.'}`
      });
    }
    setTimeout(() => setBillingNotice(null), 4500);
  };

  const handleToggleAutoRenew = () => {
    const nextState = !subscription?.cancelAtPeriodEnd;
    const updated = setAutoRenew(profileUser.id, nextState);
    setSubscription(updated);
    setBillingNotice({
      type: 'info',
      text: nextState
        ? 'Automatic renewal cancelled. Your PRO perks remain active until the end of the billing period.'
        : 'Automatic monthly renewal ($3.00/mo) re-enabled.'
    });
    setTimeout(() => setBillingNotice(null), 4000);
  };

  const formatMatchDate = (isoOrDateStr) => {
    if (!isoOrDateStr) return 'Recent Match';
    try {
      const d = new Date(isoOrDateStr);
      if (isNaN(d.getTime())) return isoOrDateStr;
      return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });
    } catch {
      return isoOrDateStr;
    }
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {!isOwnProfile && (
        <div className="flex items-center justify-between border-b border-cinema-border/70 pb-3">
          <button
            onClick={onBack}
            className="flex items-center gap-2 rounded-xl border border-cinema-border bg-cinema-surface px-3 py-1.5 text-xs font-semibold text-cinema-muted transition hover:border-gold hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Leaderboard</span>
          </button>
          <div className="flex items-center gap-2">
            {(profileLoading || historyLoading) && (
              <span className="rounded-full bg-gold/15 border border-gold/30 px-2.5 py-0.5 text-[11px] font-bold text-gold animate-pulse">
                Loading Profile...
              </span>
            )}
            <span className="rounded-full bg-cyan-500/15 border border-cyan-500/30 px-2.5 py-0.5 text-[11px] font-bold text-cyan-300">
              Viewing Public Cinephile Profile
            </span>
          </div>
        </div>
      )}

      {isOwnProfile && (subscription?.status === 'PAST_DUE' || subscription?.status === 'SUSPENDED') && activeTab !== 'billing' && (
        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border p-4 shadow-lg ${
          subscription.status === 'SUSPENDED'
            ? 'border-red-500/45 bg-red-500/10 text-red-200'
            : 'border-amber-500/45 bg-amber-500/10 text-amber-200'
        }`}>
          <div className="flex items-center gap-2.5 text-xs font-bold">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              {subscription.status === 'SUSPENDED'
                ? 'Your PRO subscription is suspended due to failed billing retries.'
                : `Your monthly PRO payment failed (${subscription.dunningNotice?.attempt || subscription.retryCount || 1}/3). Update your card or retry now.`}
            </span>
          </div>
          <button
            onClick={() => setActiveTab('billing')}
            className="shrink-0 rounded-xl bg-gold px-3.5 py-1.5 text-xs font-black text-cinema-black hover:opacity-90 transition"
          >
            Open PRO & Billing
          </button>
        </div>
      )}

      <div className="rounded-2xl border border-white/[0.08] bg-cinema-surface p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <div className={`relative flex h-16 w-16 sm:h-20 sm:w-20 shrink-0 items-center justify-center rounded-2xl border bg-gradient-to-br overflow-hidden ${
              customAvatarUrl ? 'border-gold/50 bg-black/60' : avatar.bgGradient
            }`}>
              {customAvatarUrl ? (
                <img
                  src={customAvatarUrl}
                  alt={profileUser.username}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-3xl sm:text-4xl select-none">{avatar.emoji}</span>
              )}
              <span className="absolute -bottom-1 rounded-full bg-cinema-black/95 px-2 py-0.5 text-[10px] font-extrabold text-gold border border-gold/30">
                Lv.{levelInfo.level}
              </span>
            </div>

            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-extrabold text-white truncate">
                  {profileUser.username}
                </h2>

                <span className="inline-flex items-center gap-1 rounded-full bg-cinema-card border border-white/[0.08] px-2 py-0.5 text-[11px] font-semibold text-slate-300" title={activeCountry.name}>
                  <span>{activeCountry.flag}</span>
                  <span>{activeCountry.name}</span>
                </span>

                {profileUser.isPro && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-extrabold text-gold">
                    <Crown className="h-3 w-3 fill-gold" />
                    PRO
                  </span>
                )}

                <span className="text-xs font-semibold text-cinema-muted">
                  • {levelInfo.title}
                </span>
              </div>

              {(profileUser.firstName || profileUser.lastName || (isOwnProfile && profileUser.email)) && (
                <p className="text-xs text-slate-300">
                  {`${profileUser.firstName || ''} ${profileUser.lastName || ''}`.trim()}
                  {isOwnProfile && profileUser.email && (
                    <span className={`text-cinema-muted ${profileUser.firstName || profileUser.lastName ? 'ml-2' : ''}`}>
                      {profileUser.firstName || profileUser.lastName ? `• ${profileUser.email}` : profileUser.email}
                    </span>
                  )}
                </p>
              )}

              {profileUser.bio && (
                <p className="text-xs text-slate-300 max-w-xl line-clamp-2">
                  &ldquo;{profileUser.bio}&rdquo;
                </p>
              )}

              {(profileUser.favoriteDirector || profileUser.favoriteMovie || profileUser.favoriteGenre) && (
                <div className="flex items-center gap-2 flex-wrap pt-0.5 text-[11px] text-cinema-muted">
                  {profileUser.favoriteDirector && <span>Dir: <strong className="text-slate-200">{profileUser.favoriteDirector}</strong></span>}
                  {profileUser.favoriteMovie && <span>• Film: <strong className="text-slate-200">{profileUser.favoriteMovie}</strong></span>}
                  {profileUser.favoriteGenre && <span>• {profileUser.favoriteGenre}</span>}
                </div>
              )}
            </div>
          </div>

          {isOwnProfile && (
            <button
              onClick={() => setActiveTab(activeTab === 'edit' ? 'overview' : 'edit')}
              className={`self-start md:self-center shrink-0 flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === 'edit'
                  ? 'border-gold bg-gold text-cinema-black'
                  : 'border-white/10 bg-cinema-card text-slate-200 hover:border-white/25 hover:text-white'
              }`}
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>{activeTab === 'edit' ? 'Back to Profile' : 'Edit Profile'}</span>
            </button>
          )}
        </div>

        <div className="mt-5 pt-4 border-t border-white/[0.06]">
          <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
            <span className="font-semibold text-slate-300">
              Level {levelInfo.level} <span className="text-cinema-muted">• {levelInfo.title}</span>
            </span>
            <span className="text-cinema-muted text-[11px] font-mono">
              {levelInfo.currentLevelProgressXp.toLocaleString()} / {levelInfo.neededForNext.toLocaleString()} XP ({levelInfo.progressPercent}%)
            </span>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-cinema-black/80">
            <div
              className="h-full rounded-full bg-gold transition-all duration-700"
              style={{ width: `${levelInfo.progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      <div className="inline-flex items-center gap-1 rounded-xl border border-white/[0.08] bg-cinema-surface p-1 overflow-x-auto scrollbar-none max-w-full">
        <button
          onClick={() => setActiveTab('overview')}
          className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition ${
            activeTab === 'overview'
              ? 'bg-white/[0.1] text-white'
              : 'text-cinema-muted hover:text-white'
          }`}
        >
          <User className="h-3.5 w-3.5 text-gold" />
          <span>Overview</span>
        </button>

        <button
          onClick={() => setActiveTab('history')}
          className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition ${
            activeTab === 'history'
              ? 'bg-white/[0.1] text-white'
              : 'text-cinema-muted hover:text-white'
          }`}
        >
          <History className="h-3.5 w-3.5 text-gold" />
          <span>History</span>
          {matchHistory.length > 0 && (
            <span className="text-[11px] text-cinema-muted font-mono">({matchHistory.length})</span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('trophies')}
          className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition ${
            activeTab === 'trophies'
              ? 'bg-white/[0.1] text-white'
              : 'text-cinema-muted hover:text-white'
          }`}
        >
          <Trophy className="h-3.5 w-3.5 text-gold" />
          <span>Trophies</span>
          <span className="text-[11px] text-cinema-muted font-mono">
            ({trophyData.unlockedCount}/{trophyData.totalCount})
          </span>
        </button>

        {isOwnProfile && (
          <button
            onClick={() => setActiveTab('billing')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition ${
              activeTab === 'billing'
                ? 'bg-white/[0.1] text-white'
                : 'text-cinema-muted hover:text-white'
            }`}
          >
            <CreditCard className="h-3.5 w-3.5 text-gold" />
            <span>PRO &amp; Billing</span>
            {(subscription?.status === 'PAST_DUE' || subscription?.status === 'SUSPENDED') && (
              <span className={`h-2 w-2 rounded-full ${subscription.status === 'SUSPENDED' ? 'bg-red-400' : 'bg-amber-400'}`} />
            )}
          </button>
        )}
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-white/[0.08] bg-cinema-surface p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl border border-white/[0.06] bg-cinema-black/50 p-3.5">
                <span className="text-[11px] font-semibold text-cinema-muted block">Total XP</span>
                <span className="text-xl font-extrabold text-gold mt-0.5 block tabular-nums">{levelInfo.totalXp.toLocaleString()}</span>
              </div>

              <div className="rounded-xl border border-white/[0.06] bg-cinema-black/50 p-3.5">
                <span className="text-[11px] font-semibold text-cinema-muted block">Games Won</span>
                <span className="text-xl font-extrabold text-white mt-0.5 block tabular-nums">
                  {activeStats?.gamesWon || 0}
                  <span className="text-xs text-cinema-muted font-normal ml-1">/ {activeStats?.gamesPlayed || 0}</span>
                </span>
              </div>

              <div className="rounded-xl border border-white/[0.06] bg-cinema-black/50 p-3.5">
                <span className="text-[11px] font-semibold text-cinema-muted block">Best Streak</span>
                <span className="text-xl font-extrabold text-white mt-0.5 flex items-center gap-1 tabular-nums">
                  <Flame className="h-4 w-4 text-gold fill-gold" />
                  {bestDisplayStreak}d
                  <span className="text-xs text-cinema-muted font-normal ml-1">(Max {activeStats?.longestStreak || bestDisplayStreak}d)</span>
                </span>
              </div>

              <div className="rounded-xl border border-white/[0.06] bg-cinema-black/50 p-3.5">
                <span className="text-[11px] font-semibold text-cinema-muted block">Win Rate</span>
                <span className="text-xl font-extrabold text-emerald-400 mt-0.5 block tabular-nums">{winRate}%</span>
              </div>
            </div>

            {perGameStreaks.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/[0.06] text-xs">
                <span className="text-cinema-muted font-medium mr-1">Mode Streaks:</span>
                {perGameStreaks.map((mode) => (
                  <span
                    key={mode.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-cinema-card px-2.5 py-1 text-xs text-slate-200"
                  >
                    <span>{mode.label}</span>
                    <strong className={mode.streak > 0 ? 'text-gold' : 'text-slate-500'}>{mode.streak}d</strong>
                  </span>
                ))}
              </div>
            )}
          </div>

          <CinemaActivityHeatmap matchHistory={matchHistory} />

          {isOwnProfile && !profileUser.isPro && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl border border-gold/25 bg-gold/[0.06] px-5 py-4">
              <div>
                <h4 className="text-sm font-bold text-white">Upgrade to ReelQuest PRO ($3/mo)</h4>
                <p className="text-xs text-cinema-muted mt-0.5">
                  Unlimited Otara hints, Path Finder sandbox, and Streak Shield protection.
                </p>
              </div>
              <button
                onClick={onOpenPro}
                className="shrink-0 rounded-xl bg-gold px-4 py-2 text-xs font-extrabold text-cinema-black hover:bg-amber-300 transition"
              >
                Unlock PRO
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-cinema-border/80 bg-cinema-card/90 p-5 shadow-xl space-y-4">
              <div className="flex items-center justify-between border-b border-cinema-border/50 pb-3">
                <div className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-gold" />
                  <h3 className="text-sm font-extrabold text-white">Trophy Cabinet Highlights</h3>
                </div>
                <button
                  onClick={() => setActiveTab('trophies')}
                  className="text-xs font-bold text-gold hover:underline flex items-center gap-1"
                >
                  <span>View All ({trophyData.unlockedCount})</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {unlockedShowcase.length > 0 ? (
                <div className="space-y-2.5">
                  {unlockedShowcase.map(ach => {
                    const tier = ACHIEVEMENT_TIERS[ach.tier] || ACHIEVEMENT_TIERS.bronze;
                    const IconComponent = ICON_COMPONENTS[ach.icon] || Trophy;
                    return (
                      <div
                        key={ach.id}
                        className={`flex items-center gap-3 rounded-xl border p-3 bg-gradient-to-br ${tier.bgGradient} ${tier.borderColor} ${tier.glowColor}`}
                      >
                        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black/50 border ${tier.borderColor} ${tier.textColor}`}>
                          <IconComponent className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h5 className="truncate text-xs font-bold text-white">{ach.title}</h5>
                          <p className="text-[11px] text-slate-300 truncate">{ach.description}</p>
                        </div>
                        <span className={`text-[11px] font-extrabold uppercase shrink-0 ${tier.textColor}`}>
                          {tier.points} PTS
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8 text-xs text-cinema-muted">
                  No trophies unlocked yet. Play Beat Otara, Spotle, Frame Sleuth, or Box Office Clash to earn cinema badges!
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-cinema-border/80 bg-cinema-card/90 p-5 shadow-xl space-y-4">
              <div className="flex items-center justify-between border-b border-cinema-border/50 pb-3">
                <div className="flex items-center gap-2">
                  <History className="h-4 w-4 text-gold" />
                  <h3 className="text-sm font-extrabold text-white">Recent Cinema Runs</h3>
                </div>
                <button
                  onClick={() => setActiveTab('history')}
                  className="text-xs font-bold text-gold hover:underline flex items-center gap-1"
                >
                  <span>Full History ({matchHistory.length})</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {matchHistory.length > 0 ? (
                <div className="space-y-2.5">
                  {matchHistory.slice(0, 3).map((m, idx) => {
                    const isWin = m.won;
                    return (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-3 rounded-xl border border-cinema-border bg-cinema-surface/60 p-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                            isWin
                              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                              : 'border-cinema-border bg-cinema-card text-cinema-muted'
                          }`}>
                            {m.gameMode === 'spotle' ? (
                              <Film className="h-4 w-4 text-gold" />
                            ) : m.gameMode === 'frame-sleuth' ? (
                              <Camera className="h-4 w-4 text-violet-400" />
                            ) : m.gameMode === 'timecode' ? (
                              <Clock className="h-4 w-4 text-amber-300" />
                            ) : m.gameMode === 'cinemoji' ? (
                              <Smile className="h-4 w-4 text-pink-300" />
                            ) : m.gameMode === 'top10-rating' ? (
                              <Star className="h-4 w-4 text-amber-300" />
                            ) : m.gameMode === 'top10-year' ? (
                              <Calendar className="h-4 w-4 text-sky-300" />
                            ) : m.gameMode === 'cinegrid' ? (
                              <Grid3X3 className="h-4 w-4 text-indigo-300" />
                            ) : m.gameMode === 'connections' ? (
                              <Layers className="h-4 w-4 text-purple-300" />
                            ) : m.gameMode === 'impostor' ? (
                              <UserX className="h-4 w-4 text-rose-300" />
                            ) : m.gameMode === 'box-office' ? (
                              <TrendingUp className="h-4 w-4 text-emerald-400" />
                            ) : (
                              <Footprints className="h-4 w-4 text-gold" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <h5 className="truncate text-xs font-bold text-white">
                              {m.gameMode === 'spotle'
                                ? (m.targetMovie?.title ? `Spotle: ${m.targetMovie.title}` : `Spotle Daily (${m.hops || 1}/10 guesses)`)
                                : m.gameMode === 'frame-sleuth'
                                ? (m.targetMovie?.title ? `Frame Sleuth: ${m.targetMovie.title}` : `Frame Sleuth Daily (${m.framesUsed || m.hops || 1}/6 frames)`)
                                : m.gameMode === 'timecode'
                                ? (m.targetMovie?.title ? `Timecode: ${m.targetMovie.title}` : `Timecode Daily (${m.hops || 1}/6 probes)`)
                                : m.gameMode === 'cinemoji'
                                ? (m.targetMovie?.title ? `CineMoji: ${m.targetMovie.title}` : `CineMoji Daily (${m.hops || 1}/6 attempts)`)
                                : m.gameMode === 'top10-rating'
                                ? (m.targetMovie?.title ? `IMDb Top 10: ${m.targetMovie.title}` : `IMDb Top 10 (${m.hops || 1}/3 attempts)`)
                                : m.gameMode === 'top10-year'
                                ? (m.targetMovie?.title ? `Year Top 10: ${m.targetMovie.title}` : `Year Top 10 (${m.hops || 1}/3 attempts)`)
                                : m.gameMode === 'cinegrid'
                                ? `CineGrid 3×3 (${m.hops || 9}/11 guesses)`
                                : m.gameMode === 'connections'
                                ? `Reel Connections (${Math.max(0, (m.hops || 1) - 1)}/4 mistakes)`
                                : m.gameMode === 'impostor'
                                ? `Who Is Imposter? (${Math.max(0, 11 - (m.hops || 1))}/10 cast)`
                                : m.gameMode === 'box-office'
                                ? `Box Office Clash (${m.boxOfficeScore ?? m.hops ?? 0}/5)`
                                : (m.startActor?.name && m.targetActor?.name
                                  ? `Beat Otara: ${m.startActor.name} → ${m.targetActor.name}`
                                  : `Beat Otara Daily (${m.hops || 2} hops)`)}
                            </h5>
                            <span className="text-[11px] text-cinema-muted">
                              {formatMatchDate(m.date || m.timestamp)} • {m.durationSeconds || 0}s
                            </span>
                          </div>
                        </div>

                        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold border ${
                          isWin
                            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                            : 'bg-slate-700/40 border-slate-600/40 text-slate-300'
                        }`}>
                          {isWin ? 'VICTORY' : 'PLAYED'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8 text-xs text-cinema-muted">
                  No cinema runs logged yet. Pick any game to start your journey!
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'trophies' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-gold/40 bg-gradient-to-r from-gold/15 via-cinema-surface to-amber-950/20 p-5 shadow-gold-glow">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Trophy className="h-5 w-5 text-gold" />
                  <h4 className="text-base font-extrabold text-white">
                    {trophyData.unlockedCount} of {trophyData.totalCount} Trophies Unlocked
                  </h4>
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  Accumulated Gamer Score: <strong className="text-gold font-mono">{trophyData.totalPoints} Cinema Points</strong>
                </p>
              </div>

              <span className="text-3xl font-black text-gold">{trophyData.completionPercentage}%</span>
            </div>

            <div className="mt-3.5 h-2.5 w-full overflow-hidden rounded-full bg-cinema-black/70 border border-cinema-border/60">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 to-gold transition-all duration-500"
                style={{ width: `${trophyData.completionPercentage}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {GAME_MODE_FILTERS.map(f => (
              <button
                key={f.id}
                onClick={() => setTrophyFilter(f.id)}
                className={`shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                  trophyFilter === f.id
                    ? 'bg-gold text-cinema-black shadow-gold-glow'
                    : 'bg-cinema-surface border border-cinema-border text-cinema-muted hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredAchievements.map(ach => {
              const tier = ACHIEVEMENT_TIERS[ach.tier] || ACHIEVEMENT_TIERS.bronze;
              const IconComponent = ICON_COMPONENTS[ach.icon] || Trophy;
              const isUnlocked = ach.isUnlocked;
              const isComingSoon = ach.isComingSoon;

              return (
                <div
                  key={ach.id}
                  className={`relative flex flex-col justify-between rounded-2xl border p-4 transition-all duration-300 ${
                    isComingSoon
                      ? 'border-indigo-500/30 bg-indigo-950/20 opacity-80'
                      : isUnlocked
                      ? `border-opacity-80 bg-gradient-to-br ${tier.bgGradient} ${tier.borderColor} ${tier.glowColor}`
                      : 'border-cinema-border bg-cinema-surface/40 opacity-75'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
                        isComingSoon
                          ? 'border-indigo-400/30 bg-indigo-900/30 text-indigo-300'
                          : isUnlocked
                          ? `border ${tier.borderColor} bg-black/50 ${tier.textColor} shadow-md`
                          : 'border-cinema-border bg-cinema-black/40 text-cinema-muted'
                      }`}
                    >
                      {isComingSoon ? (
                        <Sparkles className="h-5 w-5 text-indigo-400" />
                      ) : isUnlocked ? (
                        <IconComponent className="h-5 w-5" />
                      ) : (
                        <Lock className="h-4 w-4 text-cinema-muted" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h5 className="text-xs font-bold text-white truncate">{ach.title}</h5>
                        {isComingSoon ? (
                          <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 text-[11px] font-extrabold text-indigo-300 border border-indigo-500/30">
                            {ach.comingSoonTag || 'COMING SOON'}
                          </span>
                        ) : (
                          <span className={`rounded px-2 py-0.5 text-[11px] font-extrabold uppercase ${tier.badgeBg}`}>
                            {tier.name} • {tier.points} PTS
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">
                        {ach.description}
                      </p>
                    </div>
                  </div>

                  {!isComingSoon && !isUnlocked && ach.maxProgress > 1 && (
                    <div className="mt-3 pt-2.5 border-t border-cinema-border/40">
                      <div className="flex justify-between text-[11px] text-cinema-muted mb-1">
                        <span>Progress</span>
                        <span className="font-mono">{ach.progress || 0} / {ach.maxProgress}</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-cinema-black border border-cinema-border/50">
                        <div
                          className="h-full rounded-full bg-amber-500/60"
                          style={{ width: `${Math.min(100, Math.round(((ach.progress || 0) / ach.maxProgress) * 100))}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {isUnlocked && (
                    <div className="mt-3 pt-2 border-t border-cinema-border/40 flex items-center justify-end">
                      <span className="flex items-center gap-1 text-[11px] font-extrabold text-emerald-400">
                        <Check className="h-3.5 w-3.5" />
                        UNLOCKED
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'history' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: 'All Modes' },
                { id: 'daily', label: 'Beat Otara Daily' },
                { id: 'frame-sleuth', label: 'Frame Sleuth' },
                { id: 'timecode', label: 'Timecode' },
                { id: 'cinemoji', label: 'CineMoji' },
                { id: 'top10-rating', label: 'IMDb Top 10' },
                { id: 'top10-year', label: 'Year Top 10' },
                { id: 'cinegrid', label: 'CineGrid' },
                { id: 'connections', label: 'Connections' },
                { id: 'impostor', label: 'Who Is Imposter?' },
                { id: 'spotle', label: 'Spotle' },
                { id: 'box-office', label: 'Box Office Clash' },
                { id: 'duels', label: '1v1 Duels' },
                { id: 'archive', label: 'Archive Runs' }
              ].map(f => (
                <button
                  key={f.id}
                  onClick={() => setHistoryFilter(f.id)}
                  className={`shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                    historyFilter === f.id
                      ? 'bg-gold text-cinema-black shadow-gold-glow'
                      : 'bg-cinema-surface border border-cinema-border text-cinema-muted hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {historyLoading && (
              <span className="text-xs text-cinema-muted">Syncing history...</span>
            )}
          </div>

          {visibleMatches.length > 0 ? (
            <div className="space-y-3">
              {visibleMatches.map((m, idx) => {
                const isWin = m.won;
                const isSpotle = m.gameMode === 'spotle';
                const isFrameSleuth = m.gameMode === 'frame-sleuth';
                const isTimecode = m.gameMode === 'timecode';
                const isCinemoji = m.gameMode === 'cinemoji';
                const isTop10Rating = m.gameMode === 'top10-rating';
                const isTop10Year = m.gameMode === 'top10-year';
                const isCinegrid = m.gameMode === 'cinegrid';
            const isConnections = m.gameMode === 'connections';
            const isImpostor = m.gameMode === 'impostor';
                const isBoxOffice = m.gameMode === 'box-office';
                const isDuel = m.gameMode === 'duels';
                const isArchive = m.subMode === 'archive' || m.subMode === 'custom';

                return (
                  <div
                    key={idx}
                    className={`rounded-2xl border p-4 transition-all duration-200 ${
                      isWin
                        ? 'border-emerald-500/30 bg-cinema-surface/70 hover:border-emerald-500/50'
                        : 'border-cinema-border bg-cinema-surface/40 hover:border-cinema-border/80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-cinema-border/40 pb-2.5 flex-wrap">
                      <div className="flex items-center gap-2">
                        {isBoxOffice ? (
                          <span className="flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-300 border border-emerald-500/30">
                            <TrendingUp className="h-3 w-3 text-emerald-400" />
                            BOX OFFICE {m.subMode === 'streak' ? 'STREAK' : 'DAILY 5-ROUND'}
                          </span>
                        ) : isFrameSleuth ? (
                          <span className="flex items-center gap-1 rounded-full bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-violet-300 border border-violet-500/30">
                            <Camera className="h-3 w-3 text-violet-400" />
                            FRAME SLEUTH {m.subMode === 'archive' ? 'ARCHIVE' : 'DAILY'}
                          </span>
                        ) : isTimecode ? (
                          <span className="flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-gold border border-gold/30">
                            <Clock className="h-3 w-3 text-gold" />
                            TIMECODE {m.subMode === 'archive' ? 'ARCHIVE' : 'DAILY'}
                          </span>
                        ) : isCinemoji ? (
                          <span className="flex items-center gap-1 rounded-full bg-pink-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-pink-300 border border-pink-500/30">
                            <Smile className="h-3 w-3 text-pink-300" />
                            CINEMOJI {m.subMode === 'archive' ? 'ARCHIVE' : 'DAILY'}
                          </span>
                        ) : isTop10Rating ? (
                          <span className="flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-300 border border-amber-500/30">
                            <Star className="h-3 w-3 text-amber-300" />
                            IMDB TOP 10 {m.subMode === 'archive' ? 'ARCHIVE' : 'DAILY'}
                          </span>
                        ) : isTop10Year ? (
                          <span className="flex items-center gap-1 rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-sky-300 border border-sky-500/30">
                            <Calendar className="h-3 w-3 text-sky-300" />
                            YEAR TOP 10 {m.subMode === 'archive' ? 'ARCHIVE' : 'DAILY'}
                          </span>
                        ) : isCinegrid ? (
                          <span className="flex items-center gap-1 rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-indigo-300 border border-indigo-500/30">
                            <Grid3X3 className="h-3 w-3 text-indigo-300" />
                            CINEGRID {m.subMode === 'archive' ? 'ARCHIVE' : 'DAILY'}
                          </span>
                        ) : isConnections ? (
                          <span className="flex items-center gap-1 rounded-full bg-purple-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-purple-300 border border-purple-500/30">
                            <Layers className="h-3 w-3 text-purple-300" />
                            CONNECTIONS {m.subMode === 'archive' ? 'ARCHIVE' : 'DAILY'}
                          </span>
                        ) : isImpostor ? (
                          <span className="flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-rose-300 border border-rose-500/30">
                            <UserX className="h-3 w-3 text-rose-300" />
                            IMPOSTER {m.subMode === 'archive' ? 'ARCHIVE' : 'DAILY'}
                          </span>
                        ) : isSpotle ? (
                          <span className="flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-300 border border-amber-500/30">
                            <Film className="h-3 w-3 text-gold" />
                            SPOTLE {m.subMode === 'archive' ? 'ARCHIVE' : 'DAILY'}
                          </span>
                        ) : isDuel ? (
                          <span className="flex items-center gap-1 rounded-full bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-cyan-300 border border-cyan-500/30">
                            <Swords className="h-3 w-3" />
                            1v1 DUEL
                          </span>
                        ) : isArchive ? (
                          <span className="flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-300 border border-amber-500/30">
                            <History className="h-3 w-3" />
                            ARCHIVE RUN
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 rounded-full bg-gold/15 px-2.5 py-0.5 text-[11px] font-extrabold text-gold border border-gold/30">
                            <Calendar className="h-3 w-3" />
                            BEAT OTARA DAILY
                          </span>
                        )}

                        <span className="text-xs text-cinema-muted">
                          {formatMatchDate(m.date || m.timestamp)}
                        </span>
                      </div>

                      <span className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold border ${
                        isWin
                          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                          : 'bg-slate-700/60 border-slate-600/50 text-slate-300'
                      }`}>
                        {isWin ? <Check className="h-3 w-3" /> : null}
                        {isWin ? (m.matchedOtara ? 'MATCHED OTARA' : 'VICTORY') : 'COMPLETED'}
                      </span>
                    </div>

                    {isBoxOffice ? (
                      <div className="mt-3 flex items-center justify-between gap-3 bg-cinema-black/40 rounded-xl p-3 border border-cinema-border/30">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shrink-0">
                            <TrendingUp className="h-5 w-5" />
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-white">Box Office Clash Run</h4>
                            <span className="text-[11px] text-cinema-muted">
                              {m.subMode === 'streak' ? 'Endless Streak Challenge' : 'Daily 5-Round Global Showdown'}
                            </span>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-[11px] uppercase font-bold text-cinema-muted block">Score</span>
                          <span className="text-xs font-black text-emerald-400 font-mono">
                            {m.subMode === 'streak' ? `${m.hops || 0} 🔥` : `${m.hops || 0}/5`}
                          </span>
                        </div>
                      </div>
                    ) : (isSpotle || isFrameSleuth || isTimecode || isCinemoji || isTop10Rating || isTop10Year || isCinegrid || isConnections || isImpostor) ? (
                      <div className="mt-3 flex items-center justify-between gap-3 bg-cinema-black/40 rounded-xl p-3 border border-cinema-border/30">
                        <div className="flex items-center gap-3 min-w-0">
                          {m.targetMovie?.posterPath ? (
                            <img
                              src={getTmdbImageUrl(m.targetMovie.posterPath)}
                              alt={m.targetMovie.title}
                              className="h-12 w-8 rounded object-cover border border-cinema-border shrink-0"
                            />
                          ) : (
                            <div className={`flex h-10 w-10 items-center justify-center rounded-xl border shrink-0 ${
                              isFrameSleuth
                                ? 'bg-violet-500/20 border-violet-500/30 text-violet-400'
                                : isCinemoji
                                  ? 'bg-pink-500/20 border-pink-500/30 text-pink-300'
                                  : isTop10Year
                                    ? 'bg-sky-500/20 border-sky-500/30 text-sky-300'
                                    : isCinegrid
                                      ? 'bg-indigo-500/20 border-indigo-500/30 text-indigo-300'
                                      : isConnections
                                        ? 'bg-purple-500/20 border-purple-500/30 text-purple-300'
                                        : isImpostor
                                          ? 'bg-rose-500/20 border-rose-500/30 text-rose-300'
                                          : 'bg-amber-500/20 border-amber-500/30 text-gold'
                            }`}>
                              {isFrameSleuth ? <Camera className="h-5 w-5" /> : isTimecode ? <Clock className="h-5 w-5" /> : isCinemoji ? <Smile className="h-5 w-5" /> : isTop10Rating ? <Star className="h-5 w-5" /> : isTop10Year ? <Calendar className="h-5 w-5" /> : isCinegrid ? <Grid3X3 className="h-5 w-5" /> : isConnections ? <Layers className="h-5 w-5" /> : isImpostor ? <UserX className="h-5 w-5" /> : <Film className="h-5 w-5" />}
                            </div>
                          )}
                          <div className="min-w-0">
                            <h4 className="text-xs font-bold text-white truncate">
                              {m.targetMovie?.title
                                ? `${m.targetMovie.title} ${m.targetMovie.year ? `(${m.targetMovie.year})` : ''}`
                                : (isFrameSleuth ? 'Daily 6-Frame Mystery' : isTimecode ? 'Daily Timecode Script' : isCinemoji ? 'Daily Emoji Storyboard' : isTop10Rating ? 'IMDb Top 10' : isTop10Year ? 'Release Year Top 10' : isCinegrid ? 'CineGrid 3×3 Matrix' : isConnections ? 'Reel Connections 4×4' : isImpostor ? 'Who Is Imposter?' : 'Daily Mystery Film')}
                            </h4>
                            {m.targetMovie?.director ? (
                              <span className="text-[11px] text-cinema-muted truncate block">
                                Dir. {m.targetMovie.director}
                              </span>
                            ) : m.score > 0 && (
                              <span className="text-[11px] text-cinema-muted truncate block">
                                {m.score} pts awarded
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-[11px] uppercase font-bold text-cinema-muted block">
                            {isFrameSleuth ? 'Frames' : isTimecode ? 'Probes' : isConnections ? 'Mistakes' : isImpostor ? 'Cast' : (isCinemoji || isTop10Rating || isTop10Year) ? 'Attempts' : 'Guesses'}
                          </span>
                          <span className="text-xs font-black text-gold">
                            {isFrameSleuth
                              ? `${m.framesUsed || m.hops || 1}/6`
                              : (isTop10Rating || isTop10Year)
                                ? `${m.hops || 1}/3`
                                : (isTimecode || isCinemoji)
                                  ? `${m.hops || 1}/6`
                                  : isCinegrid
                                    ? `${m.hops || 9}/11`
                                    : isConnections
                                      ? `${Math.max(0, (m.hops || 1) - 1)}/4`
                                      : isImpostor
                                        ? `${Math.max(0, 11 - (m.hops || 1))}/10`
                                        : `${m.hops || 1}/10`}
                          </span>
                        </div>
                      </div>
                    ) : (m.startActor || m.targetActor) ? (
                      <div className="mt-3 flex items-center justify-between gap-3 bg-cinema-black/40 rounded-xl p-3 border border-cinema-border/30">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          {m.startActor?.profilePath ? (
                            <img
                              src={getTmdbImageUrl(m.startActor.profilePath)}
                              alt={m.startActor.name}
                              className="h-8 w-8 rounded-lg object-cover border border-cinema-border"
                            />
                          ) : (
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cinema-surface text-cinema-muted border border-cinema-border">
                              <User className="h-4 w-4" />
                            </div>
                          )}
                          <span className="truncate text-xs font-bold text-white">{m.startActor?.name}</span>
                        </div>

                        <div className="flex items-center gap-1 text-xs font-bold text-gold shrink-0 px-2">
                          <span>{m.hops} hops</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </div>

                        <div className="flex items-center justify-end gap-2 min-w-0 flex-1">
                          <span className="truncate text-xs font-bold text-white text-right">{m.targetActor?.name}</span>
                          {m.targetActor?.profilePath ? (
                            <img
                              src={getTmdbImageUrl(m.targetActor.profilePath)}
                              alt={m.targetActor.name}
                              className="h-8 w-8 rounded-lg object-cover border border-cinema-border"
                            />
                          ) : (
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cinema-surface text-cinema-muted border border-cinema-border">
                              <User className="h-4 w-4" />
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="mt-3 flex items-center justify-between gap-3 bg-cinema-black/40 rounded-xl p-3 border border-cinema-border/30">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold/15 text-gold border border-gold/30 shrink-0">
                            <Footprints className="h-5 w-5" />
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-white">Beat Otara Connection</h4>
                            <span className="text-[11px] text-cinema-muted">
                              {m.score > 0 ? `${m.score.toLocaleString()} pts earned` : 'Six Degrees Challenge'}
                            </span>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-[11px] uppercase font-bold text-cinema-muted block">Hops</span>
                          <span className="text-xs font-black text-gold font-mono">{m.hops || 2} hops</span>
                        </div>
                      </div>
                    )}

                    <div className="mt-2.5 flex items-center justify-between text-xs text-cinema-muted">
                      <span className="flex items-center gap-1 text-slate-300">
                        <Clock className="h-3.5 w-3.5 text-cinema-muted" />
                        <span>{m.durationSeconds || 0}s duration</span>
                      </span>

                      {!isSpotle && !isFrameSleuth && !isBoxOffice && m.optimalHops && (
                        <span className="text-[11px] text-cinema-muted">
                          Par: {m.optimalHops} hops
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}

              {filteredMatches.length > visibleMatchCount && (
                <div className="pt-2 text-center">
                  <button
                    onClick={() => setVisibleMatchCount(prev => prev + 10)}
                    className="rounded-xl border border-cinema-border bg-cinema-surface px-5 py-2.5 text-xs font-bold text-slate-200 hover:border-gold hover:text-gold transition"
                  >
                    Show More ({filteredMatches.length - visibleMatchCount} remaining)
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-16 text-cinema-muted space-y-2">
              <History className="h-8 w-8 mx-auto text-cinema-muted/60" />
              <p className="text-sm font-bold text-white">No matches found for this filter</p>
              <p className="text-xs">Play games to build up your cinema career record!</p>
            </div>
          )}
        </div>
      )}

      {isOwnProfile && activeTab === 'billing' && (
        <div className="space-y-6">
          {billingNotice && (
            <div className={`p-4 rounded-2xl border text-xs font-bold flex items-center gap-3 animate-fade-in ${
              billingNotice.type === 'success'
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : billingNotice.type === 'error'
                ? 'bg-red-500/15 border-red-500/40 text-red-300'
                : billingNotice.type === 'warning'
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                : 'bg-blue-500/15 border-blue-500/40 text-blue-300'
            }`}>
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{billingNotice.text}</span>
            </div>
          )}

          {subscription?.status === 'PAST_DUE' && subscription?.dunningNotice && (
            <div className="rounded-2xl border border-amber-500/50 bg-amber-500/10 p-5 shadow-xl space-y-3">
              <div className="flex items-center gap-2.5 text-amber-400 font-extrabold text-sm">
                <AlertTriangle className="h-5 w-5" />
                <span>Payment Notice: Monthly $3.00 Charge Failed (Attempt {subscription.dunningNotice.attempt}/3)</span>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">
                We were unable to charge your default saved card for this billing cycle. An automatic retry is scheduled. If 3 consecutive attempts fail, your Pro perks will be suspended.
              </p>
              <div className="flex items-center gap-3 pt-1 flex-wrap">
                <button
                  onClick={handleRetryBilling}
                  className="rounded-xl bg-gold px-4 py-2 text-xs font-black text-cinema-black hover:opacity-95 shadow-gold-glow transition"
                >
                  Retry Charge with Default Card
                </button>
                <button
                  onClick={() => setShowCardModal(true)}
                  className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/25 transition"
                >
                  + Add New Card
                </button>
              </div>
            </div>
          )}

          {subscription?.status === 'SUSPENDED' && (
            <div className="rounded-2xl border border-red-500/50 bg-red-500/10 p-5 shadow-xl space-y-3">
              <div className="flex items-center gap-2.5 text-red-400 font-extrabold text-sm">
                <AlertTriangle className="h-5 w-5" />
                <span>Subscription Suspended</span>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">
                Your monthly Pro subscription was suspended after 3 unsuccessful payment attempts. Please provide a valid default card and retry payment to restore your Pro status and unlimited hints.
              </p>
              <div className="flex items-center gap-3 pt-1 flex-wrap">
                <button
                  onClick={handleRetryBilling}
                  className="rounded-xl bg-gold px-4 py-2 text-xs font-black text-cinema-black hover:opacity-95 shadow-gold-glow transition"
                >
                  Retry Payment Now
                </button>
                <button
                  onClick={() => setShowCardModal(true)}
                  className="rounded-xl bg-red-500 px-4 py-2 text-xs font-black text-white hover:bg-red-400 transition"
                >
                  + Add New Card & Reactivate
                </button>
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-gold/40 bg-gradient-to-r from-cinema-card via-cinema-surface to-cinema-black p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-cinema-border/60 pb-4">
              <div>
                <span className="text-[11px] font-black uppercase tracking-wider text-gold">
                  Current Billing Plan
                </span>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  <h3 className="text-lg font-black text-white">ReelQuest Pro Monthly</h3>
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-black uppercase border ${
                    subscription?.status === 'ACTIVE'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : subscription?.status === 'PAST_DUE'
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      : subscription?.status === 'SUSPENDED'
                      ? 'bg-red-500/20 text-red-300 border-red-500/40'
                      : 'bg-cinema-border text-cinema-muted border-cinema-border'
                  }`}>
                    {subscription?.status || 'INACTIVE'}
                  </span>
                </div>
              </div>

              <div className="text-left sm:text-right">
                <div className="flex items-baseline sm:justify-end gap-1">
                  <span className="text-2xl font-black text-gold">$3.00</span>
                  <span className="text-xs text-cinema-muted">/ month (Auto-Renewing)</span>
                </div>
                <span className="text-[11px] text-cinema-muted">
                  Billed monthly on the same day via Stripe
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl border border-cinema-border/70 bg-cinema-surface/60 p-3">
                <span className="text-[11px] uppercase font-bold text-cinema-muted block">Next Billing Date</span>
                <span className="font-bold text-white text-sm mt-0.5 block">
                  {subscription?.currentPeriodEnd
                    ? formatMatchDate(subscription.currentPeriodEnd)
                    : 'N/A'}
                </span>
              </div>

              <div className="rounded-xl border border-cinema-border/70 bg-cinema-surface/60 p-3">
                <span className="text-[11px] uppercase font-bold text-cinema-muted block">Auto-Renewal</span>
                <span className={`font-bold text-sm mt-0.5 block ${subscription?.cancelAtPeriodEnd ? 'text-rose-400' : 'text-emerald-400'}`}>
                  {subscription?.cancelAtPeriodEnd ? 'Cancels at Period End' : 'Active (Automatic)'}
                </span>
              </div>

              <div className="rounded-xl border border-cinema-border/70 bg-cinema-surface/60 p-3">
                <span className="text-[11px] uppercase font-bold text-cinema-muted block">Default Charge Card</span>
                <span className="font-bold text-white text-sm flex items-center gap-1.5 truncate mt-0.5">
                  <CreditCard className="h-4 w-4 text-gold shrink-0" />
                  <span className="truncate">
                    {getDefaultCard(subscription)
                      ? `${getDefaultCard(subscription).brand} •••• ${getDefaultCard(subscription).last4}`
                      : 'No Default Card'}
                  </span>
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2 flex-wrap">
              <button
                onClick={() => setShowCardModal(true)}
                className="flex items-center gap-2 rounded-xl border border-gold/40 bg-gold/15 px-4 py-2.5 text-xs font-bold text-gold hover:bg-gold hover:text-cinema-black shadow-gold-glow/20 transition active:scale-95"
              >
                <CreditCard className="h-4 w-4" />
                <span>+ Add / Manage Cards</span>
              </button>

              {subscription?.status === 'ACTIVE' && (
                <button
                  onClick={handleToggleAutoRenew}
                  className="rounded-xl border border-cinema-border bg-cinema-surface px-4 py-2.5 text-xs font-bold text-slate-300 hover:text-white hover:border-cinema-muted transition"
                >
                  {subscription?.cancelAtPeriodEnd ? 'Resume Auto-Renewal' : 'Cancel Auto-Renewal'}
                </button>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-cinema-border/80 bg-cinema-card/90 p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-cinema-border/50 pb-3">
              <div className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-gold" />
                <h3 className="text-sm font-extrabold text-white">Saved Cards (Payment Methods)</h3>
              </div>
              <button
                onClick={() => setShowCardModal(true)}
                className="flex items-center gap-1 text-xs font-bold text-gold hover:underline"
              >
                + Add Card
              </button>
            </div>

            {subscription?.cards && subscription.cards.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {subscription.cards.map((card) => {
                  const isDefault = Boolean(card.isDefault);
                  return (
                    <div
                      key={card.id}
                      className={`relative rounded-xl border p-4 flex flex-col justify-between transition ${
                        isDefault
                          ? 'border-gold/60 bg-gradient-to-br from-gold/10 via-cinema-surface to-cinema-black shadow-gold-glow/20'
                          : 'border-cinema-border/70 bg-cinema-surface/60 hover:border-cinema-muted'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-12 rounded-lg bg-black/60 border border-cinema-border/80 flex items-center justify-center font-bold text-[11px] text-white">
                            {card.brand?.toUpperCase().slice(0, 4) || 'CARD'}
                          </div>
                          <div>
                            <span className="font-mono font-black text-sm text-white block">
                              •••• •••• •••• {card.last4}
                            </span>
                            <span className="text-[11px] text-cinema-muted block">
                              Expires {String(card.expMonth).padStart(2, '0')}/{card.expYear} • {card.cardholderName}
                            </span>
                          </div>
                        </div>

                        {isDefault && (
                          <span className="rounded-full bg-gold/20 border border-gold/40 px-2.5 py-0.5 text-[11px] font-black uppercase text-gold">
                            DEFAULT
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-3 mt-2 border-t border-cinema-border/40">
                        {!isDefault && (
                          <button
                            type="button"
                            onClick={() => handleSetDefaultCard(card.id)}
                            className="text-[11px] font-bold text-gold hover:underline px-2 py-1 rounded hover:bg-gold/10 transition"
                          >
                            Set as Default
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveCard(card.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition"
                          title="Remove Card"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-cinema-border/80 p-6 text-center space-y-2">
                <p className="text-xs text-cinema-muted">
                  No payment methods currently saved on your profile.
                </p>
                <button
                  onClick={() => setShowCardModal(true)}
                  className="rounded-xl bg-gold/15 border border-gold/40 px-4 py-1.5 text-xs font-bold text-gold hover:bg-gold hover:text-cinema-black transition"
                >
                  + Add First Card
                </button>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-cinema-border/80 bg-cinema-card/90 p-5 shadow-xl space-y-3">
            <div className="flex items-center justify-between border-b border-cinema-border/50 pb-3">
              <div className="flex items-center gap-2">
                <Receipt className="h-4 w-4 text-gold" />
                <h3 className="text-sm font-extrabold text-white">Payment & Invoice History</h3>
              </div>
              <span className="text-[11px] text-cinema-muted">
                {subscription?.invoices?.length || 0} Invoices Recorded
              </span>
            </div>

            {subscription?.invoices && subscription.invoices.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-cinema-border/60 text-cinema-muted text-[11px] uppercase font-bold">
                      <th className="py-2.5 px-3">Invoice ID</th>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Description</th>
                      <th className="py-2.5 px-3">Amount</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-cinema-border/40">
                    {subscription.invoices.map((inv, idx) => (
                      <tr key={idx} className="hover:bg-cinema-surface/40 transition">
                        <td className="py-3 px-3 font-mono font-bold text-slate-300">{inv.id}</td>
                        <td className="py-3 px-3 text-slate-300">{formatMatchDate(inv.date)}</td>
                        <td className="py-3 px-3 font-semibold text-white">{inv.description}</td>
                        <td className="py-3 px-3 font-mono font-extrabold text-gold">{inv.amount}</td>
                        <td className="py-3 px-3">
                          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-black uppercase border ${
                            inv.status === 'PAID'
                              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                              : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                          }`}>
                            {inv.status === 'PAID' ? <Check className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
                            {inv.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right">
                          <button
                            onClick={() => alert(`ReelQuest Electronic Receipt\nInvoice: ${inv.id}\nDate: ${inv.date}\nAmount: ${inv.amount}\nStatus: ${inv.status}\nCustomer: ${profileUser.email}`)}
                            className="text-xs font-bold text-gold hover:underline"
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-8 text-xs text-cinema-muted">
                No past invoices found.
              </div>
            )}
          </div>
        </div>
      )}

      {isOwnProfile && activeTab === 'edit' && (
        <form onSubmit={handleSaveProfile} className="space-y-6">
          <div className="flex items-center justify-between rounded-2xl border border-gold/30 bg-gold/10 px-4 py-3">
            <span className="text-xs font-bold text-gold">Editing Your Cinephile Passport</span>
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className="flex items-center gap-1.5 rounded-xl border border-cinema-border bg-cinema-surface px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-gold hover:text-white transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Overview</span>
            </button>
          </div>

          <div className="rounded-2xl border border-cinema-border/80 bg-cinema-card/90 p-5 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-cinema-border/60 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                  <Camera className="h-4 w-4 text-gold" />
                  <span>Custom Profile Picture</span>
                </h3>
                <p className="text-xs text-cinema-muted mt-0.5">
                  Upload your own photo (PNG, JPG, WebP) or pick from our curated cinema avatars below.
                </p>
              </div>

              {customAvatarUrl && (
                <button
                  type="button"
                  onClick={handleRemoveCustomAvatar}
                  className="flex items-center gap-1.5 text-xs font-bold text-rose-400 hover:text-rose-300 transition"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove Custom Photo</span>
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-5">
              <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border-2 border-gold shadow-gold-glow bg-black/60 overflow-hidden">
                {customAvatarUrl ? (
                  <img
                    src={customAvatarUrl}
                    alt="Custom Avatar Preview"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="text-center p-2 text-cinema-muted">
                    <User className="h-8 w-8 mx-auto opacity-50" />
                    <span className="text-[11px] block mt-1">Preset Mode</span>
                  </div>
                )}
              </div>

              <div className="space-y-2 flex-1 text-center sm:text-left">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  accept="image/png, image/jpeg, image/webp"
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-xl bg-cinema-surface border border-cinema-border hover:border-gold px-4 py-2.5 text-xs font-bold text-white transition active:scale-95"
                >
                  <Upload className="h-4 w-4 text-gold" />
                  <span>{customAvatarUrl ? 'Change Custom Photo' : 'Upload Custom Photo'}</span>
                </button>

                <p className="text-[11px] text-cinema-muted">
                  Square 1:1 image recommended. Auto-cropped & optimized. Maximum file size: 8MB.
                </p>

                {uploadError && (
                  <p className="text-xs font-bold text-red-400">{uploadError}</p>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-cinema-border/80 bg-cinema-card/90 p-5 shadow-xl space-y-4">
            <div>
              <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                <span>Or Choose a Preset Cinema Persona</span>
                <span className="text-xs font-normal text-cinema-muted">({CINEMA_AVATARS.length} Curated Personas)</span>
              </h3>
              <p className="text-xs text-cinema-muted mt-0.5">
                Active when custom photo is not applied.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {CINEMA_AVATARS.map(av => {
                const isSelected = !customAvatarUrl && editAvatarId === av.id;
                return (
                  <button
                    type="button"
                    key={av.id}
                    onClick={() => {
                      setEditAvatarId(av.id);
                      setCustomAvatarUrl(null);
                    }}
                    className={`relative flex flex-col items-center justify-between p-3.5 rounded-2xl border text-center transition-all duration-200 ${
                      isSelected
                        ? 'border-gold bg-gold/15 shadow-gold-glow scale-[1.02]'
                        : 'border-cinema-border bg-cinema-surface/50 hover:border-cinema-muted'
                    }`}
                  >
                    {isSelected && (
                      <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-gold text-cinema-black shadow">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                    )}

                    <div className={`flex h-14 w-14 items-center justify-center rounded-xl border bg-gradient-to-br text-3xl shadow-inner mb-2 ${av.bgGradient}`}>
                      {av.emoji}
                    </div>

                    <div className="w-full">
                      <h4 className="text-xs font-extrabold text-white truncate">{av.name}</h4>
                      <span className="text-[11px] font-semibold text-gold block truncate">{av.title}</span>
                      <p className="mt-1 text-[11px] text-cinema-muted line-clamp-2 leading-tight">
                        {av.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-cinema-border/80 bg-cinema-card/90 p-5 shadow-xl space-y-4">
            <h3 className="text-sm font-extrabold text-white">Personal Information & Cinephile Details</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  First Name
                </label>
                <input
                  type="text"
                  value={editFirstName}
                  onChange={(e) => setEditFirstName(e.target.value)}
                  maxLength={30}
                  className="w-full rounded-xl border border-cinema-border bg-cinema-surface px-3.5 py-2.5 text-xs text-white placeholder-cinema-muted focus:border-gold focus:outline-none"
                  placeholder="e.g. John"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Last Name
                </label>
                <input
                  type="text"
                  value={editLastName}
                  onChange={(e) => setEditLastName(e.target.value)}
                  maxLength={40}
                  className="w-full rounded-xl border border-cinema-border bg-cinema-surface px-3.5 py-2.5 text-xs text-white placeholder-cinema-muted focus:border-gold focus:outline-none"
                  placeholder="e.g. Smith"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Display Name / Username
                </label>
                <input
                  type="text"
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  maxLength={24}
                  className="w-full rounded-xl border border-cinema-border bg-cinema-surface px-3.5 py-2.5 text-xs text-white placeholder-cinema-muted focus:border-gold focus:outline-none"
                  placeholder="e.g. CinemaVoyager"
                  required
                />
              </div>

              <div>
                <CountrySelect
                  value={editCountryCode}
                  onChange={setEditCountryCode}
                  label="Nationality"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Favorite Film Genre
                </label>
                <select
                  value={editFavoriteGenre}
                  onChange={(e) => setEditFavoriteGenre(e.target.value)}
                  className="w-full rounded-xl border border-cinema-border bg-cinema-surface px-3.5 py-2.5 text-xs text-white focus:border-gold focus:outline-none"
                >
                  {['Sci-Fi', 'Neo-Noir', 'Psychological Thriller', 'Drama', 'Action Blockbuster', 'Horror', 'Animation', 'Crime', 'Western', 'Adventure', 'Mystery', 'Comedy'].map(g => (
                    <option key={g} value={g} className="bg-cinema-card text-white">{g}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Favorite Director
                </label>
                <input
                  type="text"
                  value={editFavoriteDirector}
                  onChange={(e) => setEditFavoriteDirector(e.target.value)}
                  maxLength={40}
                  className="w-full rounded-xl border border-cinema-border bg-cinema-surface px-3.5 py-2.5 text-xs text-white placeholder-cinema-muted focus:border-gold focus:outline-none"
                  placeholder="e.g. Christopher Nolan, Stanley Kubrick, Denis Villeneuve"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  All-Time Favorite Movie
                </label>
                <input
                  type="text"
                  value={editFavoriteMovie}
                  onChange={(e) => setEditFavoriteMovie(e.target.value)}
                  maxLength={50}
                  className="w-full rounded-xl border border-cinema-border bg-cinema-surface px-3.5 py-2.5 text-xs text-white placeholder-cinema-muted focus:border-gold focus:outline-none"
                  placeholder="e.g. Interstellar, Pulp Fiction, 2001: A Space Odyssey"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Bio / Cinephile Tagline
                </label>
                <textarea
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  rows={2}
                  maxLength={140}
                  className="w-full rounded-xl border border-cinema-border bg-cinema-surface px-3.5 py-2.5 text-xs text-white placeholder-cinema-muted focus:border-gold focus:outline-none"
                  placeholder="Share a short quote, your cinema philosophy, or what movies mean to you..."
                />
                <span className="text-[11px] text-cinema-muted text-right block mt-1">
                  {editBio.length} / 140 characters
                </span>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between">
              {saveSuccess ? (
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Profile updated successfully! Redirecting...</span>
                </div>
              ) : <div />}

              <button
                type="submit"
                className="flex items-center gap-2 rounded-xl bg-gold px-6 py-2.5 text-xs font-black text-cinema-black hover:opacity-90 shadow-gold-glow transition active:scale-95"
              >
                <Save className="h-4 w-4" />
                <span>Save Profile Changes</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {showCardModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md animate-fade-in">
          <div className="relative w-full max-w-md rounded-2xl border border-gold/40 bg-gradient-to-b from-cinema-card to-cinema-surface p-6 shadow-2xl space-y-4">
            <button
              onClick={() => setShowCardModal(false)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-cinema-muted hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2.5">
              <CreditCard className="h-5 w-5 text-gold" />
              <h3 className="text-base font-black text-white">Add Payment Card</h3>
            </div>
            <p className="text-xs text-cinema-muted">
              Add a new card to your account for monthly Pro renewals ($3.00/mo).
            </p>

            <form onSubmit={handleUpdateCardSubmit} className="space-y-3 pt-1">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Cardholder Name
                </label>
                <input
                  type="text"
                  required
                  value={cardHolder}
                  onChange={(e) => setCardHolder(e.target.value)}
                  placeholder="John Smith"
                  className="w-full rounded-xl border border-cinema-border bg-cinema-surface px-3 py-2 text-xs text-white placeholder-cinema-muted outline-none focus:border-gold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Card Number (16 Digits)
                </label>
                <input
                  type="text"
                  required
                  maxLength={19}
                  value={cardNumber}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '').replace(/(\d{4})(?=\d)/g, '$1 ');
                    setCardNumber(val);
                  }}
                  placeholder="4242 4242 4242 4242"
                  className="w-full rounded-xl border border-cinema-border bg-cinema-surface px-3 py-2 text-xs font-mono text-white placeholder-cinema-muted outline-none focus:border-gold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Expiration (MM/YY)
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={5}
                    value={cardExp}
                    onChange={(e) => {
                      let val = e.target.value.replace(/\D/g, '');
                      if (val.length >= 2) val = val.slice(0, 2) + '/' + val.slice(2, 4);
                      setCardExp(val);
                    }}
                    placeholder="12/28"
                    className="w-full rounded-xl border border-cinema-border bg-cinema-surface px-3 py-2 text-xs font-mono text-white placeholder-cinema-muted outline-none focus:border-gold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    CVC (3 Digits)
                  </label>
                  <input
                    type="password"
                    required
                    maxLength={4}
                    value={cardCvc}
                    onChange={(e) => setCardCvc(e.target.value.replace(/\D/g, ''))}
                    placeholder="888"
                    className="w-full rounded-xl border border-cinema-border bg-cinema-surface px-3 py-2 text-xs font-mono text-white placeholder-cinema-muted outline-none focus:border-gold"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="makeDefaultCardCheckbox"
                  checked={makeDefaultCheck}
                  onChange={(e) => setMakeDefaultCheck(e.target.checked)}
                  className="rounded border-cinema-border bg-cinema-surface text-gold focus:ring-gold"
                />
                <label htmlFor="makeDefaultCardCheckbox" className="text-xs text-slate-300 font-semibold cursor-pointer select-none">
                  Make this my default card for monthly recurring charges ($3.00/mo)
                </label>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCardModal(false)}
                  className="rounded-xl border border-cinema-border bg-cinema-surface px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-gold px-5 py-2 text-xs font-black text-cinema-black hover:opacity-90 shadow-gold-glow"
                >
                  Save Card
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
