const AUTH_KEYS = [
  "user",
  "accessToken",
  "refreshToken",
  "carechrome:active-branch-id",
];

export const AUTH_USER_UPDATED_EVENT = "carechrome:auth-user-updated";

const notifyAuthUserUpdated = () => {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(AUTH_USER_UPDATED_EVENT));
  }
};

function getAvailableStorage(type) {
  if (typeof window === "undefined") return null;

  const storage = type === "local" ? window.localStorage : window.sessionStorage;

  try {
    const testKey = "__carechrome_auth_storage_test__";
    storage.setItem(testKey, "1");
    storage.removeItem(testKey);
    return storage;
  } catch {
    return null;
  }
}

export function isInstalledApp() {
  if (typeof window === "undefined") return false;

  const standaloneMedia =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: standalone)").matches;
  const iosStandalone = window.navigator?.standalone === true;
  const twaMode =
    typeof document !== "undefined" &&
    document.referrer.startsWith("android-app://");

  return Boolean(standaloneMedia || iosStandalone || twaMode);
}

export function getPreferredAuthStorage({ rememberMe = false } = {}) {
  const preferredType = rememberMe || isInstalledApp() ? "local" : "session";
  return getAvailableStorage(preferredType) || getAvailableStorage("session") || getAvailableStorage("local");
}

export function getStoredAccessToken() {
  return (
    getAvailableStorage("local")?.getItem("accessToken") ||
    getAvailableStorage("session")?.getItem("accessToken") ||
    ""
  );
}

export function getStoredRefreshToken() {
  return (
    getAvailableStorage("local")?.getItem("refreshToken") ||
    getAvailableStorage("session")?.getItem("refreshToken") ||
    ""
  );
}

export function getStoredUser() {
  return (
    getAvailableStorage("local")?.getItem("user") ||
    getAvailableStorage("session")?.getItem("user") ||
    ""
  );
}

export function getStoredUserObject() {
  try {
    return JSON.parse(getStoredUser() || "null");
  } catch {
    return null;
  }
}

export function hasStoredSession() {
  return Boolean(getStoredUser() && (getStoredAccessToken() || getStoredRefreshToken()));
}

export function saveAuthSession({
  user,
  accessToken = "",
  refreshToken = "",
  rememberMe = false,
}) {
  const storage = getPreferredAuthStorage({ rememberMe });
  if (!storage) return;

  clearAuthState();
  storage.setItem("user", JSON.stringify(user));
  if (accessToken) {
    storage.setItem("accessToken", accessToken);
  }
  if (refreshToken) {
    storage.setItem("refreshToken", refreshToken);
  }
  notifyAuthUserUpdated();
}

export function updateStoredAccessToken(accessToken) {
  if (!accessToken) return;

  [getAvailableStorage("local"), getAvailableStorage("session")].forEach(
    (storage) => {
      if (!storage) return;
      if (!storage.getItem("user")) return;
      storage.setItem("accessToken", accessToken);
    },
  );
}

export function updateStoredUser(userPatch) {
  [getAvailableStorage("local"), getAvailableStorage("session")].forEach(
    (storage) => {
      if (!storage) return;

      const storedUser = storage.getItem("user");
      if (!storedUser) return;

      try {
        const parsedUser = JSON.parse(storedUser);
        storage.setItem(
          "user",
          JSON.stringify({
            ...parsedUser,
            ...userPatch,
            clinic: {
              ...(parsedUser.clinic || {}),
              ...(userPatch?.clinic || {}),
            },
          }),
        );
      } catch {
        // ignore broken persisted state
      }
    },
  );
  notifyAuthUserUpdated();
}

export function clearAuthState() {
  [getAvailableStorage("local"), getAvailableStorage("session")].forEach((storage) => {
    if (!storage) return;
    AUTH_KEYS.forEach((key) => {
      storage.removeItem(key);
    });
  });

  if (typeof window !== "undefined") {
    try {
      if (window.sessionStorage) {
        window.sessionStorage.clear();
      }
    } catch {
      // ignore
    }

    try {
      if (window.localStorage) {
        const keysToRemove = [];
        for (let i = 0; i < window.localStorage.length; i++) {
          const key = window.localStorage.key(i);
          if (
            key &&
            (key.startsWith("carechrome:draft:") ||
              key.startsWith("carechrome:last-visited-route") ||
              key.startsWith("carechrome:birthday-celebrated:") ||
              key === "carechrome:active-branch-id")
          ) {
            keysToRemove.push(key);
          }
        }
        keysToRemove.forEach((k) => window.localStorage.removeItem(k));
      }
    } catch {
      // ignore
    }
  }
  notifyAuthUserUpdated();
}
