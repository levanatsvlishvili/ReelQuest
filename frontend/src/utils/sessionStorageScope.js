const DEVICE_SCOPE_STORAGE_KEY = 'reelquest_device_guest_scope_v1';

export function getDeviceGuestScope() {
  if (typeof window === 'undefined') return 'device_ssr';
  try {
    let existing = localStorage.getItem(DEVICE_SCOPE_STORAGE_KEY);
    if (!existing) {
      const rand = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      existing = `device_${rand}`;
      localStorage.setItem(DEVICE_SCOPE_STORAGE_KEY, existing);
    }
    return existing;
  } catch {
    return 'device_fallback';
  }
}

export function isAuthenticatedUserId(userId) {
  return Boolean(userId && typeof userId === 'string' && userId !== 'guest' && !userId.startsWith('guest'));
}

export function getStorageScope(userId) {
  if (isAuthenticatedUserId(userId)) {
    return `user_${userId}`;
  }
  return getDeviceGuestScope();
}

export function getScopedGameKey(gamePrefix, dateOrSuffix, userId) {
  const scope = getStorageScope(userId);
  return dateOrSuffix
    ? `${gamePrefix}_${scope}_${dateOrSuffix}`
    : `${gamePrefix}_${scope}`;
}
