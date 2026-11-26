import React, { createContext, useContext, useEffect, useState } from "react";
import API from "../api";
import { toast } from "sonner";

export interface Product {
  _id: string;
  name: string;
  title?: string;
  description: string;
  price: number;
  mrp?: number | null;
  wholesalePrice?: number;
  category: string;
  subcategory?: string;
  images: string[];
  stock: number;
  rating?: number;
  avgRating?: number;
  sizes?: string[];
  colors?: string[];
  baseOrderCount?: number;
  reviews?: any[];
}

export interface CartItem {
  key?: string;
  productId: string;
  title: string;
  price: number;
  quantity: number;
  image?: string;
  size?: string;
  color?: string;
}

export interface Variant { size?: string; color?: string }

export const cartKey = (item: CartItem) => item.key || `${item.productId}||`;

export interface User {
  _id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  addresses: any[];
  supercoins?: number;
}

export interface StoreSettings {
  codEnabled: boolean;
  onlineEnabled: boolean;
  codFee: number;
  razorpayMode: "live" | "test";
}

interface AppContextType {
  user: User | null;
  authLoading: boolean;
  cart: CartItem[];
  products: Product[];
  categories: any[];
  subcategories: any[];
  fetchProducts: (filters?: any) => Promise<void>;
  addToCart: (product: any, quantity?: number, variant?: Variant) => Promise<boolean>;
  removeFromCart: (key: string) => Promise<void>;
  updateQuantity: (key: string, delta: number) => Promise<void>;
  fetchUser: () => Promise<void>;
  signIn: (token: string) => Promise<void>;
  settings: StoreSettings;
  fetchCart: () => Promise<void>;
  logout: () => void;
  isAuthModalOpen: boolean;
  setAuthModalOpen: (isOpen: boolean) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [isAuthModalOpen, setAuthModalOpen] = useState(false);
  const [settings, setSettings] = useState<StoreSettings>({ codEnabled: true, onlineEnabled: true, codFee: 0, razorpayMode: "test" });

  const fetchUser = async () => {
    if (!localStorage.getItem("token")) { setUser(null); setAuthLoading(false); return; }
    try {
      const res = await API.get("/api/profile");
      setUser(res.data);
    } catch (err: any) {
      if (err.response?.status === 401) localStorage.removeItem("token");
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  };

  const signIn = async (token: string) => {
    localStorage.setItem("token", token);
    await fetchUser();
  };

  const fetchCart = async () => {
    try {
      const res = await API.get("/api/cart");
      setCart(Array.isArray(res.data) ? res.data : []);
    } catch {
      setCart([]);
    }
  };

  const fetchProducts = async (filters: any = {}) => {
    try {
      const res = await API.get("/api/products", { params: filters });
      const data = Array.isArray(res.data) ? res.data : [];
      const normalized = data.map((p: any) => ({
        ...p,
        name: p.name || p.title || "",
        wholesalePrice: p.wholesalePrice ?? undefined,
      }));
      setProducts(normalized);
    } catch (err) {
      console.error("PRODUCT FETCH FAILED", err);
      setProducts([]);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await API.get("/api/categories");
      setCategories(Array.isArray(res.data) ? res.data : []);
    } catch {
      setCategories([]);
    }
  };

  const addToCart = async (product: any, quantity: number = 1, variant: Variant = {}) => {
    if (!user) { setAuthModalOpen(true); return false; }
    try {
      const res = await API.post("/api/cart/add", {
        product: { _id: product._id },
        quantity,
        size: variant.size || "",
        color: variant.color || "",
      });
      setCart(Array.isArray(res.data) ? res.data : []);
      toast.success("Added to cart", { description: product.name || product.title });
      return true;
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Couldn't add to cart");
      return false;
    }
  };

  const removeFromCart = async (key: string) => {
    const item = cart.find((c) => cartKey(c) === key);
    try {
      const res = await API.delete("/api/cart/remove", { data: item?.key ? { key } : { productId: item?.productId } });
      setCart(Array.isArray(res.data) ? res.data : []);
    } catch {
      toast.error("Couldn't remove item");
    }
  };

  const updateQuantity = async (key: string, delta: number) => {
    const item = cart.find((c) => cartKey(c) === key);
    if (!item) return;
    const newQty = Math.max(1, Math.min(50, item.quantity + delta));
    if (newQty === item.quantity) return;
    try {
      const res = await API.put("/api/cart/update", item.key ? { key, quantity: newQty } : { productId: item.productId, quantity: newQty });
      setCart(Array.isArray(res.data) ? res.data : []);
    } catch {
      toast.error("Couldn't update quantity");
    }
  };

  const logout = () => {
    localStorage.removeItem("token");
    setUser(null);
    setCart([]);
  };

  useEffect(() => {
    fetchUser();
    fetchCategories();
    fetchProducts();
    API.get("/api/settings").then((r) => setSettings(r.data)).catch(() => {});
    // Fired by the API client when the server rejects the stored token
    const onExpired = () => {
      setUser(null);
      setCart([]);
      toast.error("Your session has ended. Please sign in again.");
      setAuthModalOpen(true);
    };
    window.addEventListener("auth:expired", onExpired);
    return () => window.removeEventListener("auth:expired", onExpired);
  }, []);

  useEffect(() => {
    if (user) fetchCart();
  }, [user]);

  return (
    <AppContext.Provider value={{
      user, authLoading, cart, products, categories,
      subcategories: [],
      fetchProducts, addToCart, removeFromCart, updateQuantity,
      fetchUser, fetchCart, logout, isAuthModalOpen, setAuthModalOpen, signIn, settings,
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useAppContext = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppContext must be used within AppProvider");
  return ctx;
};
