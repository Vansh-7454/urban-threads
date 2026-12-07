"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { SITE_CONFIG } from "@/config/site";
import { useAuth } from "@/context/auth-context";
import type { ApiResponse } from "@/types";
import type {
  CartNotice,
  CartSummary,
  HydratedCart,
  HydratedWishlist,
} from "@/types/cart";
import type { CartItem, Product } from "@/types/storefront";

const CART_STORAGE_KEY = "urban_threads_cart_v1";
const WISHLIST_STORAGE_KEY = "urban_threads_wishlist_v1";
const MAX_LINE_QTY = 20;

interface StoredGuestWishlistEntry {
  productId: string;
  productSlug?: string;
}

interface ToastNotice {
  id: number;
  message: string;
  tone: "success" | "error";
}

export interface CartActionResult {
  ok: boolean;
  error?: string;
}

interface StoreContextValue {
  cart: CartItem[];
  cartSummary: CartSummary;
  cartNotices: CartNotice[];
  dismissCartNotices: () => void;
  wishlistIds: string[];
  wishlistProducts: Product[];
  wishlistLoading: boolean;
  hydrated: boolean;
  syncing: boolean;
  busyItemKey: string | null;
  cartCount: number;
  cartSubtotal: number;
  wishlistCount: number;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  recentlyAddedItem: CartItem | null;
  clearRecentlyAddedItem: () => void;
  refreshCart: () => Promise<void>;
  addToCart: (
    product: Product,
    options: {
      size: string;
      color: string;
      colorHex: string;
      quantity?: number;
      openDrawer?: boolean;
    },
  ) => Promise<CartActionResult>;
  updateCartQuantity: (
    key: string,
    quantity: number,
  ) => Promise<CartActionResult>;
  removeFromCart: (key: string) => Promise<void>;
  clearCart: () => Promise<void>;
  toggleWishlist: (product: Product) => Promise<void>;
  removeFromWishlist: (productId: string) => Promise<void>;
  moveWishlistToCart: (
    product: Product,
    options: { size: string; color: string; colorHex: string },
  ) => Promise<CartActionResult>;
  isInWishlist: (productId: string) => boolean;
}

function computeClientFallbackSummary(items: CartItem[]): CartSummary {
  const freeShippingThreshold = SITE_CONFIG.shipping.freeShippingThresholdInr;
  const standardShippingFee = SITE_CONFIG.shipping.standardShippingFeeInr;

  let itemCount = 0;
  let mrpTotal = 0;
  let subtotal = 0;

  for (const item of items) {
    const qty = Math.max(0, item.quantity);
    const unitMrp =
      item.originalPrice && item.originalPrice > item.price
        ? item.originalPrice
        : item.price;
    itemCount += qty;
    subtotal += item.price * qty;
    mrpTotal += unitMrp * qty;
  }

  const discountTotal = Math.max(0, mrpTotal - subtotal);
  const shippingFee =
    subtotal === 0
      ? 0
      : subtotal >= freeShippingThreshold
        ? 0
        : standardShippingFee;
  const amountToFreeShipping =
    subtotal === 0
      ? freeShippingThreshold
      : Math.max(0, freeShippingThreshold - subtotal);

  return {
    itemCount,
    mrpTotal,
    discountTotal,
    subtotal,
    shippingFee,
    freeShippingThreshold,
    amountToFreeShipping,
    total: subtotal + shippingFee,
    currency: "INR",
  };
}

function getAvailableVariantStock(
  product: Product,
  size: string,
  color: string,
): number {
  if (product.variants && product.variants.length > 0) {
    const matched = product.variants.find(
      (v) =>
        v.size.trim().toLowerCase() === size.trim().toLowerCase() &&
        v.color.trim().toLowerCase() === color.trim().toLowerCase(),
    );
    return matched ? matched.stock : 0;
  }
  return product.stock;
}

function readGuestCartFromStorage(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItem =>
        Boolean(
          item &&
            typeof item === "object" &&
            typeof (item as CartItem).productId === "string" &&
            typeof (item as CartItem).size === "string" &&
            typeof (item as CartItem).color === "string" &&
            typeof (item as CartItem).quantity === "number" &&
            (item as CartItem).quantity > 0,
        ),
    );
  } catch {
    return [];
  }
}

function writeGuestCartToStorage(items: CartItem[]): void {
  if (typeof window === "undefined") return;
  try {
    if (items.length === 0) {
      window.localStorage.removeItem(CART_STORAGE_KEY);
    } else {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function readGuestWishlistFromStorage(): StoredGuestWishlistEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(WISHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];

    const result: StoredGuestWishlistEntry[] = [];
    const seen = new Set<string>();

    for (const entry of parsed) {
      if (typeof entry === "string" && entry.trim()) {
        const id = entry.trim();
        if (!seen.has(id)) {
          seen.add(id);
          result.push({ productId: id });
        }
      } else if (
        entry &&
        typeof entry === "object" &&
        typeof (entry as StoredGuestWishlistEntry).productId === "string"
      ) {
        const id = (entry as StoredGuestWishlistEntry).productId.trim();
        const slug = (entry as StoredGuestWishlistEntry).productSlug?.trim();
        if (id && !seen.has(id)) {
          seen.add(id);
          result.push({ productId: id, productSlug: slug });
        }
      }
    }

    return result;
  } catch {
    return [];
  }
}

function writeGuestWishlistToStorage(
  entries: StoredGuestWishlistEntry[],
): void {
  if (typeof window === "undefined") return;
  try {
    if (entries.length === 0) {
      window.localStorage.removeItem(WISHLIST_STORAGE_KEY);
    } else {
      window.localStorage.setItem(
        WISHLIST_STORAGE_KEY,
        JSON.stringify(entries),
      );
    }
  } catch {
    // Ignore storage quota errors
  }
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();

  const [cart, setCart] = useState<CartItem[]>([]);
  const [serverSummary, setServerSummary] = useState<CartSummary | null>(null);
  const [cartNotices, setCartNotices] = useState<CartNotice[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [wishlistProducts, setWishlistProducts] = useState<Product[]>([]);
  const [wishlistLoading, setWishlistLoading] = useState(true);
  const [hydrated, setHydrated] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [busyItemKey, setBusyItemKey] = useState<string | null>(null);
  const [cartDrawerOpen, setCartDrawerOpenState] = useState(false);
  const [recentlyAddedItem, setRecentlyAddedItem] = useState<CartItem | null>(
    null,
  );
  const [toast, setToast] = useState<ToastNotice | null>(null);

  const syncedUserIdRef = useRef<string | null>(null);
  const wasAuthenticatedRef = useRef<boolean>(false);
  const guestEntriesRef = useRef<StoredGuestWishlistEntry[]>([]);

  const showToast = useCallback(
    (message: string, tone: "success" | "error" = "success") => {
      const id = Date.now();
      setToast({ id, message, tone });
      window.setTimeout(() => {
        setToast((current) => (current?.id === id ? null : current));
      }, 3200);
    },
    [],
  );

  const setCartDrawerOpen = useCallback((open: boolean) => {
    setCartDrawerOpenState(open);
    if (!open) {
      setRecentlyAddedItem(null);
    }
  }, []);

  const clearRecentlyAddedItem = useCallback(() => {
    setRecentlyAddedItem(null);
  }, []);

  const dismissCartNotices = useCallback(() => {
    setCartNotices([]);
  }, []);

  const refreshCart = useCallback(async () => {
    if (!user) {
      const guestCart = readGuestCartFromStorage();
      setCart(guestCart);
      setServerSummary(computeClientFallbackSummary(guestCart));
      return;
    }

    try {
      const res = await fetch("/api/cart", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      });
      const payload = (await res.json()) as ApiResponse<{
        authenticated: boolean;
        cart: HydratedCart;
      }>;
      if (res.ok && payload.success) {
        setCart(payload.data.cart.items);
        setServerSummary(payload.data.cart.summary);
        setCartNotices(payload.data.cart.notices);
      }
    } catch {
      // Ignore transient network errors
    }
  }, [user]);

  const applyHydratedCart = useCallback(
    (hydratedCart: HydratedCart, persistToGuestStorage: boolean) => {
      setCart(hydratedCart.items);
      setServerSummary(hydratedCart.summary);
      if (hydratedCart.notices.length > 0) {
        setCartNotices(hydratedCart.notices);
      }
      if (persistToGuestStorage) {
        writeGuestCartToStorage(hydratedCart.items);
      }
    },
    [],
  );

  const validateGuestCartOnServer = useCallback(
    async (guestItems: CartItem[]) => {
      if (guestItems.length === 0) {
        setServerSummary(computeClientFallbackSummary([]));
        return;
      }

      try {
        const res = await fetch("/api/cart/validate", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            items: guestItems.map((item) => ({
              productId: item.productId,
              productSlug: item.slug,
              selectedSize: item.size,
              selectedColor: item.color,
              quantity: item.quantity,
              priceAtAdd: item.price,
            })),
          }),
        });

        const payload = (await res.json()) as ApiResponse<{
          cart: HydratedCart;
        }>;
        if (res.ok && payload.success) {
          applyHydratedCart(payload.data.cart, true);
        }
      } catch {
        // Keep local guest cart items if offline
      }
    },
    [applyHydratedCart],
  );

  const resolveGuestWishlistOnServer = useCallback(
    async (entries: StoredGuestWishlistEntry[]) => {
      if (entries.length === 0) {
        setWishlistProducts([]);
        setWishlistLoading(false);
        return;
      }

      setWishlistLoading(true);
      try {
        const identifiers = entries.map((e) => e.productId || e.productSlug || "");
        const res = await fetch(
          `/api/wishlist?ids=${encodeURIComponent(identifiers.filter(Boolean).join(","))}`,
          { credentials: "same-origin", cache: "no-store" },
        );
        const payload = (await res.json()) as ApiResponse<{
          authenticated: boolean;
          wishlist: HydratedWishlist;
        }>;
        if (res.ok && payload.success) {
          setWishlistProducts(payload.data.wishlist.products);
          setWishlistIds(payload.data.wishlist.productIds);
          const cleanedEntries = payload.data.wishlist.products.map((p) => ({
            productId: p.id,
            productSlug: p.slug,
          }));
          guestEntriesRef.current = cleanedEntries;
          writeGuestWishlistToStorage(cleanedEntries);
        }
      } catch {
        // Keep local IDs if offline
      } finally {
        setWishlistLoading(false);
      }
    },
    [],
  );

  // Synchronize Cart & Wishlist across Guest <-> Authenticated states
  useEffect(() => {
    if (authLoading) return;

    let cancelled = false;

    async function syncState() {
      // Guest state (initial load or right after logout)
      if (!user) {
        syncedUserIdRef.current = null;
        wasAuthenticatedRef.current = false;

        const guestCart = readGuestCartFromStorage();
        const guestWish = readGuestWishlistFromStorage();
        guestEntriesRef.current = guestWish;

        setCart(guestCart);
        setServerSummary(computeClientFallbackSummary(guestCart));
        setCartNotices([]);
        setWishlistIds(guestWish.map((w) => w.productId));
        setHydrated(true);

        await Promise.all([
          validateGuestCartOnServer(guestCart),
          resolveGuestWishlistOnServer(guestWish),
        ]);
        return;
      }

      // Authenticated customer state (initial load as signed-in user, or right after login/register)
      if (syncedUserIdRef.current === user.id) {
        return;
      }

      syncedUserIdRef.current = user.id;
      wasAuthenticatedRef.current = true;
      setSyncing(true);
      setWishlistLoading(true);

      const guestCart = readGuestCartFromStorage();
      const guestWish = readGuestWishlistFromStorage();

      try {
        const cartPromise =
          guestCart.length > 0
            ? fetch("/api/cart/merge", {
                method: "POST",
                credentials: "same-origin",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  items: guestCart.map((item) => ({
                    productId: item.productId,
                    productSlug: item.slug,
                    selectedSize: item.size,
                    selectedColor: item.color,
                    quantity: item.quantity,
                    priceAtAdd: item.price,
                  })),
                }),
              })
            : fetch("/api/cart", {
                method: "GET",
                credentials: "same-origin",
                cache: "no-store",
              });

        const wishlistPromise =
          guestWish.length > 0
            ? fetch("/api/wishlist/merge", {
                method: "POST",
                credentials: "same-origin",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  items: guestWish.map((w) => ({
                    productId: w.productId,
                    productSlug: w.productSlug,
                  })),
                }),
              })
            : fetch("/api/wishlist", {
                method: "GET",
                credentials: "same-origin",
                cache: "no-store",
              });

        const [cartRes, wishRes] = await Promise.all([
          cartPromise,
          wishlistPromise,
        ]);

        if (cancelled) return;

        const cartJson = (await cartRes.json()) as ApiResponse<{
          cart: HydratedCart;
        }>;

        if (cartRes.ok && cartJson.success) {
          // Clear guest cart from localStorage only after successful MongoDB synchronization
          if (guestCart.length > 0) {
            writeGuestCartToStorage([]);
          }
          applyHydratedCart(cartJson.data.cart, false);
        }

        const wishJson = (await wishRes.json()) as ApiResponse<{
          wishlist: HydratedWishlist;
        }>;

        if (wishRes.ok && wishJson.success) {
          if (guestWish.length > 0) {
            guestEntriesRef.current = [];
            writeGuestWishlistToStorage([]);
          }
          setWishlistIds(wishJson.data.wishlist.productIds);
          setWishlistProducts(wishJson.data.wishlist.products);
        }

        if (guestCart.length > 0 || guestWish.length > 0) {
          showToast("Synced your saved pieces to your account", "success");
        }
      } catch {
        // Preserve guest storage if network request failed
      } finally {
        if (!cancelled) {
          setHydrated(true);
          setSyncing(false);
          setWishlistLoading(false);
        }
      }
    }

    void syncState();

    return () => {
      cancelled = true;
    };
  }, [
    user,
    authLoading,
    applyHydratedCart,
    validateGuestCartOnServer,
    resolveGuestWishlistOnServer,
    showToast,
  ]);

  const addToCart = useCallback(
    async (
      product: Product,
      options: {
        size: string;
        color: string;
        colorHex: string;
        quantity?: number;
        openDrawer?: boolean;
      },
    ): Promise<CartActionResult> => {
      const size = options.size.trim();
      const color = options.color.trim();
      const qty = Math.max(1, Math.floor(options.quantity ?? 1));
      const shouldOpenDrawer = options.openDrawer ?? true;

      if (product.sizes.length > 0 && !size) {
        return { ok: false, error: "Please select a size before adding to bag." };
      }
      if (product.colors.length > 0 && !color) {
        return {
          ok: false,
          error: "Please select a colour before adding to bag.",
        };
      }

      const availableStock = getAvailableVariantStock(product, size, color);
      if (availableStock <= 0) {
        const msg = `${product.name} (${size}) is currently out of stock.`;
        showToast(msg, "error");
        return { ok: false, error: msg };
      }

      // Authenticated customer -> persist to MongoDB `carts`
      if (user) {
        try {
          const res = await fetch("/api/cart", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              productId: product.id,
              productSlug: product.slug,
              selectedSize: size,
              selectedColor: color,
              quantity: qty,
            }),
          });

          const payload = (await res.json()) as ApiResponse<{
            cart: HydratedCart;
          }>;

          if (!res.ok || !payload.success) {
            const errorMsg = !payload.success
              ? payload.error.message
              : "Unable to add this item right now.";
            showToast(errorMsg, "error");
            return { ok: false, error: errorMsg };
          }

          applyHydratedCart(payload.data.cart, false);

          const addedLine =
            payload.data.cart.items.find(
              (item) =>
                (item.productId === product.id || item.slug === product.slug) &&
                item.size.toLowerCase() === size.toLowerCase() &&
                item.color.toLowerCase() === color.toLowerCase(),
            ) ?? null;

          setRecentlyAddedItem(addedLine);
          if (shouldOpenDrawer) {
            setCartDrawerOpenState(true);
          } else {
            showToast(`Added ${product.name} (${size}) to bag`, "success");
          }
          return { ok: true };
        } catch {
          const msg = "Network error while updating your bag. Please try again.";
          showToast(msg, "error");
          return { ok: false, error: msg };
        }
      }

      // Guest -> persist to localStorage and validate with server
      const key = `${product.id}__${size}__${color}`;
      const existing = cart.find(
        (item) =>
          item.productId === product.id &&
          item.size.toLowerCase() === size.toLowerCase() &&
          item.color.toLowerCase() === color.toLowerCase(),
      );

      const currentQty = existing?.quantity ?? 0;
      const nextQty = currentQty + qty;
      const maxAllowed = Math.min(availableStock, MAX_LINE_QTY);

      if (nextQty > availableStock) {
        const msg =
          currentQty > 0
            ? `Only ${availableStock} units available in stock (you already have ${currentQty} in your bag).`
            : `Only ${availableStock} units available in stock.`;
        showToast(msg, "error");
        return { ok: false, error: msg };
      }

      if (nextQty > maxAllowed) {
        const msg = `Maximum ${maxAllowed} units allowed per item.`;
        showToast(msg, "error");
        return { ok: false, error: msg };
      }

      const matchedColor = product.colors.find(
        (c) => c.name.toLowerCase() === color.toLowerCase(),
      );
      const image =
        matchedColor?.image ??
        product.images[0]?.url ??
        "/images/products/supima-tee-ivory.jpg";

      const updatedLine: CartItem = existing
        ? {
            ...existing,
            quantity: nextQty,
            price: product.price,
            originalPrice: product.originalPrice,
            lineSubtotal: product.price * nextQty,
            maxStock: availableStock,
          }
        : {
            key,
            variantId: key,
            productId: product.id,
            slug: product.slug,
            name: product.name,
            price: product.price,
            originalPrice: product.originalPrice,
            lineSubtotal: product.price * nextQty,
            image,
            size,
            color,
            colorHex: options.colorHex,
            quantity: nextQty,
            maxStock: availableStock,
          };

      const nextCart = existing
        ? cart.map((item) => (item.key === existing.key ? updatedLine : item))
        : [...cart, updatedLine];

      setCart(nextCart);
      setServerSummary(computeClientFallbackSummary(nextCart));
      writeGuestCartToStorage(nextCart);
      setRecentlyAddedItem(updatedLine);

      if (shouldOpenDrawer) {
        setCartDrawerOpenState(true);
      } else {
        showToast(`Added ${product.name} (${size}) to bag`, "success");
      }

      void validateGuestCartOnServer(nextCart);
      return { ok: true };
    },
    [user, cart, applyHydratedCart, showToast, validateGuestCartOnServer],
  );

  const removeFromCart = useCallback(
    async (key: string) => {
      setBusyItemKey(key);
      try {
        if (user) {
          const res = await fetch(
            `/api/cart/items/${encodeURIComponent(key)}`,
            {
              method: "DELETE",
              credentials: "same-origin",
            },
          );
          const payload = (await res.json()) as ApiResponse<{
            cart: HydratedCart;
          }>;
          if (res.ok && payload.success) {
            applyHydratedCart(payload.data.cart, false);
            setRecentlyAddedItem((prev) => (prev?.key === key ? null : prev));
            showToast("Removed item from bag", "success");
          } else if (!payload.success) {
            showToast(payload.error.message, "error");
          }
          return;
        }

        const nextCart = cart.filter((item) => item.key !== key);
        setCart(nextCart);
        setServerSummary(computeClientFallbackSummary(nextCart));
        writeGuestCartToStorage(nextCart);
        setRecentlyAddedItem((prev) => (prev?.key === key ? null : prev));
        showToast("Removed item from bag", "success");
      } finally {
        setBusyItemKey(null);
      }
    },
    [user, cart, applyHydratedCart, showToast],
  );

  const updateCartQuantity = useCallback(
    async (key: string, quantity: number): Promise<CartActionResult> => {
      if (quantity <= 0) {
        await removeFromCart(key);
        return { ok: true };
      }

      setBusyItemKey(key);
      try {
        if (user) {
          const res = await fetch(
            `/api/cart/items/${encodeURIComponent(key)}`,
            {
              method: "PATCH",
              credentials: "same-origin",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ quantity }),
            },
          );
          const payload = (await res.json()) as ApiResponse<{
            cart: HydratedCart;
          }>;

          if (!res.ok || !payload.success) {
            const msg = !payload.success
              ? payload.error.message
              : "Unable to update quantity.";
            showToast(msg, "error");
            return { ok: false, error: msg };
          }

          applyHydratedCart(payload.data.cart, false);
          return { ok: true };
        }

        const target = cart.find((item) => item.key === key);
        if (!target) return { ok: false, error: "Item not found in bag." };

        if (quantity > target.maxStock) {
          const msg = `Only ${target.maxStock} units available in stock.`;
          showToast(msg, "error");
          return { ok: false, error: msg };
        }

        const clamped = Math.min(target.maxStock, MAX_LINE_QTY, quantity);
        const nextCart = cart.map((item) =>
          item.key === key
            ? {
                ...item,
                quantity: clamped,
                lineSubtotal: item.price * clamped,
              }
            : item,
        );
        setCart(nextCart);
        setServerSummary(computeClientFallbackSummary(nextCart));
        writeGuestCartToStorage(nextCart);
        void validateGuestCartOnServer(nextCart);
        return { ok: true };
      } finally {
        setBusyItemKey(null);
      }
    },
    [user, cart, removeFromCart, applyHydratedCart, showToast, validateGuestCartOnServer],
  );

  const clearCart = useCallback(async () => {
    setBusyItemKey("__clear__");
    try {
      if (user) {
        const res = await fetch("/api/cart", {
          method: "DELETE",
          credentials: "same-origin",
        });
        const payload = (await res.json()) as ApiResponse<{
          cart: HydratedCart;
        }>;
        if (res.ok && payload.success) {
          applyHydratedCart(payload.data.cart, false);
          setRecentlyAddedItem(null);
        }
        return;
      }

      setCart([]);
      setServerSummary(computeClientFallbackSummary([]));
      writeGuestCartToStorage([]);
      setRecentlyAddedItem(null);
    } finally {
      setBusyItemKey(null);
    }
  }, [user, applyHydratedCart]);

  const removeFromWishlistInternal = useCallback(
    async (productId: string, silent = false) => {
      const prevIds = wishlistIds;
      const prevProducts = wishlistProducts;

      const nextIds = prevIds.filter((id) => id !== productId);
      const nextProducts = prevProducts.filter(
        (p) => p.id !== productId && p.slug !== productId,
      );

      setWishlistIds(nextIds);
      setWishlistProducts(nextProducts);

      if (user) {
        try {
          const res = await fetch(
            `/api/wishlist/${encodeURIComponent(productId)}`,
            {
              method: "DELETE",
              credentials: "same-origin",
            },
          );
          const payload = (await res.json()) as ApiResponse<{
            wishlist: HydratedWishlist;
          }>;
          if (res.ok && payload.success) {
            setWishlistIds(payload.data.wishlist.productIds);
            setWishlistProducts(payload.data.wishlist.products);
            if (!silent) showToast("Removed from wishlist", "success");
          } else {
            setWishlistIds(prevIds);
            setWishlistProducts(prevProducts);
            if (!payload.success) showToast(payload.error.message, "error");
          }
        } catch {
          setWishlistIds(prevIds);
          setWishlistProducts(prevProducts);
          showToast("Unable to update wishlist right now.", "error");
        }
        return;
      }

      const nextGuestEntries = guestEntriesRef.current.filter(
        (e) => e.productId !== productId && e.productSlug !== productId,
      );
      guestEntriesRef.current = nextGuestEntries;
      writeGuestWishlistToStorage(nextGuestEntries);
      if (!silent) showToast("Removed from wishlist", "success");
    },
    [user, wishlistIds, wishlistProducts, showToast],
  );

  const removeFromWishlist = useCallback(
    async (productId: string) => {
      await removeFromWishlistInternal(productId, false);
    },
    [removeFromWishlistInternal],
  );

  const toggleWishlist = useCallback(
    async (product: Product) => {
      const exists =
        wishlistIds.includes(product.id) ||
        wishlistProducts.some(
          (p) => p.id === product.id || p.slug === product.slug,
        );

      if (exists) {
        await removeFromWishlistInternal(product.id, false);
        return;
      }

      // Optimistic add
      const prevIds = wishlistIds;
      const prevProducts = wishlistProducts;

      setWishlistIds((curr) =>
        curr.includes(product.id) ? curr : [...curr, product.id],
      );
      setWishlistProducts((curr) =>
        curr.some((p) => p.id === product.id) ? curr : [...curr, product],
      );

      if (user) {
        try {
          const res = await fetch("/api/wishlist", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              productId: product.id,
              productSlug: product.slug,
            }),
          });
          const payload = (await res.json()) as ApiResponse<{
            wishlist: HydratedWishlist;
          }>;

          if (res.ok && payload.success) {
            setWishlistIds(payload.data.wishlist.productIds);
            setWishlistProducts(payload.data.wishlist.products);
            showToast(`Saved ${product.name} to wishlist`, "success");
          } else {
            setWishlistIds(prevIds);
            setWishlistProducts(prevProducts);
            const msg = !payload.success
              ? payload.error.message
              : "Unable to save to wishlist.";
            showToast(msg, "error");
          }
        } catch {
          setWishlistIds(prevIds);
          setWishlistProducts(prevProducts);
          showToast("Unable to save to wishlist right now.", "error");
        }
        return;
      }

      const nextGuestEntries = [
        ...guestEntriesRef.current.filter(
          (e) => e.productId !== product.id && e.productSlug !== product.slug,
        ),
        { productId: product.id, productSlug: product.slug },
      ];
      guestEntriesRef.current = nextGuestEntries;
      writeGuestWishlistToStorage(nextGuestEntries);
      showToast(`Saved ${product.name} to wishlist`, "success");
    },
    [user, wishlistIds, wishlistProducts, removeFromWishlistInternal, showToast],
  );

  const moveWishlistToCart = useCallback(
    async (
      product: Product,
      options: { size: string; color: string; colorHex: string },
    ): Promise<CartActionResult> => {
      const result = await addToCart(product, {
        ...options,
        quantity: 1,
        openDrawer: true,
      });
      if (result.ok) {
        await removeFromWishlistInternal(product.id, true);
      }
      return result;
    },
    [addToCart, removeFromWishlistInternal],
  );

  const isInWishlist = useCallback(
    (productId: string) => wishlistIds.includes(productId),
    [wishlistIds],
  );

  const cartSummary = useMemo<CartSummary>(() => {
    return serverSummary ?? computeClientFallbackSummary(cart);
  }, [serverSummary, cart]);

  const value = useMemo<StoreContextValue>(() => {
    return {
      cart,
      cartSummary,
      cartNotices,
      dismissCartNotices,
      wishlistIds,
      wishlistProducts,
      wishlistLoading,
      hydrated,
      syncing,
      busyItemKey,
      cartCount: cartSummary.itemCount,
      cartSubtotal: cartSummary.subtotal,
      wishlistCount: wishlistIds.length,
      cartDrawerOpen,
      setCartDrawerOpen,
      recentlyAddedItem,
      clearRecentlyAddedItem,
      refreshCart,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      toggleWishlist,
      removeFromWishlist,
      moveWishlistToCart,
      isInWishlist,
    };
  }, [
    cart,
    cartSummary,
    cartNotices,
    dismissCartNotices,
    wishlistIds,
    wishlistProducts,
    wishlistLoading,
    hydrated,
    syncing,
    busyItemKey,
    cartDrawerOpen,
    setCartDrawerOpen,
    recentlyAddedItem,
    clearRecentlyAddedItem,
    refreshCart,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    toggleWishlist,
    removeFromWishlist,
    moveWishlistToCart,
    isInWishlist,
  ]);

  return (
    <StoreContext.Provider value={value}>
      {children}
      <AnimatePresence>
        {toast ? (
          <motion.div
            key={toast.id}
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.22 }}
            className={`fixed right-4 bottom-4 left-4 z-50 mx-auto flex max-w-sm items-center gap-2.5 rounded-full border px-5 py-3 text-xs font-medium shadow-xl sm:right-5 sm:bottom-5 sm:left-auto sm:mx-0 ${
              toast.tone === "error"
                ? "border-error/45 bg-ivory text-error"
                : "border-sand/35 bg-aubergine text-ivory"
            }`}
          >
            {toast.tone === "error" ? (
              <AlertCircle className="h-4 w-4 shrink-0 text-error" aria-hidden />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-sand" aria-hidden />
            )}
            <span className="truncate">{toast.message}</span>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const context = useContext(StoreContext);
  if (!context) {
    throw new Error("useStore must be used within a StoreProvider");
  }
  return context;
}
