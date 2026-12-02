import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAuth } from "./AuthContext";
import {
  getFavorites,
  addFavoriteService,
  removeFavoriteService,
} from "../services/favoriteService";
import { getErrorMessage } from "../services/api";

const FavoritesContext = createContext(null);

// Keeps the ids of the customer's favorite services in one place, so every
// heart on the site reads from the same list (one request after login,
// not one per card). Must be used inside <AuthProvider>.
export function FavoritesProvider({ children }) {
  const { user } = useAuth();
  const isCustomer = Boolean(user && user.role === "customer");
  const userId = user ? user._id : null;

  const [serviceIds, setServiceIds] = useState(() => new Set());
  const [loaded, setLoaded] = useState(false);
  const busy = useRef(new Set());

  // Load the list after login, and clear it on logout or when another person logs in
  useEffect(() => {
    let cancelled = false;
    setServiceIds(new Set());
    setLoaded(false);

    if (!isCustomer) return undefined;

    getFavorites()
      .then((data) => {
        if (!cancelled) {
          setServiceIds(new Set(data.services.map((item) => String(item.id))));
        }
      })
      .catch(() => {
        // The hearts still work; they just start empty.
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, [isCustomer, userId]);

  const updateLocal = useCallback((serviceId, shouldBeFavorite) => {
    setServiceIds((previous) => {
      const next = new Set(previous);
      if (shouldBeFavorite) next.add(String(serviceId));
      else next.delete(String(serviceId));
      return next;
    });
  }, []);

  // Changes the screen at once, then asks the server. If the server refuses,
  // the screen goes back. Returns { ok, message }.
  const setServiceFavorite = useCallback(
    async (serviceId, shouldBeFavorite) => {
      const key = String(serviceId);
      if (busy.current.has(key)) return { ok: false, message: "" };
      busy.current.add(key);

      updateLocal(key, shouldBeFavorite);

      try {
        if (shouldBeFavorite) await addFavoriteService(key);
        else await removeFavoriteService(key);
        return { ok: true, message: "" };
      } catch (error) {
        const code = error.response && error.response.status;
        const text = getErrorMessage(error);

        // Already saved / already removed: the screen is right, nothing to undo
        if (shouldBeFavorite && code === 409 && /already/i.test(text)) {
          return { ok: true, message: "" };
        }
        if (!shouldBeFavorite && code === 404) {
          return { ok: true, message: "" };
        }

        updateLocal(key, !shouldBeFavorite); // undo
        return { ok: false, message: text };
      } finally {
        busy.current.delete(key);
      }
    },
    [updateLocal]
  );

  const isServiceFavorite = useCallback(
    (serviceId) => serviceIds.has(String(serviceId)),
    [serviceIds]
  );

  const value = useMemo(
    () => ({ isCustomer, loaded, isServiceFavorite, setServiceFavorite }),
    [isCustomer, loaded, isServiceFavorite, setServiceFavorite]
  );

  return (
    <FavoritesContext.Provider value={value}>
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites() {
  const context = useContext(FavoritesContext);
  if (!context) {
    throw new Error("useFavorites must be used inside <FavoritesProvider>.");
  }
  return context;
}