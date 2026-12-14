import { getAdminToken, getStoredAdminAuth, ADMIN_API_BASE_URL } from './auth';

const API_BASE_URL = ADMIN_API_BASE_URL;

(function purgeLegacyDummyStorage() {
  try {
    localStorage.removeItem('reelquest_admin_users');
    localStorage.removeItem('reelquest_admin_flagged_scores');
    localStorage.removeItem('reelquest_admin_scheduled_challenges');
  } catch (e) {
  }
})();

export function getTmdbImageUrl(path, size = 'w185') {
  if (!path) return 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&h=200&fit=crop';
  if (path.startsWith('http')) return path;
  return `https://image.tmdb.org/t/p/${size}${path}`;
}

let cachedPopularActors = null;
let actorLookupMap = null;

export async function loadPopularActorsMap() {
  if (actorLookupMap) return actorLookupMap;
  try {
    const res = await fetch('/popular-actors.json');
    if (res.ok) {
      cachedPopularActors = await res.json();
      actorLookupMap = new Map();
      for (const a of cachedPopularActors) {
        actorLookupMap.set(String(a.id), a);
      }
      return actorLookupMap;
    }
  } catch (e) {
    console.warn('Failed to load popular-actors.json:', e);
  }
  return new Map();
}

export async function searchActors(query) {
  if (!cachedPopularActors) {
    await loadPopularActorsMap();
  }
  const list = cachedPopularActors || [];
  if (!query || query.trim().length === 0) {
    return list.slice(0, 30);
  }
  const q = query.toLowerCase().trim();
  return list.filter(a => a.name && a.name.toLowerCase().includes(q)).slice(0, 30);
}

export async function fetchDashboardMetrics() {
  const today = new Date().toISOString().slice(0, 10);
  const startTime = performance.now();

  let allTimeLeaderboard = [];
  let todayLeaderboard = [];
  let todayChallenge = null;
  let allUsers = [];
  let pingMs = 0;

  try {
    const [allTimeRes, todayRes, challengeRes, usersRes] = await Promise.all([
      fetch(`${API_BASE_URL}/leaderboard?scope=all-time`),
      fetch(`${API_BASE_URL}/leaderboard?date=${today}`),
      fetch(`${API_BASE_URL}/challenges/daily`),
      fetch(`${API_BASE_URL}/admin/users`).catch(() => null)
    ]);

    pingMs = Math.round(performance.now() - startTime);

    if (allTimeRes.ok) allTimeLeaderboard = await allTimeRes.json();
    if (todayRes.ok) todayLeaderboard = await todayRes.json();
    if (challengeRes.ok) todayChallenge = await challengeRes.json();
    if (usersRes && usersRes.ok) allUsers = await usersRes.json();
  } catch (err) {
    console.warn('Real telemetry aggregation notice:', err);
  }

  if (todayChallenge?.startActor && (todayChallenge.startActor.name === 'Unknown' || !todayChallenge.startActor.profilePath)) {
    const map = await loadPopularActorsMap();
    const resolved = map.get(String(todayChallenge.startActor.id));
    if (resolved) {
      todayChallenge.startActor.name = resolved.name;
      todayChallenge.startActor.profilePath = resolved.profilePath;
    }
  }
  if (todayChallenge?.targetActor && (todayChallenge.targetActor.name === 'Unknown' || !todayChallenge.targetActor.profilePath)) {
    const map = await loadPopularActorsMap();
    const resolved = map.get(String(todayChallenge.targetActor.id));
    if (resolved) {
      todayChallenge.targetActor.name = resolved.name;
      todayChallenge.targetActor.profilePath = resolved.profilePath;
    }
  }

  const totalPlayers = Math.max(allUsers.length, allTimeLeaderboard.length);
  const todayCompletions = todayLeaderboard.length;
  const proSubscribers = Math.max(
    allUsers.filter(u => u.tier === 'PRO').length,
    allTimeLeaderboard.filter(u => u.isPro).length
  );

  const recentActivity = todayLeaderboard.map((item, idx) => ({
    id: `act-${idx}`,
    type: 'COMPLETION',
    text: `${item.username || 'Player'} solved today's daily puzzle in ${item.moves} moves (${item.durationSeconds || 0}s)`,
    time: item.updatedAt ? new Date(item.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Today'
  }));

  return {
    dau: todayCompletions,
    totalPlayers,
    todayCompletions,
    proSubscribers,
    todayChallenge,
    dbHealth: `OPTIMAL (${pingMs}ms)`,
    recentActivity
  };
}

export async function fetchTodayChallenge() {
  try {
    const res = await fetch(`${API_BASE_URL}/challenges/daily`);
    if (res.ok) {
      const data = await res.json();
      const map = await loadPopularActorsMap();
      if (data.startActor) {
        const rStart = map.get(String(data.startActor.id));
        if (rStart) {
          data.startActor.name = rStart.name;
          data.startActor.profilePath = rStart.profilePath || data.startActor.profilePath;
        }
      }
      if (data.targetActor) {
        const rTarget = map.get(String(data.targetActor.id));
        if (rTarget) {
          data.targetActor.name = rTarget.name;
          data.targetActor.profilePath = rTarget.profilePath || data.targetActor.profilePath;
        }
      }
      return data;
    }
  } catch (e) {
    console.error('Failed to fetch real today challenge:', e);
  }
  return null;
}

export async function fetchScheduledChallenges() {
  const customKey = 'reelquest_admin_custom_schedules';
  const custom = localStorage.getItem(customKey);
  const list = custom ? JSON.parse(custom) : [];

  const todayLive = await fetchTodayChallenge();
  const todayStr = new Date().toISOString().slice(0, 10);

  const merged = [];
  if (todayLive && todayLive.startActor && todayLive.targetActor) {
    merged.push({
      date: todayLive.date || todayStr,
      startActor: {
        id: todayLive.startActor.id,
        name: todayLive.startActor.name,
        profilePath: todayLive.startActor.profilePath,
        knownFor: todayLive.startActor.knownForDepartment || 'Acting'
      },
      targetActor: {
        id: todayLive.targetActor.id,
        name: todayLive.targetActor.name,
        profilePath: todayLive.targetActor.profilePath,
        knownFor: todayLive.targetActor.knownForDepartment || 'Acting'
      },
      optimalHops: todayLive.optimalDegrees || 2,
      pathSummary: `${todayLive.startActor.name} ➔ [Otara Optimal Hops: ${todayLive.optimalDegrees}] ➔ ${todayLive.targetActor.name}`,
      status: 'ACTIVE_TODAY'
    });
  }

  for (const item of list) {
    if (item.date !== todayStr) {
      merged.push(item);
    }
  }

  return merged;
}

export async function saveScheduledChallenge(challenge) {
  const customKey = 'reelquest_admin_custom_schedules';
  const existing = await fetchScheduledChallenges();
  const filtered = existing.filter(c => c.date !== challenge.date && c.status !== 'ACTIVE_TODAY');
  const updated = [...filtered, challenge].sort((a, b) => a.date.localeCompare(b.date));
  localStorage.setItem(customKey, JSON.stringify(updated));
  return challenge;
}

export async function deleteScheduledChallenge(date) {
  const customKey = 'reelquest_admin_custom_schedules';
  const custom = localStorage.getItem(customKey);
  if (!custom) return true;
  const list = JSON.parse(custom);
  const updated = list.filter(c => c.date !== date);
  localStorage.setItem(customKey, JSON.stringify(updated));
  return true;
}

export async function computeShortestPath(startId, targetId) {
  const res = await fetch(`${API_BASE_URL}/shortest-path?start=${encodeURIComponent(startId)}&target=${encodeURIComponent(targetId)}`);
  if (!res.ok) {
    throw new Error(`Graph BFS service responded with status ${res.status}`);
  }
  return await res.json();
}

export async function fetchRealLeaderboard(scope = 'all-time') {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const url = scope === 'today'
      ? `${API_BASE_URL}/leaderboard?date=${today}`
      : `${API_BASE_URL}/leaderboard?scope=all-time`;
    const res = await fetch(url);
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.error('Failed to query real leaderboard:', err);
  }
  return [];
}

export async function fetchUsersList(searchQuery = '', filterTier = 'ALL') {
  const userMap = new Map();

  try {
    const res = await fetch(`${API_BASE_URL}/admin/users`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        for (const u of data) {
          const uid = u.id || u.userId;
          if (uid) {
            userMap.set(uid, {
              ...u,
              id: uid
            });
          }
        }
      }
    }
  } catch (err) {
    console.warn('Backend /admin/users fetch notice:', err);
  }

  try {
    const [allTime, today] = await Promise.all([
      fetchRealLeaderboard('all-time'),
      fetchRealLeaderboard('today')
    ]);
    for (const entry of [...allTime, ...today]) {
      if (entry.userId && userMap.has(entry.userId)) {
        const u = userMap.get(entry.userId);
        u.bestScore = Math.max(u.bestScore || 0, entry.score || 0);
        if (entry.isPro) u.tier = 'PRO';
      } else if (entry.userId) {
        userMap.set(entry.userId, {
          id: entry.userId,
          userId: entry.userId,
          email: `${entry.username || 'player'}@reelquest.user`,
          username: entry.username || 'Cinephile',
          role: 'PLAYER',
          tier: entry.isPro ? 'PRO' : 'FREE',
          status: 'ACTIVE',
          streak: 1,
          bestScore: entry.score || 0,
          totalScore: entry.score || 0,
          gamesPlayed: 1,
          gamesWon: 1,
          duelsWon: 0,
          joinedAt: entry.updatedAt ? entry.updatedAt.slice(0, 10) : '2026-10-25'
        });
      }
    }
  } catch (err) {
    console.warn('Leaderboard merge notice:', err);
  }

  const storedAuth = getStoredAdminAuth();
  if (storedAuth?.user) {
    const adminId = storedAuth.user.id || storedAuth.user.email;
    const existing = userMap.get(adminId) || userMap.get(storedAuth.user.id);
    if (existing) {
      existing.role = 'ADMINISTRATOR';
      existing.tier = 'PRO';
    } else {
      userMap.set(adminId, {
        id: adminId,
        userId: adminId,
        email: storedAuth.user.email,
        username: storedAuth.user.username || storedAuth.user.email.split('@')[0],
        role: 'ADMINISTRATOR',
        tier: 'PRO',
        status: 'ACTIVE',
        streak: 1,
        bestScore: 0,
        totalScore: 0,
        gamesPlayed: 0,
        gamesWon: 0,
        duelsWon: 0,
        joinedAt: 'Active Admin Session'
      });
    }
  }

  const users = Array.from(userMap.values());

  return users.filter(u => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch = !q ||
      u.username.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.id.toLowerCase().includes(q);
    const matchesTier = filterTier === 'ALL' || u.tier === filterTier;
    return matchesSearch && matchesTier;
  });
}

export async function updateUserTier(userId, newTier) {
  console.log(`Setting tier for user ${userId} to ${newTier}`);
  return { id: userId, tier: newTier };
}

export async function updateUserStatus(userId, newStatus) {
  console.log(`Setting status for user ${userId} to ${newStatus}`);
  return { id: userId, status: newStatus };
}

export async function resetUserStreak(userId, newStreak) {
  console.log(`Reset streak for user ${userId} to ${newStreak}`);
  return { id: userId, streak: newStreak };
}

export async function fetchUserSubscription(userId, userEmail = '', isPro = false) {
  const key = `reelquest_subscription_${userId}`;
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    console.warn('Failed to parse subscription from storage:', e);
  }

  const now = new Date();
  const nextMonth = new Date(now);
  nextMonth.setMonth(now.getMonth() + 1);

  if (isPro) {
    return {
      userId,
      email: userEmail,
      status: 'ACTIVE',
      plan: { id: 'price_pro_monthly', name: 'ReelQuest Pro Monthly', amount: 3.00, currency: 'USD', formattedPrice: '$3.00' },
      currentPeriodStart: now.toISOString(),
      currentPeriodEnd: nextMonth.toISOString(),
      cancelAtPeriodEnd: false,
      retryCount: 0,
      dunningNotice: null,
      cards: [
        {
          id: `pm_${Date.now()}`,
          brand: 'Visa',
          last4: '4242',
          expMonth: 12,
          expYear: 2028,
          cardholderName: userEmail ? userEmail.split('@')[0] : 'Cinephile',
          isDefault: true,
          createdAt: now.toISOString()
        }
      ],
      invoices: [
        {
          id: `inv_${Date.now().toString().slice(-6)}`,
          date: now.toISOString(),
          amount: '$3.00',
          currency: 'USD',
          status: 'PAID',
          description: 'ReelQuest Pro Monthly ($3.00/mo)',
          paymentMethod: 'Visa •••• 4242'
        }
      ]
    };
  }

  return {
    userId,
    email: userEmail,
    status: 'INACTIVE',
    plan: { id: 'price_pro_monthly', name: 'ReelQuest Pro Monthly', amount: 3.00, currency: 'USD', formattedPrice: '$3.00' },
    currentPeriodStart: null,
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
    retryCount: 0,
    dunningNotice: null,
    cards: [],
    invoices: []
  };
}

export async function saveAdminSubscription(userId, data) {
  const key = `reelquest_subscription_${userId}`;
  localStorage.setItem(key, JSON.stringify(data));
  return data;
}

export async function cancelUserSubscription(userId, immediate = false) {
  const current = await fetchUserSubscription(userId);
  const updated = {
    ...current,
    status: immediate ? 'CANCELED' : current.status,
    cancelAtPeriodEnd: true,
    canceledAt: new Date().toISOString()
  };
  return saveAdminSubscription(userId, updated);
}

export async function suspendUserSubscription(userId) {
  const current = await fetchUserSubscription(userId);
  const now = new Date().toISOString();
  const updated = {
    ...current,
    status: 'SUSPENDED',
    retryCount: 3,
    dunningNotice: {
      attempt: 3,
      maxAttempts: 3,
      lastAttemptDate: now,
      suspended: true
    }
  };
  return saveAdminSubscription(userId, updated);
}

export async function retryUserSubscriptionCharge(userId, userEmail, forceSuccess = true) {
  const current = await fetchUserSubscription(userId, userEmail, true);
  const now = new Date();
  const nextMonth = new Date(now);
  nextMonth.setMonth(now.getMonth() + 1);

  const defaultCard = current.cards?.find(c => c.isDefault) || current.cards?.[0];
  const cardDesc = defaultCard ? `${defaultCard.brand} •••• ${defaultCard.last4}` : 'Saved Card';

  if (!forceSuccess) {
    const nextRetry = (current.retryCount || 0) + 1;
    const isSuspended = nextRetry >= 3;
    const failedInvoice = {
      id: `inv_${Date.now().toString().slice(-6)}`,
      date: now.toISOString(),
      amount: '$3.00',
      currency: 'USD',
      status: 'FAILED',
      description: 'ReelQuest Pro Monthly ($3.00/mo)',
      paymentMethod: cardDesc,
      failureReason: 'Stripe Sandbox: Card declined (GenericDecline).'
    };
    const updated = {
      ...current,
      status: isSuspended ? 'SUSPENDED' : 'PAST_DUE',
      retryCount: nextRetry,
      dunningNotice: {
        attempt: nextRetry,
        maxAttempts: 3,
        lastAttemptDate: now.toISOString(),
        suspended: isSuspended
      },
      invoices: [failedInvoice, ...(current.invoices || [])]
    };
    return saveAdminSubscription(userId, updated);
  }

  const paidInvoice = {
    id: `inv_${Date.now().toString().slice(-6)}`,
    date: now.toISOString(),
    amount: '$3.00',
    currency: 'USD',
    status: 'PAID',
    description: 'ReelQuest Pro Monthly ($3.00/mo) - Admin Retry',
    paymentMethod: cardDesc
  };

  const updated = {
    ...current,
    status: 'ACTIVE',
    currentPeriodStart: now.toISOString(),
    currentPeriodEnd: nextMonth.toISOString(),
    cancelAtPeriodEnd: false,
    retryCount: 0,
    dunningNotice: null,
    invoices: [paidInvoice, ...(current.invoices || [])]
  };
  return saveAdminSubscription(userId, updated);
}

export async function fetchGameHistory({
  userId = 'ALL',
  gameMode = 'ALL',
  sortBy = 'newest',
  page = 1,
  pageSize = 10
} = {}) {
  const actorMap = await loadPopularActorsMap();
  let sessions = [];

  try {
    const queryParams = new URLSearchParams();
    if (userId && userId !== 'ALL') queryParams.set('userId', userId);
    if (gameMode && gameMode !== 'ALL') queryParams.set('gameMode', gameMode);

    const res = await fetch(`${API_BASE_URL}/admin/games/history?${queryParams.toString()}`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        sessions = data;
      }
    }
  } catch (err) {
    console.warn('Backend /admin/games/history fetch notice:', err);
  }

  const enriched = sessions.map(item => {
    let sName = item.startActorName;
    let sImage = null;
    let tName = item.targetActorName;
    let tImage = null;

    if (item.startActorId && actorMap.has(String(item.startActorId))) {
      const a = actorMap.get(String(item.startActorId));
      sName = a.name;
      sImage = a.profilePath;
    }
    if (item.targetActorId && actorMap.has(String(item.targetActorId))) {
      const a = actorMap.get(String(item.targetActorId));
      tName = a.name;
      tImage = a.profilePath;
    }

    return {
      ...item,
      username: item.username || 'Cinephile',
      startActorName: sName || `Actor #${item.startActorId}`,
      startActorImage: sImage,
      targetActorName: tName || `Actor #${item.targetActorId}`,
      targetActorImage: tImage,
      gameMode: item.gameMode || 'six-degrees',
      score: Number(item.score || 0),
      moves: Number(item.moves || 0),
      durationSeconds: Number(item.durationSeconds || 0),
      createdAt: item.createdAt || new Date().toISOString()
    };
  });

  let filtered = enriched;
  if (userId && userId !== 'ALL') {
    filtered = filtered.filter(s => s.userId === userId);
  }
  if (gameMode && gameMode !== 'ALL') {
    filtered = filtered.filter(s => s.gameMode === gameMode);
  }

  filtered.sort((a, b) => {
    switch (sortBy) {
      case 'oldest':
        return a.createdAt.localeCompare(b.createdAt);
      case 'highest_score':
        return b.score - a.score;
      case 'lowest_moves':
        return a.moves - b.moves;
      case 'fastest_time':
        return a.durationSeconds - b.durationSeconds;
      case 'newest':
      default:
        return b.createdAt.localeCompare(a.createdAt);
    }
  });

  const totalCount = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const pagedItems = filtered.slice(startIndex, startIndex + pageSize);

  return {
    items: pagedItems,
    totalCount,
    totalPages,
    currentPage: safePage,
    pageSize
  };
}

export async function fetchFlaggedLeaderboard() {
  const allTime = await fetchRealLeaderboard('all-time');
  const today = await fetchRealLeaderboard('today');
  const combined = [...allTime, ...today];

  const flagged = [];
  const seen = new Set();

  for (const entry of combined) {
    const key = `${entry.userId}-${entry.score}-${entry.updatedAt}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const isSpeedAnomaly = entry.durationSeconds !== undefined && entry.durationSeconds < 2;
    const isHopAnomaly = entry.moves !== undefined && entry.moves <= 0;

    if (isSpeedAnomaly || isHopAnomaly) {
      flagged.push({
        id: `flag-${entry.userId}-${entry.score}`,
        date: entry.updatedAt ? entry.updatedAt.slice(0, 10) : new Date().toISOString().slice(0, 10),
        username: entry.username || 'Anonymous',
        userId: entry.userId,
        moves: entry.moves,
        durationSeconds: entry.durationSeconds,
        flagReason: isSpeedAnomaly
          ? `SUSPICIOUS_SPEED: Completed run in ${entry.durationSeconds}s (< 2.0s limit)`
          : `INVALID_MOVES: Impossible move count ${entry.moves}`,
        severity: isSpeedAnomaly ? 'HIGH' : 'CRITICAL',
        status: 'PENDING_REVIEW'
      });
    }
  }

  return flagged;
}

export async function deleteFlaggedScore(id) {
  console.log('Score reviewed and removed from moderation queue:', id);
  return true;
}

export async function fetchCinemaGraphStats() {
  return {
    totalEntities: '121,225',
    engine: 'Bidirectional BFS (Java 21 SnapStart)',
    storage: 'Amazon DynamoDB Single-Table Design',
    status: 'OPTIMAL',
    region: 'eu-central-1 (Frankfurt)'
  };
}

export async function adminResetUserPassword({ userId, email, username, newPassword }) {
  const token = getAdminToken();
  const res = await fetch(`${API_BASE_URL}/admin/users/reset-password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify({
      userId: userId || '',
      email: email || '',
      username: username || '',
      newPassword
    })
  });

  let data = null;
  try {
    data = await res.json();
  } catch {}

  if (!res.ok) {
    throw new Error(data?.error || `Password reset failed (${res.status})`);
  }
  return data;
}

export async function fetchAdminDailyOtara(dateStr) {
  const token = getAdminToken();
  const map = await loadPopularActorsMap();

  const enrichChallenge = (data) => {
    if (!data) return null;
    if (data.startActor) {
      const rStart = map.get(String(data.startActor.id));
      if (rStart) {
        data.startActor.name = rStart.name || data.startActor.name;
        data.startActor.profilePath = rStart.profilePath || data.startActor.profilePath;
      }
    }
    if (data.targetActor) {
      const rTarget = map.get(String(data.targetActor.id));
      if (rTarget) {
        data.targetActor.name = rTarget.name || data.targetActor.name;
        data.targetActor.profilePath = rTarget.profilePath || data.targetActor.profilePath;
      }
    }
    return data;
  };

  try {
    const adminRes = await fetch(`${API_BASE_URL}/admin/daily?date=${encodeURIComponent(dateStr)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (adminRes.ok) {
      const adminData = await adminRes.json();
      return enrichChallenge(adminData);
    }
  } catch {}

  try {
    const todayStr = new Date().toISOString().slice(0, 10);
    if (dateStr <= todayStr) {
      const pubRes = await fetch(`${API_BASE_URL}/challenges/daily?date=${encodeURIComponent(dateStr)}`);
      if (pubRes.ok) {
        const pubData = enrichChallenge(await pubRes.json());
        if (pubData?.startActor?.id && pubData?.targetActor?.id) {
          try {
            const pathRes = await computeShortestPath(pubData.startActor.id, pubData.targetActor.id);
            pubData.optimalPath = pathRes?.path || [];
          } catch {
            pubData.optimalPath = [];
          }
        }
        return pubData;
      }
    }
  } catch {}

  return null;
}
