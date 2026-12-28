import { useEffect, useState } from "react";
import {
  AUTH_USER_UPDATED_EVENT,
  clearAuthState,
  getStoredUser,
} from "../utils/authStorage";

const readAuthUser = () => {
  const storedUser = getStoredUser();
  if (!storedUser) return null;

  try {
    return JSON.parse(storedUser);
  } catch {
    clearAuthState();
    return null;
  }
};

export default function useAuthUser() {
  const [user, setUser] = useState(readAuthUser);

  useEffect(() => {
    const syncUser = () => setUser(readAuthUser());
    window.addEventListener(AUTH_USER_UPDATED_EVENT, syncUser);
    window.addEventListener("storage", syncUser);

    return () => {
      window.removeEventListener(AUTH_USER_UPDATED_EVENT, syncUser);
      window.removeEventListener("storage", syncUser);
    };
  }, []);

  return user;
}
