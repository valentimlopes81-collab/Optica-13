// @ts-nocheck
import { useState, useEffect, useRef, useMemo } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { Analytics } from '@vercel/analytics/react';
import { useTranslation } from "react-i18next";
import { SUPPORTED_LANGS } from "./i18n";
import { translateAttr } from "./i18n/productTerms";
import { SALDOS, SALDOS_PLACEHOLDER } from "./saldosData";
import ASSISTANT from "./assistant-keywords.json";
import './global.css';
import {
  Glasses,
  Star,
  Phone,
  Mail,
  MapPin,
  ChevronRight,
  ChevronLeft,
  Calendar,
  Award,
  Clock,
  X,
  CheckCircle,
  Sparkles,
  ArrowRight,
  Filter,
  Search,
  ShoppingBag,
  Eye,
  Send,
  ChevronDown,
  Minus,
  Plus,
  Heart,
  ZoomIn,
  Shield,
  Instagram,
  BookMarked,
} from "lucide-react";

/* ── DATA DE FUNDAÇÃO DA ÓPTICA 13 ─────────────────────────────
   Única fonte de verdade para "X anos de experiência" em todo o site
   (homepage, /exame-de-vista-gratuito, Sobre Nós, e as 5 línguas) — nunca
   escrever um número de anos à mão, usar sempre YEARS_IN_BUSINESS.
   Como o site é pré-renderizado no build (ver scripts/prerender.mjs), o
   número só atualiza no deploy seguinte a cada aniversário — por exemplo,
   passa de 40 para 41 no primeiro deploy a partir de 24/07/2027. */
const FOUNDING_DATE = { year: 1986, month: 7, day: 24 }; // 24 de julho de 1986

function yearsSinceFounding(now = new Date()) {
  let years = now.getFullYear() - FOUNDING_DATE.year;
  const hadAnniversaryThisYear =
    now.getMonth() + 1 > FOUNDING_DATE.month ||
    (now.getMonth() + 1 === FOUNDING_DATE.month && now.getDate() >= FOUNDING_DATE.day);
  if (!hadAnniversaryThisYear) years -= 1;
  return years;
}

const YEARS_IN_BUSINESS = yearsSinceFounding();

/* ── HELPERS ────────────────────────────────────────────────── */
function Img({ src, alt, className, style, priority = false, fallbackSrc }) {
  const [err, setErr] = useState(false);
  // Sempre que a origem muda (ex.: foto real acabada de colocar), volta a tentar.
  useEffect(() => { setErr(false); }, [src]);
  if (err) {
    // Se houver um fallback (ex.: placeholder dos Saldos), mostra-o; caso
    // contrário mantém a antiga caixa cinzenta com "—".
    if (fallbackSrc)
      return (
        <img
          src={fallbackSrc}
          alt={alt}
          className={className}
          style={style}
          loading="lazy"
          decoding="async"
        />
      );
    return (
      <div
        className={`bg-gray-100 flex items-center justify-center ${className}`}
        style={style}
      >
        <span className="text-gray-400 text-xs">—</span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      style={style}
      loading={priority ? "eager" : "lazy"} // Se for priority, carrega no segundo zero!
      decoding="async" // Evita engasgos no scroll
      onError={() => setErr(true)}
    />
  );
}

/* Anima um número a contar a partir de 0 quando entra no viewport.
   O valor inicial é sempre "end" (nunca 0) — é o que fica no HTML
   pré-renderizado (sem JS não há animação, por isso tem de já mostrar o
   número certo) e também o que aparece no instante antes da animação
   arrancar. Só ao entrar no ecrã é que volta a 0 e conta até "end". */
function CountUp({ end, duration = 1500, className, style }) {
  const ref = useRef(null);
  const [value, setValue] = useState(end);
  const started = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setValue(end);
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !started.current) {
            started.current = true;
            setValue(0);
            const start = performance.now();
            const tick = (now) => {
              const progress = Math.min((now - start) / duration, 1);
              setValue(Math.floor(progress * end));
              if (progress < 1) requestAnimationFrame(tick);
              else setValue(end);
            };
            requestAnimationFrame(tick);
            io.unobserve(el);
          }
        });
      },
      { threshold: 0.4 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [end, duration]);

  return (
    <span ref={ref} className={className} style={style}>
      {value}
    </span>
  );
}
/* ── SHOPIFY INTEGRATION ────────────────────────────────────── */

/* ── SHOPIFY (só o cliente Storefront, para o checkout) ────────────────
   O carrinho é 100% nosso (CartDrawer). Ao "Finalizar Compra" criamos um
   checkout na Shopify com os artigos e reencaminhamos para o webUrl. */
const SHOPIFY_DOMAIN = 'dqih6f-80.myshopify.com';
const SHOPIFY_TOKEN = 'a9c7a2f027b84643f7ede12707d4e285';
let _shopifyReady = null;
let _shopifyClient = null;

function ensureShopify() {
  if (_shopifyReady) return _shopifyReady;
  _shopifyReady = new Promise((resolve, reject) => {
    const build = () => {
      try {
        _shopifyClient = window.ShopifyBuy.buildClient({
          domain: SHOPIFY_DOMAIN,
          storefrontAccessToken: SHOPIFY_TOKEN,
        });
        resolve(_shopifyClient);
      } catch (e) { reject(e); }
    };
    if (window.ShopifyBuy && window.ShopifyBuy.buildClient) {
      build();
    } else {
      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://sdks.shopifycdn.com/buy-button/latest/buy-button-storefront.min.js';
      script.onload = build;
      script.onerror = () => reject(new Error('Falha ao carregar a Shopify'));
      document.head.appendChild(script);
    }
  });
  return _shopifyReady;
}

// Encontra o ID (GID) da 1ª variante de um produto, tentando vários formatos de id.
async function fetchFirstVariantId(client, productId) {
  const candidates = [
    String(productId),
    `gid://shopify/Product/${productId}`,
    (typeof btoa === 'function' ? btoa(`gid://shopify/Product/${productId}`) : null),
  ].filter(Boolean);
  for (const id of candidates) {
    try {
      const p = await client.product.fetch(id);
      if (p && p.variants && p.variants[0] && p.variants[0].id) return p.variants[0].id;
    } catch (e) { /* tenta o próximo formato */ }
  }
  return null;
}

// Cria um checkout na Shopify com os artigos do carrinho e vai para lá.
async function checkoutViaShopify(items) {
  const client = await ensureShopify();
  const lineItems = [];
  for (const it of items) {
    const variantId = await fetchFirstVariantId(client, it.shopifyId);
    if (variantId) lineItems.push({ variantId, quantity: it.qty });
  }
  if (!lineItems.length) throw new Error('Sem artigos válidos para checkout');
  const checkout = await client.checkout.create();
  const updated = await client.checkout.addLineItems(checkout.id, lineItems);
  window.location.href = updated.webUrl;
}

function parsePrice(v) {
  const n = parseFloat(String(v).replace(/[^\d.,]/g, '').replace(',', '.'));
  return isNaN(n) ? 0 : n;
}

/* ── Gaveta de carrinho (100% nossa) ─────────────────────────────── */
function CartDrawer({ open, onClose, cart, updateQty, removeFromCart }) {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(false);
  const subtotal = cart.reduce((s, i) => s + parsePrice(i.price) * i.qty, 0);
  const doCheckout = async () => {
    if (!cart.length) return;
    setErr(false); setLoading(true);
    try { await checkoutViaShopify(cart); }
    catch (e) { setErr(true); setLoading(false); }
  };
  return (
    <>
      <div
        onClick={onClose}
        className={`fixed inset-0 z-[60] transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0 pointer-events-none"}`}
        style={{ background: "rgba(0,0,0,0.45)" }}
      />
      <aside
        className={`fixed top-0 right-0 h-full z-[61] bg-white flex flex-col transition-transform duration-300 ${open ? "translate-x-0" : "translate-x-full"}`}
        style={{ width: "min(430px, 92vw)", boxShadow: "-12px 0 40px rgba(0,0,0,0.16)" }}
        aria-hidden={!open}
      >
        <div className="flex items-center justify-between px-6 py-5 border-b" style={{ borderColor: "var(--mist)" }}>
          <p className="uc-label text-sm font-semibold" style={{ color: "var(--forest)" }}>{t("cart.title")}</p>
          <button onClick={onClose} aria-label={t("common.close")} className="p-1 hover:opacity-60"><X size={20} /></button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {cart.length === 0 ? (
            <p className="text-sm" style={{ color: "var(--forest-light)" }}>{t("cart.empty")}</p>
          ) : (
            <div className="space-y-5">
              {cart.map((item) => (
                <div key={item.id} className="flex gap-4">
                  <div className="w-20 h-20 flex-shrink-0 overflow-hidden" style={{ background: "#f5f4f0" }}>
                    <Img src={item.image} alt={item.name} className="w-full h-full object-cover mix-blend-multiply" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold leading-tight" style={{ color: "var(--forest)" }}>{item.name}</p>
                    <p className="text-xs mb-2" style={{ color: "var(--gold)" }}>{item.brand}</p>
                    <div className="inline-flex items-center border" style={{ borderColor: "var(--mist)" }}>
                      <button onClick={() => updateQty(item.id, item.qty - 1)} aria-label={t("common.less")} className="px-2 py-1 hover:bg-gray-100"><Minus size={13} /></button>
                      <span className="px-3 text-sm">{item.qty}</span>
                      <button onClick={() => updateQty(item.id, item.qty + 1)} aria-label={t("common.more")} className="px-2 py-1 hover:bg-gray-100"><Plus size={13} /></button>
                    </div>
                  </div>
                  <div className="text-right flex flex-col items-end justify-between">
                    <p className="font-display text-sm font-semibold" style={{ color: "var(--forest)" }}>€{(parsePrice(item.price) * item.qty).toFixed(2)}</p>
                    <button onClick={() => removeFromCart(item.id)} className="text-[11px] uppercase tracking-wide hover:text-black" style={{ color: "var(--forest-light)" }}>{t("cart.remove")}</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {cart.length > 0 && (
          <div className="px-6 py-5 border-t" style={{ borderColor: "var(--mist)" }}>
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm uppercase tracking-wide" style={{ color: "var(--forest-light)" }}>{t("cart.subtotal")}</span>
              <span className="font-display text-lg font-semibold" style={{ color: "var(--forest)" }}>€{subtotal.toFixed(2)}</span>
            </div>
            {err && <p className="text-xs mb-3" style={{ color: "var(--wine)" }}>{t("cart.checkoutErr")}</p>}
            <button onClick={doCheckout} disabled={loading} className="btn-forest w-full py-4 text-xs font-semibold uppercase tracking-widest">
              {loading ? t("cart.processing") : t("cart.checkout")}
            </button>
            <button onClick={onClose} className="w-full mt-2 py-3 text-xs uppercase tracking-widest" style={{ color: "var(--forest-light)" }}>{t("cart.continue")}</button>
          </div>
        )}
      </aside>
    </>
  );
}

/* ── FAVORITOS (guardados no navegador via localStorage) ───────── */
const FAV_KEY = "optica13_favoritos";
function loadFavorites() {
  try {
    const raw = localStorage.getItem(FAV_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}
const CART_KEY = "optica13_carrinho";
function loadCart() {
  try {
    const raw = localStorage.getItem(CART_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}
function findProductById(id) {
  return QUIZ_PRODUCTS.find((p) => p.id === id) || null;
}

/* ── DRAWER DE FAVORITOS ──────────────────────────────────────── */
function FavoritesDrawer({ open, onClose, favorites, onOpenProduct, onToggleFavorite }) {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(false);

  const items = favorites.map(findProductById).filter(Boolean);

  const sendByEmail = async () => {
    if (!email || items.length === 0) return;
    setSending(true);
    setError(false);
    try {
      const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          service_id: "service_jd2hmsh",
          template_id: "template_5wkk8d9",
          user_id: "r1iXXbQSD6eraiqvx",
          template_params: {
            name: email,
            email: email,
            service: `Os meus Favoritos — Óptica 13: ${items.map((p) => `${p.name} (€${p.price})`).join(", ")}`,
          },
        }),
      });
      if (!res.ok) throw new Error(`EmailJS ${res.status}`);
      setSent(true);
    } catch (e) {
      setError(true);
    } finally {
      setSending(false);
    }
  };

  if (!open) return null;
  return (
    <>
      <div
        className="modal-backdrop fixed inset-0 z-[120]"
        style={{ background: "rgba(10,12,14,0.5)", backdropFilter: "blur(4px)" }}
        onClick={onClose}
      />
      <div
        className="fixed top-0 right-0 h-full w-full sm:w-[420px] z-[130] bg-white flex flex-col slide-right"
        style={{ boxShadow: "-10px 0 40px rgba(0,0,0,0.12)" }}
      >
        <div className="flex items-center justify-between px-6 py-5 border-b" style={{ borderColor: "var(--mist)" }}>
          <p className="uc-label text-sm font-semibold" style={{ color: "var(--forest)" }}>{t("fav.title")} ({items.length})</p>
          <button onClick={onClose} className="p-2 hover:opacity-60" aria-label={t("common.close")}><X size={18} /></button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {items.length === 0 ? (
            <div className="p-10 text-center text-sm leading-relaxed" style={{ color: "var(--forest-light)" }}>
              {t("fav.empty1")}<br />{t("fav.empty2")}
            </div>
          ) : (
            <ul>
              {items.map((p) => (
                <li key={p.id} className="flex items-center gap-4 px-6 py-4 border-b" style={{ borderColor: "var(--mist)" }}>
                  <div className="w-16 h-16 flex-shrink-0 overflow-hidden" style={{ background: "#f2f1ee" }}>
                    <Img src={p.image} alt={p.name} className={`w-full h-full object-cover ${p.originalPrice ? "" : "mix-blend-multiply"}`} />
                  </div>
                  <button onClick={() => { onOpenProduct(p); onClose(); }} className="flex-1 text-left">
                    <p className="text-[11px] uppercase tracking-wide" style={{ color: "var(--forest-light)" }}>{p.brand}</p>
                    <p className="font-semibold text-sm" style={{ color: "var(--forest)" }}>{p.name}</p>
                    <p className="text-sm" style={{ color: "var(--forest)" }}>€{p.price}</p>
                  </button>
                  <button onClick={() => onToggleFavorite(p.id)} aria-label={t("fav.removeAria")} className="p-2 hover:opacity-60">
                    <Heart size={18} fill="var(--wine)" style={{ color: "var(--wine)" }} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {items.length > 0 && (
          <div className="px-6 py-5 border-t" style={{ borderColor: "var(--mist)" }}>
            {sent ? (
              <p className="text-sm text-center" style={{ color: "var(--forest)" }}>{t("fav.sent", { email })}</p>
            ) : (
              <>
                <p className="text-xs mb-2" style={{ color: "var(--forest-light)" }}>{t("fav.getByEmail")}</p>
                <div className="flex gap-2">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t("fav.emailPlaceholder")}
                    className="flex-1 px-3 py-2.5 border text-sm outline-none"
                    style={{ borderColor: "var(--mist)" }}
                  />
                  <button
                    onClick={sendByEmail}
                    disabled={sending || !email}
                    className="btn-forest px-4 py-2.5 text-xs font-semibold uppercase tracking-widest disabled:opacity-50"
                  >
                    {sending ? "..." : t("fav.send")}
                  </button>
                </div>
                {error && <p className="text-xs mt-2" style={{ color: "var(--wine)" }}>{t("fav.sendErr")}</p>}
              </>
            )}
          </div>
        )}
      </div>
    </>
  );
}

/* ── DATA ───────────────────────────────────────────────────── */
const PRODUCTS = {
  men: [
    {
      id: 1,
      name: "Noir Signature",
      shopifyId: "15723698487670",
      rating: 4.7, 
      reviews: 149, 
      badge: "Premium",
      brand: "MindTheLook by Vera Velosa",
      price: 139,
      material: "Acetato de alta qualidade com dobradiças OBE flexUno",
      color: "Preto Brilhante",
      style: "Intelectual / Sofisticado",
      shape: "Retangular",
      faceShape: ["round", "oval"],
      budget: "mid", 
      description:
        "A elegância no seu estado mais puro. O modelo Noir Signature da coleção MindTheLook by Vera Velosa é a escolha definitiva para quem procura um visual sofisticado e intelectual. Com armação em acetato preto brilhante e linhas retangulares sólidas, destaca-se pela sua presença marcante e conforto superior graças às dobradiças flexíveis OBE flexUno. Perfeito para equilibrar rostos redondos ou ovais, especialmente quando combinado com cores quentes.",
      image:
        "https://i.postimg.cc/Z0kfQyS1/P1023073.jpg",
       // NOVA LINHA PARA AS FOTOS EXTRA!
      gallery: [
        "https://i.postimg.cc/pyN0SnHf/P1023074.jpg",
        "https://i.postimg.cc/mhxdnFs7/P1023075.jpg",
        "https://i.postimg.cc/5jcPrFVw/P1023076.jpg",
        "https://i.postimg.cc/9z3xkqh9/P1023077.jpg",
        "https://i.postimg.cc/qvVYbWBv/P1023078.jpg"
      ],
    },
   {
              id: 2,
              name: "Ruby Fusion",
              shopifyId: "15721505358198",
              rating: 4.8,
              reviews: 142,
              brand: "MindTheLook",
              price: 139,
              material: "Acetato",
              color: "Vermelho",
              style: "Moderno",
              shape: "Quadrado",
              faceShape: ["round", "oval"],
              budget: "mid",
              description: "Onde a audácia encontra o equilíbrio. Frente em acetato vermelho translúcido oversized e hastes em azul profundo. Design MindTheLook by Vera Velosa, ideal para criar ângulos e definição no rosto.",
              image: "https://dqih6f-80.myshopify.com/cdn/shop/files/P1023047.jpg?v=1777653438&width=832",
     
     // NOVA LINHA PARA AS FOTOS EXTRA!
      gallery: [
        "https://i.postimg.cc/TY2RPLMN/P1023050.jpg",
        "https://i.postimg.cc/rmCkVcfB/P1023047.jpg"
      ],
     },
    {
      id: 3,
     name: "Ametista Harmony",
      shopifyId: "15723577016694",
      rating: 4.9,
      reviews: 87,
      brand: "MindTheLook",
      price: 139,
      material: "Acetato",
      color: "Transparente", // Coloquei transparente para funcionar com os filtros do site
      style: "Arrojado",
      shape: "Quadrado",
      faceShape: ["round", "oval"],
      budget: "mid",
      description: "Sofisticação arrojada em acetato translúcido lavanda com hastes em amarelo âmbar. Formato quadrado oversized retro e elegante, perfeito para equilibrar rostos redondos ou ovais. Design exclusivo by Vera Velosa (Made in Italy).",
      image: "https://i.postimg.cc/R0kDjfdD/P1023065.jpg",
      
      // NOVA LINHA PARA AS FOTOS EXTRA!
      gallery: [
        "https://i.postimg.cc/CxBpZbvQ/P1023066.jpg",
        "https://i.postimg.cc/kg03WDZz/P1023071.jpg",
        "https://i.postimg.cc/JzfVjtvs/P1023072.jpg"
         ],
     },
    {
      id: 4, 
      shopifyId: "15723736039798", 
      name: "Crystal Aura",
      rating: 4.9, 
      reviews: 128, 
      badge: "Nova Coleção",
      brand: "MindTheLook by Vera Velosa",
      price: 139,
      material: "Acetato Translúcido e Metal Texturado",
      color: "Cristal / Dourado",
      style: "Elegante / Moderno",
      shape: "Cat-eye Suave",
      faceShape: ["round", "oval"],
      budget: "mid", 
      description:
        "Uma fusão perfeita de leveza e luxo. O modelo Crystal Aura destaca-se pela sua armação frontal translúcida que ilumina o rosto, complementada por hastes metálicas douradas com um acabamento texturado exclusivo. Este design cat-eye suave é ideal para elevar o estilo de rostos redondos ou ovais. Para um look radiante, combine-os com uma paleta de cores quentes que realce o brilho sofisticado do dourado.",
      image:"https://i.postimg.cc/nhXWLZdR/P1023080.jpg",

       // NOVA LINHA PARA AS FOTOS EXTRA!
      gallery: [
        "https://i.postimg.cc/y8DGNBff/P1023081.jpg",
        "https://i.postimg.cc/138dzPW7/P1023082.jpg",
        "https://i.postimg.cc/RZWY09P1/P1023084.jpg",
        "https://i.postimg.cc/sDD8t576/P1023085.jpg"
         ],     
    },
   {
  id: 5,
  shopifyId: "15723777851766",
  name: "Sky Apricot Fusion",
  rating: 4.9,
  reviews: 142,
  badge: "Novo",
  brand: "MindTheLook by Vera Velosa",
  price: 139,
  material: "Acetato Premium Translúcido",
  color: "Azul Aquamarine / Pêssego",
  style: "Contemporâneo / Vibrante",
  shape: "Geométrico Suave",
  faceShape: ["round", "oval"],
  budget: "mid",
  description: 
    "Uma fusão audaz da coleção MindTheLook. O modelo Sky Apricot Fusion combina a transparência do azul frontal com o calor das hastes em tom pêssego. Desenhado para favorecer rostos redondos e ovais, este par brilha intensamente quando acompanhado por uma paleta de cores quentes e solares.",
  image: "https://i.postimg.cc/bJmMJJj3/P1023086.jpg", 

      // NOVA LINHA PARA AS FOTOS EXTRA!
      gallery: [
        "https://i.postimg.cc/ZRwgRRhw/P1023087.jpg",
        "https://i.postimg.cc/Kz0Vzzyf/P1023088.jpg",
        "https://i.postimg.cc/1tvTttZH/P1023089.jpg",
        "https://i.postimg.cc/13FLHspX/P1023090.jpg"
         ],     
    },
    {
  id: 6,
  shopifyId: "15724018958710",
  name: "Aureum Navigator",
  rating: 4.9,
  reviews: 128,
  badge: "Premium",
  brand: "MindTheLook by Vera Velosa",
  price: 147,
  material: "Metal Dourado com Hastes Gravadas",
  color: "Dourado / Preto",
  style: "Clássico / Luxo",
  shape: "Aviador Retangular",
  faceShape: ["round", "oval"],
  budget: "mid",
  description: "O epítome do luxo clássico. O Aureum Navigator combina uma estrutura metálica dourada ultra-fina com detalhes gravados nas hastes e o selo de qualidade Made in Italy. Desenhado para conferir estrutura a rostos redondos e ovais, brilha intensamente quando coordenado com paletas de cores quentes e terrosas.",
  image: "https://i.postimg.cc/vBzjTwjZ/P1023115.jpg",

       // NOVA LINHA PARA AS FOTOS EXTRA!
      gallery: [
        "https://i.postimg.cc/26wJyNJz/P1023116.jpg",
        "https://i.postimg.cc/0Qf3j13P/P1023117.jpg",
        "https://i.postimg.cc/Ssr5Rb5m/P1023118.jpg",
        "https://i.postimg.cc/Yqy5QkS2/P1023119.jpg"
         ],     
},
    {
  id: 7,
  shopifyId: "15724037341558",
  name: "Midnight Edge",
  rating: 4.8,
  reviews: 167,
  badge: "Bestseller",
  brand: "MindTheLook by Vera Velosa",
  price: 149,
  material: "Acetato Bold com Detalhes Metálicos",
  color: "Preto Brilhante",
  style: "Urbano / Arrojado",
  shape: "Retangular Wayfarer",
  faceShape: ["round", "oval"],
  budget: "mid",
  description: "Pura autoridade de estilo. O modelo Midnight Edge destaca-se pela sua armação robusta em acetato preto e detalhes prateados icónicos. Ideal para estruturar rostos redondos ou ovais, este par da coleção MindTheLook é o complemento perfeito para um guarda-roupa de tons quentes e sofisticados.",
  image: "https://i.postimg.cc/Sx11wG99/P1023120.jpg",

      // NOVA LINHA PARA AS FOTOS EXTRA!
      gallery: [
        "https://i.postimg.cc/htZZH0md/P1023121.jpg",
        "https://i.postimg.cc/rwZZv94W/P1023122.jpg",
        "https://i.postimg.cc/9QggvB9Z/P1023123.jpg",
        "https://i.postimg.cc/NMHn8rLZ/P1023124.jpg"
         ],     
},
    {
  id: 8,
  shopifyId: "15724067225974",
  name: "Ivory Skyline",
  rating: 4.8,
  reviews: 142,
  badge: "Elegante",
  brand: "MindTheLook by Vera Velosa",
  price: 139,
  material: "Acetato Premium Bicolor",
  color: "Creme Marfim / Azul Marinho",
  style: "Moderno / Executivo",
  shape: "Retangular Suave",
  faceShape: ["round", "oval"],
  budget: "mid",
  description: "Sofisticação moderna com um toque clássico. O modelo Ivory Skyline combina a leveza do tom marfim com a sobriedade do azul marinho. Ideal para estruturar rostos redondos e ovais, esta peça da coleção MindTheLook destaca-se especialmente quando acompanhada por paletas de cores quentes e acessórios dourados.",
  image: "https://i.postimg.cc/t4yJ6hvW/P1023210.jpg",

      // NOVA LINHA PARA AS FOTOS EXTRA!
      gallery: [
        "https://i.postimg.cc/Vk1vtjZB/P1023211.jpg",
        "https://i.postimg.cc/CxY58jr4/P1023212.jpg",
        "https://i.postimg.cc/4xZycz26/P1023213.jpg",
        "https://i.postimg.cc/sfq3Ypx5/P1023214.jpg"
         ],      
},
    ],   // <--- AQUI FECHAS A LISTA "men"

  women: [ // <--- AQUI ABRES A LISTA "women"
  
   {
  id: 9,
  shopifyId: "15724125893418",
  name: "Navy Palette",
  rating: 4.9,
  reviews: 145,
  badge: "Original",
  brand: "MindTheLook by Vera Velosa",
  price: 139,
  material: "Acetato com Dobradiças OBE flexUno",
  color: "Azul Marinho / Mosaico Colorido",
  style: "Criativo / Executivo",
  shape: "Retangular",
  faceShape: ["round", "oval"],
  budget: "mid",
  description: "Onde a sobriedade encontra a expressão artística. O modelo Navy Palette combina uma frente clássica em azul profundo com hastes padronizadas em estilo mosaico. Desenhado para favorecer rostos redondos e ovais, este par da coleção MindTheLook ganha vida quando coordenado com paletas de cores quentes e acessórios vibrantes.",
  image: "https://i.postimg.cc/GtWrsd5R/P1023464-(1).jpg",
  gallery: [
    "https://i.postimg.cc/Y0GM9hbS/P1023465.jpg",
    "https://i.postimg.cc/wMygv70T/P1023466.jpg",
    "https://i.postimg.cc/XqG4JpQj/P1023467.jpg",
    "https://i.postimg.cc/7hGw6fmZ/P1023468.jpg"
  ],
},
    {
      id: 10,
      shopifyId: "15726320091510",
      name: "Havana Bold",
      rating: 4.8,
      reviews: 178,
      badge: "Clássico",
      brand: "MindTheLook by Vera Velosa",
      price: 139,
      material: "Acetato Bold com Detalhes Prateados",
      color: "Tartaruga",
      style: "Retro / Intelectual",
      shape: "Retangular",
      faceShape: ["round", "oval"],
      budget: "mid",
      description: "Um clássico reinventado com ousadia. O Havana Bold destaca-se pela sua armação robusta em acetato padrão tartaruga e rebites prateados retro. Perfeito para estruturar rostos redondos ou ovais, este modelo versátil é um verdadeiro camaleão que se adapta a qualquer guarda-roupa, seja em tons terrosos ou cores vibrantes.",
      image: "https://i.postimg.cc/15bc425m/P1023417-(1).jpg", // Substituir pelos teus links se já os tiveres gerado no postimg
      gallery: [
        "https://i.postimg.cc/4NjbnqN3/P1023419.jpg",
        "https://i.postimg.cc/RV2QqyVv/P1023420.jpg",
        "https://i.postimg.cc/zX4S36XD/P1023421-(1).jpg"
      ],
    },
    /*
    {
      id: 11,
      shopifyId: "15726335263094",
      name: "Retro Circle Havana",
      rating: 4.9,
      reviews: 162,
      badge: "Vintage",
      brand: "MindTheLook by Vera Velosa",
      price: 139,
      material: "Acetato Premium com Rebites Prateados",
      color: "Tartaruga",
      style: "Retro / Intelectual",
      shape: "Redondo",
      faceShape: ["square", "oval"],
      budget: "mid",
      description: "O charme intemporal do design vintage. O modelo Retro Circle Havana destaca-se pela sua armação redonda em padrão tartaruga e a clássica ponte em fechadura. Ideal para suavizar rostos quadrados ou retangulares, esta peça de forte personalidade é o complemento perfeito para coordenados em tons terrosos e quentes.",
      image: "https://i.postimg.cc/cH6c5nsQ/P1023397.jpg", // Lembra-te de trocar pelos teus links reais
      gallery: [
        "https://i.postimg.cc/gJrKBZYq/P1023398.jpg",
        "https://i.postimg.cc/HxjtPypw/P1023399.jpg",
        "https://i.postimg.cc/k4DyhbnN/P1023401.jpg"
      ],
    },
    */
    {
      id: 12,
      shopifyId: "15726347485558", // Atualizar depois com o ID do Shopify
      name: "Pantos Havana",
      rating: 4.8,
      reviews: 184,
      badge: "Clássico",
      brand: "MindTheLook by Vera Velosa",
      price: 139,
      material: "Acetato Escuro com Dobradiças OBE flexUno",
      color: "Tartaruga",
      style: "Intelectual / Retro",
      shape: "Pantos Suave",
      faceShape: ["square", "oval"],
      budget: "mid",
      description: "A essência do estilo intelectual chic. O modelo Pantos Havana recupera o clássico formato arredondado, enriquecido por um padrão tartaruga profundo e distintos rebites prateados quadrados. Com dobradiças flexíveis para conforto extremo, este modelo é perfeito para suavizar rostos quadrados e combina brilhantemente com tons neutros, camel ou verde esmeralda.",
      image: "https://i.postimg.cc/c4WnvnVV/P1023391.jpg", // Substituir pelos teus links reais
      gallery: [
        "https://i.postimg.cc/fTs9V96r/P1023392.jpg",
        "https://i.postimg.cc/dtFyhyzH/P1023393.jpg",
        "https://i.postimg.cc/kXCb2bkj/P1023394.jpg",
        "https://i.postimg.cc/yYKZDZwp/P1023395.jpg"
      ],
    },
    {
      id: 13,
      shopifyId: "15726358167926",
      name: "Hexa Noir",
      rating: 4.8,
      reviews: 156, // Reviews entre 100 e 200, conforme pediste
      badge: "Tendência",
      brand: "MindTheLook by Vera Velosa",
      price: 149,
      material: "Metal Ultrafino",
      color: "Preto",
      style: "Minimalista / Moderno",
      shape: "Geométrico",
      faceShape: ["round", "oval"],
      budget: "mid",
      description: "Minimalismo com atitude arquitetónica. O modelo Hexa Noir apresenta uma estrutura metálica negra ultrafina com um formato geométrico moderno. Incrivelmente leve e com plaquetas ajustáveis, é a peça ideal para adicionar ângulos e definição a rostos redondos e ovais. Uma aposta segura para looks urbanos e sofisticados.",
      image: "https://i.postimg.cc/nztH3vKd/P1023385.jpg", // Substituir pelo teu link real
      gallery: [
        "https://i.postimg.cc/8c4PJj6R/P1023386.jpg",
        "https://i.postimg.cc/vThHgcVL/P1023387.jpg",
        "https://i.postimg.cc/6qc52yvV/P1023388.jpg",
        "https://i.postimg.cc/RhdV6NHL/P1023389.jpg"
      ],
    },
    {
      id: 14,
      shopifyId: "15726366392694", // Atualizar depois
      name: "Onyx Halo",
      rating: 4.9,
      reviews: 172,
      badge: "Elegante",
      brand: "MindTheLook by Vera Velosa",
      price: 149,
      material: "Metal Premium com Detalhe Joalharia",
      color: "Preto / Dourado",
      style: "Luxo / Clássico",
      shape: "Redondo",
      faceShape: ["square", "oval"],
      budget: "mid",
      description: "Uma verdadeira peça de joalharia para o olhar. O modelo Onyx Halo combina a leveza do metal dourado com um elegante contorno negro nas lentes e um detalhe geométrico sofisticado nas hastes. Ideal para suavizar rostos quadrados e perfeito para elevar qualquer look, harmonizando de forma divinal com acessórios dourados.",
      image: "https://i.postimg.cc/0231tYPn/P1023379.jpg", // Substituir pelos teus links reais
      gallery: [
        "https://i.postimg.cc/65SxHrtv/P1023380.jpg",
        "https://i.postimg.cc/bNMf6xpS/P1023381.jpg",
        "https://i.postimg.cc/fTFQHcD0/P1023382.jpg",
        "https://i.postimg.cc/J4gCTNMJ/P1023383.jpg"
      ],
    },
    {
      id: 15,
      shopifyId: "15726394835318", // Atualizar depois
      name: "Noir Heritage",
      rating: 4.8,
      reviews: 158,
      badge: "Clássico",
      brand: "MindTheLook by Vera Velosa",
      price: 139,
      material: "Acetato Preto Brilhante",
      color: "Preto",
      style: "Retro / Intelectual",
      shape: "Pantos / Redondo",
      faceShape: ["square", "oval"],
      budget: "mid",
      description: "Um ícone que transcende tendências. O Noir Heritage em acetato preto brilhante recupera o formato vintage arredondado com a icónica ponte em fechadura e rebites prateados autênticos. Ideal para suavizar rostos quadrados ou retangulares, é a peça mais versátil da coleção, combinando na perfeição com qualquer paleta de cores ou estilo pessoal.",
      image: "https://i.postimg.cc/K8wLvHFz/P1023316.jpg", // Lembra-te de trocar pelos links reais do postimg
      gallery: [
        "https://i.postimg.cc/HkR5shHk/P1023317.jpg",
        "https://i.postimg.cc/0yFm2Bx2/P1023318.jpg",
        "https://i.postimg.cc/GmVYh5rp/P1023320.jpg"
      ],
    },
    {
      id: 16,
      shopifyId: "15726400438646", // Atualizar depois
      name: "Noir Magenta",
      rating: 4.8,
      reviews: 134,
      badge: "Criativo",
      brand: "MindTheLook by Vera Velosa",
      price: 139,
      material: "Acetato com Bloco de Cor",
      color: "Preto / Magenta",
      style: "Moderno / Arrojado",
      shape: "Quadrado Suave",
      faceShape: ["round", "oval"],
      budget: "mid",
      description: "O clássico preto com uma surpresa de perfil. O modelo Noir Magenta apresenta uma frente sólida e elegante em acetato negro, complementada por hastes com um vibrante bloco de cor em magenta e bege. Ideal para estruturar rostos redondos ou ovais, é a escolha perfeita para quem gosta de detalhes únicos e cheios de atitude.",
      image: "https://i.postimg.cc/NMpjLKTV/P1023221.jpg", // Lembra-te de trocar pelos links reais
      gallery: [
        "https://i.postimg.cc/262S31vG/P1023222.jpg",
        "https://i.postimg.cc/50n2jXvm/P1023223.jpg",
        "https://i.postimg.cc/G2qm94YQ/P1023224.jpg",
        "https://i.postimg.cc/vB3ZD49t/P1023225.jpg"
      ],
    },
    {
    id: 17,
      shopifyId: "15726409941366", // Atualizar depois
      name: "Ocean Mosaic",
      rating: 4.8,
      reviews: 148,
      badge: "Vibrante",
      brand: "MindTheLook by Vera Velosa",
      price: 139,
      material: "Acetato Premium",
      color: "Azul Mosaico",
      style: "Criativo / Moderno",
      shape: "Borboleta Suave",
      faceShape: ["round", "oval"],
      budget: "mid",
      description: "Uma afirmação de estilo e criatividade. O modelo Ocean Mosaic cativa com a sua frente num padrão vibrante de tons azuis e violetas, em perfeito equilíbrio com as hastes num azul profundo sólido. O formato borboleta suave levanta o olhar, sendo ideal para favorecer rostos redondos ou ovais. Uma peça de destaque para quem adora originalidade.",
      image: "https://i.postimg.cc/Kvgmhqqy/P1023226.jpg", // Substituir pelos teus links reais
      gallery: [
        "https://i.postimg.cc/YqmtBnXZ/P1023227.jpg",
        "https://i.postimg.cc/8PrTgKyx/P1023228.jpg",
        "https://i.postimg.cc/J4BRC6Td/P1023229.jpg",
        "https://i.postimg.cc/ZKyJz7fg/P1023230.jpg"
      ],
},
    {
      id: 18,
      shopifyId: "15726420296054", // Atualizar depois com o ID do Shopify
      name: "Havana Color Block",
      rating: 4.8,
      reviews: 142,
      badge: "Dinâmico",
      brand: "MindTheLook by Vera Velosa",
      price: 139,
      material: "Acetato Premium com Detalhe de Cor",
      color: "Tartaruga / Vermelho e Azul",
      style: "Moderno / Casual Chic",
      shape: "Quadrado Suave",
      faceShape: ["round", "oval"],
      budget: "mid",
      description: "A reinvenção do clássico com energia moderna. O modelo Havana Color Block funde a elegância do acetato tartaruga escuro com um detalhe surpreendente nas hastes em blocos de cor vermelho e azul. Ideal para dar estrutura a rostos redondos e ovais, é a escolha perfeita para quem procura um look que transita na perfeição do escritório para o fim de semana.",
      image: "https://i.postimg.cc/CLYp9hqF/P1023233.jpg", // Lembra-te de trocar pelos links reais!
      gallery: [
        "https://i.postimg.cc/DyF3RvXh/P1023234.jpg",
        "https://i.postimg.cc/7YDrjH2y/P1023235.jpg",
        "https://i.postimg.cc/7YDrjH2r/P1023236.jpg",
        "https://i.postimg.cc/zX5Y4zg5/P1023237.jpg"
      ],
},
    {
      id: 19,
      shopifyId: "15726426489206", // Atualizar depois
      name: "Feline Noir",
      rating: 4.9,
      reviews: 165,
      badge: "Glamour",
      brand: "MindTheLook by Vera Velosa",
      price: 139,
      material: "Acetato Bold Brilhante",
      color: "Preto",
      style: "Arrojado / Glamour",
      shape: "Cat-Eye",
      faceShape: ["round", "oval", "heart"],
      budget: "mid",
      description: "Puro glamour e feminilidade. O modelo Feline Noir destaca-se pelo seu formato olho de gato vincado em acetato preto espesso. Famoso por criar um efeito de 'lifting' no olhar, é a escolha perfeita para destacar as maçãs do rosto em rostos redondos, ovais ou coração. Uma armação de poder para mulheres com atitude.",
      image: "https://i.postimg.cc/m2dpVB3K/P1023276.jpg", // Substituir pelos teus links
      gallery: [
        "https://i.postimg.cc/Kv9pQx7H/P1023277.jpg",
        "https://i.postimg.cc/15W7Ms0W/P1023278.jpg",
        "https://i.postimg.cc/X721x4K1/P1023280.jpg",
        "https://i.postimg.cc/X721x4KQ/P1023281.jpg"
      ],
}, 
    {
      id: 20,
      gender: "", // Propriedade fantasma
      shopifyId: "15745550451062", // Atualizar depois
      name: "Havana Dynamic",
      rating: 4.8,
      reviews: 154,
      badge: "Dinâmico",
      brand: "MindTheLook by Vera Velosa",
      price: 139,
      material: "Acetato Premium com Bloco de Cor",
      color: "Tartaruga / Vermelho e Azul",
      style: "Casual Chic / Moderno",
      shape: "Pantos",
      faceShape: ["square", "oval"],
      budget: "mid",
      description: "A fusão perfeita entre tradição e originalidade. O modelo Havana Dynamic apresenta uma frente clássica em tartaruga escuro, contrastando com hastes desportivas com blocos de cor em vermelho e azul. O seu formato arredondado é ideal para suavizar rostos quadrados ou retangulares. Uma aposta cheia de atitude para os seus looks casuais.",
      image: "https://i.postimg.cc/d0x9NMRs/1.jpg", // Substituir pelo link real
      gallery: [
        "https://i.postimg.cc/T1TD2CfD/1-1.png",
        "https://i.postimg.cc/FzGJY3HD/1-2.png",
        "https://i.postimg.cc/sxKZM7gK/1-3.png"
      ],
},
    {
      id: 21,
      gender: "", 
      shopifyId: "15745646461302", // Atualizar depois
      name: "Iconic Shadow",
      rating: 4.9,
      reviews: 192,
      badge: "Glamour",
      brand: "MindTheLook by Vera Velosa",
      price: 139,
      material: "Acetato Premium",
      color: "Preto",
      style: "Glamour / Clássico",
      shape: "Cat-Eye",
      faceShape: ["round", "oval", "heart"],
      budget: "mid",
      description: "Glamour intemporal para o seu rosto. O modelo Iconic Shadow destaca-se pelo seu formato cat-eye arrojado em acetato preto de alta densidade e lentes em degradé. Um acessório indispensável que levanta o olhar e confere uma atitude poderosa. Ideal para rostos redondos, ovais ou coração.",
      image: "https://i.postimg.cc/FFWJjbxx/2.png", // Substituir pelos teus links reais
      gallery: [
        "https://i.postimg.cc/Bb6LrtJT/2-1.png",
        "https://i.postimg.cc/qq5h40Rg/2-2.png"
      ],
},
        {
      id: 22,
      gender: "", 
      shopifyId: "15745654096246", // Atualizar depois
      name: "Ultem Hexa",
      rating: 4.9,
      reviews: 141,
      badge: "Tecnologia",
      brand: "MindTheLook by Vera Velosa",
      price: 139,
      material: "Ultem (Material de Alta Performance)",
      color: "Preto",
      style: "Vanguardista / Minimalista",
      shape: "Hexagonal",
      faceShape: ["round", "oval"],
      budget: "mid",
      description: "A vanguarda da ótica ao seu dispor. O modelo Ultem Hexa é fabricado em material de tecnologia aeroespacial, garantindo uma leveza incomparável e flexibilidade extrema. O seu formato hexagonal moderno cria ângulos que definem rostos arredondados, enquanto a sua construção robusta oferece durabilidade superior. Uma escolha inteligente para quem não abdica de conforto e estilo.",
      image: "https://i.postimg.cc/YSz5vzFK/3.png", // Substituir pelo teu link real
      gallery: [
        "https://i.postimg.cc/7L4vPWf5/3-1.png",
        "https://i.postimg.cc/257s17Zx/3-2.png",
        "https://i.postimg.cc/MGmCnmBW/3-3.png",
        "https://i.postimg.cc/3RrPm0XV/3-4.png",
        "https://i.postimg.cc/FKVMYVL8/3-5.png"
      ],
},
        {
      id: 23,
      gender: "", 
      shopifyId: "15745666482550", // Atualizar depois
      name: "Vintage Cat-Havana",
      rating: 4.8,
      reviews: 139,
      badge: "Clássico",
      brand: "MindTheLook by Vera Velosa",
      price: 149,
      material: "Acetato Premium",
      color: "Tartaruga",
      style: "Retro / Glamour",
      shape: "Cat-Eye Estruturado",
      faceShape: ["round", "oval", "heart"],
      budget: "mid",
      description: "Glamour intemporal com um toque retro. O modelo Vintage Cat-Havana combina o icónico formato olho de gato com um padrão tartaruga rico e sofisticado. Desenhado para levantar o olhar e definir rostos redondos ou ovais, é uma peça de autor que alia conforto a uma presença inconfundível. Fabricado com a excelência do design italiano.",
      image: "https://i.postimg.cc/gjfWdcCQ/4.png", // Substituir pelos teus links reais
      gallery: [
        "https://i.postimg.cc/QCR3sN2q/4-1.png",
        "https://i.postimg.cc/KcVFtQ12/4-2.png",
        "https://i.postimg.cc/8k3DLw7G/4-3.png",
        "https://i.postimg.cc/8k3DLw7D/4-4.png"
      ],
},
       /* {
      id: 24,
      gender: "", 
      shopifyId: "15745681555830", // Atualizar depois com o ID do Shopify
      name: "Teal Horizon",
      rating: 4.8,
      reviews: 162,
      badge: "Statement",
      brand: "MindTheLook by Vera Velosa",
      price: 149,
      material: "Acetato Premium Bicolor",
      color: "Azul Petróleo / Mosaico",
      style: "Fashion / Arrojado",
      shape: "Cat-Eye",
      faceShape: ["round", "oval", "heart"],
      budget: "high",
      description: "Uma verdadeira peça de 'statement' para o seu olhar. O modelo Teal Horizon deslumbra com o seu formato cat-eye estruturado e um design bicolor único: topo em azul petróleo vibrante e base em padrão mosaico escuro. Criado para levantar a expressão facial, é o acessório ideal para transformar instantaneamente qualquer look num visual de alta moda.",
      image: "https://i.postimg.cc/fLVdgBD0/5.png", // Substituir pelo link real gerado
      gallery: [
        "https://i.postimg.cc/mDP968Bg/5-1.png",
        "https://i.postimg.cc/JnsXdPMD/5-2.png",
        "https://i.postimg.cc/638Z1Ytv/5-3.png"
      ],
},*/
   {
      id: 25, 
      gender: "", 
      shopifyId: "15751421690230", // Atualizar depois
      name: "Cosmic Noir (2-in-1)",
      rating: 4.9,
      reviews: 188,
      badge: "2-em-1",
      brand: "MindTheLook by Vera Velosa",
      price: 139,
      material: "Acetato Premium com Clip-On Magnético",
      color: "Preto / Padrão Cósmico",
      style: "Prático / Glamour",
      shape: "Cat-Eye Bold",
      faceShape: ["round", "oval", "heart"],
      budget: "high",
      description: "Praticidade aliada ao glamour absoluto. O Cosmic Noir é um modelo 2-em-1: uma elegante armação cat-eye em preto sólido que se transforma instantaneamente nuns óculos de sol arrojados graças ao seu clip-on magnético com padrão de flocos brilhantes. O formato perfeito para criar um efeito 'lifting' no rosto, garantindo que está sempre pronta para qualquer ambiente.",
      image: "https://i.postimg.cc/65sxCkhx/6.png", // Substituir pelo link real
      gallery: [
        "https://i.postimg.cc/bNXf1793/6-2.png",
        "https://i.postimg.cc/7Yg89KKR/6-1.png",
        "https://i.postimg.cc/dtMcGbjN/6-3.png"
      ],
},
    /* {
      id: 26, // Substituir pelo ID correto na tua lista
      gender: "", 
      shopifyId: "15751425196406", // Atualizar depois
      name: "Ultem Havana (2-in-1)",
      rating: 4.9,
      reviews: 176,
      badge: "2-em-1",
      brand: "MindTheLook by Vera Velosa",
      price: 139, // Como é 2-em-1 e Ultem, sugeri o preço premium
      material: "Ultem Premium com Clip-On Magnético",
      color: "Tartaruga",
      style: "Prático / Clássico",
      shape: "Quadrado Oversize",
      faceShape: ["round", "oval"],
      budget: "high",
      description: "A inteligência do design em formato de óculos. Fabricado em ULTEM ultra-leve e flexível, o modelo Ultem Havana apresenta um formato quadrado oversize em padrão tartaruga. Graças ao seu clipe magnético integrado, transforma-se instantaneamente nuns sofisticados óculos de sol. Ideal para rostos redondos e ovais, é o derradeiro acessório para quem valoriza conforto e praticidade no dia a dia.",
      image: "https://i.postimg.cc/Yqyn1YHP/7.png", // Substituir pelo link real gerado
      gallery: [
        "https://i.postimg.cc/8PnKhMS3/7-2.png",
        "https://i.postimg.cc/RVbscKBk/7-1.png"
      ],
},*/
    {
      id: 27, // Confirma se é o 29 na tua lista
      gender: "", 
      shopifyId: "15751431225718", // Atualizar depois com o ID do Shopify
      name: "Pantos Flex Dark Havana",
      rating: 4.8,
      reviews: 147,
      badge: "Conforto",
      brand: "MindTheLook by Vera Velosa",
      price: 139,
      material: "Acetato Premium com Dobradiças OBE flexUno",
      color: "Tartaruga Escuro",
      style: "Intelectual / Clássico",
      shape: "Pantos",
      faceShape: ["square", "oval"],
      budget: "mid",
      description: "O clássico desenhado para o conforto absoluto. O Pantos Flex Dark Havana combina o icónico formato arredondado com dobradiças OBE flexUno de alta flexibilidade, garantindo um ajuste perfeito sem pressão. Com o seu tom tartaruga profundo e detalhes prateados retro, é a escolha ideal para suavizar rostos quadrados e elevar o seu estilo diário com um toque intelectual.",
      image: "https://i.postimg.cc/nL592Vzr/8-2.png", // Substituir pelos teus links reais
      gallery: [
        "https://i.postimg.cc/MGXj1fWn/8.png"
      ],
},
    {
      id: 28, // Confirma se é o 30 na tua lista
      gender: "", 
      shopifyId: "15751439516022", // Atualizar depois
      name: "Urban Magenta",
      rating: 4.8,
      reviews: 132,
      badge: "Moderno",
      brand: "MindTheLook by Vera Velosa",
      price: 139,
      material: "Acetato Premium com Bloco de Cor",
      color: "Preto / Magenta",
      style: "Casual Chic / Moderno",
      shape: "Quadrado Arredondado",
      faceShape: ["square", "oval"],
      budget: "mid",
      description: "O clássico preto com um twist feminino. O modelo Urban Magenta apresenta uma frente suave em acetato negro, perfeitamente complementada por hastes com um detalhe em bloco de cor bege e magenta. Ideal para suavizar rostos quadrados ou retangulares, é a escolha certa para quem procura versatilidade diária com um toque de originalidade.",
      image: "https://i.postimg.cc/fLnmZTND/9.png", // Substituir pelos teus links reais
      gallery: [
        "https://i.postimg.cc/7680DYkD/9-1.png"
      ],
},
    {
      id: 29, // Confirma se é o 31 na tua lista
      gender: "", 
      shopifyId: "15751445217654", // Atualizar depois
      name: "Aero Gunmetal (2-in-1)",
      rating: 4.9,
      reviews: 185,
      badge: "2-em-1",
      brand: "MindTheLook by Vera Velosa",
      price: 149, // Preço premium sugerido para metal 2-em-1
      material: "Metal Premium com Clip-On Magnético",
      color: "Gunmetal (Cinza Escuro)",
      style: "Clássico / Piloto",
      shape: "Aviador",
      faceShape: ["square", "heart", "oval"],
      budget: "high",
      description: "O formato mais icónico do mundo com funcionalidade em dobro. O Aero Gunmetal apresenta o clássico design aviador de ponte dupla numa leve estrutura metálica cinza escuro. O seu prático clip-on magnético converte-o instantaneamente nuns óculos de sol cheios de atitude. Ideal para suavizar rostos quadrados e indispensável para quem valoriza um estilo intemporal e prático.",
      image: "https://i.postimg.cc/KzjSGFrq/10.png", // Substituir pelos teus links reais
      gallery: [
        "https://i.postimg.cc/fLynzZjG/10-2.png",
        "https://i.postimg.cc/ZRntbZFX/10-1.png",
        "https://i.postimg.cc/k4G3J9Fj/10-3.png"
      ],
},
    {
      id: 30, // Confirma se é o 32 na tua lista
      gender: "", 
      shopifyId: "15751451574646", // Atualizar depois
      name: "Navigator Silver (2-in-1)",
      rating: 4.8,
      reviews: 164,
      badge: "2-em-1",
      brand: "MindTheLook by Vera Velosa",
      price: 149, 
      material: "Metal Premium com Clip-On Magnético",
      color: "Prateado",
      style: "Moderno / Piloto",
      shape: "Retangular / Aviador",
      faceShape: ["round", "oval"],
      budget: "high",
      description: "A evolução do design clássico com a máxima versatilidade. O Navigator Silver apresenta uma estrutura metálica prateada com ponte dupla e linhas retangulares. Equipado com um prático clip-on magnético, passa de óculos de vista a óculos de sol num instante. A armação perfeita para adicionar estrutura a rostos redondos e ovais com muito estilo.",
      image: "https://i.postimg.cc/CLFtSwh7/11.png", // Substituir pelos teus links reais
      gallery: [
        "https://i.postimg.cc/yYV5s710/11-2.png",
        "https://i.postimg.cc/RVM84vSQ/11-1.png",
        "https://i.postimg.cc/QxXPhj8J/11-3.png"
      ],
},
    {
      id: 32, // Confirma se é o 34 na tua lista
      gender: "", 
      shopifyId: "15751458914678", // Atualizar depois com o ID do Shopify
      name: "Havana Sculpt Polarized",
      rating: 4.9,
      reviews: 210,
      badge: "Polarizado",
      brand: "MindTheLook by Vera Velosa",
      price: 139, // Ajusta para 139 se for esse o caso
      material: "Acetato Bold com Lentes Polarizadas",
      color: "Tartaruga Escuro",
      style: "Glamour / Statement",
      shape: "Cat-Eye Oversize",
      faceShape: ["round", "oval", "heart"],
      budget: "high",
      description: "Alta proteção e design escultural. Os óculos de sol Havana Sculpt destacam-se pelas suas lentes polarizadas premium, que eliminam o brilho e garantem uma visão nítida. A armação oversize em tartaruga escuro possui hastes espessas e geometricamente facetadas para uma presença inesquecível. O acessório definitivo para conduzir com estilo ou brilhar nos dias mais solarengos.",
      image: "https://i.postimg.cc/vTR4fPmh/13.png", // Substituir pelos teus links reais
      gallery: [
        "https://i.postimg.cc/hjQJJFK6/13-3.png",
        "https://i.postimg.cc/xCNkkr9B/13-1.png",
        "https://i.postimg.cc/Y0cvYXSX/13-2.png"
      ],
},
    {
      id: 33, // Confirma se é o 35 na tua lista
      gender: "", 
      shopifyId: "15751460094326", // Atualizar depois com o ID do Shopify
      name: "Noir Prestige",
      rating: 4.8,
      reviews: 156,
      badge: "Clássico",
      brand: "MindTheLook by Vera Velosa",
      price: 139, 
      material: "Acetato Premium",
      color: "Preto / Dourado",
      style: "Clássico / Minimalista",
      shape: "Retangular Suave",
      faceShape: ["round", "oval", "heart"],
      budget: "mid",
      description: "O clássico indispensável com um toque de luxo. O modelo Noir Prestige apresenta uma armação em acetato preto brilhante, elevada por um elegante traço dourado nas hastes. Com um formato retangular suave e incrivelmente versátil, é o acessório perfeito para estruturar o rosto e garantir um estilo sofisticado e intemporal em qualquer ocasião.",
      image: "https://i.postimg.cc/s2RHHzND/14.png", // Substituir pelos teus links reais
      gallery: [
        "https://i.postimg.cc/fbhqqsrV/14-1.png"
      ],
},
{
      id: 34, 
      gender: "Unisexo", 
      shopifyId: "15751463272822", 
      name: "Midnight Edge",
      rating: 4.9,
      reviews: 124,
      badge: "Best Seller",
      brand: "MindTheLook by Vera Velosa",
      price: 139, 
      material: "Acetato de Alta Densidade",
      color: "Preto Brilhante / Detalhes Prateados",
      style: "Urbano / Contemporâneo",
      shape: "Retangular (Flat-Top)",
      faceShape: ["round", "oval"],
      budget: "mid-high",
      description: "Redefina o seu estilo com o Midnight Edge, uma peça que funde a força do acetato de alta densidade com um design urbano inconfundível. Mais do que um acessório de visão, estes óculos são uma autêntica moldura de personalidade para o seu rosto.\n\n✨ Design de Impacto: Armação frontal robusta em preto brilhante, com um perfil flat-top geométrico, acentuada por detalhes metálicos em forma de seta.\n\n☁️ Conforto & Ergonometria: Desenhados para o ritmo da cidade, com hastes estudadas para um ajuste perfeito e conforto supremo.\n\n📐 Visagismo & Contraste: A silhueta retangular é a aliada perfeita para criar definição em rostos redondos ou ovais.\n\n🔥 Dica de Estilo: Combine o preto profundo com tons quentes (terracota, bordeaux ou castanho caramelo) para um visual magnético.",
      image: "https://i.postimg.cc/tTn59mfv/15.png", 
      gallery: [
        "https://i.postimg.cc/hjQrK3wy/15-1.png" 
      ],
},
    {
      id: 35, // Ajusta conforme a tua sequência
      gender: "Unisexo", 
      shopifyId: "15751465206134", 
      name: "Havana Azure",
      rating: 4.9,
      reviews: 112,
      badge: "Classic Twist",
      brand: "Vera Velosa by Trevi Coliseum",
      price: 145, 
      material: "Acetato Premium",
      color: "Tartaruga (Havana) / Lentes Azuis Degradé",
      style: "Clássico / Moderno / Coastal",
      shape: "Retangular (Flat-Top)",
      faceShape: ["round", "oval"],
      budget: "mid-high",
      description: "O clássico reinventado. O modelo Havana Azure equilibra a intemporalidade do padrão tartaruga com a ousadia contemporânea das lentes em degradé azul. Uma peça que evoca sofisticação costeira e atitude urbana, desenhada para quem aprecia detalhes que marcam a diferença.\n\n✨ Design de Impacto: A clássica armação em tom tartaruga ganha uma nova vida com lentes degradé em azul, criando um contraste visual único. Detalhes metálicos discretos nas hastes conferem o toque final de luxo.\n\n☁️ Conforto & Ergonometria: Estrutura robusta em acetato premium que garante durabilidade e um ajuste equilibrado, proporcionando conforto total para longas horas de utilização.\n\n📐 Visagismo & Estilo: O formato flat-top e retangular é a escolha ideal para adicionar estrutura e definição a rostos redondos ou ovais.\n\n🔥 Dica de Estilo: O Havana Azure brilha quando combinado com tons neutros como bege ou branco, deixando que o azul das lentes seja o ponto de cor do seu visual.",
      image: "https://i.postimg.cc/6pScFXb3/16.png", 
      gallery: [
        "https://i.postimg.cc/P5NK6xyw/16-1.png",
        "https://i.postimg.cc/3xW9LR1d/16-2.png"
      ],
},
 /*
    {
      id: 36, // Ajusta conforme a tua sequência
      gender: "Unisexo", 
      shopifyId: "15751467106678", 
      name: "Tortuga Horizon",
      rating: 4.9,
      reviews: 138,
      badge: "Best Seller",
      brand: "Vera Velosa by Trevi Coliseum",
      price: 145, 
      material: "Acetato Premium",
      color: "Tartaruga (Havana) / Lentes Azuis Degradé",
      style: "Clássico / Moderno / Coastal",
      shape: "Retangular Suave",
      faceShape: ["round", "oval", "heart"],
      budget: "mid-high",
      description: "Onde a tradição encontra o oceano. Os óculos Tortuga Horizon foram desenhados para quem valoriza a estética clássica do padrão Havana, mas não abdica de um apontamento de cor moderno e inconfundível. As lentes em degradé azul criam um contraste magnético.\n\n✨ Design de Impacto: A armação em acetato no clássico padrão tartaruga é elevada pela modernidade das lentes azuis em degradé, criando um contraste perfeito entre o vintage e o contemporâneo.\n\n☁️ Conforto & Ergonometria: Construídos com acetato de alta qualidade, garantem uma durabilidade excecional e um ajuste anatómico que abraça o rosto para conforto total.\n\n📐 Visagismo & Estilo: Com uma silhueta equilibrada, este modelo adapta-se com facilidade a diferentes traços faciais, proporcionando harmonia e definição extra.\n\n🔥 Dica de Estilo: Combine-os com tons neutros como branco ou bege. Deixe que o azul das lentes seja o destaque do seu visual.",
      image: "https://i.postimg.cc/v8km12jR/17.png", 
      gallery: [
        "https://i.postimg.cc/gcQ0wt7T/17-2.png",
        "https://i.postimg.cc/c12JKkzp/17-1.png",
        "https://i.postimg.cc/44q3K20r/17-3.png"
      ],
},
*/
   {
      id: 37, 
      gender: "Unisexo", 
      shopifyId: "15751468089718", 
      name: "Signature Curve",
      rating: 4.8,
      reviews: 84,
      badge: "Tech & Classic",
      brand: "Vera Velosa by Trevi Coliseum",
      price: 155, 
      material: "Acetato Premium",
      color: "Tartaruga (Havana)",
      style: "Intelectual / Clássico / Business",
      shape: "Arredondado (Pantos)",
      faceShape: ["square", "rectangular", "diamond"],
      budget: "mid-high",
      description: "A elegância encontra a inovação. O modelo Signature Curve é a definição de sofisticação intelectual. Com uma silhueta arredondada intemporal e o exclusivo padrão tartaruga, este modelo apresenta a tecnologia Plus Curve patenteada, garantindo uma ergonomia superior.\n\n✨ Design de Impacto: Uma armação de acetato com um padrão tartaruga profundo. O formato arredondado oferece um look vintage e erudito, elevando qualquer outfit.\n\n☁️ Conforto & Tecnologia: A engenharia Plus Curve garante um ajuste ideal, proporcionando leveza e estabilidade durante todo o dia.\n\n📐 Visagismo & Suavidade: O formato arredondado é o melhor aliado para rostos quadrados ou angulares, ajudando a suavizar os traços faciais.\n\n🔥 Dica de Estilo: Perfeitos para um look office-chic. Combina-os com peças estruturadas para um visual de autoridade e bom gosto.",
      image: "https://i.postimg.cc/QtS04W2s/18.png", 
      gallery: [
        "https://i.postimg.cc/fLM8fvrn/18-2.png",
        "https://i.postimg.cc/PxK238gs/18-1.png",
        "https://i.postimg.cc/PxK238gH/18-3.png"
      ],
}, 
{
      id: 38, // Ajusta conforme a tua sequência
      gender: "Feminino", 
      shopifyId: "15751468712310", 
      name: "Burgundy Muse",
      rating: 4.9,
      reviews: 98,
      badge: "Elegance",
      brand: "Vera Velosa by Trevi Coliseum",
      price: 145, 
      material: "Acetato de Alta Precisão",
      color: "Burgundy (Vinho Profundo)",
      style: "Elegante / Sofisticado / Cat-Eye",
      shape: "Cat-Eye Suave",
      faceShape: ["oval", "heart", "diamond"],
      budget: "mid-high",
      description: "Eleve a sua presença com o modelo Burgundy Muse, uma verdadeira declaração de estilo em tons profundos de vinho. Com uma silhueta cat-eye subtil e sofisticada, estes óculos foram desenhados para realçar a feminilidade e conferir um ar de autoridade e confiança ao seu olhar.\n\n✨ Design de Impacto: Armação num tom burgundy rico e profundo, com um formato cat-eye que equilibra elegância intemporal com traços modernos.\n\n☁️ Precisão Técnica: O acabamento Cold Mounting garante uma precisão de montagem superior, conferindo durabilidade e um acabamento impecável.\n\n📐 Efeito Lifting: O design da armação segue uma linha ascendente que ilumina o rosto, sendo o aliado perfeito para definir as maçãs do rosto e criar um efeito de lifting natural.\n\n🔥 Dica de Estilo: O acessório perfeito para transitar do escritório para um jantar especial. Combine com tons neutros para um visual de alto impacto.",
      image: "https://i.postimg.cc/L8MLP87F/19.png", 
      gallery: [
        "https://i.postimg.cc/sgR7WgLt/19-3.png",
        "https://i.postimg.cc/VkcntkTQ/19-1.png",
        "https://i.postimg.cc/rwLx4wH7/19-2.png"
      ],
},    
 {
      id: 39,
      gender: "Unisexo", 
      shopifyId: "15751469531510", 
      name: "Noir Essence",
      rating: 4.9,
      reviews: 142,
      badge: "Essential",
      brand: "Vera Velosa by Trevi Coliseum",
      price: 155, 
      material: "Acetato Premium",
      color: "Preto Brilhante",
      style: "Minimalista / Versátil / Elegante",
      shape: "Redondo Soft",
      faceShape: ["oval", "heart", "square"],
      budget: "mid-high",
      description: "A definição de luxo minimalista. O Noir Essence é o básico essencial, elevado ao patamar da sofisticação. Com uma silhueta clássica e equilibrada, este modelo foi desenhado para quem valoriza a simplicidade poderosa.\n\n✨ Design de Impacto: Armação em acetato preto de alto brilho com um design soft-round. Minimalista na forma, mas impactante na presença.\n\n☁️ Conforto & Ergonometria: Design ergonómico que garante um ajuste natural e leve para conforto durante todo o dia.\n\n📐 Visagismo & Versatilidade: O formato redondo suave cria harmonia e equilíbrio em vários tipos de rosto, incluindo ovais e quadrados.\n\n🔥 Dica de Estilo: A peça camaleão que combina com tudo. Do formal ao casual, é a escolha certa para quem não quer falhar.",
      image: "https://i.postimg.cc/wxmVZvSP/20.png", 
      gallery: [
        "https://i.postimg.cc/J7kqvn92/20-2.png",
        "https://i.postimg.cc/mZHwJD06/20-1.png",
        "https://i.postimg.cc/sfhcqXtn/20-3.png"
      ],
},   
    
    
  ],
};

/* ── OUTLET ─────────────────────────────────────────────────────
   Coleção Outlet: cada óculo pode ter "originalPrice" (preço antes do
   desconto) além de "price" (preço final, já com desconto). Quando
   originalPrice existir e for maior que price, o cartão e o modal
   mostram o preço antigo riscado + o preço com desconto + a etiqueta
   de poupança.
   "shopifyId" e "image"/"gallery" ainda têm marcadores SUBSTITUIR_* —
   atualizar assim que os produtos forem criados no Shopify. */
PRODUCTS.outlet = [
  {
    id: 40,
    name: "Polaroid Classic Aviator",
    shopifyId: "15802921189750",
    badge: "Outlet",
    brand: "Polaroid",
    price: 29,
    originalPrice: 97,
    material: "Metal",
    color: "Dourado (Lentes verde-escuras)",
    style: "Clássico / Intemporal",
    shape: "Aviador",
    faceShape: ["round", "oval"],
    budget: "mid",
    description: "Um verdadeiro ícone que nunca sai de moda. Esta armação estilo aviador em metal dourado combina leveza e durabilidade, garantindo um visual polido e versátil. Perfeitos para qualquer ocasião, elevam instantaneamente desde um look mais casual até um visual sofisticado.",
    image: "https://i.postimg.cc/TPbNczhW/1.png",
    gallery: [
      "https://i.postimg.cc/0NSXCTrw/1-1.png",
      "https://i.postimg.cc/zfh2ks3H/1-2.png"
    ],
  },
  {
    id: 41,
    name: "Oakley Urban Mirror",
    shopifyId: "15803057799542",
    badge: "Outlet",
    brand: "Oakley",
    price: 49,
    originalPrice: 140,
    material: "Injetado/Plástico",
    color: "Cinza Translúcido (Lentes espelhadas amarelas/douradas)",
    style: "Desportivo / Urbano",
    shape: "Retangular Suave",
    faceShape: ["round", "oval"],
    budget: "mid",
    description: "A fusão perfeita entre a performance desportiva e a estética urbana de streetwear. Com uma armação leve em cinza translúcido e lentes espelhadas vibrantes, estes óculos garantem um visual arrojado e moderno. Ideais para quem procura um conforto extremo sem abdicar de um estilo de alto impacto.",
    image: "https://i.postimg.cc/j5rg3MJ1/2.png",
    gallery: ["https://i.postimg.cc/mr9pSvhz/2-1.png", "https://i.postimg.cc/bvnVR7dV/2-2.png"],
  },
  {
    id: 42,
    name: "INVU Geometric Blue",
    shopifyId: "15803058159990",
    badge: "Outlet",
    brand: "INVU",
    price: 29,
    originalPrice: 72,
    material: "Metal",
    color: "Prateado (Lentes azuis lisas)",
    style: "Moderno / Ousado",
    shape: "Aviador Geométrico",
    faceShape: ["round", "oval"],
    budget: "mid",
    description: "Uma reinvenção moderna do clássico modelo aviador, destacando-se pelas suas linhas mais retas e angulares. A estrutura fina em metal prateado contrasta na perfeição com o tom vibrante das lentes azuis. Uma peça extremamente leve e cheia de personalidade para quem gosta de marcar a diferença nos dias de sol.",
    image: "https://i.postimg.cc/XJ0H1sym/3.png",
    gallery: ["https://i.postimg.cc/wBN4kC7K/3-1.png"],
  },
  {
    id: 43,
    name: "Nike EVO Aviator",
    shopifyId: "15803059274102",
    badge: "Outlet",
    brand: "Nike",
    price: 39,
    originalPrice: 129,
    material: "Metal e Injetado",
    color: "Gunmetal (Cinza Escuro) com detalhes Bege",
    style: "Desportivo / Urbano",
    shape: "Aviador Desportivo",
    faceShape: ["round", "oval"],
    budget: "mid",
    description: "O modelo Nike EVO funde a performance desportiva com o estilo do dia a dia. A sua armação leve em metal com formato aviador destaca-se pela barra superior contrastante e hastes ergonómicas, garantindo um ajuste seguro e confortável. É o acessório perfeito para quem tem um estilo de vida ativo mas não abdica de um visual urbano e moderno.",
    image: "https://i.postimg.cc/hjbCkVLP/4.png",
    gallery: ["https://i.postimg.cc/ZRh7swdC/4-1.png", "https://i.postimg.cc/ydXfM0m6/4-2.png"],
  },
  {
    id: 44,
    name: "Gant Classic Navigator",
    shopifyId: "15803059700086",
    badge: "Outlet",
    brand: "Gant",
    price: 43,
    originalPrice: 153,
    material: "Metal",
    color: "Dourado com acabamentos Bege/Azul escuro",
    style: "Casual Chic / Vintage",
    shape: "Navegador (Aviador Quadrado)",
    faceShape: ["round", "oval"],
    budget: "mid",
    description: "A sofisticação intemporal da Gant encontra o design vintage neste modelo estilo navegador. A elegante armação em metal dourado é realçada por uma barra superior marcante e lentes escuras, conferindo um ar refinado e estruturado ao rosto. Uma peça versátil e cheia de classe que complementa perfeitamente qualquer guarda-roupa, do casual ao formal.",
    image: "https://i.postimg.cc/fLjHGYcX/5.png",
    gallery: ["https://i.postimg.cc/V6B7xXqd/5-1.png", "https://i.postimg.cc/V6B7xXqr/5-2.png"],
  },
  {
    id: 46,
    name: "Cierzo Classic Square",
    shopifyId: "15803061961078",
    badge: "Outlet",
    brand: "Cierzo",
    price: 29,
    originalPrice: 99,
    material: "Injetado/Acetato",
    color: "Preto Brilhante (Lentes escuras)",
    style: "Clássico / Casual",
    shape: "Retangular Suave / Estilo Wayfarer",
    faceShape: ["round", "oval"],
    budget: "mid",
    description: "Um modelo essencial para o uso diário, combinando a versatilidade intemporal do preto brilhante com um formato retangular suave que favorece e equilibra a maioria dos rostos. Leves, ergonómicos e discretos, são a escolha perfeita para quem procura um estilo clássico e prático sem abdicar do conforto.",
    image: "https://i.postimg.cc/xj5xgyjR/7.png",
    gallery: ["https://i.postimg.cc/wMqWg32n/7-1.png", "https://i.postimg.cc/sxjns1Kd/7-2.png"],
  },
  {
    id: 47,
    name: "ONE Retro Double Bridge",
    shopifyId: "15803062878582",
    badge: "Outlet",
    brand: "ONE",
    price: 19,
    originalPrice: 69,
    material: "Metal",
    color: "Prateado e Preto (Lentes cinza-escuro)",
    style: "Retro / Alternativo",
    shape: "Redondo com Ponte Dupla",
    faceShape: ["square", "oval"],
    budget: "mid",
    description: "Inspirados na forte tendência retro, estes óculos redondos destacam-se pela sua ousada ponte dupla em metal. A estrutura fina que mistura os tons prateado e preto cria um visual alternativo e cheio de personalidade. Ideais para quem quer marcar a diferença com um acessório leve e de forte atitude urbana.",
    image: "https://i.postimg.cc/jqcgvQqG/8.png",
    gallery: ["https://i.postimg.cc/h4syMb42/8-1.png", "https://i.postimg.cc/tRkSDtRw/8-2.png"],
  },
  {
    id: 48,
    name: "Carrera Pantos Elegance",
    shopifyId: "15803063501174",
    badge: "Outlet",
    brand: "Carrera",
    price: 39,
    originalPrice: 140,
    material: "Metal e Injetado",
    color: "Preto Matte e Dourado (Lentes azul degradé)",
    style: "Sofisticado / Moderno",
    shape: "Redondo (Pantos) com Ponte Dupla",
    faceShape: ["square", "oval"],
    budget: "mid",
    description: "O modelo Carrera redefine a elegância contemporânea com este formato redondo e uma sofisticada ponte dupla em metal. A combinação premium da frente em preto matte com as hastes em tons dourado e bege, finalizada por lentes em azul degradé, confere um look luxuoso e inconfundível. Perfeitos para quem valoriza um design requintado com um toque marcadamente moderno.",
    image: "https://i.postimg.cc/HsPS1YyB/9.png",
    gallery: ["https://i.postimg.cc/8PCyYJjL/9-1.png", "https://i.postimg.cc/qMZmHJ3w/9-2.png"],
  },
  {
    id: 49,
    name: "Polaroid Gold Navigator",
    shopifyId: "15803064680822",
    badge: "Outlet",
    brand: "Polaroid",
    price: 29,
    originalPrice: 97,
    material: "Metal",
    color: "Dourado com ponteiras em Preto (Lentes castanhas)",
    style: "Clássico / Elegante",
    shape: "Navegador / Aviador",
    faceShape: ["round", "oval"],
    budget: "mid",
    description: "Este modelo clássico de formato navegador combina uma elegante estrutura fina em metal dourado com ponteiras contrastantes em preto para máximo conforto. As lentes em tom castanho suave oferecem um look polido e intemporal, sendo o acessório perfeito e versátil para elevar qualquer visual do dia a dia.",
    image: "https://i.postimg.cc/sgQTVkYN/10.png",
    gallery: [
      "https://i.postimg.cc/YqyXBrWd/10-1.png",
      "https://i.postimg.cc/X7D26jCR/10-2.png"
    ],
  },
  {
    id: 50,
    name: "Hally & Son Artisan Round",
    shopifyId: "15803065467254",
    badge: "Outlet",
    brand: "Hally & Son",
    price: 49,
    originalPrice: 149,
    material: "Metal trabalhado",
    color: "Dourado Envelhecido / Bronze (Lentes verde-suave)",
    style: "Vintage / Artesanal",
    shape: "Redondo com Ponte Dupla",
    faceShape: ["square", "oval"],
    budget: "mid",
    description: "Uma verdadeira obra de arte com estética vintage. Este modelo redondo de ponte dupla destaca-se pelos seus detalhes minuciosamente gravados no metal e pelas icónicas ponteiras circulares, uma assinatura da marca. Perfeitos para os amantes de design premium que procuram uma peça de luxo com pormenores únicos e refinados.",
    image: "https://i.postimg.cc/DwJx29QF/11.png",
    gallery: [
      "https://i.postimg.cc/htz2SkLw/11-1.png",
      "https://i.postimg.cc/6p2M9kVx/11-2.png"
    ],
  },
  {
    id: 51,
    name: "Carrera Matte Navy Pantos",
    shopifyId: "15803065893238",
    badge: "Outlet",
    brand: "Carrera",
    price: 33,
    originalPrice: 109,
    material: "Injetado e Metal",
    color: "Azul Marinho Matte (Lentes azul degradé)",
    style: "Desportivo Chic / Moderno",
    shape: "Redondo (Pantos) com Ponte Dupla",
    faceShape: ["square", "oval"],
    budget: "mid",
    description: "O equilíbrio ideal entre o estilo desportivo e a elegância urbana. Este modelo destaca-se pela sua armação contemporânea em azul marinho com acabamento matte, perfeitamente contrastada por uma moderna ponte dupla metálica. As lentes em azul degradé completam este design arrojado, garantindo um look marcante e cheio de atitude.",
    image: "https://i.postimg.cc/8z2tsZwF/12.png",
    gallery: [
      "https://i.postimg.cc/L8YxHckn/12-1.png",
      "https://i.postimg.cc/Dw9Bmx50/12-2.png"
    ],
  },
  {
    id: 52,
    name: "INVU Matte Ocean Square",
    shopifyId: "15803066286454",
    badge: "Outlet",
    brand: "INVU",
    price: 19,
    originalPrice: 59,
    material: "Injetado",
    color: "Azul Matte (Lentes cinza/azuladas)",
    style: "Casual / Desportivo",
    shape: "Retangular Suave / Estilo Wayfarer",
    faceShape: ["round", "oval"],
    budget: "mid",
    description: "Um clássico descontraído e reinventado para o dia a dia. Com uma armação leve em acabamento azul matte, este modelo garante um visual moderno e fácil de combinar. O seu design ergonómico proporciona um ajuste confortável, sendo a escolha ideal para quem procura praticidade com um toque subtil de cor.",
    image: "https://i.postimg.cc/bv1Ln1FH/13.png",
    gallery: ["https://i.postimg.cc/SxBDjgV7/13-1.png", "https://i.postimg.cc/sgkw1TK4/13-2.png"],
  },
  {
    id: 53,
    name: "Carrera Havana Retro Pantos",
    shopifyId: "15803066581366",
    badge: "Outlet",
    brand: "Carrera",
    price: 39,
    originalPrice: 139,
    material: "Acetato e Metal",
    color: "Tartaruga (Havana) com Barra Superior Preta (Lentes escuras)",
    style: "Retro / Sofisticado",
    shape: "Redondo (Pantos) com Ponte Dupla",
    faceShape: ["square", "oval"],
    budget: "mid",
    description: "A fusão perfeita entre a estética vintage e o design contemporâneo. Este modelo redondo destaca-se pelo seu padrão tartaruga clássico, contrastado por uma arrojada barra superior reta que confere forte personalidade ao rosto. Uma peça de luxo cheia de atitude, desenhada para elevar qualquer look urbano e sofisticado.",
    image: "https://i.postimg.cc/26mG73Pt/14.png",
    gallery: ["https://i.postimg.cc/R0wGtwbD/14-1.png", "https://i.postimg.cc/wBDFNDbr/14-2.png"],
  },
  {
    id: 54,
    name: "INVU Scarlet Cat-Eye",
    shopifyId: "15803067105654",
    badge: "Outlet",
    brand: "INVU",
    price: 19,
    originalPrice: 57,
    material: "Injetado",
    color: "Vermelho Brilhante (Lentes escuras)",
    style: "Arrojado / Feminino",
    shape: "Cat-Eye (Olho de Gato)",
    faceShape: ["round", "oval", "heart"],
    budget: "mid",
    description: "Para quem não tem medo de assumir o protagonismo, este modelo cat-eye em vermelho vibrante é a derradeira declaração de estilo. A sua silhueta feminina, espessa e arrojada, tem o poder de elevar qualquer visual básico a um nível de puro glamour. Uma peça statement irresistível que combina atitude inconfundível com a máxima proteção.",
    image: "https://i.postimg.cc/wvVVfgz1/15.png",
    gallery: ["https://i.postimg.cc/26mG73PM/15-1.png", "https://i.postimg.cc/NMYDkL3Q/15-2.png"],
  },
  {
    id: 55,
    name: "Hally & Son The Janis",
    shopifyId: "15803067597174",
    badge: "Outlet",
    brand: "Hally & Son",
    price: 59,
    originalPrice: 149,
    material: "Acetato",
    color: "Preto Brilhante (Lentes rosa translúcido)",
    style: "Retro / Extravagante",
    shape: "Redondo Ondulado (Formato Flor)",
    faceShape: ["square", "oval"],
    budget: "mid",
    description: "Uma peça de puro statement que capta a essência irreverente dos anos 60. Com uma armação preta de design ondulado único e lentes rosa translúcidas, o modelo \"The Janis\" não passa despercebido. É perfeito para festivais, looks criativos ou para quem adora expressar a sua individualidade através de um acessório extravagante e icónico.",
    image: "https://i.postimg.cc/1tHHCsSC/16.png",
    gallery: ["https://i.postimg.cc/wvVVfgzN/16-1.png", "https://i.postimg.cc/bJTTCpP0/16-2.png"],
  },
  {
    id: 56,
    name: "INVU Bold Cat-Eye",
    shopifyId: "15803068481910",
    badge: "Outlet",
    brand: "INVU",
    price: 19,
    originalPrice: 59,
    material: "Injetado",
    color: "Preto Brilhante (Lentes cinza-escuro)",
    style: "Feminino / Elegante",
    shape: "Cat-Eye (Olho de Gato) Grosso",
    faceShape: ["round", "oval", "heart"],
    budget: "mid",
    description: "A quintessência do charme feminino num formato inconfundível. Esta armação cat-eye robusta em preto brilhante oferece um look misterioso e sofisticado, ideal para estruturar o rosto e proporcionar um efeito lifting ao olhar. Um verdadeiro clássico de elegância, extremamente versátil e essencial em qualquer coleção.",
    image: "https://i.postimg.cc/qqvGWSMd/17.png",
    gallery: ["https://i.postimg.cc/PJ5M09fM/17-1.png", "https://i.postimg.cc/Zn5LX2Yg/17-2.png"],
  },
  {
    id: 57,
    name: "Victoria Beckham Havana Butterfly",
    shopifyId: "15803069006198",
    badge: "Outlet",
    brand: "Victoria Beckham",
    price: 83,
    originalPrice: 279,
    material: "Acetato Premium",
    color: "Tartaruga / Havana (Lentes castanho degradé)",
    style: "Luxo / Sofisticado",
    shape: "Borboleta / Cat-Eye Suave",
    faceShape: ["round", "oval", "heart"],
    budget: "high",
    description: "A definição de luxo contemporâneo com a assinatura inconfundível de Victoria Beckham. Este modelo em formato borboleta destaca-se pelo seu acetato maciço em padrão tartaruga rico e acabamentos de altíssima qualidade. Uma silhueta elegante e poderosa que adiciona um toque imediato de glamour e sofisticação a qualquer look.",
    image: "https://i.postimg.cc/d3N9F6LM/18.png",
    gallery: ["https://i.postimg.cc/nrh1Ngcn/18-1.png", "https://i.postimg.cc/d3V9gpts/18-2.png"],
  },
  {
    id: 59,
    name: "Victoria Beckham Soft Gradient Cat-Eye",
    shopifyId: "15803069956470",
    badge: "Outlet",
    brand: "Victoria Beckham",
    price: 73,
    originalPrice: 245,
    material: "Acetato",
    color: "Cinza/Toupeira Translúcido e Raiado (Lentes cinza degradé)",
    style: "Elegante / Contemporâneo",
    shape: "Cat-Eye Suave / Borboleta",
    faceShape: ["round", "oval", "heart"],
    budget: "high",
    description: "Um design refinado que combina formas femininas com um toque contemporâneo. A armação em acetato translúcido com subtis padrões raiados, complementada por detalhes luxuosos nas hastes, oferece uma elegância leve e moderna. É a peça premium ideal para iluminar e estruturar o rosto com máxima classe.",
    image: "https://i.postimg.cc/VsKgXfDw/20.png",
    gallery: ["https://i.postimg.cc/8cXbG4jd/20-1.png", "https://i.postimg.cc/L4xDj9Nd/20-2.png"],
  },
  {
    id: 60,
    name: "Ray-Ban Oval Classic",
    shopifyId: "15803070808438",
    badge: "Outlet",
    brand: "Ray-Ban",
    price: 89,
    originalPrice: 199,
    material: "Metal",
    color: "Dourado (Lentes verde clássico G-15)",
    style: "Vintage / Ícone",
    shape: "Oval",
    faceShape: ["round", "oval"],
    budget: "high",
    description: "O verdadeiro estilo retro encontra-se neste modelo oval da Ray-Ban. Com a sua armação fina em metal dourado e as icónicas lentes verdes, este é um clássico absoluto dos anos 70 que regressou para dominar o street style. Uma peça unissexo, extremamente leve e cheia de personalidade para quem respira cultura pop.",
    image: "https://i.postimg.cc/HW6zbYBY/21.png",
    gallery: ["https://i.postimg.cc/MZ9516dW/21-1.png"],
  },
  {
    id: 61,
    name: "INVU Oversized Glam",
    shopifyId: "15803071562102",
    badge: "Outlet",
    brand: "INVU",
    price: 23,
    originalPrice: 79,
    material: "Injetado",
    color: "Preto Brilhante com detalhe Dourado (Lentes cinza degradé)",
    style: "Glamour / Dia a Dia",
    shape: "Quadrado Oversized / Borboleta",
    faceShape: ["round", "oval"],
    budget: "mid",
    description: "Puro glamour num formato oversized. Esta armação preta brilhante de curvas femininas, acentuada por um subtil detalhe dourado na haste, garante uma presença marcante e sofisticada. Oferecendo a máxima cobertura e um estilo \"estrela de cinema\", é o acessório perfeito para elevar qualquer visual de forma acessível.",
    image: "https://i.postimg.cc/Hsj22qhJ/22.png",
    gallery: ["https://i.postimg.cc/2j0Gnk26/22-1.png", "https://i.postimg.cc/Gh9QQW5h/22-2.png"],
  },
  {
    id: 62,
    name: "Havaianas Bold Cat-Eye",
    shopifyId: "15803072643446",
    badge: "Outlet",
    brand: "Havaianas",
    price: 29,
    originalPrice: 75,
    material: "Injetado (com textura em relevo)",
    color: "Preto (Lentes cinza degradé)",
    style: "Descontraído / Tropical Chic",
    shape: "Cat-Eye / Borboleta",
    faceShape: ["round", "oval", "heart"],
    budget: "mid",
    description: "Este modelo cat-eye feminino da Havaianas traz a energia e a leveza do verão para qualquer estação. Com uma armação preta marcante e hastes texturizadas inspiradas no famoso padrão das solas da marca, oferece um look descontraído mas cheio de atitude. As lentes em degradé completam esta peça versátil e essencial para os dias de sol.",
    image: "https://i.postimg.cc/sD1cckN4/23.png",
    gallery: ["https://i.postimg.cc/xTqRRw4N/23-1.png", "https://i.postimg.cc/65T00kmG/23-2.png"],
  },
  {
    id: 65,
    name: "Polaroid Chunky Cream",
    shopifyId: "15803077067126",
    badge: "Outlet",
    brand: "Polaroid",
    price: 39,
    originalPrice: 109,
    material: "Injetado/Acetato",
    color: "Creme / Bege com detalhes Dourados (Lentes castanhas)",
    style: "Fashion / Audaz",
    shape: "Quadrado Oversized / Chunky",
    faceShape: ["round", "oval"],
    budget: "mid",
    description: "Uma verdadeira afirmação de estilo. Este modelo Polaroid destaca-se pela sua armação chunky (grossa) num elegante tom creme, perfeitamente realçada por luxuosos detalhes dourados nas charneiras. Com o seu formato quadrado oversized, é a peça ideal para quem procura um look fashionista, moderno e cheio de atitude.",
    image: "https://i.postimg.cc/dVy9M8vL/27.png",
    gallery: ["https://i.postimg.cc/dVy9M8vK/27-1.png", "https://i.postimg.cc/qv3Gf80v/27-2.png"],
  },
  {
    id: 66,
    name: "Ana Hickmann Blush Butterfly",
    shopifyId: "15803078771062",
    badge: "Outlet",
    brand: "Ana Hickmann",
    price: 59,
    originalPrice: 137,
    material: "Acetato Translúcido",
    color: "Rosa Blush / Nude (Lentes castanhas degradé)",
    style: "Elegante / Feminino",
    shape: "Quadrado Suave / Borboleta",
    faceShape: ["round", "oval", "heart"],
    budget: "mid",
    description: "A personificação da elegância feminina num design contemporâneo. Com uma belíssima armação em acetato translúcido cor-de-rosa blush e hastes elegantemente trabalhadas, este modelo ilumina o rosto e confere um toque de romance moderno. O formato borboleta suave garante um ajuste lisonjeiro, tornando-o num acessório de luxo perfeito para qualquer ocasião.",
    image: "https://i.postimg.cc/2SZxp4mW/28.png",
    gallery: ["https://i.postimg.cc/JzkQwbmy/28-1.png", "https://i.postimg.cc/T3Dc8rGL/28-2.png"],
  },
  {
    id: 67,
    name: "Polaroid Bold Square",
    shopifyId: "15803080868214",
    badge: "Outlet",
    brand: "Polaroid",
    price: 39,
    originalPrice: 97,
    material: "Injetado",
    color: "Preto Brilhante com detalhe Prateado (Lentes cinza-escuro)",
    style: "Moderno / Urbano",
    shape: "Quadrado / Retangular Bold",
    faceShape: ["round", "oval"],
    budget: "mid",
    description: "Uma abordagem moderna e estruturada ao formato quadrado clássico. Este modelo em preto brilhante apresenta uma armação espessa de linhas arrojadas, acentuada por um detalhe metálico discreto nas hastes. É um acessório indispensável, extremamente versátil e de forte atitude urbana, que complementa com facilidade qualquer guarda-roupa.",
    image: "https://i.postimg.cc/W4cwshbq/29.png",
    gallery: ["https://i.postimg.cc/wBYQ97Tt/29-1.png"],
  },
  {
    id: 68,
    name: "Tom Ford Elegant Butterfly",
    shopifyId: "15803082408310",
    badge: "Outlet",
    brand: "Tom Ford",
    price: 79,
    originalPrice: 263,
    material: "Acetato",
    color: "Preto com hastes em Tartaruga (Lentes degradé)",
    style: "Luxo / Sofisticado",
    shape: "Borboleta / Cat-Eye",
    faceShape: ["round", "oval", "heart"],
    budget: "high",
    description: "A personificação do luxo contemporâneo com o inconfundível detalhe metálico em \"T\" nas charneiras. Esta elegante armação em formato borboleta funde a frente em preto clássico com hastes ricas em padrão tartaruga, criando um contraste perfeito. Uma peça de alta-costura que confere um olhar poderoso, feminino e extremamente glamoroso.",
    image: "https://i.postimg.cc/25N7CV8n/30.png",
    gallery: ["https://i.postimg.cc/JhC5RG4J/30-1.png"],
  },
  {
    id: 69,
    name: "Prada Color Block Cat-Eye",
    shopifyId: "15803084243318",
    badge: "Outlet",
    brand: "Prada",
    price: 59,
    originalPrice: 221,
    material: "Acetato",
    color: "Preto com hastes Azul Marinho e Vermelho (Lentes cinza degradé)",
    style: "Alta Moda / Statement",
    shape: "Cat-Eye Oversized",
    faceShape: ["round", "oval", "heart"],
    budget: "high",
    description: "Uma verdadeira afirmação de estilo avant-garde e exclusividade. Este arrojado modelo Prada destaca-se pela imponente frente preta em formato cat-eye e pelas icónicas hastes em color block com o logotipo clássico da marca em destaque. O acessório perfeito para mulheres que procuram uma peça arrojada, luxuosa e que definitivamente não passa despercebida.",
    image: "https://i.postimg.cc/QMgkChHR/31.png",
    gallery: ["https://i.postimg.cc/mrWyTt2q/31-1.png", "https://i.postimg.cc/FKbgzN78/31-2.png"],
  },
];

/* Cores usadas na bolinha do cartão de produto e nos swatches do filtro */
const COLOR_SWATCHES = {
  "Preto": "#1a1a1a",
  "Tartaruga": "#92400e",
  "Azul": "#1e3a8a",
  "Dourado": "#c9a84c",
  "Prateado": "#9ca3af",
  "Transparente": "#dbeafe",
  "Vermelho": "#dc2626",
  "Burgundy": "#681329",
  "Cristal": "#f0f9ff",
};

/* === ORGANIZADOR DE PRODUTOS AUTOMÁTICO (ATUALIZADO) === */
const ALL_PRODUCTS = [...PRODUCTS.men, ...PRODUCTS.women];

// Homem (Exclusivos + Unissexo)
PRODUCTS.men = ALL_PRODUCTS.filter(p => 
  [1, 6, 7, 10, 11, 12, 15, 18, 20, 27, 29, 30, 34, 35, 37, 39].includes(p.id)
);

// Mulher (Exclusivos + Unissexo)
PRODUCTS.women = ALL_PRODUCTS.filter(p => 
  [2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 32, 33, 34, 35, 36, 38].includes(p.id)
);

// Garantir que os produtos têm a tag de género para o Quiz funcionar
// (derivado das próprias listas Homem/Mulher acima, para nunca desalinhar)
const menIds = new Set(PRODUCTS.men.map(p => p.id));
const womenIds = new Set(PRODUCTS.women.map(p => p.id));
ALL_PRODUCTS.forEach(p => {
  const isMan = menIds.has(p.id);
  const isWoman = womenIds.has(p.id);

  if (isMan && isWoman) p.gender = "Unisexo";
  else if (isMan) p.gender = "Masculino";
  else p.gender = "Feminino";
});

// Outlet: género atribuído por id (peças clássicas/unissexo vs. femininas -
// cat-eye, borboleta e outras formas claramente femininas na descrição)
const outletFeminineIds = new Set([54, 55, 56, 57, 59, 61, 62, 65, 66, 68, 69]);
PRODUCTS.outlet.forEach(p => {
  p.gender = outletFeminineIds.has(p.id) ? "Feminino" : "Unisexo";
});

// Lista usada pelo Quiz: inclui Homem + Mulher + Outlet, para os saldos
// entrarem nas recomendações finais
const QUIZ_PRODUCTS = [...ALL_PRODUCTS, ...PRODUCTS.outlet];

/* ── ICONS ──────────────────────────────────────────────────── */
const OptometryIcon = () => (
  <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
    <circle
      cx="32"
      cy="32"
      r="28"
      stroke="currentColor"
      strokeWidth="2"
      opacity="0.25"
    />
    <path
      d="M32 18v28M18 32h28"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
    <circle cx="32" cy="32" r="9" stroke="currentColor" strokeWidth="2.5" />
    <path
      d="M24 24l-7-7M40 24l7-7M24 40l-7 7M40 40l7 7"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);
const LensIcon = () => (
  <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
    <ellipse
      cx="32"
      cy="32"
      rx="22"
      ry="17"
      stroke="currentColor"
      strokeWidth="2"
      opacity="0.25"
    />
    <ellipse
      cx="32"
      cy="32"
      rx="15"
      ry="12"
      stroke="currentColor"
      strokeWidth="2.5"
    />
    <circle
      cx="32"
      cy="32"
      r="5"
      stroke="currentColor"
      strokeWidth="2"
      fill="currentColor"
      opacity="0.2"
    />
    <path
      d="M32 20v-5M32 44v5M17 32h-5M47 32h5"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);
const CardIcon = () => (
  <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
    <rect
      x="12"
      y="18"
      width="40"
      height="28"
      rx="4"
      stroke="currentColor"
      strokeWidth="2"
      opacity="0.25"
    />
    <rect
      x="16"
      y="22"
      width="32"
      height="20"
      rx="2"
      stroke="currentColor"
      strokeWidth="2.5"
    />
    <circle cx="26" cy="31" r="3.5" stroke="currentColor" strokeWidth="2" />
    <path
      d="M34 28h8M34 32h8M34 36h8"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <path
      d="M20 38h14"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

const FaceIcons = {
  oval: () => (
    <svg viewBox="0 0 80 100" className="w-full h-full" fill="none">
      <ellipse
        cx="40"
        cy="50"
        rx="28"
        ry="42"
        stroke="currentColor"
        strokeWidth="2.5"
        fill="currentColor"
        opacity="0.08"
      />
      <circle cx="28" cy="42" r="2.5" fill="currentColor" />
      <circle cx="52" cy="42" r="2.5" fill="currentColor" />
      <path
        d="M28 65 Q40 72 52 65"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  ),
  round: () => (
    <svg viewBox="0 0 80 80" className="w-full h-full" fill="none">
      <circle
        cx="40"
        cy="40"
        r="32"
        stroke="currentColor"
        strokeWidth="2.5"
        fill="currentColor"
        opacity="0.08"
      />
      <circle cx="29" cy="36" r="2.5" fill="currentColor" />
      <circle cx="51" cy="36" r="2.5" fill="currentColor" />
      <path
        d="M29 54 Q40 60 51 54"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  ),
  square: () => (
    <svg viewBox="0 0 80 80" className="w-full h-full" fill="none">
      <rect
        x="12"
        y="12"
        width="56"
        height="56"
        rx="6"
        stroke="currentColor"
        strokeWidth="2.5"
        fill="currentColor"
        opacity="0.08"
      />
      <circle cx="29" cy="34" r="2.5" fill="currentColor" />
      <circle cx="51" cy="34" r="2.5" fill="currentColor" />
      <path
        d="M29 52 Q40 58 51 52"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  ),
  heart: () => (
    <svg viewBox="0 0 80 100" className="w-full h-full" fill="none">
      <path
        d="M40 20 L14 44 L24 78 L40 90 L56 78 L66 44 Z"
        stroke="currentColor"
        strokeWidth="2.5"
        fill="currentColor"
        opacity="0.08"
      />
      <circle cx="29" cy="48" r="2.5" fill="currentColor" />
      <circle cx="51" cy="48" r="2.5" fill="currentColor" />
      <path
        d="M29 65 Q40 71 51 65"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  ),
};

/* ── WHATSAPP ───────────────────────────────────────────────── */
function WhatsAppBtn({ product }) {
  const message = product
    ? `Olá! Estou a ver o modelo ${product.name} (€${product.price}) no site e gostava de fazer uma reserva/saber mais.`
    : `Olá! Gostaria de saber mais sobre os vossos serviços.`;

  const encodedMessage = encodeURIComponent(message);

  return (
    <a
      href={`https://wa.me/351934421310?text=${encodedMessage}`}
      target="_blank"
      rel="noreferrer"
      className="fixed bottom-6 left-6 z-50 w-14 h-14 rounded-full flex items-center justify-center shadow-2xl pulse-gold transition-transform hover:scale-110"
      style={{ background: "#25D366" }}
    >
      <svg viewBox="0 0 24 24" className="w-7 h-7 fill-white">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
        <path d="M12 0C5.373 0 0 5.373 0 12c0 2.087.536 4.047 1.477 5.754L0 24l6.395-1.477A11.934 11.934 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.818a9.793 9.793 0 01-5.006-1.375l-.359-.215-3.724.977.995-3.635-.234-.374A9.793 9.793 0 012.182 12c0-5.42 4.398-9.818 9.818-9.818 5.42 0 9.818 4.398 9.818 9.818 0 5.42-4.398 9.818-9.818 9.818z" />
      </svg>
    </a>
  );
}

/* ── GALERIA RAY-BAN META ───────────────────────────────────────────────
   Abre ao clicar em "Saber mais" no slide Ray-Ban Meta do carrossel (a
   imagem do próprio slide NÃO muda). Mostra as fotos oficiais da campanha
   Ray-Ban | Meta: grelha de capas + lightbox a abrir em grande, com
   navegação por setas/teclado/toque. Fundo escuro translúcido, a condizer
   com o grafismo das próprias fotos (fundos neutros/escuros, tipografia
   em maiúsculas).
   Para adicionar/substituir fotos: ficheiros em
   public/fotos/raybanmeta/gallery-N.webp (miniatura: gallery-N-thumb.webp)
   — e ajustar RAYBAN_GALLERY_COUNT. */
const RAYBAN_GALLERY_COUNT = 7;
const RAYBAN_GALLERY = Array.from({ length: RAYBAN_GALLERY_COUNT }, (_, i) => ({
  full: `/fotos/raybanmeta/gallery-${i + 1}.webp`,
  thumb: `/fotos/raybanmeta/gallery-${i + 1}-thumb.webp`,
}));

function RayBanMetaGallery({ open, onClose, openBook }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(null); // null = grelha; número = lightbox
  const touchStartX = useRef(null);

  const showPrev = () => setIndex((i) => (i - 1 + RAYBAN_GALLERY_COUNT) % RAYBAN_GALLERY_COUNT);
  const showNext = () => setIndex((i) => (i + 1) % RAYBAN_GALLERY_COUNT);

  // Reset ao abrir/fechar + teclado (Esc fecha, setas navegam no lightbox)
  useEffect(() => {
    if (!open) return;
    setIndex(null);
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") setIndex((i) => (i === null ? i : (i - 1 + RAYBAN_GALLERY_COUNT) % RAYBAN_GALLERY_COUNT));
      else if (e.key === "ArrowRight") setIndex((i) => (i === null ? i : (i + 1) % RAYBAN_GALLERY_COUNT));
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[400] flex flex-col fade-up"
      style={{ background: "rgba(10,10,12,0.94)", backdropFilter: "blur(8px)" }}
      onClick={onClose}
    >
      <div className="flex flex-col h-full" onClick={(e) => e.stopPropagation()}>
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-5 sm:px-8 py-5 flex-shrink-0">
          <div className="flex items-center gap-3">
            {index !== null && (
              <button
                onClick={() => setIndex(null)}
                aria-label={t("rayban.backToGrid")}
                className="w-9 h-9 rounded-full flex items-center justify-center text-white transition-colors hover:bg-white/10"
              >
                <ChevronLeft size={18} />
              </button>
            )}
            <p className="uc-label text-white text-sm font-semibold tracking-widest">
              {t("rayban.title")}
              {index !== null && (
                <span className="opacity-50 font-normal normal-case ml-2 tracking-normal">
                  {t("rayban.of", { current: index + 1, total: RAYBAN_GALLERY_COUNT })}
                </span>
              )}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label={t("common.close")}
            className="w-10 h-10 rounded-full flex items-center justify-center text-white transition-colors hover:bg-white/10"
          >
            <X size={20} />
          </button>
        </div>

        {/* Corpo: grelha ou lightbox */}
        <div className="flex-1 overflow-y-auto scrollbar-hide px-5 sm:px-8 pb-6">
          {index === null ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 max-w-5xl mx-auto">
              {RAYBAN_GALLERY.map((img, i) => (
                <button
                  key={i}
                  onClick={() => setIndex(i)}
                  className="relative overflow-hidden img-zoom"
                  style={{ aspectRatio: "3 / 4" }}
                >
                  <Img
                    src={img.thumb}
                    alt={`Ray-Ban Meta ${i + 1}`}
                    className="w-full h-full object-cover transition-transform duration-500"
                  />
                </button>
              ))}
            </div>
          ) : (
            <div
              className="relative max-w-2xl mx-auto h-full flex items-center justify-center select-none"
              onTouchStart={(e) => { touchStartX.current = e.touches[0].clientX; }}
              onTouchEnd={(e) => {
                if (touchStartX.current === null) return;
                const dx = e.changedTouches[0].clientX - touchStartX.current;
                if (dx > 50) showPrev();
                else if (dx < -50) showNext();
                touchStartX.current = null;
              }}
            >
              <Img
                key={index}
                src={RAYBAN_GALLERY[index].full}
                alt={`Ray-Ban Meta ${index + 1}`}
                className="max-h-[72vh] w-auto mx-auto object-contain fade-in"
              />
              {/* Setas — escondidas em mobile (usa-se o toque) */}
              <button
                onClick={showPrev}
                aria-label={t("rayban.prev")}
                className="hidden sm:flex absolute left-0 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full items-center justify-center text-white transition-colors hover:bg-white/10"
                style={{ background: "rgba(255,255,255,0.08)" }}
              >
                <ChevronLeft size={22} />
              </button>
              <button
                onClick={showNext}
                aria-label={t("rayban.next")}
                className="hidden sm:flex absolute right-0 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full items-center justify-center text-white transition-colors hover:bg-white/10"
                style={{ background: "rgba(255,255,255,0.08)" }}
              >
                <ChevronRight size={22} />
              </button>
            </div>
          )}
        </div>

        {/* Rodapé: CTA */}
        <div className="flex-shrink-0 px-6 py-5 flex justify-center border-t" style={{ borderColor: "rgba(255,255,255,0.1)" }}>
          <button
            onClick={() => { onClose(); openBook("Visita — Ray-Ban Meta"); }}
            className="btn-rose px-8 py-3.5 text-xs font-semibold uppercase tracking-widest"
          >
            {t("rayban.visitBtn")}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── EQUIPA DE APOIO: VERA + RODRIGO (router por palavras-chave, SEM IA) ──
   Duas pessoas especializadas, encaminham para a página/marcação certa com
   base em botões rápidos e num mapeamento de palavras-chave (ver
   src/assistant-keywords.json). Corre 100% no frontend — zero chamadas a
   APIs externas de IA, zero custo. Nunca aparece a palavra "bot": mostra-se
   sempre só o nome da pessoa (Vera ou Rodrigo).
   - Vera  → aconselhamento de produto (óculos de sol, coleções, saldos, estilo).
   - Rodrigo → saúde ocular e marcações (nunca dá diagnóstico/conteúdo de
     saúde próprio — encaminha sempre para a marcação de consulta). */
const assistantNorm = (s) =>
  (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();

const AGENT_META = {
  vera: { color: "var(--wine)", initial: "V" },
  rodrigo: { color: "var(--forest)", initial: "R" },
};

function AssistantAvatar({ agent, size = 22 }) {
  const meta = AGENT_META[agent];
  if (!meta) return null;
  return (
    <div
      className="flex items-center justify-center flex-shrink-0"
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background: meta.color,
        color: "#fff",
        fontSize: Math.round(size * 0.46),
        fontWeight: 700,
      }}
    >
      {meta.initial}
    </div>
  );
}

function AssistantWidget({ setPage, openBook }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([]);
  // null = mostra o seletor de pessoa (Vera/Rodrigo); senão, quem está a falar.
  const [activeAgent, setActiveAgent] = useState(null);
  const [showPicker, setShowPicker] = useState(true);
  const scrollRef = useRef(null);

  // Balão de boas-vindas junto ao ícone (uma vez por sessão).
  const HINT_KEY = "optica13_assistant_hint";
  const [showHint, setShowHint] = useState(false);
  const hintDismissed = () => {
    try { return sessionStorage.getItem(HINT_KEY) === "1"; } catch (e) { return false; }
  };
  const dismissHint = () => {
    setShowHint(false);
    try { sessionStorage.setItem(HINT_KEY, "1"); } catch (e) {}
  };
  const openChat = () => { setOpen(true); dismissHint(); };

  // Aparece ~3s depois de carregar, se ainda não foi fechado nem o chat aberto.
  useEffect(() => {
    if (hintDismissed()) return;
    const t = setTimeout(() => { if (!hintDismissed()) setShowHint(true); }, 3000);
    return () => clearTimeout(t);
  }, []);

  // Fechar o balão ao clicar fora dele (sem abrir o chat).
  useEffect(() => {
    if (!showHint) return;
    const onDown = (e) => { if (!e.target.closest?.("[data-assistant-hint]")) dismissHint(); };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [showHint]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, open, showPicker]);

  const intentsFor = (agent) => ASSISTANT.intents.filter((i) => i.agent === agent);
  const quickIntentsFor = (agent) => intentsFor(agent).filter((i) => i.quickReply);

  const runAction = (action) => {
    if (!action) return;
    // Pequeno atraso para a pessoa ler a resposta antes de navegar/abrir.
    setTimeout(() => {
      if (action.type === "book") {
        openBook(action.value);
        setOpen(false);
      } else if (action.type === "page") {
        setPage(action.value);
        setOpen(false);
      }
    }, 650);
  };

  const matchIntent = (text, agent) => {
    const tt = assistantNorm(text);
    if (!tt) return null;
    return (
      intentsFor(agent).find((it) =>
        it.keywords.some((k) => tt.includes(assistantNorm(k)))
      ) || null
    );
  };

  const matchAnyIntent = (text) => {
    const tt = assistantNorm(text);
    if (!tt) return null;
    return (
      ASSISTANT.intents.find((it) =>
        it.keywords.some((k) => tt.includes(assistantNorm(k)))
      ) || null
    );
  };

  // Escolher a Vera ou o Rodrigo — na 1ª vez começa a conversa; se já havia
  // conversa com a outra pessoa, continua no mesmo fio com um separador.
  const pickAgent = (agent) => {
    const isFirst = messages.length === 0;
    setActiveAgent(agent);
    setShowPicker(false);
    setMessages((m) => [
      ...m,
      ...(isFirst ? [] : [{ from: "divider", agent }]),
      { from: "bot", agent, greetingKey: true, showQuickReplies: true },
    ]);
  };

  const handleIntent = (intent) => {
    setMessages((m) => [
      ...m,
      { from: "user", text: t("assistant.labels." + intent.id) },
      { from: "bot", agent: activeAgent, text: t("assistant.replies." + intent.id) },
    ]);
    runAction(intent.action);
  };

  const handleFallback = () => {
    const fb = ASSISTANT.fallback;
    setMessages((m) => [
      ...m,
      {
        from: "bot",
        agent: activeAgent,
        text: t("assistant.fallbackReply"),
        showQuickReplies: true,
        fallbackLink: fb,
        quizCta: activeAgent === "vera",
      },
    ]);
  };

  // A pessoa ativa percebe que a pergunta é da área da outra e propõe o reencaminhamento.
  const acceptHandoff = (handoff) => {
    const intent = ASSISTANT.intents.find((it) => it.id === handoff.intentId);
    setActiveAgent(handoff.toAgent);
    setMessages((m) => [
      ...m,
      { from: "divider", agent: handoff.toAgent },
      { from: "bot", agent: handoff.toAgent, text: t("assistant.replies." + intent.id) },
    ]);
    if (intent) runAction(intent.action);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || !activeAgent) return;
    setInput("");
    setMessages((m) => [...m, { from: "user", text }]);
    const direct = matchIntent(text, activeAgent);
    if (direct) {
      setMessages((m) => [...m, { from: "bot", agent: activeAgent, text: t("assistant.replies." + direct.id) }]);
      runAction(direct.action);
      return;
    }
    const other = matchAnyIntent(text);
    if (other && other.agent !== activeAgent) {
      setMessages((m) => [
        ...m,
        {
          from: "bot",
          agent: activeAgent,
          text: t("assistant.handoffTo" + (other.agent === "vera" ? "Vera" : "Rodrigo")),
          handoff: { toAgent: other.agent, intentId: other.id },
        },
      ]);
      return;
    }
    handleFallback();
  };

  return (
    <>
      {/* Balão de boas-vindas junto ao ícone (por cima, alinhado à direita) */}
      {!open && showHint && (
        <div
          data-assistant-hint
          className="fixed bottom-24 right-4 sm:right-6 z-50"
          style={{ width: "min(240px, calc(100vw - 6rem))" }}
        >
          <div
            onClick={openChat}
            role="button"
            className="relative cursor-pointer rounded-2xl shadow-2xl px-4 py-3 pr-8 transition-transform hover:-translate-y-0.5"
            style={{
              background: "#fff",
              border: "1px solid var(--mist)",
              color: "var(--forest)",
              fontFamily: "'Jost', system-ui, -apple-system, 'Segoe UI', sans-serif",
              textTransform: "none",
            }}
          >
            <p className="text-sm font-medium leading-snug">{t("assistant.hint")}</p>
            <button
              onClick={(e) => { e.stopPropagation(); dismissHint(); }}
              aria-label={t("common.close")}
              className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full flex items-center justify-center transition-colors hover:bg-black/10"
              style={{ color: "#999" }}
            >
              <X size={13} />
            </button>
            {/* Bico a apontar para o ícone (canto inferior direito) */}
            <span
              className="absolute w-3 h-3 rotate-45"
              style={{ background: "#fff", borderRight: "1px solid var(--mist)", borderBottom: "1px solid var(--mist)", bottom: "-7px", right: "22px" }}
            />
          </div>
        </div>
      )}

      {/* Ícone do apoio — canto inferior direito (duo Vera + Rodrigo, sem ícone de "bot") */}
      {!open && (
        <button
          onClick={openChat}
          aria-label={t("assistant.pickerTitle")}
          className="fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full shadow-2xl transition-transform hover:scale-110"
          style={{ background: "var(--forest)" }}
        >
          <span className="absolute" style={{ left: 7, top: 7 }}>
            <AssistantAvatar agent="vera" size={26} />
          </span>
          <span className="absolute" style={{ right: 7, bottom: 7, boxShadow: "0 0 0 2px var(--forest)", borderRadius: "50%" }}>
            <AssistantAvatar agent="rodrigo" size={26} />
          </span>
        </button>
      )}

      {/* Painel de chat */}
      {open && (
        <div
          className="fixed bottom-6 right-4 sm:right-6 z-[60] flex flex-col rounded-2xl overflow-hidden shadow-2xl"
          style={{
            background: "white",
            border: "1px solid var(--mist)",
            width: "min(360px, calc(100vw - 2rem))",
            height: "min(560px, calc(100vh - 2rem))",
            // Chat legível: fonte com minúsculas (Nord é só maiúsculas) e sem uppercase.
            fontFamily: "'Jost', system-ui, -apple-system, 'Segoe UI', sans-serif",
            textTransform: "none",
          }}
        >
          {/* Cabeçalho */}
          <div
            className="flex items-center justify-between px-5 py-4 flex-shrink-0"
            style={{ background: "var(--forest)", color: "#fff" }}
          >
            {showPicker || !activeAgent ? (
              <p className="font-semibold text-sm leading-tight">Óptica 13</p>
            ) : (
              <div className="flex items-center gap-2.5 min-w-0">
                <AssistantAvatar agent={activeAgent} size={30} />
                <div className="min-w-0">
                  <p className="font-semibold text-sm leading-tight truncate">{t("assistant." + activeAgent + ".name")}</p>
                  <p className="text-[11px] opacity-70 leading-tight normal-case truncate">{t("assistant." + activeAgent + ".role")}</p>
                </div>
              </div>
            )}
            <div className="flex items-center gap-1 flex-shrink-0">
              {activeAgent && !showPicker && (
                <button
                  onClick={() => setShowPicker(true)}
                  className="text-xs font-semibold underline opacity-90 hover:opacity-100 px-1.5"
                  style={{ textTransform: "none" }}
                >
                  {t("assistant.switchLink")}
                </button>
              )}
              {showPicker && activeAgent && (
                <button
                  onClick={() => setShowPicker(false)}
                  className="text-xs font-semibold underline opacity-90 hover:opacity-100 px-1.5"
                  style={{ textTransform: "none" }}
                >
                  {t("assistant.backToChat")}
                </button>
              )}
              <button
                onClick={() => setOpen(false)}
                aria-label={t("common.close")}
                className="w-8 h-8 rounded-full flex items-center justify-center transition-colors hover:bg-white/15"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {showPicker ? (
            /* Seletor: Vera ou Rodrigo */
            <div className="flex-1 overflow-y-auto scrollbar-hide p-4 space-y-3" style={{ background: "var(--cream-dark)" }}>
              <p className="font-semibold text-base mb-0.5 normal-case" style={{ color: "var(--forest)" }}>
                {t("assistant.pickerTitle")}
              </p>
              <p className="text-xs mb-3 normal-case" style={{ color: "#777" }}>
                {t("assistant.pickerSubtitle")}
              </p>
              {["vera", "rodrigo"].map((agent) => (
                <button
                  key={agent}
                  onClick={() => pickAgent(agent)}
                  className="w-full text-left p-4 rounded-2xl border transition-all hover:-translate-y-0.5"
                  style={{ borderColor: "var(--mist)", background: "#fff" }}
                >
                  <div className="flex items-center gap-3 mb-2">
                    <AssistantAvatar agent={agent} size={40} />
                    <div>
                      <p className="font-semibold text-sm normal-case" style={{ color: "var(--forest)" }}>
                        {t("assistant." + agent + ".name")}
                      </p>
                      <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--gold)" }}>
                        {t("assistant." + agent + ".role")}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed mb-3 normal-case" style={{ color: "#666" }}>
                    {t("assistant." + agent + ".desc")}
                  </p>
                  <p className="text-xs font-semibold normal-case" style={{ color: "var(--forest)" }}>
                    {t("assistant." + agent + ".cta")} →
                  </p>
                </button>
              ))}
            </div>
          ) : (
            <>
              {/* Mensagens */}
              <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-hide p-4 space-y-3" style={{ background: "var(--cream-dark)" }}>
                {messages.map((msg, idx) => {
                  if (msg.from === "divider") {
                    return (
                      <div key={idx} className="flex justify-center my-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wide px-3 py-1 rounded-full normal-case" style={{ color: "#999", background: "var(--mist)" }}>
                          {t("assistant.switchedTo" + (msg.agent === "vera" ? "Vera" : "Rodrigo"))}
                        </span>
                      </div>
                    );
                  }
                  return (
                    <div key={idx}>
                      <div className={`flex items-end gap-1.5 ${msg.from === "user" ? "justify-end" : "justify-start"}`}>
                        {msg.from === "bot" && <AssistantAvatar agent={msg.agent || activeAgent} size={20} />}
                        <div
                          className="max-w-[78%] px-3.5 py-2.5 text-sm leading-snug normal-case"
                          style={
                            msg.from === "user"
                              ? { background: "var(--forest)", color: "#fff", borderRadius: "14px 14px 3px 14px" }
                              : { background: "#fff", color: "#333", border: "1px solid var(--mist)", borderRadius: "14px 14px 14px 3px" }
                          }
                        >
                          {msg.greetingKey ? t("assistant." + msg.agent + ".greeting") : msg.text}
                        </div>
                      </div>

                      {/* Botão de reencaminhamento para a outra pessoa */}
                      {msg.handoff && (
                        <div className="mt-2 ml-6 flex justify-start">
                          <button
                            onClick={() => acceptHandoff(msg.handoff)}
                            className="px-3 py-1.5 rounded-full text-xs font-semibold border transition-all hover:-translate-y-0.5 normal-case"
                            style={{ borderColor: AGENT_META[msg.handoff.toAgent].color, color: AGENT_META[msg.handoff.toAgent].color, background: "#fff" }}
                          >
                            {t("assistant." + msg.handoff.toAgent + ".cta")}
                          </button>
                        </div>
                      )}

                      {/* CTA em destaque para o quiz de estilo (só na Vera, quando não entende o pedido) */}
                      {msg.quizCta && (
                        <div className="mt-2 ml-6 flex justify-start">
                          <button
                            onClick={() => { setPage("quiz"); setOpen(false); }}
                            className="px-3 py-1.5 rounded-full text-xs font-semibold border transition-all hover:-translate-y-0.5 normal-case"
                            style={{ borderColor: "var(--wine)", color: "#fff", background: "var(--wine)" }}
                          >
                            {t("assistant.vera.quizCta")}
                          </button>
                        </div>
                      )}

                      {/* Link de rede de segurança (fallback) */}
                      {msg.fallbackLink && (
                        <div className="mt-2 ml-6 flex justify-start">
                          <button
                            onClick={() => { setPage(msg.fallbackLink.action.value); setOpen(false); }}
                            className="text-xs font-semibold underline"
                            style={{ color: "var(--wine)", textTransform: "none" }}
                          >
                            {t("assistant.fallbackLink")} →
                          </button>
                        </div>
                      )}

                      {/* Botões de resposta rápida da pessoa ativa */}
                      {msg.showQuickReplies && (
                        <div className="mt-3 ml-6 flex flex-wrap gap-2">
                          {quickIntentsFor(activeAgent).map((it) => (
                            <button
                              key={it.id}
                              onClick={() => handleIntent(it)}
                              className="px-3 py-1.5 rounded-full text-xs font-semibold border transition-all hover:-translate-y-0.5"
                              style={{ borderColor: "var(--forest)", color: "var(--forest)", background: "#fff", textTransform: "none" }}
                            >
                              {t("assistant.labels." + it.id)}
                            </button>
                          ))}
                          <button
                            onClick={handleFallback}
                            className="px-3 py-1.5 rounded-full text-xs font-semibold border transition-all hover:-translate-y-0.5"
                            style={{ borderColor: "var(--mist)", color: "#777", background: "#fff", textTransform: "none" }}
                          >
                            {t("assistant.outraCoisa")}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Campo de texto livre */}
              <form onSubmit={handleSubmit} className="flex items-center gap-2 p-3 flex-shrink-0 border-t" style={{ borderColor: "var(--mist)", background: "#fff" }}>
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={t("assistant.placeholder")}
                  className="flex-1 px-3 py-2.5 rounded-xl border text-sm outline-none normal-case"
                  style={{ borderColor: "var(--mist)" }}
                />
                <button
                  type="submit"
                  aria-label="Enviar"
                  className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform hover:scale-105"
                  style={{ background: "var(--forest)", color: "#fff" }}
                >
                  <Send size={16} />
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </>
  );
}

/* ── EXIT INTENT POPUP ──────────────────────────────────────── */
function ExitPopup({ onClose }) {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [subscribeError, setSubscribeError] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e) => {
    e.preventDefault();
    if (!email) return;

    setSubmitting(true);
    setSubscribeError(false);
    try {
      const options = {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Accept': 'application/json'
        },
        body: new URLSearchParams({
          'g': 'XUnUvX', // Teu List ID
          'email': email,
          '$fields': '$source',
          '$source': 'Site Optica 13'
        })
      };

      const res = await fetch('https://manage.kmail-lists.com/ajax/subscriptions/subscribe', options);
      if (!res.ok) throw new Error(`Klaviyo respondeu ${res.status}`);
      setSubscribed(true);
      setEmail("");
    } catch (error) {
      console.error("Erro ao subscrever:", error);
      setSubscribeError(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6"
      style={{ background: "rgba(10,20,15,0.85)", backdropFilter: "blur(8px)" }}
    >
      <div
        className="relative rounded-2xl overflow-hidden max-w-3xl w-full fade-up flex flex-col md:flex-row shadow-2xl"
        style={{ background: "var(--cream)" }}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-20 w-9 h-9 rounded-full flex items-center justify-center transition-all hover:scale-110"
          style={{
            background: "white",
            color: "var(--forest)",
            boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
          }}
        >
          <X size={16} />
        </button>

        <div className="hidden md:block md:w-5/12 relative">
          <Img
            src="https://i.postimg.cc/hPPJYq5r/carta-Conduc-1-1024x540.jpg"
            alt="Óculos Premium"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent flex items-end p-6">
            <p className="text-white font-display text-2xl font-medium leading-tight">
              {t("newsletter.imgCaption")}
            </p>
          </div>
        </div>

        <div className="w-full md:w-7/12 p-8 md:p-12 flex flex-col justify-center">
          {subscribed ? (
            <div className="text-center fade-up">
              <div
                className="w-20 h-20 mx-auto rounded-full flex items-center justify-center mb-6"
                style={{ background: "#e8f5ee" }}
              >
                <CheckCircle size={40} style={{ color: "#16a34a" }} />
              </div>
              <h3 className="font-display text-3xl font-semibold mb-3" style={{ color: "var(--forest)" }}>
                {t("newsletter.successTitle")}
              </h3>
              <p className="text-sm mb-6 leading-relaxed" style={{ color: "#555" }}>
                {t("newsletter.successPara")}
              </p>
              <button
                onClick={onClose}
                className="btn-forest w-full py-4 rounded-xl font-semibold text-sm tracking-wide shadow-lg"
              >
                {t("newsletter.continueBtn")}
              </button>
            </div>
          ) : (
            <div className="fade-up">
              <span className="text-xs font-bold uppercase tracking-widest mb-3 block" style={{ color: "var(--gold)" }}>
                {t("newsletter.eyebrow")}
              </span>
              <h3 className="font-display text-3xl sm:text-4xl font-semibold mb-4 leading-tight" style={{ color: "var(--forest)" }}>
                {t("newsletter.title")}
              </h3>
              <p className="text-sm sm:text-base mb-6 leading-relaxed" style={{ color: "#555" }}>
                {t("newsletter.subPara")}
              </p>

              <form onSubmit={handleSubscribe} className="space-y-4">
                <input
                  type="email"
                  placeholder={t("newsletter.emailPlaceholder")}
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-5 py-4 rounded-xl border-2 text-sm outline-none text-black"
                  style={{ borderColor: "var(--mist)", background: "white" }}
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-forest w-full py-4 rounded-xl font-semibold text-sm tracking-wide flex items-center justify-center gap-2 shadow-lg disabled:opacity-50"
                >
                  {submitting ? t("newsletter.submitProcessing") : <>{t("newsletter.submitBtn")} <ArrowRight size={16} /></>}
                </button>
                {subscribeError && (
                  <p className="text-xs text-center" style={{ color: "#c0392b" }}>
                    {t("newsletter.errorMsg")}
                  </p>
                )}
              </form>

              <button
                onClick={onClose}
                className="mt-6 text-xs w-full text-center block underline"
                style={{ color: "#999" }}
              >
                {t("newsletter.declineBtn")}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
/* ── COOKIE BANNER (LEGALIZADO RGPD) ──────────────────────────── */
function CookieBanner() {
  const { t } = useTranslation();
  // Estado inicial calculado já na primeira renderização (não num efeito
  // depois de montar) — assim a pré-renderização em build-time e a
  // hidratação no browser do visitante partem sempre do mesmo resultado
  // (ambas correm num browser "limpo", sem o cookie ainda guardado), sem
  // o aviso de "hydration mismatch" que surgia ao ligar show só depois.
  const [show, setShow] = useState(() => {
    try { return !localStorage.getItem("cookies_optica13"); } catch (e) { return false; }
  });

  const handleCookies = (type) => {
    localStorage.setItem("cookies_optica13", type); // Guarda se foi "all" ou "essential"
    setShow(false);
  };

  if (!show) return null;

  return (
    <div 
      className="fixed bottom-0 left-0 right-0 z-[300] p-4 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4 fade-up shadow-[0_-10px_40px_rgba(0,0,0,0.1)]"
      style={{ background: "white", borderTop: "1px solid var(--mist)" }}
    >
      <div className="text-sm" style={{ color: "#555" }}>
        <p>
          <strong style={{ color: "var(--forest)" }}>{t("cookie.title")}</strong><br/>
          {t("cookie.text")}
        </p>
      </div>
      <div className="flex gap-3 w-full sm:w-auto flex-shrink-0">
        <button 
          onClick={() => handleCookies("essential")} 
          className="btn-outline-forest w-full sm:w-auto px-6 py-3 rounded-xl font-semibold text-sm"
        >
          {t("cookie.essential")}
        </button>
        <button 
          onClick={() => handleCookies("all")} 
          className="btn-forest w-full sm:w-auto px-8 py-3 rounded-xl font-semibold text-sm"
        >
          {t("cookie.acceptAll")}
        </button>
      </div>
    </div>
  );
}

/* ── PRODUCT MODAL ──────────────────────────────────────────── */
function ProductModal({ product, onClose, onAdd, onBook, onBookConsulta, isFavorite, onToggleFavorite }) {
  const { t, i18n } = useTranslation();
  const [activeImage, setActiveImage] = useState(product?.image);

  // Fotos do Outlet têm fundo cinza (não branco puro), por isso o
  // truque do mix-blend-multiply (que "corta" fundos brancos) fica
  // enevoado nelas — desativa-se para produtos com originalPrice.
  const plainPhoto = !!product?.originalPrice;

  // Artigos de saldos ainda sem foto: usa o placeholder "Foto em breve".
  const imgFallback = product?.isSaldo ? SALDOS_PLACEHOLDER : undefined;

  // Junta a foto de capa com as fotos extra
  const allImages = product?.gallery ? [product.image, ...product.gallery] : [product?.image];

  // Quando o produto abre, garante que a imagem principal volta à 1ª
  useEffect(() => {
    if (product) setActiveImage(product.image);
  }, [product]);

  // ROTAÇÃO AUTOMÁTICA DAS IMAGENS
  useEffect(() => {
    if (!product || allImages.length <= 1) return;
    
    const timer = setInterval(() => {
      setActiveImage((current) => {
        const currentIndex = allImages.indexOf(current);
        const nextIndex = (currentIndex + 1) % allImages.length;
        return allImages[nextIndex];
      });
    }, 3500); // Muda a imagem a cada 3.5 segundos

    return () => clearInterval(timer);
  }, [product?.id]);

  if (!product) return null;

  return (
    <div
      className="modal-backdrop fixed inset-0 z-[350] flex items-end sm:items-center justify-center p-0 sm:p-6"
      style={{ background: "rgba(10,20,15,0.75)", backdropFilter: "blur(8px)" }}
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-6xl rounded-t-3xl sm:rounded-3xl overflow-hidden fade-up flex flex-col relative shadow-2xl"
        style={{ background: "var(--cream)", maxHeight: "90vh" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Botão de Fechar flutuante em mobile */}
        <button
          onClick={onClose}
          className="md:hidden absolute top-4 right-4 z-20 w-10 h-10 rounded-full flex items-center justify-center bg-white shadow-lg"
          style={{ color: "var(--forest)" }}
        >
          <X size={20} />
        </button>

        <div className="flex flex-col md:flex-row h-full overflow-y-auto scrollbar-hide">
          {/* Lado da Imagem com Galeria — oculto nos artigos de saldos (sem foto) */}
          {!product.isSaldo && (
          <div className="w-full md:w-1/2 flex flex-col" style={{ background: "#fafafa" }}>
            {/* Foto Grande Ativa, com o nome do modelo em marca de água por trás */}
            <div className="relative img-zoom flex-1 h-[350px] md:h-auto min-h-[300px] overflow-hidden flex items-center justify-center p-8">
              <p
                aria-hidden="true"
                className="absolute inset-0 flex items-center justify-center text-center font-display font-bold uppercase pointer-events-none select-none"
                style={{ color: "#111111", opacity: 0.08, fontSize: "clamp(2.5rem, 9vw, 5.5rem)", lineHeight: 0.9, letterSpacing: "-0.02em", padding: "0 12px" }}
              >
                {product.name}
              </p>
              <Img
                src={activeImage}
                alt={product.name}
                fallbackSrc={imgFallback}
                className={`w-full h-full object-contain transition-all duration-500 ease-in-out ${plainPhoto ? "" : "mix-blend-multiply"}`}
              />
            </div>

            {/* Barra de Miniaturas (Com Scroll Ativo) */}
            {allImages.length > 1 && (
              <div 
                className="flex gap-4 p-5 overflow-x-auto bg-white border-t snap-x" 
                style={{ borderColor: "var(--mist)", scrollBehavior: "smooth" }}
              >
                {allImages.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveImage(img)}
                    className={`w-20 h-20 flex-shrink-0 snap-center rounded-xl overflow-hidden border-2 transition-all ${
                      activeImage === img ? "border-black opacity-100 shadow-md scale-105" : "border-transparent opacity-50 hover:opacity-100"
                    }`}
                    style={{ background: "var(--mist)" }}
                  >
                    <Img src={img} alt={`Galeria ${idx + 1}`} fallbackSrc={imgFallback} className={`w-full h-full object-cover ${plainPhoto ? "" : "mix-blend-multiply"}`} />
                  </button>
                ))}
              </div>
            )}
          </div>
          )}

          {/* Lado da Informação */}
          <div className={`w-full ${product.isSaldo ? "" : "md:w-1/2"} p-8 md:p-12 flex flex-col bg-white`}>
            <div className="flex items-start justify-between mb-4">
              <div>
                <p
                  className="text-xs font-bold tracking-widest uppercase mb-2"
                  style={{ color: "var(--gold)" }}
                >
                  {product.brand}
                </p>
                <h2
                  className="font-display text-4xl md:text-5xl font-semibold"
                  style={{ color: "var(--forest)", lineHeight: 1.1 }}
                >
                  {product.name}
                </h2>
                {product.originalPrice && product.originalPrice > product.price && (
                  <p
                    className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide mt-3 px-3 py-1.5"
                    style={{ background: "var(--wine-soft)", color: "var(--wine)" }}
                  >
                    {t("product.limited")}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 flex-shrink-0 ml-4">
                {/* Favorito */}
                <button
                  onClick={onToggleFavorite}
                  aria-label={isFavorite ? "Remover dos favoritos" : "Adicionar aos favoritos"}
                  className="w-11 h-11 flex items-center justify-center transition-colors hover:bg-gray-100"
                  style={{ border: "1px solid var(--mist)", color: isFavorite ? "var(--wine)" : "var(--forest)" }}
                >
                  <Heart size={18} fill={isFavorite ? "var(--wine)" : "none"} />
                </button>
                {/* Botão de Fechar no PC */}
                <button
                  onClick={onClose}
                  className="hidden md:flex w-11 h-11 items-center justify-center transition-colors hover:bg-gray-100"
                  style={{ background: "var(--mist)", color: "var(--forest)" }}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <p
              className="font-display text-4xl md:text-5xl font-light mb-6 flex items-baseline gap-3 flex-wrap"
              style={{ color: "var(--forest)" }}
            >
              <span>€{product.price}</span>
              {product.originalPrice && product.originalPrice > product.price && (
                <>
                  <span className="text-xl font-normal line-through" style={{ color: "#aaa" }}>
                    €{product.originalPrice}
                  </span>
                  <span
                    className="text-xs font-semibold uppercase tracking-wide px-2.5 py-1 text-white"
                    style={{ background: "var(--wine)" }}
                  >
                    -{Math.round(100 - (product.price / product.originalPrice) * 100)}%
                  </span>
                </>
              )}
            </p>
            {product.originalPrice && product.originalPrice > product.price && (
              <p className="text-sm font-semibold mb-6 -mt-4" style={{ color: "var(--wine)" }}>
                {t("product.save")} €{product.originalPrice - product.price} {t("product.saveStore")}
              </p>
            )}

            <p
              className="text-base leading-relaxed mb-8"
              style={{ color: "#555" }}
            >
              {product.description}
            </p>

            <div className="grid grid-cols-2 gap-4 mb-8">
              {[
                [t("product.material"), product.material],
                [t("product.cor"), product.color],
                [t("product.formato"), product.shape],
                [t("product.estilo"), product.style],
              ].map(([k, v]) => (
                <div
                  key={k}
                  className="p-4 rounded-2xl border"
                  style={{
                    background: "var(--cream-dark)",
                    borderColor: "var(--mist)",
                  }}
                >
                  <p
                    className="text-[11px] font-bold uppercase tracking-wider mb-1"
                    style={{ color: "#888" }}
                  >
                    {k}
                  </p>
                  <p
                    className="text-sm font-semibold"
                    style={{ color: v ? "var(--forest)" : "#b0531f" }}
                  >
                    {v ? translateAttr(v, i18n.language) : t("product.aRever")}
                  </p>
                </div>
              ))}
            </div>

            {product.faceShape?.length > 0 && (
            <div className="mb-8">
              <p
                className="text-[11px] font-bold uppercase tracking-wider mb-3"
                style={{ color: "#888" }}
              >
                {t("product.faces")}
              </p>
              <div className="flex gap-2 flex-wrap">
                {product.faceShape.map((f) => (
                  <span
                    key={f}
                    className="text-xs px-4 py-1.5 rounded-full font-bold capitalize shadow-sm border"
                    style={{
                      background: "#f0fdf4",
                      color: "#166534",
                      borderColor: "#bbf7d0",
                    }}
                  >
                    {f}
                  </span>
                ))}
              </div>
            </div>
            )}

            {/* Trust Section */}
            <div className="mb-4 grid grid-cols-2 gap-4">
              <div className="flex items-center gap-3 p-4 rounded-xl border bg-gray-50 border-gray-100">
                <Award size={20} style={{ color: "var(--gold)" }} />
                <p
                  className="text-xs font-semibold leading-tight"
                  style={{ color: "#555" }}
                >
                  {t("product.warranty")}
                </p>
              </div>
              <div className="flex items-center gap-3 p-4 rounded-xl border bg-gray-50 border-gray-100">
                <Shield size={20} style={{ color: "var(--gold)" }} />
                <p
                  className="text-xs font-semibold leading-tight"
                  style={{ color: "#555" }}
                >
                  {t("product.returns")}
                </p>
              </div>
            </div>

            {/* Consulta gratuita — o maior diferenciador de comprar óculos graduados na Óptica 13 */}
            <div
              className="mb-8 p-4 rounded-xl border"
              style={{ background: "#eff6ff", borderColor: "#bfdbfe" }}
            >
              <div className="flex items-center gap-3">
                <Sparkles size={20} className="flex-shrink-0" style={{ color: "var(--gold)" }} />
                <p className="text-xs font-semibold leading-snug" style={{ color: "#1e3a8a" }}>
                  {t("product.consultaText")}
                </p>
              </div>
              <button
                onClick={onBookConsulta}
                className="mt-3 w-full py-2.5 text-xs font-semibold uppercase tracking-widest flex items-center justify-center gap-2 transition-opacity hover:opacity-90"
                style={{ background: "#1e3a8a", color: "#ffffff" }}
              >
                <Calendar size={14} /> {t("product.consultaBtn")}
              </button>
            </div>

            <div className="mt-auto sticky bottom-0 bg-white pt-3 pb-1 space-y-3">
              {/* Saldos: sem compra direta — só reserva para ver em loja */}
              {!product.isSaldo && (
                <button
                  onClick={() => onAdd(product)}
                  className="btn-forest w-full py-[24px] rounded-xl font-semibold text-[15px] leading-[22px] tracking-wide flex items-center justify-center gap-2"
                >
                  <ShoppingBag size={18} /> {t("product.addCart")}
                </button>
              )}

              <button
                onClick={onBook}
                className={`${product.isSaldo ? "btn-forest" : "btn-outline-forest hover:bg-gray-50"} w-full py-[24px] rounded-xl font-semibold text-[15px] leading-[22px] tracking-wide flex items-center justify-center gap-2 transition-colors`}
              >
                <Calendar size={18} /> {product.isSaldo ? t("product.reserveSaldos") : t("product.reserveStore")}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── BOOKING MODAL (COM SÁBADOS) ────────────────────────────── */
/* ── BOOKING MODAL (COM NOTIFICAÇÃO REAL) ────────────────────────────── */
function BookingModal({ isOpen, onClose, service }) {
  const { t, i18n } = useTranslation();
  const [step, setStep] = useState(1);
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedTime, setSelectedTime] = useState(null);
  const [clientData, setClientData] = useState({ name: "", phone: "", email: "" });
  const [month, setMonth] = useState(new Date());
  const [confirmed, setConfirmed] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState(false);

  // CONFIGURAÇÃO EMAILJS (Já preenchido com os teus dados)
  const SERVICE_ID = "service_jd2hmsh";
  const TEMPLATE_ID = "template_5wkk8d9";
  const PUBLIC_KEY = "r1iXXbQSD6eraiqvx";

  const handleFinalConfirm = async () => {
    setIsSending(true);
    setSendError(false);

    const templateParams = {
      name: clientData.name,
      phone: clientData.phone,
      service: service,
      email: clientData.email,
      date: selectedDate ? new Intl.DateTimeFormat("pt-PT").format(selectedDate) : "",
      time: selectedTime,
    };

    try {
      const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: SERVICE_ID,
          template_id: TEMPLATE_ID,
          user_id: PUBLIC_KEY,
          template_params: templateParams
        })
      });
      if (!res.ok) throw new Error(`EmailJS respondeu ${res.status}`);
      setConfirmed(true);
    } catch (error) {
      console.error("Erro ao enviar email:", error);
      setSendError(true);
    } finally {
      setIsSending(false);
    }
  };

  const reset = () => {
    setStep(1); setSelectedDate(null); setSelectedTime(null);
    setClientData({ name: "", phone: "", email: "" }); setConfirmed(false);
  };

  if (!isOpen) return null;

  // Variáveis para o Calendário
  const today = new Date();
  const { daysInMonth, startDay } = (() => {
    const y = month.getFullYear(), m = month.getMonth();
    return { daysInMonth: new Date(y, m + 1, 0).getDate(), startDay: new Date(y, m, 1).getDay() };
  })();
  const slotsSemana = ["10:00", "10:30", "11:00", "11:30", "12:00", "12:30", "15:00", "15:30", "16:00", "16:30", "17:00", "17:30", "18:00", "18:30", "19:00"];
  const slotsSabado = ["10:30", "11:00", "11:30", "12:00", "12:30", "13:00", "15:00", "15:30", "16:00", "16:30", "17:00", "17:30"];
  const currentSlots = selectedDate && selectedDate.getDay() === 6 ? slotsSabado : slotsSemana;

  return (
    <div className="modal-backdrop fixed inset-0 z-[100] flex items-center justify-center p-4" style={{ background: "rgba(10,20,15,0.85)", backdropFilter: "blur(8px)" }} onClick={onClose}>
      <div className="relative rounded-2xl overflow-hidden max-w-3xl w-full fade-up flex flex-col shadow-2xl" style={{ background: "var(--cream)", maxHeight: "90vh" }} onClick={(e) => e.stopPropagation()}>
        
        {/* Header */}
        <div className="p-6 border-b flex items-center justify-between" style={{ borderColor: "var(--mist)" }}>
          <div>
            <p className="font-display text-2xl font-semibold" style={{ color: "var(--forest)" }}>
              {confirmed ? t("booking.confirmedTitle") : t("booking.title")}
            </p>
            {!confirmed && <p className="text-xs mt-1 text-gray-400">{t("booking.stepOf", { step })}</p>}
          </div>
          <button onClick={() => { reset(); onClose(); }} className="w-10 h-10 rounded-full flex items-center justify-center bg-gray-100"><X size={18} /></button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto scrollbar-hide">
          {confirmed ? (
            <div className="text-center py-8 fade-up">
              <div className="w-20 h-20 rounded-full mx-auto flex items-center justify-center mb-6" style={{ background: "#e8f5ee" }}>
                <CheckCircle size={40} style={{ color: "#16a34a" }} />
              </div>
              <p className="font-display text-3xl font-semibold mb-2" style={{ color: "var(--forest)" }}>{t("booking.doneTitle")}</p>
              <p className="text-sm mb-8 text-gray-500">{t("booking.doneText", { time: selectedTime, date: selectedDate?.toLocaleDateString(i18n.language) })}</p>
              <button onClick={() => { reset(); onClose(); }} className="btn-forest px-10 py-4 rounded-xl font-bold text-sm w-full">{t("booking.backToStore")}</button>
            </div>
          ) : step === 1 ? (
            /* Passo 1: Calendário */
            <div className="fade-up">
              <div className="flex items-center justify-between mb-6">
                <button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1))} disabled={month.getMonth() === today.getMonth()} className="p-2 bg-gray-100 rounded-lg disabled:opacity-30"><ChevronRight size={16} className="rotate-180" /></button>
                <p className="font-bold capitalize">{new Intl.DateTimeFormat(i18n.language, { month: "long", year: "numeric" }).format(month)}</p>
                <button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1))} className="p-2 bg-gray-100 rounded-lg"><ChevronRight size={16} /></button>
              </div>
              <div className="grid grid-cols-7 gap-2">
                {[t("booking.wd0"), t("booking.wd1"), t("booking.wd2"), t("booking.wd3"), t("booking.wd4"), t("booking.wd5"), t("booking.wd6")].map(d => <div key={d} className="text-center text-[10px] font-bold uppercase text-gray-400">{d}</div>)}
                {Array(startDay).fill(0).map((_, i) => <div key={i} />)}
                {Array(daysInMonth).fill(0).map((_, i) => {
                  const day = i + 1;
                  const d = new Date(month.getFullYear(), month.getMonth(), day);
                  const disabled = d < today.setHours(0,0,0,0) || d.getDay() === 0;
                  const isSel = selectedDate?.toDateString() === d.toDateString();
                  return (
                    <button key={day} onClick={() => setSelectedDate(d)} disabled={disabled} className={`aspect-square rounded-xl text-sm font-bold transition-all ${isSel ? 'bg-black text-white' : disabled ? 'opacity-10' : 'hover:bg-gray-100'}`}>
                      {day}
                    </button>
                  );
                })}
              </div>
              <button onClick={() => setStep(2)} disabled={!selectedDate} className="btn-forest w-full py-4 rounded-xl font-bold mt-8 disabled:opacity-40">{t("booking.continue")}</button>
            </div>
          ) : step === 2 ? (
            /* Passo 2: Horas */
            <div className="fade-up">
              <div className="grid grid-cols-3 gap-3">
                {currentSlots.map(t => (
                  <button key={t} onClick={() => setSelectedTime(t)} className={`py-3 rounded-xl text-sm font-bold border-2 transition-all ${selectedTime === t ? 'border-black bg-black text-white' : 'border-gray-100'}`}>{t}</button>
                ))}
              </div>
              <div className="flex gap-3 mt-8">
                <button onClick={() => setStep(1)} className="btn-outline-forest flex-1 py-4 rounded-xl font-bold">{t("booking.back")}</button>
                <button onClick={() => setStep(3)} disabled={!selectedTime} className="btn-forest flex-1 py-4 rounded-xl font-bold disabled:opacity-40">{t("booking.continue")}</button>
              </div>
            </div>
          ) : step === 3 ? (
            /* Passo 3: Dados */
            <div className="fade-up space-y-4">
              <input type="text" placeholder={t("booking.namePlaceholder")} value={clientData.name} onChange={e => setClientData({...clientData, name: e.target.value})} className="w-full px-5 py-4 rounded-xl border-2 outline-none focus:border-black" />
              <input type="tel" placeholder={t("booking.phonePlaceholder")} value={clientData.phone} onChange={e => setClientData({...clientData, phone: e.target.value})} className="w-full px-5 py-4 rounded-xl border-2 outline-none focus:border-black" />
              <input type="email" placeholder={t("booking.emailPlaceholder")} value={clientData.email} onChange={e => setClientData({...clientData, email: e.target.value})} className="w-full px-5 py-4 rounded-xl border-2 outline-none focus:border-black" />
              <div className="flex gap-3 mt-8">
                <button onClick={() => setStep(2)} className="btn-outline-forest flex-1 py-4 rounded-xl font-bold">{t("booking.back")}</button>
                <button onClick={() => setStep(4)} disabled={!clientData.name || !clientData.phone} className="btn-forest flex-1 py-4 rounded-xl font-bold">{t("booking.continue")}</button>
              </div>
            </div>
          ) : (
            /* Passo 4: Resumo Final */
            <div className="fade-up">
              <div className="bg-gray-50 rounded-2xl p-6 mb-8 border border-gray-100">
                <p className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-4">{t("booking.summary")}</p>
                <div className="space-y-3">
                  <div className="flex justify-between"><span>{t("booking.date")}</span><span className="font-bold">{selectedDate?.toLocaleDateString()}</span></div>
                  <div className="flex justify-between"><span>{t("booking.time")}</span><span className="font-bold">{selectedTime}</span></div>
                  <div className="flex justify-between"><span>{t("booking.client")}</span><span className="font-bold">{clientData.name}</span></div>
                </div>
              </div>
              <div className="flex gap-3">
                <button onClick={() => setStep(3)} className="btn-outline-forest flex-1 py-4 rounded-xl font-bold">{t("booking.back")}</button>
                <button
                  onClick={handleFinalConfirm}
                  disabled={isSending}
                  className="btn-forest flex-1 py-4 rounded-xl font-bold flex items-center justify-center gap-2 shadow-lg"
                >
                  {isSending ? t("booking.sending") : <><CheckCircle size={18} /> {t("booking.confirm")}</>}
                </button>
              </div>
              {sendError && (
                <p className="text-xs mt-4 text-center" style={{ color: "#c0392b" }}>
                  {t("booking.confirmErr")}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   PAGE COMPONENTS (Header, Footer, and routed pages)
   Module-scope so identities stay stable across MainLayout re-renders
   ══════════════════════════════════════════════════════════════ */
  /* HEADER */
  const Header = ({ page, setPage, openBook, lng = "pt", changeLang, favoritesCount = 0, cartCount = 0, onOpenFavorites, onOpenCart }) => {
    const { t } = useTranslation();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const [langOpen, setLangOpen] = useState(false);

    useEffect(() => {
      const onScroll = () => setScrolled(window.scrollY > 12);
      onScroll();
      window.addEventListener("scroll", onScroll, { passive: true });
      return () => window.removeEventListener("scroll", onScroll);
    }, []);

    // Barra de navegação sempre sólida (barra branca ao estilo das grandes
    // maisons de ótica). Mantido como constante para a estilização abaixo.
    const transparent = false;

    // Prefixo de idioma no URL (PT na raiz; /en, /es, /fr, /de nas outras),
    // para montar hrefs reais e corretos em qualquer língua.
    const prefix = lng === "pt" ? "" : "/" + lng;

    return (
      <header
        className={`header-shell fixed top-0 left-0 right-0 z-50 ${transparent ? "" : "backdrop-blur-xl"} ${scrolled ? "header-scrolled" : ""}`}
        style={{
          background: transparent ? "transparent" : "rgba(255,255,255,0.92)",
          borderBottom: transparent ? "1px solid transparent" : "1px solid var(--mist)",
        }}
      >
        <div className={`relative max-w-7xl mx-auto px-6 flex items-center justify-between transition-all ${scrolled ? "py-3" : "py-4"}`}>
          {/* Esquerda: filtro/menu (mobile) + logo (desktop) */}
          <div className="flex items-center">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Menu"
              className="lg:hidden -ml-1 w-10 h-10 rounded-full flex items-center justify-center transition-all hover:bg-gray-100"
            >
              {mobileMenuOpen ? <X size={18} /> : <Filter size={18} />}
            </button>

            {/* Seletor de idioma — mobile, entre o filtro e o logo */}
            <div className="relative lg:hidden">
              <button
                onClick={() => setLangOpen((v) => !v)}
                onBlur={() => setTimeout(() => setLangOpen(false), 150)}
                aria-label={t("header.lang")}
                className="flex items-center gap-0.5 text-xs font-semibold uppercase tracking-widest transition-opacity hover:opacity-60"
                style={{ color: "var(--forest)" }}
              >
                {lng}
                <ChevronDown size={13} strokeWidth={2} />
              </button>
              {langOpen && (
                <div
                  className="absolute left-0 top-full mt-2 py-1 rounded-xl shadow-2xl z-50"
                  style={{ background: "#fff", border: "1px solid var(--mist)", minWidth: "52px" }}
                >
                  {SUPPORTED_LANGS.map((l) => (
                    <button
                      key={l}
                      onMouseDown={() => { changeLang && changeLang(l); setLangOpen(false); }}
                      className="block w-full text-left px-4 py-1.5 text-xs font-semibold uppercase tracking-widest transition-colors hover:bg-gray-100"
                      style={{ color: l === lng ? "var(--wine)" : "var(--forest)" }}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={() => setPage("home")}
              className="hidden lg:flex items-center transition-transform hover:scale-105"
            >
              <img
                src="/fotos/logo-optica13.png"
                alt="Logo Óptica 13"
                className="h-10 w-auto transition-all"
              />
            </button>
          </div>

          {/* Logo ao centro — apenas mobile */}
          <button
            onClick={() => setPage("home")}
            aria-label="Início"
            className="lg:hidden absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center"
          >
            <img src="/fotos/logo-optica13.png" alt="Logo Óptica 13" className="h-9 w-auto" />
          </button>

          {/* Centro: menu + Agendar Exame, centrados no cabeçalho */}
          <div className="hidden lg:flex items-center gap-7 w-max absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            <nav className="flex items-center gap-7 text-xs uppercase tracking-widest">
              {["services", "vantagens", "mindthelook", "outlet", "saldos", "contact"].map((p) => (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={`relative font-medium transition-all hover:opacity-100 ${
                    page === p || page.split("/")[0] === p ? "opacity-100" : "opacity-60"
                  }`}
                  style={{ color: "var(--forest)" }}
                >
                  {t("nav." + p)}
                  {p === "outlet" && (
                    <span
                      className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full text-white whitespace-nowrap shadow-sm"
                      style={{ background: "var(--wine)", fontSize: "9px", fontWeight: 800, lineHeight: 1 }}
                    >
                      {t("badges.outlet")}
                    </span>
                  )}
                  {p === "saldos" && (
                    <span
                      className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full text-white whitespace-nowrap shadow-sm"
                      style={{ background: "var(--wine)", fontSize: "9px", fontWeight: 800, lineHeight: 1 }}
                    >
                      {t("badges.saldos")}
                    </span>
                  )}
                </button>
              ))}
            </nav>

            {/* Agendar Exame — tratado como um item do menu. Link real (não
               botão) para a página de exame de vista ter um href crawlável;
               essa página tem o seu próprio CTA que abre a marcação. */}
            <Link
              to={`${prefix}/exame-de-vista-gratuito`}
              className="btn-forest px-5 py-2.5 text-xs font-semibold flex items-center gap-2 uppercase tracking-widest whitespace-nowrap transition-all"
            >
              <Calendar size={14} /> {t("header.book")}
            </Link>
          </div>

          {/* Direita: ícones utilitários (pesquisa, favoritos, carrinho) — desktop e mobile */}
          <div className="flex items-center gap-3.5" style={{ color: "var(--forest)" }}>
            {/* Seletor de idioma — desktop (no mobile fica à esquerda, junto ao filtro) */}
            <div className="relative hidden lg:block">
              <button
                onClick={() => setLangOpen((v) => !v)}
                onBlur={() => setTimeout(() => setLangOpen(false), 150)}
                aria-label={t("header.lang")}
                className="flex items-center gap-1 text-xs font-semibold uppercase tracking-widest transition-opacity hover:opacity-60"
                style={{ color: "var(--forest)" }}
              >
                {lng}
                <ChevronDown size={13} strokeWidth={2} />
              </button>
              {langOpen && (
                <div
                  className="absolute right-0 top-full mt-2 py-1 rounded-xl shadow-2xl z-50"
                  style={{ background: "#fff", border: "1px solid var(--mist)", minWidth: "52px" }}
                >
                  {SUPPORTED_LANGS.map((l) => (
                    <button
                      key={l}
                      onMouseDown={() => { changeLang && changeLang(l); setLangOpen(false); }}
                      className="block w-full text-left px-4 py-1.5 text-xs font-semibold uppercase tracking-widest transition-colors hover:bg-gray-100"
                      style={{ color: l === lng ? "var(--wine)" : "var(--forest)" }}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button onClick={() => setPage("mindthelook")} aria-label={t("header.search")} className="p-0.5 transition-opacity hover:opacity-60">
              <Search size={19} strokeWidth={1.6} />
            </button>
            <button onClick={onOpenFavorites} aria-label={t("header.favorites")} className="relative p-0.5 transition-opacity hover:opacity-60">
              <Heart size={19} strokeWidth={1.6} />
              {favoritesCount > 0 && (
                <span
                  className="absolute -top-1.5 -right-1.5 min-w-[15px] h-[15px] px-1 rounded-full flex items-center justify-center text-white"
                  style={{ background: "var(--wine)", fontSize: "9px", fontWeight: 700, lineHeight: 1 }}
                >
                  {favoritesCount}
                </span>
              )}
            </button>
            <button onClick={onOpenCart} aria-label={t("header.cart")} className="relative p-0.5 transition-opacity hover:opacity-60">
              <ShoppingBag size={19} strokeWidth={1.6} />
              {cartCount > 0 && (
                <span
                  className="absolute -top-1.5 -right-1.5 min-w-[15px] h-[15px] px-1 rounded-full flex items-center justify-center text-white"
                  style={{ background: "var(--wine)", fontSize: "9px", fontWeight: 700, lineHeight: 1 }}
                >
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div
            className="lg:hidden border-t"
            style={{ background: "white", borderColor: "var(--mist)" }}
          >
            <div className="px-6 py-4 space-y-2">
              {["services", "vantagens", "mindthelook", "outlet", "saldos", "contact"].map((p) => (
                <button
                  key={p}
                  onClick={() => {
                    setPage(p);
                    setMobileMenuOpen(false);
                  }}
                  className="flex items-center gap-2 w-full text-left px-4 py-2 rounded-xl font-medium transition-all"
                  style={{
                    background: page === p ? "var(--mist)" : "transparent",
                    color: page === p ? "var(--gold)" : "var(--forest)",
                  }}
                >
                  {t("nav." + p)}
                  {p === "outlet" && (
                    <span
                      className="px-1.5 py-0.5 rounded-full text-white whitespace-nowrap"
                      style={{ background: "var(--wine)", fontSize: "10px", fontWeight: 800, lineHeight: 1 }}
                    >
                      {t("badges.outlet")}
                    </span>
                  )}
                  {p === "saldos" && (
                    <span
                      className="px-1.5 py-0.5 rounded-full text-white whitespace-nowrap"
                      style={{ background: "var(--wine)", fontSize: "10px", fontWeight: 800, lineHeight: 1 }}
                    >
                      {t("badges.saldos")}
                    </span>
                  )}
                </button>
              ))}
              {/* Seletor de idioma (mobile) */}
              <div className="flex items-center gap-2 pt-3 mt-2 border-t" style={{ borderColor: "var(--mist)" }}>
                {SUPPORTED_LANGS.map((l) => (
                  <button
                    key={l}
                    onClick={() => { changeLang && changeLang(l); setMobileMenuOpen(false); }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-widest border"
                    style={{
                      borderColor: l === lng ? "var(--forest)" : "var(--mist)",
                      background: l === lng ? "var(--forest)" : "#fff",
                      color: l === lng ? "#fff" : "var(--forest)",
                    }}
                  >
                    {l}
                  </button>
                ))}
              </div>
              <Link
                to={`${prefix}/exame-de-vista-gratuito`}
                onClick={() => setMobileMenuOpen(false)}
                className="btn-forest w-full px-4 py-3 rounded-xl text-sm font-semibold mt-4 flex items-center justify-center gap-2"
              >
                <Calendar size={14} /> {t("header.book")}
              </Link>
            </div>
          </div>
        )}
      </header>
    );
  };
  /* FOOTER */
  const Footer = ({ setPage }) => {
    const { t } = useTranslation();
    return (
    <footer className="py-16" style={{ background: "var(--slate)" }}>
      <div className="max-w-7xl mx-auto px-6">
        {/* Usamos 5 colunas para caber tudo bem */}
        <div className="grid md:grid-cols-2 lg:grid-cols-5 gap-12 mb-12">
          
          {/* 1. Logotipo e ERS */}
<div className="lg:col-span-2">
  <div className="flex items-center gap-3 mb-5">
    <img 
      src="/fotos/logo-optica13.png" 
      alt="Logo Óptica 13" 
      className="h-12 w-auto"
      style={{ filter: "invert(1)" }} // inverte cores: "Óptica 13" fica branco e o selo institutoptico fica legível (caixa clara)
    />
  </div>
            <p
              className="text-sm leading-relaxed mb-3 max-w-sm"
              style={{ color: "rgba(250,247,242,0.45)" }}
            >
              {t("footer.tagline")}
            </p>
            <p className="text-xs font-semibold text-gray-500">
              Nº Registo ERS: E131391| NIF: 501687459
            </p>
          </div>

          {/* 2. Navegação */}
          <div>
            <p
              className="text-xs font-semibold tracking-widest uppercase mb-5"
              style={{ color: "var(--gold)" }}
            >
              {t("footer.navTitle")}
            </p>
            <ul className="space-y-3">
              {["services", "vantagens", "mindthelook", "outlet", "saldos", "quiz", "contact"].map((p) => (
                <li key={p}>
                  <button
                    onClick={() => setPage(p)}
                    className="text-sm transition-all"
                    style={{ color: "rgba(250,247,242,0.5)" }}
                    onMouseEnter={(e) => (e.target.style.color = "var(--gold)")}
                    onMouseLeave={(e) =>
                      (e.target.style.color = "rgba(250,247,242,0.5)")
                    }
                  >
                    {t("nav." + p)}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* 3. Contactos e Horário */}
          <div>
            <p
              className="text-xs font-semibold tracking-widest uppercase mb-5"
              style={{ color: "var(--gold)" }}
            >
              {t("footer.contactsTitle")}
            </p>
            <ul className="space-y-3 text-sm" style={{ color: "rgba(250,247,242,0.5)" }}>
              <li className="flex items-start gap-2">
                <Phone size={14} className="mt-1 flex-shrink-0" style={{ color: "var(--gold)" }} />
                <span>
                  214 578 119
                  <br />
                  934 421 310
                </span>
              </li>
              <li className="flex items-start gap-2">
                <MapPin size={14} className="mt-1 flex-shrink-0" style={{ color: "var(--gold)" }} />
                <span>
                  Sede: R. 31 de Janeiro 8-B
                  <br />
                  2775-295 Parede
                </span>
              </li>
              <li className="flex items-start gap-2 mt-4 pt-4 border-t border-gray-800">
                <Clock size={14} className="mt-1 flex-shrink-0" style={{ color: "var(--gold)" }} />
                <span>
                  {t("footer.hoursWeek")}
                  <br />
                  {t("footer.hoursSat")}
                </span>
              </li>
            </ul>
          </div>

          {/* 4. Informação Legal (Novo) */}
          <div>
            <p
              className="text-xs font-semibold tracking-widest uppercase mb-5"
              style={{ color: "var(--gold)" }}
            >
              {t("footer.legalTitle")}
            </p>
            <ul className="space-y-3 text-sm" style={{ color: "rgba(250,247,242,0.5)" }}>
              <li>
                <button onClick={() => setPage("terms")} className="hover:text-white transition-colors">
                  {t("footer.terms")}
                </button>
              </li>
            </ul>

            <p className="text-[10px] mt-6 leading-tight" style={{ color: "rgba(250,247,242,0.4)" }}>
              Em caso de litígio, o consumidor pode recorrer ao Centro de Arbitragem de Conflitos de Consumo de Lisboa (CACCL). Mais informações em www.consumidor.pt.
            </p>

            <a
              href="https://www.livroreclamacoes.pt/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 mt-4 text-sm transition-colors hover:text-white"
              style={{ color: "rgba(250,247,242,0.5)" }}
            >
              <BookMarked size={18} strokeWidth={2} className="flex-shrink-0" />
              {t("footer.complaints")}
            </a>
          </div>
        </div>

        {/* Direitos de Autor */}
        <div
          className="border-t pt-8 text-center text-xs"
          style={{
            borderColor: "rgba(250,247,242,0.08)",
            color: "rgba(250,247,242,0.25)",
          }}
        >
          {t("footer.copyright")}
        </div>
      </div>
    </footer>
    );
  };
  /* TESTIMONIALS CAROUSEL */
  const TestimonialsSection = () => {
    const [active, setActive] = useState(0);
    const [fading, setFading] = useState(false);
    const goToTestimonial = (i) => {
      if (i === active) return;
      setFading(true);
      setTimeout(() => {
        setActive(i);
        setFading(false);
      }, 300);
    };
    const testimonials = [
      {
        name: "Luís Correia Tavares",
        text: "Foi uma novidade para mim saber que à parte dos óculos existem outras informações que são muito úteis, como saber quais são as cores que combinam melhor contigo e eu nunca tinha dado importância a isso e aqui com esse serviço que oferecem acaba por ser muito mais direcionado, porque formula um padrão de necessidades e aquilo que te fica bem, sendo que por vezes aquilo que nos fica melhor não é aquilo que nós mais gostamos!",
      },
      {
        name: "Maria dos Prazeres",
        text: "Eu encontrei a Óptica 13 por mero acaso, mas rapidamente me apercebi que as pessoas da Óptica são fantásticas. Daí ficámos, além da utilização de óculos, amigos. Conheço os mais jovens da ótica desde pequenos, portanto há uma afinidade pelo facto de os conhecer. Portanto, estou satisfeita e é evidente que não quero mudar de loja, nem de atendimento",
      },
      {
        name: "Avelino Cruz",
        text: "Sou cliente da Óptica 13 há 34 anos! Gosto das pessoas, da qualidade do produto e da seriedade, que é, acima de tudo, o que eu aprecio. Confio plenamente nas pessoas, porque mantêm os meus olhos em boas condições! Tenho recomendado a ótica a várias pessoas e algumas delas já têm vindo cá!",
      },
    ];

    return (
      <section className="py-24" style={{ background: "var(--cream)" }}>
        <div className="max-w-4xl mx-auto px-6 fade-up">
          <div
            className="bg-white rounded-3xl p-8 md:p-14 shadow-sm border relative"
            style={{ borderColor: "var(--mist)" }}
          >
            <h2
              className="font-display text-4xl md:text-5xl font-bold mb-6 leading-tight"
              style={{ color: "var(--forest)" }}
            >
              O que é que os nossos
              <br />
              clientes dizem sobre a<br />
              Óptica 13?
            </h2>

            {/* ADICIONADO: 5 Estrelas */}
            <div className="flex gap-1 mb-6">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  size={24}
                  fill="var(--gold)"
                  style={{ color: "var(--gold)" }}
                />
              ))}
            </div>

            <div className={`min-h-[220px] sm:min-h-[160px] flex items-center testimonial-fade ${fading ? "testimonial-fading" : ""}`}>
              <p
                className="text-base md:text-lg leading-relaxed"
                style={{ color: "#666" }}
              >
                {testimonials[active].text}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-8 mt-10">
              {/* Nome e Avatar */}
              <div
                className={`flex items-center gap-4 bg-gray-50 pr-6 rounded-full border w-fit testimonial-fade ${fading ? "testimonial-fading" : ""}`}
                style={{ borderColor: "var(--mist)" }}
              >
                <div className="w-14 h-14 bg-black rounded-full flex items-center justify-center flex-shrink-0 border-4 border-white shadow-sm">
                  {/* Ícone de utilizador igual à tua imagem */}
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="white"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="w-6 h-6"
                  >
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                    <circle cx="12" cy="7" r="4"></circle>
                  </svg>
                </div>
                <span
                  className="font-bold text-base md:text-lg tracking-wide"
                  style={{ color: "var(--forest)" }}
                >
                  {testimonials[active].name}
                </span>
              </div>

              {/* Bolinhas / Controlos */}
              <div className="flex items-center gap-2">
              {testimonials.map((_, i) => (
                <button
                  key={i}
                  onClick={() => goToTestimonial(i)}
                  className={`h-3 transition-all ${
                    active === i
                      ? "w-8 rounded-full border-2 border-black"
                      : "w-3 rounded-full bg-gray-600 hover:bg-black"
                  }`}
                  style={{ background: active === i ? "transparent" : "" }}
                  aria-label={`Ver testemunho ${i + 1}`}
                />
              ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  };
 /* HOME PAGE (COM CARROSSEL) */
  const HomePage = ({ setPage, openBook, setSelectedProduct }) => {
    const { t, i18n } = useTranslation();
    const langImg = (base) => (i18n.language === "pt" ? `/fotos/${base}.webp` : `/fotos/${base}-${i18n.language}.webp`);
    // Galeria Ray-Ban Meta — abre ao clicar em "Saber mais" no slide (a
    // imagem do slide em si não muda, só o botão passa a abrir a galeria).
    const [rbGalleryOpen, setRbGalleryOpen] = useState(false);
    // 1. Definir os Slides do Carrossel
    const slides = [
      {
        id: 0,
        // SLIDE RAY-BAN META — composição 1600x800 no mesmo estilo/escala dos
        // outros slides (front-*.webp): fundo rosa/branco dividido, grelha de
        // letras esbatida, wordmark "RAY-BAN" grande por trás, óculos recortados
        // à mesma escala e um texto curto no topo. É uma imagem única, como os
        // restantes slides. Para a trocar, substituir public/fotos/raybanmeta.webp.
        img: langImg("raybanmeta"),
        alt: "Adquira já os seus Ray-Ban Meta na Óptica 13 — óculos inteligentes com câmara, áudio e Meta AI",
        btnText: t("slides.saberMais"),
        // "Saber mais" abre a galeria de fotos da campanha (RayBanMetaGallery).
        btnAction: () => setRbGalleryOpen(true),
      },
      {
        id: 1,
        img: "/fotos/front-mindthelook.webp",
        alt: "Coleção MindTheLook — Mind the Look",
        btnText: t("slides.verColecao"),
        btnAction: () => setPage("mindthelook"),
      },
      {
        id: 2,
        img: "/fotos/front-outlet.webp",
        alt: "Outlet — óculos premium com desconto",
        btnText: t("slides.verOutlet"),
        btnAction: () => setPage("outlet"),
      },
      {
        id: 3,
        img: langImg("front-cuidado"),
        alt: "Exame de vista gratuito",
        btnText: t("slides.marcarExame"),
        btnAction: () => openBook("Consulta de Optometria"),
      },
    ];

    // 2. Estado para controlar o slide ativo
    const [currentSlide, setCurrentSlide] = useState(0);

    // 3. Efeito para auto-play (muda a cada 6 segundos)
    useEffect(() => {
      const timer = setInterval(() => {
        setCurrentSlide((prev) => (prev === slides.length - 1 ? 0 : prev + 1));
      }, 6000);
      return () => clearInterval(timer);
    }, [slides.length]);

    // 4. Navegação frente/trás (botões de seta)
    const goRelative = (dir) =>
      setCurrentSlide((prev) => (prev + dir + slides.length) % slides.length);

    return (
      <div>
        {/* H1 único da homepage — o hero é só imagem (carrossel), por isso
           este título não tem espaço visual próprio sem desalinhar o layout
           cuidadosamente ajustado do hero; fica "sr-only" (visível para
           leitores de ecrã e motores de busca, sem ocupar espaço no ecrã). */}
        <h1 className="sr-only">
          {t("home.h1")}
        </h1>

        {/* Hero — carrossel de layouts (estilo Glasshop: rosa/branco dividido) */}
        <section
          className="relative pt-16 md:pt-0"
          style={{ background: "linear-gradient(90deg, rgb(253,221,222) 0 50%, #ffffff 50% 100%)" }}
        >
          <div
            className="relative w-full overflow-hidden"
            style={{
              aspectRatio: "2 / 1",
              maxHeight: 760,
              /* Fundo dividido igual ao dos layouts — para nunca cortar a palavra:
                 a imagem entra em object-contain e qualquer margem confunde-se com este fundo. */
              background: "linear-gradient(90deg, rgb(253,221,222) 0 50%, #ffffff 50% 100%)",
            }}
          >
            <Img
              key={`slide-${currentSlide}`}
              src={slides[currentSlide].img}
              alt={slides[currentSlide].alt}
              priority={true}
              className="w-full h-full object-contain fade-in"
            />

            {/* Setas de navegação frente/trás */}
            <button
              onClick={() => goRelative(-1)}
              aria-label="Anterior"
              className="absolute left-3 md:left-6 top-1/2 -translate-y-1/2 z-10 w-10 h-10 flex items-center justify-center rounded-full transition-all hover:scale-105"
              style={{ background: "rgba(255,255,255,0.7)", color: "var(--forest)", backdropFilter: "blur(4px)" }}
            >
              <ChevronLeft size={20} strokeWidth={1.8} />
            </button>
            <button
              onClick={() => goRelative(1)}
              aria-label="Seguinte"
              className="absolute right-3 md:right-6 top-1/2 -translate-y-1/2 z-10 w-10 h-10 flex items-center justify-center rounded-full transition-all hover:scale-105"
              style={{ background: "rgba(255,255,255,0.7)", color: "var(--forest)", backdropFilter: "blur(4px)" }}
            >
              <ChevronRight size={20} strokeWidth={1.8} />
            </button>

            {/* Botão (o elemento que faltava nos layouts) */}
            <div className="absolute inset-x-0 bottom-[5%] md:bottom-[15%] flex justify-center px-6 z-10">
              <button
                onClick={slides[currentSlide].btnAction}
                className="btn-rose px-9 py-3.5 text-xs font-semibold uppercase tracking-widest"
              >
                {slides[currentSlide].btnText}
              </button>
            </div>

            {/* Instagram — canto inferior esquerdo */}
            <div className="hidden md:flex items-center absolute bottom-6 left-8 z-10" style={{ color: "var(--forest)" }}>
              <a href="https://www.instagram.com/optica13" target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="transition-opacity hover:opacity-60"><Instagram size={17} strokeWidth={1.6} /></a>
            </div>

            {/* Indicador de scroll — leva à secção das coleções */}
            <button
              onClick={() => document.getElementById("colecoes")?.scrollIntoView({ behavior: "smooth" })}
              aria-label="Descer"
              className="hidden md:flex flex-col items-center gap-1 absolute bottom-4 left-1/2 -translate-x-1/2 z-10 transition-opacity hover:opacity-60"
              style={{ color: "var(--forest)" }}
            >
              <span className="uc-label text-[9px] font-semibold">Descer</span>
              <ChevronDown size={20} strokeWidth={1.8} className="animate-bounce" />
            </button>

            {/* Pontos do carrossel — canto inferior direito */}
            <div className="flex items-center gap-2.5 absolute bottom-7 right-6 md:right-8 z-10">
              {slides.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setCurrentSlide(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  className="rounded-full transition-all"
                  style={{
                    width: currentSlide === idx ? 9 : 7,
                    height: currentSlide === idx ? 9 : 7,
                    background: currentSlide === idx ? "var(--wine)" : "rgba(125,42,52,0.3)",
                  }}
                />
              ))}
            </div>
          </div>
        </section>

        {/* COLEÇÕES — bloco promocional (estilo Optopia), com os 3 quadrados */}
        <section id="colecoes" className="py-16 md:py-20" style={{ background: "#f9e2d7" }}>
          <div className="max-w-7xl mx-auto px-6">
            <div className="mb-8 md:mb-10 fade-up">
              <p className="uc-label text-[11px] font-semibold mb-2" style={{ color: "var(--wine)" }}>{t("home.colecoesEyebrow")}</p>
              <h2 className="font-display" style={{ fontSize: "clamp(1.8rem,3.6vw,2.8rem)", fontWeight: 600, color: "var(--forest)", lineHeight: 1.05 }}>
                {t("home.colecoesTitle")}
              </h2>
            </div>

            <div className="grid lg:grid-cols-2 gap-5">
              {/* Card grande — OUTLET */}
              <button
                onClick={() => setPage("outlet")}
                className="relative overflow-hidden text-left group fade-up-1"
                style={{ borderRadius: 18, minHeight: 420 }}
              >
                <Img src="/fotos/scroll-outlet.webp" alt="Outlet Óptica 13" className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
                <div className="absolute inset-0" style={{ background: "linear-gradient(0deg, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0.12) 55%, rgba(0,0,0,0) 100%)" }} />
                <div className="relative z-10 h-full flex flex-col justify-end p-8 md:p-10" style={{ minHeight: 420 }}>
                  <p className="uc-label text-[11px] font-semibold text-white/85 mb-2">{t("home.outletCardEyebrow")}</p>
                  <p className="font-display text-white" style={{ fontSize: "clamp(2.6rem,6vw,4.2rem)", fontWeight: 700, lineHeight: 0.95 }}>{t("badges.outlet")}</p>
                  <p className="text-white/90 text-sm leading-relaxed mt-4 mb-6" style={{ maxWidth: 380 }}>
                    {t("home.outletCardDesc")}
                  </p>
                  <span className="inline-flex items-center gap-2 bg-white text-black px-6 py-3 text-xs font-semibold uppercase tracking-widest w-fit" style={{ borderRadius: 999 }}>
                    {t("slides.verOutlet")} <ArrowRight size={14} />
                  </span>
                </div>
              </button>

              {/* Coluna direita: MindTheLook + Exame — foto a preencher o
                  cartão e texto por cima (mesmo estilo do card do Outlet) */}
              <div className="grid grid-rows-2 gap-5">
                <button
                  onClick={() => setPage("mindthelook")}
                  className="relative overflow-hidden text-left group fade-up-2"
                  style={{ borderRadius: 18, minHeight: 200 }}
                >
                  <Img src="/fotos/scroll-mindthelook.webp" alt="Coleção MindTheLook" className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
                  <div className="absolute inset-0" style={{ background: "linear-gradient(0deg, rgba(0,0,0,0.62) 0%, rgba(0,0,0,0.12) 60%, rgba(0,0,0,0) 100%)" }} />
                  <div className="relative z-10 h-full flex flex-col justify-end p-7" style={{ minHeight: 200 }}>
                    <span className="uc-label text-[10px] font-semibold px-3 py-1 mb-3 w-fit" style={{ border: "1px solid rgba(255,255,255,0.8)", color: "#ffffff" }}>{t("home.cardColecaoBadge")}</span>
                    <p className="font-display text-white" style={{ fontSize: "clamp(1.5rem,3vw,2.2rem)", fontWeight: 600, lineHeight: 1 }}>MindTheLook</p>
                    <span className="inline-flex items-center gap-2 bg-white text-black px-5 py-2.5 text-xs font-semibold uppercase tracking-widest w-fit mt-4" style={{ borderRadius: 999 }}>{t("slides.verColecao")} <ArrowRight size={13} /></span>
                  </div>
                </button>

                <button
                  onClick={() => setPage("quiz")}
                  className="relative overflow-hidden text-left group fade-up-3"
                  style={{ borderRadius: 18, minHeight: 200 }}
                >
                  <Img src="/fotos/scroll-exame.webp" alt="Quiz de Estilo" className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
                  <div className="absolute inset-0" style={{ background: "linear-gradient(0deg, rgba(0,0,0,0.62) 0%, rgba(0,0,0,0.12) 60%, rgba(0,0,0,0) 100%)" }} />
                  <div className="relative z-10 h-full flex flex-col justify-end p-7" style={{ minHeight: 200 }}>
                    <span className="uc-label text-[10px] font-semibold px-3 py-1 mb-3 w-fit" style={{ border: "1px solid rgba(255,255,255,0.8)", color: "#ffffff" }}>{t("home.cardEstiloBadge")}</span>
                    <p className="font-display text-white" style={{ fontSize: "clamp(1.5rem,3vw,2.2rem)", fontWeight: 600, lineHeight: 1 }}>{t("nav.quiz")}</p>
                    <span className="inline-flex items-center gap-2 bg-white text-black px-5 py-2.5 text-xs font-semibold uppercase tracking-widest w-fit mt-4" style={{ borderRadius: 999 }}>{t("home.fazerQuiz")} <ArrowRight size={13} /></span>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* MAIS VENDIDOS */}
        <section className="py-20" style={{ background: "white" }}>
          <div className="max-w-7xl mx-auto px-6">
            <div className="flex items-end justify-between mb-10">
              <div>
                <p
                  className="text-xs font-semibold tracking-widest uppercase mb-2"
                  style={{ color: "var(--gold)" }}
                >
                  {t("home.collection")}
                </p>
                <h2
                  className="font-display text-4xl font-medium"
                  style={{ color: "var(--forest)" }}
                >
                  {t("home.bestSellersPre")} <em>{t("home.bestSellersEm")}</em>
                </h2>
              </div>
              <div className="hidden sm:flex gap-3">
                <button
                  onClick={() => setPage("mindthelook?genero=homem")}
                  className="btn-outline-forest px-5 py-2.5 rounded-xl text-sm font-semibold"
                >
                  {t("collection.homem")}
                </button>
                <button
                  onClick={() => setPage("mindthelook?genero=mulher")}
                  className="btn-outline-forest px-5 py-2.5 rounded-xl text-sm font-semibold"
                >
                  {t("collection.mulher")}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
              {PRODUCTS.outlet.slice(0, 4).map((p) => (
                <div
                  key={p.id}
                  onClick={() => setSelectedProduct(p)}
                  className="cursor-pointer card-hover rounded-2xl overflow-hidden group"
                  style={{ border: "1px solid var(--mist)" }}
                >
                  <div
                    className="aspect-square img-zoom"
                    style={{ background: "#f5f4f0" }}
                  >
                    <Img
                      src={p.image}
                      alt={p.name}
                      className="w-full h-full object-cover mix-blend-multiply"
                    />
                  </div>
                  <div className="p-4 bg-white">
                    <p
                      className="text-xs font-semibold tracking-wide mb-0.5"
                      style={{ color: "var(--gold)" }}
                    >
                      {p.brand}
                    </p>
                    <p className="font-semibold text-sm mb-1">{p.name}</p>
                    <p
                      className="font-display text-lg font-semibold"
                      style={{ color: "var(--forest)" }}
                    >
                      €{p.price}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Services */}
        <section className="py-24" style={{ background: "var(--cream)" }}>
          <div className="max-w-6xl mx-auto px-6">
            <div className="text-center mb-16">
              <p
                className="text-xs font-semibold tracking-widest uppercase mb-3"
                style={{ color: "var(--gold)" }}
              >
                {t("home.servicesEyebrow")}
              </p>
              <h2
                className="font-display mb-4"
                style={{
                  fontSize: "clamp(2rem,4vw,3rem)",
                  color: "var(--forest)",
                }}
              >
                {t("home.servicesTitlePre")} <em>{t("home.servicesTitleEm")}</em>
              </h2>
            </div>
            <div className="grid md:grid-cols-3 gap-8">
              {[
                {
                  Icon: OptometryIcon,
                  title: t("home.svc1Title"),
                  desc: t("home.svc1Desc"),
                },
                {
                  Icon: LensIcon,
                  title: t("home.svc2Title"),
                  desc: t("home.svc2Desc"),
                },
                {
                  Icon: CardIcon,
                  title: t("home.svc3Title"),
                  desc: t("home.svc3Desc"),
                },
              ].map(({ Icon, title, desc }, i) => (
                <div
                  key={i}
                  className={`card-hover p-8 rounded-2xl bg-white border fade-up-${
                    i + 1
                  }`}
                  style={{ borderColor: "var(--mist)" }}
                >
                  <div
                    className="w-16 h-16 mb-6"
                    style={{ color: "var(--forest)" }}
                  >
                    <Icon />
                  </div>
                  <h3
                    className="font-display text-2xl font-semibold mb-3"
                    style={{ color: "var(--forest)" }}
                  >
                    {title}
                  </h3>
                  <p
                    className="text-sm leading-relaxed"
                    style={{ color: "#666" }}
                  >
                    {desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* EXAME GRATUITO — caixa de texto com contorno rosa + foto à direita */}
        <section className="py-20 md:py-28" style={{ background: "var(--cream)" }}>
          <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-2 gap-8 lg:gap-14 items-center">
            {/* Caixa com o texto — contorno na paleta rosa do site */}
            <div className="order-2 lg:order-1 fade-up">
              <div className="p-8 md:p-12" style={{ border: "1.5px solid #d29aa0", background: "var(--wine-soft)" }}>
                <p className="uc-label text-[11px] font-semibold mb-4" style={{ color: "var(--wine)" }}>
                  {t("home.exameEyebrow")}
                </p>
                <h2 className="font-display mb-5" style={{ fontSize: "clamp(2rem,4vw,3rem)", lineHeight: 1.08, fontWeight: 600, color: "var(--forest)" }}>
                  {t("home.exameTitlePre")} <em style={{ fontStyle: "italic", fontWeight: 400 }}>{t("home.exameTitleEm")}</em>
                </h2>
                <p className="text-base leading-relaxed mb-8" style={{ color: "var(--forest-light)", maxWidth: 480 }}>
                  {t("home.examePara")}
                </p>
                <button
                  onClick={() => openBook("Consulta de Optometria")}
                  className="btn-rose px-9 py-4 text-xs font-semibold uppercase tracking-widest"
                >
                  {t("home.exameBtn")}
                </button>
              </div>
            </div>
            {/* Foto 1 — à direita */}
            <div className="order-1 lg:order-2 overflow-hidden img-zoom fade-up-1" style={{ height: 460 }}>
              <Img
                src="/fotos/consulta-foto1.webp"
                alt="Consulta de optometria na Óptica 13"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </section>

        {/* CONSULTORIA DE IMAGEM — editorial, sem imagem de stock externa */}
        <section className="py-24 md:py-32" style={{ background: "var(--cream)" }}>
          <div className="max-w-4xl mx-auto px-6 text-center">
            <p className="uc-label text-[11px] font-semibold mb-5 fade-up" style={{ color: "var(--forest-light)" }}>
              {t("home.consultEyebrow")}
            </p>
            <h2 className="font-display mb-6 fade-up-1" style={{ fontSize: "clamp(2.2rem,4.4vw,3.4rem)", lineHeight: 1.1, fontWeight: 600, color: "var(--forest)" }}>
              {t("home.consultTitlePre")} <em style={{ fontStyle: "italic", fontWeight: 400 }}>{t("home.consultTitleEm")}</em> {t("home.consultTitlePost")}
            </h2>
            <p className="text-base leading-relaxed mb-16 mx-auto fade-up-2" style={{ maxWidth: 560, color: "var(--forest-light)" }}>
              {t("home.consultPara")}
            </p>
            <div className="grid sm:grid-cols-3 gap-12 mb-16">
              {[
                { icon: Eye, title: t("home.consult1Title"), text: t("home.consult1Text") },
                { icon: Sparkles, title: t("home.consult2Title"), text: t("home.consult2Text") },
                { icon: Award, title: t("home.consult3Title"), text: t("home.consult3Text") },
              ].map((item, i) => (
                <div key={i} className={`flex flex-col items-center text-center fade-up-${i + 1}`}>
                  <div className="w-12 h-12 flex items-center justify-center mb-5" style={{ border: "1px solid var(--forest)" }}>
                    <item.icon size={20} style={{ color: "var(--forest)" }} />
                  </div>
                  <p className="font-semibold text-sm mb-2" style={{ color: "var(--forest)" }}>{item.title}</p>
                  <p className="text-sm leading-relaxed" style={{ color: "var(--forest-light)", maxWidth: 220 }}>{item.text}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                to={`${i18n.language === "pt" ? "" : "/" + i18n.language}/consultoria-de-imagem`}
                className="btn-forest px-8 py-4 text-xs font-semibold uppercase tracking-widest flex items-center justify-center gap-2"
              >
                <Calendar size={16} /> {t("home.consultBtn1")}
              </Link>
              <button
                onClick={() => setPage("quiz")}
                className="btn-outline-forest px-8 py-4 text-xs font-semibold uppercase tracking-widest flex items-center justify-center gap-2"
              >
                <Glasses size={16} /> {t("home.consultBtn2")}
              </button>
            </div>
          </div>
        </section>

        {/* SOBRE / CONFIANÇA — fotografia real da equipa */}
        <section className="py-24 md:py-28" style={{ background: "var(--cream-dark)" }}>
          <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-2 gap-14 lg:gap-20 items-center">
            <div className="order-1 overflow-hidden img-zoom fade-up" style={{ height: 460 }}>
              <Img
                src="/fotos/equipa-vida.webp"
                alt="Equipa da Óptica 13"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="order-2 fade-up-1">
              <p className="uc-label text-[11px] font-semibold mb-5" style={{ color: "var(--forest-light)" }}>
                {t("home.sobreEyebrow")}
              </p>
              <h2 className="font-display mb-6" style={{ fontSize: "clamp(2.1rem,4vw,3.2rem)", lineHeight: 1.1, fontWeight: 600, color: "var(--forest)" }}>
                {t("home.sobreTitlePre")} <br /><em style={{ fontStyle: "italic", fontWeight: 400 }}>{t("home.sobreTitleEm")}</em>
              </h2>
              <p className="text-base leading-relaxed mb-9" style={{ maxWidth: 460, color: "var(--forest-light)" }}>
                {t("home.sobrePara", { anos: YEARS_IN_BUSINESS })}
              </p>
              <div className="flex flex-wrap gap-x-12 gap-y-5 mb-10">
                {[
                  [String(YEARS_IN_BUSINESS), t("home.stat1")],
                  ["+15", t("home.stat2")],
                  ["ERS", t("home.stat3")],
                ].map(([n, l]) => (
                  <div key={l}>
                    <p className="font-display text-3xl font-semibold" style={{ color: "var(--forest)" }}>{n}</p>
                    <p className="text-xs uppercase tracking-wide" style={{ color: "var(--forest-light)" }}>{l}</p>
                  </div>
                ))}
              </div>
              <button
                onClick={() => setPage("about")}
                className="btn-outline-forest px-8 py-4 text-xs font-semibold uppercase tracking-widest"
              >
                {t("home.sobreBtn")}
              </button>
            </div>
          </div>
        </section>

        {/* Testemunhos */}
        <TestimonialsSection />

        {/* Galeria Ray-Ban Meta — aberta pelo botão "Saber mais" do slide */}
        <RayBanMetaGallery
          open={rbGalleryOpen}
          onClose={() => setRbGalleryOpen(false)}
          openBook={openBook}
        />
      </div>
    );
  };
  /* SERVICES PAGE */
  const ServicesPage = ({ openBook, setPage }) => {
    const { t } = useTranslation();
    const servicesData = [
      {
        title: t("services.t1"),
        text: (
          <>
            <p className="mb-4">
              O Optometrista é um profissional da área da saúde, treinado para
              identificar a existência de patologias oculares ou problemas
              sensoriais através de equipamentos oftalmológicos sem o recurso a
              medicamentos ou técnicas invasivas. Estas consultas visam
              identificar algum defeito de visão e corrigi-lo ou encaminhá-lo
              para um Oftalmologista, dependendo da patologia detetada.{" "}
              <strong>
               A consulta é gratuita quando faz os seus óculos novos na Óptica 13. Se preferir fazer apenas o exame, sem avançar para a compra, o exame tem o valor de 50€.
              </strong>
            </p>
            <p className="mb-6">
              A Óptica 13 dispõe de tecnologia avançada e de um Optometrista
              credenciado para que possa efetuar com segurança o seu exame de
              visão. Assim, se começou com dificuldades em ver com as suas
              lentes ou sente algum tipo de desconforto, dores de cabeça e
              cansaço marque uma consulta de Optometria no nosso espaço.
            </p>
            <div
              className="p-5 rounded-xl border border-gray-200 mb-6"
              style={{ background: "var(--cream-dark)" }}
            >
              <h4
                className="font-semibold text-lg mb-3 flex items-center gap-2"
                style={{ color: "var(--forest)" }}
              >
                <Sparkles size={18} style={{ color: "var(--gold)" }} /> Método
                três passos: Os melhores óculos para si!
              </h4>
              <p className="mb-3 text-sm">
                Esta é uma técnica infalível para escolher os melhores óculos,
                engloba:
              </p>
              <ul className="space-y-2 text-sm">
                <li className="flex items-start gap-2">
                  <CheckCircle
                    size={14}
                    className="mt-1 flex-shrink-0"
                    style={{ color: "var(--gold)" }}
                  />{" "}
                  Teste de cores de rosto
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle
                    size={14}
                    className="mt-1 flex-shrink-0"
                    style={{ color: "var(--gold)" }}
                  />{" "}
                  Análise de Estilo(s)
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle
                    size={14}
                    className="mt-1 flex-shrink-0"
                    style={{ color: "var(--gold)" }}
                  />{" "}
                  Observação do desenho do rosto e ponderação técnica sobre os
                  dados do cliente.
                </li>
              </ul>
            </div>
          </>
        ),
       img: "https://i.postimg.cc/KjLFzDfn/newarta-eye-care-5016078-1920.jpg",
        actionLabel: t("services.aAgendar"),
        actionFn: () => openBook("Consulta de Optometria"),
      },
      {
        title: t("services.t2"),
        text: (
          <>
            <p className="mb-4">
              Vai renovar a sua carta de condução? Na Óptica 13, realizamos o
              exame de aptidão visual necessário para garantir que cumpre todos
              os requisitos legais de segurança rodoviária.
            </p>
            <p className="mb-4">
              De acordo com a legislação em vigor (RGIC), avaliamos parâmetros
              fundamentais como a acuidade visual, campo visual e visão
              cromática. No final, emitimos o relatório técnico necessário para
              que o seu médico possa submeter o Atestado Médico Eletrónico junto
              do IMT.
            </p>
            <p
              className="font-semibold mb-3 mt-6"
              style={{ color: "var(--forest)" }}
            >
              O que avaliamos:
            </p>
            <ul className="space-y-2 mb-6 text-sm">
              <li className="flex items-center gap-2">
                <div
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ background: "var(--gold)" }}
                />{" "}
                Acuidade visual binocular (com e sem correção)
              </li>
              <li className="flex items-center gap-2">
                <div
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ background: "var(--gold)" }}
                />{" "}
                Campo visual e visão periférica
              </li>
              <li className="flex items-center gap-2">
                <div
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ background: "var(--gold)" }}
                />{" "}
                Teste de cores e sensibilidade ao contraste
              </li>
            </ul>
            <p className="text-sm bg-white p-4 rounded-lg border font-medium">
              Ligue{" "}
              <a
                href="tel:+351934421310"
                className="font-bold hover:underline transition-all"
                style={{ color: "var(--gold)" }}
              >
                934 421 310
              </a>{" "}
              ou agende online abaixo.
            </p>
          </>
        ),
        img: "https://i.postimg.cc/xd7WzbXY/maximilianovich-doctor-5710159-1920.jpg",
        actionLabel: t("services.aExame"),
       actionFn: () => openBook("Exame Carta de Condução"),
      },
      {
        title: t("services.t3"),
        text: (
          <>
            <p className="mb-6">
              Seja utilizador habitual de lentes de contacto ou a experimentar
              pela primeira vez, o serviço de Contactologia disponibiliza-lhe
              ajuda e acompanhamento em todas as questões ligadas ao uso de
              lentes de contacto.
            </p>
            <p
              className="font-semibold mb-4"
              style={{ color: "var(--forest)" }}
            >
              O serviço proporciona:
            </p>
            <ul className="space-y-3 mb-6 text-sm bg-white p-5 rounded-xl border border-gray-100">
              <li className="flex items-start gap-2">
                <CheckCircle
                  size={16}
                  className="mt-0.5 flex-shrink-0"
                  style={{ color: "var(--forest)" }}
                />{" "}
                Análise visual e de adaptação aos vários materiais
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle
                  size={16}
                  className="mt-0.5 flex-shrink-0"
                  style={{ color: "var(--gold)" }}
                />{" "}
                <strong>Oferta do 1º par de lentes</strong>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle
                  size={16}
                  className="mt-0.5 flex-shrink-0"
                  style={{ color: "var(--forest)" }}
                />{" "}
                Soluções para correção da visão a uma só distância ou várias
                (perto e longe)
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle
                  size={16}
                  className="mt-0.5 flex-shrink-0"
                  style={{ color: "var(--gold)" }}
                />{" "}
                <strong>Oferta de consultas periódicas</strong> de
                acompanhamento ao fidelizar-se
              </li>
            </ul>
          </>
        ),
        img: "https://i.postimg.cc/MZySsB2x/Contactologia-1-300x300.png",
        actionLabel: t("services.aAgendar"),
        actionFn: () => openBook("Consulta de Contactologia"),
      },
      {
        title: t("services.t4"),
        text: (
          <>
            <p className="mb-4">
              O rosto funciona como a nossa "montra", é a primeira informação a
              ser absorvida por aqueles com quem interagimos. Por isso, a
              escolha da armação certa é muito importante. Embora para uns, os
              óculos possam ser apenas um acessório, para muitos são uma
              necessidade permanente.
            </p>
            <p className="mb-6">
              Ao longo de todos os nossos anos de experiência, temos aconselhado
              muitos clientes na escolha das armações, mas tendo como principais
              preocupações as questões técnicas e de adaptação ao tipo de rosto,
              garantindo que assenta corretamente no nariz.
            </p>
            <p
              className="font-semibold mb-3"
              style={{ color: "var(--forest)" }}
            >
              Ao optar por este serviço, oferecemos-lhe:
            </p>
            <ul className="space-y-2 mb-6 text-sm">
              <li className="flex items-start gap-2">
                <div
                  className="w-1.5 h-1.5 mt-1.5 rounded-full"
                  style={{ background: "var(--gold)" }}
                />{" "}
                <strong>Teste de Cores</strong> (paleta correspondente,
                maquilhagem, acessórios, cabelo)
              </li>
              <li className="flex items-start gap-2">
                <div
                  className="w-1.5 h-1.5 mt-1.5 rounded-full"
                  style={{ background: "var(--gold)" }}
                />{" "}
                <strong>Análise de Estilos</strong>
              </li>
              <li className="flex items-start gap-2">
                <div
                  className="w-1.5 h-1.5 mt-1.5 rounded-full"
                  style={{ background: "var(--gold)" }}
                />{" "}
                <strong>Análise de Formato do Rosto</strong>
              </li>
            </ul>
          </>
        ),
        img: "/fotos/serv-acompanhamento.webp",
        actionLabel: t("services.aQuiz"),
        actionFn: () => setPage("quiz"),
      },
      {
        title: t("services.t5"),
        text: (
          <>
            <p className="mb-6 text-lg">
              Resolvemos em sua casa tudo o que estiver relacionado com os seus
              óculos.
            </p>
            <p
              className="font-semibold mb-4"
              style={{ color: "var(--forest)" }}
            >
              Num raio de 20km deslocamo-nos para os diversos serviços:
            </p>
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="p-4 rounded-xl border border-gray-100 bg-white shadow-sm flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center flex-shrink-0">
                  <Glasses size={14} />
                </div>
                <span className="text-sm font-medium">Consertos de óculos</span>
              </div>
              <div className="p-4 rounded-xl border border-gray-100 bg-white shadow-sm flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center flex-shrink-0">
                  <ShoppingBag size={14} />
                </div>
                <span className="text-sm font-medium">Aquisição de Lentes</span>
              </div>
              <div className="p-4 rounded-xl border border-gray-100 bg-white shadow-sm flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center flex-shrink-0">
                  <CheckCircle size={14} />
                </div>
                <span className="text-sm font-medium">Entregas seguras</span>
              </div>
              <div className="p-4 rounded-xl border border-gold/30 bg-blue-50/50 shadow-sm flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center flex-shrink-0">
                  <MapPin size={14} style={{ color: "var(--gold)" }} />
                </div>
                <span className="text-sm font-bold text-blue-900">
                  Deslocação Gratuita
                </span>
              </div>
            </div>
          </>
        ),
        img: "/fotos/serv-domicilio.webp",
        actionLabel: t("services.aContact"),
        actionFn: () => setPage("contact"),
      },
      {
        title: t("services.t6"),
        text: (
          <>
            <p className="mb-4">
              Tal como a tensão arterial, também a nossa saúde ocular é objeto
              de medida. Designado por tonometria, o controlo da pressão
              intraocular permite prevenir doenças oculares como o Glaucoma e é
              fundamental para o tratamento desta doença.
            </p>
            <p className="mb-4">
              Trata-se de um exame muito simples, indolor e com cerca de 2
              minutos de duração para ambos os olhos.
            </p>
            <p className="mb-6">
              Se sentir algum desconforto na vista tal como picadas, vermelhidão
              ou dor, visite-nos que os nossos técnicos especializados medirão
              de imediato a sua tensão ocular.
            </p>
            <div
              className="p-5 rounded-xl border-l-4"
              style={{
                background: "var(--cream-dark)",
                borderColor: "var(--gold)",
              }}
            >
              <p
                className="font-bold text-sm"
                style={{ color: "var(--forest)" }}
              >
                Na Óptica 13 disponibilizamos o serviço de medição da pressão
                intraocular gratuitamente a todos os nossos clientes.
              </p>
            </div>
          </>
        ),
        img: "https://i.postimg.cc/RZh2z687/Medicao-de-tensao-ocular-300x300.png",
        actionLabel: t("services.aVisit"),
        actionFn: () => setPage("contact"),
      },
    ];

    return (
      <div
        className="pt-28 pb-24 min-h-screen"
        style={{ background: "var(--cream)" }}
      >
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-20 fade-up">
            <p
              className="text-xs font-semibold tracking-widest uppercase mb-3"
              style={{ color: "var(--gold)" }}
            >
              O Nosso Cuidado
            </p>
            <h1
              className="font-display mb-6"
              style={{
                fontSize: "clamp(2.5rem,5vw,4rem)",
                color: "var(--forest)",
                lineHeight: 1.1,
              }}
            >
              Soluções <em>Completas</em>
              <br />
              para a Sua Visão
            </h1>
            <p className="text-lg max-w-2xl mx-auto" style={{ color: "#666" }}>
              Descubra todos os serviços especializados que a nossa equipa
              preparou para si, sempre com a máxima qualidade e atenção ao
              detalhe.
            </p>
          </div>

          <div className="space-y-24">
            {servicesData.map((srv, idx) => (
              <div
                key={idx}
                className="grid lg:grid-cols-2 gap-12 lg:gap-20 items-center fade-up-1"
              >
                {/* Lado da Imagem (Muda de lado dependendo se o índice é par ou ímpar) */}
                <div
                  className={`relative rounded-3xl overflow-hidden shadow-xl h-[400px] lg:h-[550px] img-zoom ${
                    idx % 2 === 1 ? "lg:order-2" : ""
                  }`}
                >
                  <Img
                    src={srv.img}
                    alt={srv.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 border-[12px] border-white/10 rounded-3xl pointer-events-none"></div>
                </div>

                {/* Lado do Texto */}
                <div className={`${idx % 2 === 1 ? "lg:order-1" : ""}`}>
                  <h2
                    className="font-display text-3xl lg:text-4xl font-semibold mb-6"
                    style={{ color: "var(--forest)" }}
                  >
                    {srv.title}
                  </h2>
                  <div
                    className="text-base leading-relaxed"
                    style={{ color: "#555" }}
                  >
                    {srv.text}
                  </div>
                  <button
                    onClick={srv.actionFn}
                    className="mt-8 btn-forest px-8 py-4 rounded-xl font-semibold text-sm inline-flex items-center gap-2 shadow-lg transition-transform hover:-translate-y-1"
                  >
                    {srv.actionLabel} <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };
  /* EXAME DE VISTA GRATUITO — página própria, com SEO dedicado (H1,
     JSON-LD tipo Service, meta tags via PAGE_META). */
  const ExameVistaGratuitoPage = ({ openBook }) => {
    useEffect(() => {
      setJsonLd("service-jsonld", {
        "@context": "https://schema.org",
        "@type": "Service",
        name: "Exame de Vista Gratuito",
        provider: {
          "@type": "Optician",
          name: "Óptica 13",
          telephone: "+351214578119",
          address: {
            "@type": "PostalAddress",
            streetAddress: "R. 31 de Janeiro 8-B",
            postalCode: "2775-295",
            addressLocality: "Parede",
            addressCountry: "PT",
          },
        },
        areaServed: "Parede, Cascais",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "EUR",
          description: "Gratuito na compra de óculos novos na loja",
        },
      });
      return () => removeJsonLd("service-jsonld");
    }, []);

    const faq = [
      {
        q: "Preciso de marcação prévia?",
        a: (
          <>
            Sim — ligue para{" "}
            <a href="tel:+351214578119" className="font-semibold underline" style={{ color: "var(--forest)" }}>
              214 578 119
            </a>{" "}
            ou envie mensagem para o WhatsApp{" "}
            <a href="https://wa.me/351934421310" target="_blank" rel="noopener noreferrer" className="font-semibold underline" style={{ color: "var(--forest)" }}>
              934 421 310
            </a>
            .
          </>
        ),
      },
      { q: "Quanto tempo demora a consulta?", a: "Entre 40 minutos e 1 hora." },
      {
        q: "E se eu não avançar para a compra de óculos?",
        a: "O exame gratuito está associado à compra dos óculos novos na loja. Sem compra, o exame tem o custo de 50€.",
      },
    ];

    return (
      <div className="pt-28 pb-24 min-h-screen" style={{ background: "var(--cream)" }}>
        <div className="max-w-5xl mx-auto px-6">
          <div className="text-center mb-14 fade-up">
            <p className="text-xs font-semibold tracking-widest uppercase mb-3" style={{ color: "var(--gold)" }}>
              O Nosso Cuidado
            </p>
            <h1 className="font-display mb-6" style={{ fontSize: "clamp(2.2rem,4.4vw,3.4rem)", color: "var(--forest)", lineHeight: 1.1 }}>
              Exame de vista gratuito em Parede
            </h1>
            <p className="text-base leading-relaxed mx-auto" style={{ maxWidth: 620, color: "var(--forest-light)" }}>
              Uma avaliação completa à sua visão, com os mesmos especialistas que
              o vão acompanhar na escolha dos óculos — sem custo, quando faz os
              seus óculos novos na Óptica 13.
            </p>
          </div>

          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center fade-up-1 mb-20">
            <div className="relative rounded-3xl overflow-hidden shadow-xl h-[360px] lg:h-[460px] img-zoom">
              <Img src="/fotos/scroll-exame.webp" alt="Exame de vista gratuito na Óptica 13" className="w-full h-full object-cover" />
            </div>
            <div className="text-base leading-relaxed" style={{ color: "#555" }}>
              <h2 className="font-display text-2xl font-semibold mb-4" style={{ color: "var(--forest)" }}>
                O que acontece na consulta
              </h2>
              <p>
                Avaliamos como está a sua visão hoje — ao perto, ao longe, e se
                há sinais de que a graduação mudou desde o último exame. A
                consulta dura entre 40 minutos e 1 hora, consoante o caso. No
                fim, sai com um resultado claro e, se precisar de óculos novos,
                já sabe exatamente que graduação procurar.
              </p>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-10 mb-20 fade-up-2">
            <div className="p-8 rounded-2xl bg-white border" style={{ borderColor: "var(--mist)" }}>
              <h2 className="font-display text-xl font-semibold mb-3" style={{ color: "var(--forest)" }}>
                Quando é gratuito
              </h2>
              <p className="text-sm leading-relaxed" style={{ color: "#555" }}>
                O exame é gratuito quando faz os seus óculos novos — graduados
                ou de sol com graduação — na Óptica 13. Se preferir fazer
                apenas o exame, sem avançar para a compra, o exame tem o custo
                de 50€.
              </p>
            </div>
            <div className="p-8 rounded-2xl bg-white border" style={{ borderColor: "var(--mist)" }}>
              <h2 className="font-display text-xl font-semibold mb-3" style={{ color: "var(--forest)" }}>
                {YEARS_IN_BUSINESS} anos a cuidar da visão da Parede
              </h2>
              <p className="text-sm leading-relaxed" style={{ color: "#555" }}>
                Fazemos exames de vista na Parede desde 1986. Registo ERS
                E131391. A mesma equipa que faz o exame é a que o ajuda a
                escolher a armação a seguir.
              </p>
            </div>
          </div>

          <div className="mb-20 fade-up-3">
            <h2 className="font-display text-2xl font-semibold mb-8 text-center" style={{ color: "var(--forest)" }}>
              Perguntas frequentes
            </h2>
            <div className="max-w-2xl mx-auto space-y-6">
              {faq.map((item, i) => (
                <div key={i}>
                  <p className="font-semibold mb-1" style={{ color: "var(--forest)" }}>{item.q}</p>
                  <p className="text-sm leading-relaxed" style={{ color: "#555" }}>{item.a}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="text-center fade-up-4">
            <button
              onClick={() => openBook("Consulta de Optometria")}
              className="btn-forest px-8 py-4 rounded-xl font-semibold text-sm inline-flex items-center gap-2 shadow-lg transition-transform hover:-translate-y-1"
            >
              Marcar Exame Gratuito <ArrowRight size={16} />
            </button>
            <p className="text-xs mt-4 flex items-center justify-center gap-1.5" style={{ color: "#888" }}>
              <MapPin size={13} /> R. 31 de Janeiro 8-B, Parede
            </p>
          </div>
        </div>
      </div>
    );
  };

  /* CONSULTORIA DE IMAGEM — página própria, com SEO dedicado (H1, JSON-LD
     tipo Service com duas ofertas, meta tags via PAGE_META). */
  const ConsultoriaImagemPage = ({ openBook }) => {
    useEffect(() => {
      setJsonLd("service-jsonld", {
        "@context": "https://schema.org",
        "@type": "Service",
        name: "Consultoria de Imagem",
        provider: {
          "@type": "Optician",
          name: "Óptica 13",
          telephone: "+351214578119",
          address: {
            "@type": "PostalAddress",
            streetAddress: "R. 31 de Janeiro 8-B",
            postalCode: "2775-295",
            addressLocality: "Parede",
            addressCountry: "PT",
          },
        },
        areaServed: "Parede, Cascais",
        offers: [
          {
            "@type": "Offer",
            name: "Aconselhamento de escolha (incluído na compra de óculos)",
            price: "0",
            priceCurrency: "EUR",
          },
          {
            "@type": "Offer",
            name: "Consultoria de Imagem Pessoal",
            price: "97",
            priceCurrency: "EUR",
          },
        ],
      });
      return () => removeJsonLd("service-jsonld");
    }, []);

    return (
      <div className="pt-28 pb-24 min-h-screen" style={{ background: "var(--cream)" }}>
        <div className="max-w-5xl mx-auto px-6">
          <div className="text-center mb-14 fade-up">
            <p className="text-xs font-semibold tracking-widest uppercase mb-3" style={{ color: "var(--gold)" }}>
              Atendimento Premium
            </p>
            <h1 className="font-display mb-6" style={{ fontSize: "clamp(2.2rem,4.4vw,3.4rem)", color: "var(--forest)", lineHeight: 1.1 }}>
              A sua armação é a moldura do seu rosto
            </h1>
            <p className="text-base leading-relaxed mx-auto" style={{ maxWidth: 620, color: "var(--forest-light)" }}>
              Escolha óculos que combinam consigo — não só com a moda do
              momento. O aconselhamento de imagem está incluído sempre que
              compra os seus óculos na Óptica 13.
            </p>
          </div>

          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center fade-up-1 mb-20">
            <div className="relative rounded-3xl overflow-hidden shadow-xl h-[360px] lg:h-[460px] img-zoom">
              <Img src="/fotos/serv-acompanhamento.webp" alt="Consultoria de imagem na Óptica 13" className="w-full h-full object-cover" />
            </div>
            <div className="text-base leading-relaxed" style={{ color: "#555" }}>
              <h2 className="font-display text-2xl font-semibold mb-4" style={{ color: "var(--forest)" }}>
                O que está incluído, sem custo adicional
              </h2>
              <p className="mb-4">
                Sempre que compra os seus óculos na Óptica 13, a escolha é
                acompanhada por:
              </p>
              <ul className="space-y-3 text-sm">
                <li className="flex items-start gap-2">
                  <div className="w-1.5 h-1.5 mt-1.5 rounded-full flex-shrink-0" style={{ background: "var(--gold)" }} />
                  <span><strong>Análise Facial</strong> — estudo do formato e das proporções do seu rosto, para identificar que armações o equilibram.</span>
                </li>
                <li className="flex items-start gap-2">
                  <div className="w-1.5 h-1.5 mt-1.5 rounded-full flex-shrink-0" style={{ background: "var(--gold)" }} />
                  <span><strong>Coloração Pessoal</strong> — identificação dos tons que mais valorizam a sua pele e o seu olhar.</span>
                </li>
                <li className="flex items-start gap-2">
                  <div className="w-1.5 h-1.5 mt-1.5 rounded-full flex-shrink-0" style={{ background: "var(--gold)" }} />
                  <span><strong>Curadoria de Marcas</strong> — seleção dentro do nosso portefólio premium (Tom Ford, Carolina Herrera, Ray-Ban, Persol e outras) ajustada ao que a análise revelou.</span>
                </li>
              </ul>
              <p className="text-sm mt-4 italic" style={{ color: "#888" }}>
                Não é um serviço à parte que se paga: faz parte da experiência
                de comprar óculos aqui.
              </p>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-10 mb-20 fade-up-2">
            <div className="p-8 rounded-2xl bg-white border" style={{ borderColor: "var(--mist)" }}>
              <h2 className="font-display text-xl font-semibold mb-3" style={{ color: "var(--forest)" }}>
                Quer ir mais longe? Consultoria de Imagem Pessoal
              </h2>
              <p className="text-sm leading-relaxed" style={{ color: "#555" }}>
                Para quem quer um trabalho de imagem mais aprofundado — para
                além da escolha dos óculos — oferecemos uma consultoria de
                imagem pessoal, em parceria com o MindTheLook e o Pneuma
                Institute Portugal, pelo valor de 97€.
              </p>
            </div>
            <div className="p-8 rounded-2xl bg-white border" style={{ borderColor: "var(--mist)" }}>
              <h2 className="font-display text-xl font-semibold mb-3" style={{ color: "var(--forest)" }}>
                Como funciona o aconselhamento incluído
              </h2>
              <ol className="text-sm leading-relaxed space-y-2 list-decimal pl-4" style={{ color: "#555" }}>
                <li>Vem à loja para escolher os seus óculos novos</li>
                <li>Fazemos a análise facial e de coloração durante a própria visita</li>
                <li>Prova guiada de armações selecionadas para o seu perfil, com explicação do porquê de cada escolha</li>
              </ol>
            </div>
          </div>

          <div className="text-center fade-up-3">
            <button
              onClick={() => openBook("Consultoria de Imagem")}
              className="btn-forest px-8 py-4 rounded-xl font-semibold text-sm inline-flex items-center gap-2 shadow-lg transition-transform hover:-translate-y-1"
            >
              Agendar Consulta <ArrowRight size={16} />
            </button>
            <p className="text-xs mt-4 flex items-center justify-center gap-1.5" style={{ color: "#888" }}>
              <MapPin size={13} /> R. 31 de Janeiro 8-B, Parede
            </p>
          </div>
        </div>
      </div>
    );
  };

  /* SEGUROS E ACORDOS — página própria, para os nomes das seguradoras
     ficarem no HTML pré-renderizado (antes só existiam dentro de um modal
     que só abria com JavaScript). Substitui o antigo modal de /vantagens;
     "Ver Seguros e Acordos" passou a ligar aqui. */
  const SegurosEAcordosPage = ({ openBook }) => {
    const acordosDiretos = [
      { nome: "Multicare", novo: true },
      { nome: "Médis" },
      { nome: "AdvanceCare" },
      { nome: "Allianz" },
      { nome: "Tranquilidade" },
      { nome: "Victoria" },
      { nome: "Future Healthcare" },
    ];
    const outrosProtocolos = ["Ageas", "Lusitânia Seguros", "CGD"];

    return (
      <div className="pt-28 pb-24 min-h-screen" style={{ background: "var(--cream)" }}>
        <div className="max-w-4xl mx-auto px-6">
          <div className="text-center mb-14 fade-up">
            <p className="text-xs font-semibold tracking-widest uppercase mb-3" style={{ color: "var(--gold)" }}>
              Benefícios Exclusivos
            </p>
            <h1 className="font-display mb-6" style={{ fontSize: "clamp(2.2rem,4.4vw,3.4rem)", color: "var(--forest)", lineHeight: 1.1 }}>
              Seguros de saúde com acordo direto na Óptica 13, Parede
            </h1>
            <p className="text-base leading-relaxed mx-auto" style={{ maxWidth: 640, color: "var(--forest-light)" }}>
              Temos acordo direto com Multicare, Médis, AdvanceCare, Allianz,
              Tranquilidade, Victoria e Future Healthcare. A comparticipação é
              feita na loja e paga só a sua parte. Traga o cartão do seguro. O
              exame de vista é gratuito na compra dos óculos.
            </p>
          </div>

          <div className="mb-14 fade-up-1">
            <div className="flex items-center gap-3 mb-5 justify-center">
              <Shield size={22} style={{ color: "var(--gold)" }} />
              <h2 className="font-display text-2xl font-semibold" style={{ color: "var(--forest)" }}>
                Acordos Diretos
              </h2>
            </div>
            <div className="flex flex-wrap gap-2 justify-center mb-4">
              {acordosDiretos.map(({ nome, novo }) => (
                <span
                  key={nome}
                  className="px-4 py-2 rounded-lg text-sm font-bold border shadow-sm flex items-center gap-2"
                  style={{ borderColor: novo ? "var(--gold)" : "var(--mist)", color: "var(--forest)", background: "white" }}
                >
                  {nome}
                  {novo && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold text-white" style={{ background: "var(--gold)" }}>
                      NOVO
                    </span>
                  )}
                </span>
              ))}
            </div>
            <p className="text-[11px] leading-tight text-center mx-auto" style={{ color: "#999", maxWidth: 520 }}>
              (*) O desconto direto do benefício depende das condições da
              apólice contratada com a sua entidade seguradora. Informe-se
              sobre as condições da mesma.
            </p>
          </div>

          {outrosProtocolos.length > 0 && (
            <div className="mb-14 fade-up-2">
              <h2 className="font-display text-xl font-semibold mb-4 text-center" style={{ color: "var(--forest)" }}>
                Outros protocolos
              </h2>
              <div className="flex flex-wrap gap-2 justify-center">
                {outrosProtocolos.map((nome) => (
                  <span
                    key={nome}
                    className="px-4 py-2 rounded-lg text-sm font-bold border shadow-sm"
                    style={{ borderColor: "var(--mist)", color: "var(--forest)", background: "white" }}
                  >
                    {nome}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="mb-14 fade-up-3 p-8 rounded-2xl bg-white border" style={{ borderColor: "var(--mist)" }}>
            <div className="flex items-center gap-3 mb-4">
              <Award size={22} style={{ color: "var(--gold)" }} />
              <h2 className="font-display text-xl font-semibold" style={{ color: "var(--forest)" }}>
                Protocolos de Desconto
              </h2>
            </div>
            <p className="text-sm leading-relaxed mb-4" style={{ color: "#555" }}>
              A Óptica 13 tem também protocolos de desconto com várias
              entidades associadas, garantindo-lhe:
            </p>
            <ul className="space-y-3 mb-6 p-5 rounded-xl border" style={{ background: "#f8f9fa", borderColor: "var(--mist)" }}>
              <li className="flex items-start gap-2 text-sm">
                <CheckCircle size={16} className="flex-shrink-0 mt-0.5" style={{ color: "var(--gold)" }} />
                <span><strong>10% de desconto</strong> em lentes de contacto e produtos de contactologia.</span>
              </li>
              <li className="flex items-start gap-2 text-sm">
                <CheckCircle size={16} className="flex-shrink-0 mt-0.5" style={{ color: "var(--gold)" }} />
                <span><strong>15% de desconto</strong> em óculos de sol.</span>
              </li>
              <li className="flex items-start gap-2 text-sm">
                <CheckCircle size={16} className="flex-shrink-0 mt-0.5" style={{ color: "var(--gold)" }} />
                <span><strong>20% de desconto</strong> em óculos graduados.</span>
              </li>
            </ul>
            <div className="flex flex-wrap gap-2 mb-4">
              {["Medicare", "ADM", "SAMS", "ACP", "SAD GNR", "ADSE"].map((seg) => (
                <span
                  key={seg}
                  className="px-4 py-2 rounded-lg text-xs font-bold border shadow-sm"
                  style={{ borderColor: "var(--mist)", color: "var(--forest)", background: "white" }}
                >
                  {seg}
                </span>
              ))}
            </div>
            <p className="text-[11px] leading-tight" style={{ color: "#999" }}>
              (Descontos não acumuláveis com outras promoções, campanhas ou
              descontos em vigor).
            </p>
          </div>

          <div className="text-center fade-up-4">
            <button
              onClick={() => openBook("Consulta de Optometria")}
              className="btn-forest px-8 py-4 rounded-xl font-semibold text-sm inline-flex items-center gap-2 shadow-lg transition-transform hover:-translate-y-1"
            >
              Marcar Exame <ArrowRight size={16} />
            </button>
            <p className="text-xs mt-4 flex items-center justify-center gap-1.5" style={{ color: "#888" }}>
              <MapPin size={13} /> R. 31 de Janeiro 8-B, Parede
            </p>
          </div>
        </div>
      </div>
    );
  };

  /* COLLECTION PAGE (MEN/WOMEN) */
  const CollectionPage = ({ products: productsProp, title, eyebrow, showDiscount, showGenderFilter, showCategoryFilter, hideAttributeFilters, onProductClick, setSelectedProduct, favorites = [], onToggleFavorite }) => {
    const { t, i18n } = useTranslation();
    const openProduct = onProductClick || setSelectedProduct;
    const [filters, setFilters] = useState({
      material: "",
      color: "",
      style: "",
      shape: "",
    });
    const [categoryFilter, setCategoryFilter] = useState("");
    const [search, setSearch] = useState("");
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [searchParams, setSearchParams] = useSearchParams();
    const genderFilter = searchParams.get("genero") || "";
    const setGenderFilter = (value) => {
      const next = new URLSearchParams(searchParams);
      if (value) next.set("genero", value);
      else next.delete("genero");
      setSearchParams(next, { replace: true });
    };

    const products = productsProp;
    const filtered = useMemo(() => {
      return products.filter((p) => {
        if (search && !p.name.toLowerCase().includes(search.toLowerCase()) && !p.brand.toLowerCase().includes(search.toLowerCase())) return false;
        if (categoryFilter && p.category !== categoryFilter) return false;
        if (filters.material && !p.material.toLowerCase().includes(filters.material.toLowerCase())) return false;
        if (filters.style && !p.style.toLowerCase().includes(filters.style.toLowerCase())) return false;

        if (genderFilter === "homem" && !(p.gender === "Masculino" || p.gender === "Unisexo")) return false;
        if (genderFilter === "mulher" && !(p.gender === "Feminino" || p.gender === "Unisexo")) return false;

        if (filters.color) {
          const c = filters.color.toLowerCase();
          const pc = p.color.toLowerCase();
          if (c === "transparente" && !(pc.includes("transparente") || pc.includes("cristal"))) return false;
          else if (c === "vermelho" && !(pc.includes("vermelho") || pc.includes("burgundy") || pc.includes("vinho"))) return false;
          else if (c !== "transparente" && c !== "vermelho" && !pc.includes(c)) return false;
        }

        if (filters.shape) {
          const s = filters.shape.toLowerCase();
          const ps = p.shape.toLowerCase();
          if (s === "redondo" && !(ps.includes("redondo") || ps.includes("pantos"))) return false;
          else if (s === "cat-eye" && !(ps.includes("cat-eye") || ps.includes("borboleta"))) return false;
          else if (s !== "redondo" && s !== "cat-eye" && !ps.includes(s)) return false;
        }
        return true;
      });
    }, [products, search, filters, genderFilter, categoryFilter]);

    // Dados estruturados (JSON-LD) dos produtos listados nesta página —
    // ajuda o Google e motores de IA a perceberem nome/marca/preço de cada
    // modelo sem terem de correr JS. Limitado a 24 para o HTML não crescer
    // demasiado em listas longas.
    useEffect(() => {
      const items = filtered.slice(0, 24).map((p) => ({
        "@type": "Product",
        name: p.name,
        image: p.image,
        brand: { "@type": "Brand", name: p.brand },
        // Descrição simples e honesta, construída só a partir de dados já
        // confirmados (nome, marca) — sem inventar especificações técnicas.
        // NOTA: propositadamente sem "review"/"aggregateRating" — a loja
        // não tem sistema de reviews por produto instalado; inventar uma
        // nota/contagem violaria as políticas de dados estruturados do
        // Google (conteúdo enganoso).
        description: `${p.name}, da marca ${p.brand}, disponível na Óptica 13.`,
        offers: {
          "@type": "Offer",
          priceCurrency: "EUR",
          price: Number(p.price).toFixed(2),
          availability: "https://schema.org/InStock",
          hasMerchantReturnPolicy: MERCHANT_RETURN_POLICY,
          shippingDetails: SHIPPING_DETAILS,
        },
      }));
      if (items.length) {
        setJsonLd("product-jsonld", { "@context": "https://schema.org", "@graph": items });
      }
      return () => removeJsonLd("product-jsonld");
    }, [filtered]);

    const activeFilterCount = [filters.material, filters.color, filters.style, filters.shape].filter(Boolean).length;
    const activeChips = [
      ...(search ? [{ key: "search", label: `"${search}"`, clear: () => setSearch("") }] : []),
      ...(categoryFilter ? [{ key: "categoria", label: categoryFilter, clear: () => setCategoryFilter("") }] : []),
      ...(genderFilter ? [{ key: "genero", label: genderFilter === "homem" ? "Homem" : "Mulher", clear: () => setGenderFilter("") }] : []),
      ...(filters.material ? [{ key: "material", label: filters.material, clear: () => setFilters({ ...filters, material: "" }) }] : []),
      ...(filters.color ? [{ key: "color", label: filters.color, clear: () => setFilters({ ...filters, color: "" }) }] : []),
      ...(filters.style ? [{ key: "style", label: filters.style, clear: () => setFilters({ ...filters, style: "" }) }] : []),
      ...(filters.shape ? [{ key: "shape", label: filters.shape, clear: () => setFilters({ ...filters, shape: "" }) }] : []),
    ];

    const FilterPanel = ({ isMobile }) => {
      const pillGroup = (label, field, options) => (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide mb-3" style={{ color: "#888" }}>
            {label}
          </p>
          <div className="flex flex-wrap gap-2">
            {options.map((opt) => {
              const active = filters[field] === opt;
              return (
                <button
                  key={opt || "all"}
                  type="button"
                  onClick={() => setFilters({ ...filters, [field]: opt })}
                  className="px-4 py-2 rounded-full text-xs font-semibold border-2 transition-all hover:-translate-y-0.5"
                  style={{
                    borderColor: active ? "var(--forest)" : "var(--mist)",
                    background: active ? "var(--forest)" : "white",
                    color: active ? "white" : "#555",
                  }}
                >
                  {opt ? translateAttr(opt, i18n.language) : t("collection.todos")}
                </button>
              );
            })}
          </div>
        </div>
      );

      const colorOptions = ["Preto", "Tartaruga", "Azul", "Dourado", "Prateado", "Transparente", "Vermelho"];

      return (
        <div className={isMobile ? "p-6" : ""}>
          <div className="space-y-7">
            {pillGroup(t("collection.material"), "material", ["", "Acetato", "Metal", "Ultem"])}

            {/* Cor Dominante — swatches com a cor real, em vez de uma lista de texto */}
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide mb-3" style={{ color: "#888" }}>
                {t("collection.cor")}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setFilters({ ...filters, color: "" })}
                  className="px-4 py-2 rounded-full text-xs font-semibold border-2 transition-all hover:-translate-y-0.5"
                  style={{
                    borderColor: filters.color === "" ? "var(--forest)" : "var(--mist)",
                    background: filters.color === "" ? "var(--forest)" : "white",
                    color: filters.color === "" ? "white" : "#555",
                  }}
                >
                  Todas
                </button>
                {colorOptions.map((c) => {
                  const active = filters.color === c;
                  const isLight = ["Transparente", "Prateado"].includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setFilters({ ...filters, color: c })}
                      title={translateAttr(c, i18n.language)}
                      aria-label={translateAttr(c, i18n.language)}
                      className="relative w-9 h-9 rounded-full transition-transform hover:scale-110 flex-shrink-0"
                      style={{
                        background: COLOR_SWATCHES[c],
                        boxShadow: active
                          ? "0 0 0 2px white, 0 0 0 4px var(--forest)"
                          : "0 0 0 2px white, 0 0 0 1px var(--mist)",
                      }}
                    >
                      {active && (
                        <CheckCircle
                          size={16}
                          className="absolute inset-0 m-auto"
                          style={{ color: isLight ? "var(--forest)" : "white" }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {pillGroup(t("collection.estilo"), "style", ["", "Clássico", "Moderno", "Intelectual", "Arrojado", "Glamour", "Casual"])}
            {pillGroup(t("collection.formato"), "shape", ["", "Retangular", "Quadrado", "Redondo", "Cat-Eye", "Aviador", "Geométrico"])}

            {isMobile && (
              <button
                onClick={() => setDrawerOpen(false)}
                className="btn-forest w-full py-3 rounded-xl font-semibold text-sm"
              >
                {t("collection.aplicar")}
              </button>
            )}
          </div>
        </div>
      );
    };

    return (
      <div
        className="pt-28 pb-24 min-h-screen"
        style={{ background: "var(--cream)" }}
      >
        <div className="max-w-7xl mx-auto px-6">
          {/* Header */}
          <div className="mb-8">
            <p
              className="text-xs font-semibold tracking-widest uppercase mb-3"
              style={{ color: "var(--gold)" }}
            >
              {eyebrow || "Coleção"}
            </p>
            <h1
              className="font-display mb-6"
              style={{
                fontSize: "clamp(2.5rem,5vw,4rem)",
                color: "var(--forest)",
              }}
            >
              {title || <>Óculos <em>Premium</em></>}
            </h1>

            {/* Filtro de Género — em destaque, porque muitos modelos servem para ambos */}
            {showGenderFilter && (
              <div className="flex gap-2 mb-5">
                {[["", t("collection.todos")], ["homem", t("collection.homem")], ["mulher", t("collection.mulher")]].map(([value, label]) => {
                  const active = genderFilter === value;
                  return (
                    <button
                      key={value || "todos"}
                      type="button"
                      onClick={() => setGenderFilter(value)}
                      className="px-5 py-2.5 rounded-full text-sm font-semibold border-2 transition-all hover:-translate-y-0.5"
                      style={{
                        borderColor: active ? "var(--forest)" : "var(--mist)",
                        background: active ? "var(--forest)" : "white",
                        color: active ? "white" : "#555",
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Separador por categoria (Aros / Óculos de Sol) */}
            {showCategoryFilter && (
              <div className="flex gap-2 mb-5 flex-wrap">
                {[["", "Todos"], ["Aros", "Aros"], ["Óculos de Sol", "Óculos de Sol"]].map(([value, label]) => {
                  const active = categoryFilter === value;
                  return (
                    <button
                      key={value || "todos"}
                      type="button"
                      onClick={() => setCategoryFilter(value)}
                      className="px-5 py-2.5 rounded-full text-sm font-semibold border-2 transition-all hover:-translate-y-0.5"
                      style={{
                        borderColor: active ? "var(--forest)" : "var(--mist)",
                        background: active ? "var(--forest)" : "white",
                        color: active ? "white" : "#555",
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Search & Filter Toggle */}
            <div className="flex gap-4">
              <div className="flex-1 relative">
                <Search
                  size={18}
                  className="absolute left-4 top-1/2 transform -translate-y-1/2"
                  style={{ color: "#888" }}
                />
                <input
                  type="text"
                  placeholder={t("collection.searchPlaceholder")}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 rounded-xl border-2 text-sm outline-none transition-colors"
                  style={{ borderColor: "var(--mist)" }}
                />
              </div>
              {!hideAttributeFilters && (
              <button
                onClick={() => setDrawerOpen(true)}
                className="lg:hidden btn-outline-forest px-5 py-3 rounded-xl font-semibold text-sm flex items-center gap-2 relative"
              >
                <Filter size={16} /> {t("collection.filtersTitle")}
                {activeFilterCount > 0 && (
                  <span
                    className="absolute -top-2 -right-2 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white"
                    style={{ background: "var(--gold)" }}
                  >
                    {activeFilterCount}
                  </span>
                )}
              </button>
              )}
            </div>

            {/* Filtros ativos */}
            {activeChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 mt-4">
                {activeChips.map((chip) => (
                  <span
                    key={chip.key}
                    className="inline-flex items-center gap-1.5 pl-3 pr-2 py-1.5 rounded-full text-xs font-semibold"
                    style={{ background: "var(--cream-dark)", border: "1px solid var(--mist)", color: "var(--forest)" }}
                  >
                    {chip.label}
                    <button
                      type="button"
                      onClick={chip.clear}
                      className="w-4 h-4 rounded-full flex items-center justify-center hover:bg-black/10 transition-colors"
                      aria-label={`Remover filtro ${chip.label}`}
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
                <button
                  type="button"
                  onClick={() => { setSearch(""); setFilters({ material: "", color: "", style: "", shape: "" }); setGenderFilter(""); setCategoryFilter(""); }}
                  className="text-xs font-semibold underline"
                  style={{ color: "#888" }}
                >
                  {t("collection.limparTudo")}
                </button>
              </div>
            )}
          </div>

          <div className="flex gap-8">
            {/* Desktop Sidebar */}
            {!hideAttributeFilters && (
            <aside className="hidden lg:block w-64 flex-shrink-0">
              <div
                className="sticky top-28 p-6 rounded-2xl border overflow-y-auto"
                style={{
                  background: "white",
                  borderColor: "var(--mist)",
                  maxHeight: "calc(100vh - 8rem)",
                }}
              >
                <p className="font-display text-xl font-semibold mb-6" style={{ color: "var(--forest)" }}>{t("collection.filtersTitle")}</p>
                <FilterPanel isMobile={false} />
              </div>
            </aside>
            )}

            {/* Products Grid */}
            <div className="flex-1">
              <p className="text-sm mb-6" style={{ color: "#666" }}>
                {filtered.length}{" "}
                {filtered.length === 1 ? t("collection.produto") : t("collection.produtos")}
              </p>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filtered.map((p) => (
                  <div
                    key={p.id}
                    className="card-hover rounded-2xl overflow-hidden bg-white border cursor-pointer"
                    style={{ borderColor: "var(--mist)" }}
                    onClick={() => openProduct(p)}
                  >
                    <div className="relative">
                      {p.badge && (
                        <div
                          className="absolute top-3 left-3 z-10 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-white"
                          style={{ background: "var(--forest)" }}
                        >
                          {p.badge}
                        </div>
                      )}
                      {showDiscount && p.originalPrice && p.originalPrice > p.price && (
                        <div
                          className="absolute top-3 right-3 z-10 px-2.5 py-1 text-xs font-semibold text-white"
                          style={{ background: "var(--wine)" }}
                        >
                          -{Math.round(100 - (p.price / p.originalPrice) * 100)}%
                        </div>
                      )}
                      {onToggleFavorite && (
                        <button
                          onClick={(e) => { e.stopPropagation(); onToggleFavorite(p.id); }}
                          aria-label={favorites.includes(p.id) ? "Remover dos favoritos" : "Adicionar aos favoritos"}
                          className="absolute bottom-3 right-3 z-10 w-9 h-9 flex items-center justify-center bg-white/90 backdrop-blur transition-transform hover:scale-110"
                          style={{ color: favorites.includes(p.id) ? "var(--wine)" : "var(--forest)", boxShadow: "0 2px 8px rgba(0,0,0,0.08)" }}
                        >
                          <Heart size={16} fill={favorites.includes(p.id) ? "var(--wine)" : "none"} />
                        </button>
                      )}
                      <div
                        className="aspect-square overflow-hidden img-zoom"
                        style={{ background: "#f5f4f0" }}
                      >
                        <Img
                          src={p.image}
                          alt={p.name}
                          fallbackSrc={p.isSaldo ? SALDOS_PLACEHOLDER : undefined}
                          className={`w-full h-full object-cover ${showDiscount ? "" : "mix-blend-multiply"} ${p.isSaldo ? "p-6 opacity-90" : ""}`}
                        />
                      </div>
                    </div>

                    <div className="p-5">
                      <p
                        className="text-xs font-semibold uppercase tracking-wide mb-1 truncate"
                        style={{ color: "var(--gold)" }}
                      >
                        {p.brand}
                      </p>
                      <p className="font-semibold mb-1 truncate">{p.name}</p>
                      {p.color && (
                      <div className="flex items-center gap-2 mb-3">
                        {(() => {
                          // Procura a cor que mais se aproxima no mapa para a bolinha
                          let dotColor = "#ccc";
                          Object.keys(COLOR_SWATCHES).forEach(key => {
                            if (p.color.toLowerCase().includes(key.toLowerCase())) dotColor = COLOR_SWATCHES[key];
                          });

                          return (
                            <>
                              <div
                                className="w-4 h-4 rounded-full border border-gray-200 shadow-sm flex-shrink-0"
                                style={{ background: dotColor }}
                                title={translateAttr(p.color, i18n.language)}
                              />
                              <span
                                className="text-[11px] font-medium truncate"
                                style={{ color: "#888" }}
                              >
                                {translateAttr(p.color, i18n.language)}
                              </span>
                            </>
                          );
                        })()}
                      </div>
                      )}
                      <div
                        className="font-display text-2xl font-semibold"
                        style={{ color: "var(--forest)" }}
                      >
                        {showDiscount && p.originalPrice && p.originalPrice > p.price ? (
                          <>
                            <span className="inline-flex items-baseline gap-2">
                              <span>€{p.price}</span>
                              <span className="text-sm font-normal line-through" style={{ color: "#aaa" }}>
                                €{p.originalPrice}
                              </span>
                            </span>
                            <p className="text-xs font-semibold mt-0.5" style={{ color: "var(--wine)" }}>
                              {t("product.save")} €{p.originalPrice - p.price}
                            </p>
                          </>
                        ) : (
                          <>€{p.price}</>
                        )}
                        {p.rating && (
                          <div className="flex items-center gap-1.5 mb-1 mt-1">
                            <div className="flex gap-0.5">
                              {[1, 2, 3, 4, 5].map((s) => (
                                <svg
                                  key={s}
                                  viewBox="0 0 12 12"
                                  className="w-3 h-3"
                                  fill={
                                    s <= Math.round(p.rating)
                                      ? "#c9a84c"
                                      : "#e2e8f0"
                                  }
                                >
                                  <path d="M6 0l1.8 3.6L12 4.2l-3 2.9.7 4.1L6 9.1l-3.7 2.1.7-4.1L0 4.2l4.2-.6z" />
                                </svg>
                              ))}
                            </div>
                            <span className="text-xs" style={{ color: "#888" }}>
                              ({p.reviews})
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              {filtered.length === 0 && (
                <div className="text-center py-16 bg-white rounded-2xl border" style={{ borderColor: "var(--mist)" }}>
                  <Search size={40} className="mx-auto mb-4 opacity-20" />
                  <h3 className="font-display text-xl font-semibold mb-2" style={{ color: "var(--forest)" }}>{t("collection.semResultados")}</h3>
                  <p className="text-sm" style={{ color: "#888" }}>
                    {t("collection.semResultadosDesc")}
                  </p>
                  <button onClick={() => { setSearch(""); setFilters({ material: "", color: "", style: "", shape: "" }); setGenderFilter(""); setCategoryFilter(""); }} className="mt-6 btn-outline-forest px-6 py-2 rounded-xl text-sm font-semibold">
                    {t("collection.limparFiltros")}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Filter Drawer */}
        {drawerOpen && (
          <>
            <div
              className="modal-backdrop fixed inset-0 z-[80] lg:hidden"
              style={{
                background: "rgba(10,20,15,0.5)",
                backdropFilter: "blur(4px)",
              }}
              onClick={() => setDrawerOpen(false)}
            />
            <div
              className="fixed top-0 left-0 h-full w-80 z-[90] lg:hidden slide-right overflow-y-auto"
              style={{ background: "white" }}
            >
              <div
                className="p-6 border-b flex items-center justify-between sticky top-0 bg-white z-10"
                style={{ borderColor: "var(--mist)" }}
              >
                <p className="font-display text-xl font-semibold">{t("collection.filtersTitle")}</p>
                <button onClick={() => setDrawerOpen(false)} className="p-2 bg-gray-100 rounded-full hover:bg-gray-200 transition-colors">
                  <X size={16} />
                </button>
              </div>
              <FilterPanel isMobile={true} />
            </div>
          </>
        )}
      </div>
    );
  };

  /* SALDOS / LIQUIDAÇÃO — lista editorial (sem fotos).
     Muitos destes 231 modelos já foram descontinuados pelos fornecedores e não
     temos fotografia, por isso NÃO usamos grelha de produto nem placeholders:
     apresentamos uma lista tipo "sample sale" agrupada por marca. A ação por
     artigo é "Reservar para ver em loja" (reaproveita a marcação já existente),
     nunca uma compra direta.
     Os URLs /saldos/<slug> continuam a funcionar (abrem o template de produto,
     também sem área de foto). */
  const SaldosPage = ({ openBook }) => {
    const { t } = useTranslation();
    const [search, setSearch] = useState("");
    const [categoryFilter, setCategoryFilter] = useState("");
    const catLabel = (c) => (c === "Óculos de Sol" ? t("category.sol") : t("category.aros"));

    const filtered = useMemo(() => {
      const q = search.trim().toLowerCase();
      return SALDOS.filter((p) => {
        if (categoryFilter && p.category !== categoryFilter) return false;
        if (q && !p.name.toLowerCase().includes(q) && !p.brand.toLowerCase().includes(q)) return false;
        return true;
      });
    }, [search, categoryFilter]);

    // Agrupa por marca; grupos ordenados por nº de artigos (mais primeiro),
    // e dentro de cada marca por valor em saldo (mais caro primeiro).
    const groups = useMemo(() => {
      const map = new Map();
      filtered.forEach((p) => {
        if (!map.has(p.brand)) map.set(p.brand, []);
        map.get(p.brand).push(p);
      });
      const arr = Array.from(map.entries()).map(([brand, items]) => ({
        brand,
        items: items.slice().sort((a, b) => (b.price || 0) - (a.price || 0)),
      }));
      arr.sort((a, b) => b.items.length - a.items.length || a.brand.localeCompare(b.brand));
      return arr;
    }, [filtered]);

    const fmtPrice = (v) => (v && v > 0 ? `€${v}` : t("saldos.sobConsulta"));

    return (
      <div className="pt-28 pb-24 min-h-screen" style={{ background: "var(--cream)" }}>
        <div className="max-w-4xl mx-auto px-6">
          {/* Cabeçalho */}
          <div className="mb-8">
            <p className="text-xs font-semibold tracking-widest uppercase mb-3" style={{ color: "var(--gold)" }}>
              {t("saldos.eyebrow")}
            </p>
            <h1 className="font-display mb-5" style={{ fontSize: "clamp(2.5rem,5vw,4rem)", color: "var(--forest)" }}>
              {t("saldos.title")}
            </h1>
            <p className="text-base leading-relaxed max-w-2xl" style={{ color: "#555" }}>
              {t("saldos.intro")}
            </p>
          </div>

          {/* Separador por categoria */}
          <div className="flex gap-2 mb-5 flex-wrap">
            {[["", t("saldos.catTodos")], ["Aros", t("saldos.catAros")], ["Óculos de Sol", t("saldos.catSol")]].map(([value, label]) => {
              const active = categoryFilter === value;
              return (
                <button
                  key={value || "todos"}
                  type="button"
                  onClick={() => setCategoryFilter(value)}
                  className="px-5 py-2.5 rounded-full text-sm font-semibold border-2 transition-all hover:-translate-y-0.5"
                  style={{
                    borderColor: active ? "var(--forest)" : "var(--mist)",
                    background: active ? "var(--forest)" : "white",
                    color: active ? "white" : "#555",
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Pesquisa por marca/modelo */}
          <div className="relative mb-6">
            <Search size={18} className="absolute left-4 top-1/2 transform -translate-y-1/2" style={{ color: "#888" }} />
            <input
              type="text"
              placeholder={t("saldos.searchPlaceholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-12 pr-4 py-3 rounded-xl border-2 text-sm outline-none transition-colors"
              style={{ borderColor: "var(--mist)" }}
            />
          </div>

          <p className="text-sm mb-8" style={{ color: "#666" }}>
            {filtered.length} {filtered.length === 1 ? t("saldos.artigo") : t("saldos.artigos")}
          </p>

          {/* Lista agrupada por marca */}
          {groups.map(({ brand, items }) => (
            <section key={brand} className="mb-12 fade-up">
              <div className="flex items-baseline justify-between gap-4 mb-4 pb-3 border-b-2" style={{ borderColor: "var(--forest)" }}>
                <h2 className="font-display font-semibold" style={{ fontSize: "clamp(1.4rem,2.6vw,2rem)", color: "var(--forest)", lineHeight: 1.05 }}>
                  {brand}
                </h2>
                <span className="text-xs font-semibold uppercase tracking-wide whitespace-nowrap" style={{ color: "#999" }}>
                  {items.length} {items.length === 1 ? t("saldos.modelo") : t("saldos.modelos")}
                </span>
              </div>

              <ul className="divide-y" style={{ borderColor: "var(--mist)" }}>
                {items.map((p) => {
                  const hasPromo = p.originalPrice && p.originalPrice > p.price;
                  return (
                    <li
                      key={p.id}
                      className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6 py-4"
                      style={{ borderColor: "var(--mist)" }}
                    >
                      {/* Modelo + categoria */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold" style={{ color: "var(--forest)" }}>{p.name}</span>
                          <span
                            className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5"
                            style={{ background: "var(--cream-dark)", color: "#777", border: "1px solid var(--mist)" }}
                          >
                            {catLabel(p.category)}
                          </span>
                        </div>
                        <span className="text-[11px] uppercase tracking-wide" style={{ color: "#aaa" }}>
                          {t("saldos.ref")} {p.codigo}
                        </span>
                      </div>

                      {/* Preços */}
                      <div className="flex items-baseline gap-2 sm:w-40 sm:justify-end flex-shrink-0">
                        {hasPromo && (
                          <s className="text-sm" style={{ color: "#aaa" }}>€{p.originalPrice}</s>
                        )}
                        <span className="font-display text-xl font-semibold" style={{ color: "var(--wine)" }}>
                          {fmtPrice(p.price)}
                        </span>
                        {hasPromo && (
                          <span className="text-[10px] font-semibold text-white px-1.5 py-0.5" style={{ background: "var(--wine)" }}>
                            -{Math.round(100 - (p.price / p.originalPrice) * 100)}%
                          </span>
                        )}
                      </div>

                      {/* Ação: reservar para ver em loja */}
                      <div className="flex-shrink-0">
                        <button
                          onClick={() => openBook(`Reserva de "${p.brand} ${p.name}" para ver em loja`)}
                          className="btn-outline-forest w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap"
                        >
                          <Calendar size={14} /> {t("saldos.reservar")}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}

          {filtered.length === 0 && (
            <div className="text-center py-16 bg-white rounded-2xl border" style={{ borderColor: "var(--mist)" }}>
              <Search size={40} className="mx-auto mb-4 opacity-20" />
              <h3 className="font-display text-xl font-semibold mb-2" style={{ color: "var(--forest)" }}>{t("saldos.semResultados")}</h3>
              <p className="text-sm" style={{ color: "#888" }}>{t("saldos.semResultadosDesc")}</p>
              <button onClick={() => { setSearch(""); setCategoryFilter(""); }} className="mt-6 btn-outline-forest px-6 py-2 rounded-xl text-sm font-semibold">
                {t("saldos.limpar")}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };
 /* QUIZ REFINADO - PT-PT */
  const QuizPage = ({ onSelectProduct }) => {
    const [step, setStep] = useState(1);
    const [answers, setAnswers] = useState({
      type: "",
      gender: "",
      style: "",      // Novo: Vibe/Estilo
      colors: [],
      materials: [],
      size: "",
      usage: "",      // Novo: Rotina
    });
    const [loading, setLoading] = useState(false);
    const [results, setResults] = useState([]);
    const [resultEmail, setResultEmail] = useState("");
    const [sendingResults, setSendingResults] = useState(false);
    const [resultsSent, setResultsSent] = useState(false);
    const [resultsSendError, setResultsSendError] = useState(false);

  const normalizeText = (text) => {
    if (!text) return "";
    return String(text).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  };

  const answerSingle = (field, value) => {
    const newAnswers = { ...answers, [field]: value };
    setAnswers(newAnswers); 

    setTimeout(() => {
      // A pergunta 7 (rotina diária) só faz sentido para óculos graduados —
      // para óculos de sol salta-se diretamente para os resultados.
      if (step === 7 || (step === 6 && newAnswers.type === "Óculos de sol")) {
        finishQuiz(newAnswers);
      } else {
        setStep(step + 1);
        window.scrollTo(0, 0);
      }
    }, 300);
  };

  const toggleMulti = (field, value) => {
    setAnswers((prev) => ({
      ...prev,
      [field]: prev[field].includes(value)
        ? prev[field].filter((item) => item !== value)
        : [...prev[field], value],
    }));
  };

  const nextStep = () => {
    setStep(step + 1);
    window.scrollTo(0, 0);
  };

 const finishQuiz = (finalAnswers) => {
    const activeAnswers = finalAnswers || answers;
    
    setStep(9);
    window.scrollTo(0, 0);

    setTimeout(() => {
      try {
        const scoredProducts = QUIZ_PRODUCTS.map(p => {
          let score = 0;
          
          const pName = normalizeText(p.name);
          const pDesc = normalizeText(p.description);
          const pBadge = normalizeText(p.badge);
          const pColor = normalizeText(p.color);

          // 0. TIPO DE ÓCULOS (O MAIS IMPORTANTE DE TODOS)
          const isSunglass = pName.includes("sun") || pName.includes("2-in-1") || pBadge.includes("polarizado") || pBadge.includes("2-em-1") || pDesc.includes("oculos de sol") || pColor.includes("lentes");
          const is2in1 = pName.includes("2-in-1"); // 2 em 1 serve para ambos os casos!

          if (activeAnswers.type === "Óculos de sol") {
              if (isSunglass) score += 50; // Super bónus se for de sol
              else score -= 1000; // Elimina imediatamente armações normais
          } else if (activeAnswers.type === "Óculos graduados") {
              if (!isSunglass || is2in1) score += 50; // Super bónus para graduados normais ou 2-em-1
              else score -= 1000; // Elimina imediatamente óculos de sol puros
          }

          // 1. Estilo (Vibe)
          const pStyle = normalizeText(p.style);
          const aStyle = normalizeText(activeAnswers.style);
          if (aStyle && pStyle.includes(aStyle)) score += 5;
          
          // 2. Cor
          if (activeAnswers.colors && activeAnswers.colors.length > 0 && p.color) {
            if (activeAnswers.colors.some(c => pColor.includes(normalizeText(c)))) score += 4;
          }
          
          // 3. Material
          if (activeAnswers.materials && p.material) {
            const matStr = normalizeText(activeAnswers.materials);
            const pMat = normalizeText(p.material);
            if (pMat.includes(matStr)) score += 3;
          }
          
          // 4. Tamanho
          const pShape = normalizeText(p.shape);
          if (activeAnswers.size === "Largo" && pShape.includes("oversize")) score += 3;
          if (activeAnswers.size === "Estreito" && !pShape.includes("oversize")) score += 1;
          
          // 5. Rotina Diária
          if (activeAnswers.usage === "Trabalho/Escritório" && (pStyle.includes("executivo") || pStyle.includes("intelectual"))) score += 2;
          if (activeAnswers.usage === "Uso diário (todo o dia)" && pDesc.includes("conforto")) score += 2;
          if (activeAnswers.usage === "Condução/Lazer" && (isSunglass || pBadge.includes("polarizado"))) score += 3;

          // 6. Bloqueio de Género
          let isCorrectGender = false;
          if (activeAnswers.gender === "Senhora" && (p.gender === "Feminino" || p.gender === "Unisexo")) isCorrectGender = true;
          if (activeAnswers.gender === "Homem" && (p.gender === "Masculino" || p.gender === "Unisexo")) isCorrectGender = true;
          
          if (!isCorrectGender) score -= 1000; 

          // 7. Fator Sorte (desempate para óculos com a mesma nota)
          score += Math.random() * 0.5;

          return { ...p, score };
        });
        
        // Fica apenas com os que não foram desclassificados
        const topMatches = scoredProducts
          .filter(p => p.score > 0)
          .sort((a, b) => b.score - a.score);
        
        // Fallback super seguro: se algo falhar, dá pelo menos a categoria certa (Sol ou Graduado)
        const fallbackMatches = QUIZ_PRODUCTS.filter(p => {
            const pName = normalizeText(p.name);
            const pDesc = normalizeText(p.description);
            const isSun = pName.includes("sun") || pName.includes("2-in-1") || pDesc.includes("oculos de sol") || normalizeText(p.color).includes("lentes");
            
            const genderMatch = activeAnswers.gender === "Senhora" ? (p.gender === "Feminino" || p.gender === "Unisexo") : (p.gender === "Masculino" || p.gender === "Unisexo");
            const typeMatch = activeAnswers.type === "Óculos de sol" ? isSun : (!isSun || pName.includes("2-in-1"));
            
            return genderMatch && typeMatch;
        }).sort(() => 0.5 - Math.random());

        setResults(topMatches.length >= 3 ? topMatches.slice(0, 3) : fallbackMatches.slice(0, 3));
        setStep(10);
      } catch (error) {
        console.error("Erro no quiz:", error);
        setStep(10);
      }
    }, 800);
  };
  const reset = () => {
    setStep(1);
    setAnswers({ type: "", gender: "", style: "", colors: [], materials: [], size: "", usage: "" });
    setResults([]);
    setResultEmail("");
    setResultsSent(false);
    setResultsSendError(false);
    window.scrollTo(0, 0);
  };

  const handleSendResults = async () => {
    if (!resultEmail) return;
    setSendingResults(true);
    setResultsSendError(false);
    try {
      const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: 'service_jd2hmsh',
          template_id: 'template_5wkk8d9',
          user_id: 'r1iXXbQSD6eraiqvx',
          template_params: {
            name: resultEmail,
            email: resultEmail,
            service: `Resultados do Quiz de Estilo: ${results.map(p => `${p.name} (€${p.price})`).join(', ')}`,
          },
        }),
      });
      if (!res.ok) throw new Error(`EmailJS respondeu ${res.status}`);
      setResultsSent(true);
    } catch (err) {
      console.error("Erro ao enviar resultados do quiz:", err);
      setResultsSendError(true);
    } finally {
      setSendingResults(false);
    }
  };

    const totalSteps = answers.type === "Óculos de sol" ? 6 : 7;

    return (
      <div className="pt-28 pb-24 min-h-screen" style={{ background: "#f8f9fa" }}>
        <div className="max-w-4xl mx-auto px-6">
          {step <= totalSteps && (
            <div className="text-center mb-10 fade-up">
              <p className="text-xs font-bold mb-4" style={{ color: "#888" }}>{step} de {totalSteps}</p>

              {step === 1 && <h1 className="font-display text-4xl font-medium" style={{ color: "var(--forest)" }}>Que tipo de óculos procura?</h1>}
              {step === 2 && <h1 className="font-display text-4xl font-medium" style={{ color: "var(--forest)" }}>Para quem são os óculos?</h1>}
              {step === 3 && <h1 className="font-display text-4xl font-medium" style={{ color: "var(--forest)" }}>Que imagem pretende transmitir?</h1>}
              {step === 4 && <h1 className="font-display text-4xl font-medium" style={{ color: "var(--forest)" }}>Quais as cores que mais gosta?</h1>}
              {step === 5 && <h1 className="font-display text-4xl font-medium" style={{ color: "var(--forest)" }}>Qual o material de eleição?</h1>}
              {step === 6 && <h1 className="font-display text-4xl font-medium" style={{ color: "var(--forest)" }}>Qual o tamanho ideal para si?</h1>}
              {step === 7 && <h1 className="font-display text-4xl font-medium" style={{ color: "var(--forest)" }}>Qual a sua rotina diária?</h1>}
            </div>
          )}

          <div className="max-w-2xl mx-auto fade-up-1">
            {step === 1 && (
              <div className="grid gap-4">
                {["Óculos graduados", "Óculos de sol"].map(v => (
                  <button key={v} onClick={() => answerSingle("type", v)} className="bg-white p-6 rounded-2xl border text-left font-semibold hover:border-black transition-all">{v}</button>
                ))}
              </div>
            )}

            {step === 2 && (
              <div className="grid gap-4">
                {["Senhora", "Homem"].map(v => (
                  <button key={v} onClick={() => answerSingle("gender", v)} className="bg-white p-6 rounded-2xl border text-left font-semibold hover:border-black transition-all">{v}</button>
                ))}
              </div>
            )}

            {step === 3 && (
              <div className="grid gap-4">
                {["Clássico", "Moderno", "Arrojado", "Minimalista"].map(v => (
                  <button key={v} onClick={() => answerSingle("style", v)} className="bg-white p-6 rounded-2xl border text-left font-semibold hover:border-black transition-all">{v}</button>
                ))}
              </div>
            )}

            {step === 4 && (
              <div className="grid grid-cols-2 gap-4">
                {["Preto", "Tartaruga", "Azul", "Dourado", "Transparente"].map(v => (
                  <button key={v} onClick={() => toggleMulti("colors", v)} className={`p-6 rounded-2xl border text-center font-semibold transition-all ${answers.colors.includes(v) ? 'bg-black text-white' : 'bg-white'}`}>{v}</button>
                ))}
                <button onClick={nextStep} className="btn-forest col-span-2 mt-4 py-4 rounded-xl font-bold text-base tracking-wide">Continuar</button>
              </div>
            )}

            {step === 5 && (
              <div className="grid gap-4">
                {["Acetato", "Metal", "Ultem"].map(v => (
                  <button key={v} onClick={() => answerSingle("materials", v)} className="bg-white p-6 rounded-2xl border text-left font-semibold hover:border-black transition-all">{v}</button>
                ))}
              </div>
            )}

            {step === 6 && (
              <div className="grid gap-4">
                {["Estreito", "Médio", "Largo"].map(v => (
                  <button key={v} onClick={() => answerSingle("size", v)} className="bg-white p-6 rounded-2xl border text-left font-semibold hover:border-black transition-all">{v}</button>
                ))}
              </div>
            )}

            {step === 7 && (
              <div className="grid gap-4">
                {["Trabalho/Escritório", "Uso diário (todo o dia)", "Condução/Lazer", "Apenas leitura"].map(v => (
                  <button key={v} onClick={() => answerSingle("usage", v)} className="bg-white p-6 rounded-2xl border text-left font-semibold hover:border-black transition-all">{v}</button>
                ))}
              </div>
            )}

            {step === 9 && <div className="text-center py-20 font-display text-2xl">A analisar o seu perfil...</div>}

      {step === 10 && (
  <div className="fade-up text-center p-6">
    <h2 className="text-3xl font-bold mb-8">As nossas sugestões para si:</h2>
    
    <div className="grid md:grid-cols-3 gap-6 mb-10">
      {results.map(p => (
        <div 
          key={p.id} 
          className="bg-white p-4 rounded-xl border cursor-pointer hover:border-black transition-all" 
          onClick={() => onSelectProduct(p)}
        >
          <div className="relative">
            <Img src={p.image} className="w-full h-40 object-cover mb-4 rounded-lg" />
            {p.originalPrice > p.price && (
              <span className="absolute top-2 left-2 text-white text-[10px] font-semibold uppercase tracking-wide px-2 py-1" style={{ background: "var(--wine)" }}>Outlet</span>
            )}
          </div>
          <p className="font-bold">{p.name}</p>
          {p.originalPrice > p.price ? (
            <p className="text-sm font-semibold">
              <span className="line-through text-gray-400 mr-2">{p.originalPrice}€</span>
              <span style={{ color: "var(--wine)" }}>{p.price}€</span>
            </p>
          ) : (
            <p className="text-sm font-semibold">{p.price}€</p>
          )}
        </div>
      ))}
    </div>

    {/* E-mail opcional - Removido o "required" */}
    <div className="bg-gray-50 p-6 rounded-2xl border max-w-sm mx-auto">
      <p className="font-semibold mb-3 text-sm">Guardar estes resultados por e-mail (opcional):</p>
      {resultsSent ? (
        <p className="text-sm font-semibold" style={{ color: "var(--forest)" }}>Resultados enviados! Verifique o seu e-mail.</p>
      ) : (
        <>
          <div className="flex gap-2">
            <input
              type="email"
              placeholder="O seu e-mail"
              value={resultEmail}
              onChange={(e) => setResultEmail(e.target.value)}
              className="p-3 border rounded-xl flex-1 outline-none"
            />
            <button
              onClick={handleSendResults}
              disabled={sendingResults || !resultEmail}
              className="bg-black text-white px-4 py-3 rounded-xl font-bold text-sm disabled:opacity-50"
            >
              {sendingResults ? "..." : "Enviar"}
            </button>
          </div>
          {resultsSendError && (
            <p className="text-xs mt-2" style={{ color: "#c0392b" }}>
              Não foi possível enviar agora. Tente novamente.
            </p>
          )}
        </>
      )}
    </div>
    
    <button onClick={reset} className="mt-8 underline text-sm text-gray-500">Refazer Quiz</button>
  </div>
)}
          </div>
        </div>
      </div>
    );
  };
   /* VANTAGENS PAGE */
  const VantagensPage = () => {
    const { i18n } = useTranslation();
    const prefix = i18n.language === "pt" ? "" : "/" + i18n.language;

    return (
      <div
        className="pt-28 pb-24 min-h-screen"
        style={{ background: "var(--cream)" }}
      >
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16 fade-up">
            <p
              className="text-xs font-semibold tracking-widest uppercase mb-3"
              style={{ color: "var(--gold)" }}
            >
              Benefícios Exclusivos
            </p>
            <h1
              className="font-display mb-6"
              style={{
                fontSize: "clamp(2.5rem,5vw,4rem)",
                color: "var(--forest)",
                lineHeight: 1.1,
              }}
            >
              Oferecemos-lhe <em>Mais!</em>
            </h1>
            <p
              className="text-lg mx-auto"
              style={{ color: "#666", maxWidth: 600 }}
            >
              Na Óptica 13, a sua satisfação vai além da visão perfeita.
              Descubra todas as comodidades e facilidades financeiras que
              criámos a pensar em si.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 fade-up-1">
            {[
              {
                icon: Shield,
                title: "IO Segurança",
                desc: "Os seus óculos protegidos contra acidentes, quebras, furtos e roubos. Cobertura válida em Portugal e no estrangeiro.",
                highlight: "Desde 19,99€/ano (Até 2000€)",
                img: "/fotos/vant-seguranca.webp",
              },
              {
                icon: Calendar,
                title: "Cofidis Pay",
                desc: "Uma solução de pagamentos 100% digital e segura. Controle as suas despesas com total flexibilidade e sem burocracias.",
                highlight: "Até 12x Sem Juros",
                img: "https://i.postimg.cc/nrLGQ7q0/Cofidis-Pay-600x341.png",
              },
              {
                icon: MapPin,
                title: "Óptica ao Domicílio",
                desc: "Deslocamo-nos para consertos de óculos, aquisição de lentes e aros ou entregas, num raio de 20km da nossa loja.",
                highlight: "Deslocação Gratuita",
                img: "/fotos/serv-domicilio.webp",
              },
              {
                icon: Award,
                title: "Acordos e Protocolos",
                desc: "Trabalhamos em parceria com as principais seguradoras. Comparticipação direta na loja ou condições exclusivas de desconto.",
                highlight: "Mais de 15 Entidades Parceiras",
                img: "https://images.unsplash.com/photo-1600880292203-757bb62b4baf?w=600&h=400&fit=crop",
                isAction: true, // Identifica que este cartão tem um botão especial
                // Nomes sempre no HTML (não só dentro de um modal), para
                // quem pesquisar "ótica Multicare Parede" encontrar a
                // página — ver também /seguros-e-acordos.
                actionNote: (
                  <>
                    Acordo direto: Multicare{" "}
                    <strong style={{ color: "var(--gold)" }}>(Novo)</strong>,
                    Médis, AdvanceCare, Allianz, Tranquilidade, Victoria e
                    Future Healthcare.
                  </>
                ),
              },
              {
                icon: Sparkles,
                title: "Open Day Mensal",
                desc: "No primeiro sábado de cada mês, oferecemos descontos imperdíveis e consultoria de imagem (método de 3 passos).",
                highlight: "Até 40% Sol | 30% Armações",
                img: "/fotos/vant-openday.webp",
              },
              {
                icon: Phone,
                title: "App Óptica 13",
                desc: "A nossa aplicação tem tudo: Loja online, marcação de consultas, cartão de fidelização e sistema de Cashback.",
                isApp: true,
                playStore: "https://play.google.com/store/apps/details?id=com.optica13.opticae&pli=1",
                appStore: "https://apps.apple.com/sa/app/%C3%B3ptica-13/id1580926491",
                img: "/fotos/vant-app.webp",
              },
            ].map((v, i) => (
              <div
                key={i}
                className="rounded-2xl flex flex-col card-hover overflow-hidden relative"
                style={{ background: "white", border: "1px solid var(--mist)" }}
              >
                <div
                  className="h-48 relative img-zoom overflow-hidden"
                  style={{ background: "var(--mist)" }}
                >
                  <Img
                    src={v.img}
                    alt={v.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-4 left-4 w-10 h-10 rounded-xl bg-white flex items-center justify-center shadow-lg">
                    <v.icon size={20} style={{ color: "var(--gold)" }} />
                  </div>
                </div>
                <div className="p-6 flex flex-col flex-1">
                  <h3
                    className="font-display text-2xl font-semibold mb-2"
                    style={{ color: "var(--forest)" }}
                  >
                    {v.title}
                  </h3>
                  <p
                    className="text-sm leading-relaxed mb-6 flex-1"
                    style={{ color: "#666" }}
                  >
                    {v.desc}
                  </p>

                {v.isAction ? (
                    <>
                      {v.actionNote && (
                        <p className="text-xs leading-relaxed mb-4" style={{ color: "#888" }}>
                          {v.actionNote}
                        </p>
                      )}
                      <Link
                        to={`${prefix}/seguros-e-acordos`}
                        className="w-full py-3 rounded-xl text-xs font-bold uppercase tracking-wider mt-auto transition-all shadow-md flex items-center justify-center gap-2"
                        style={{ background: "var(--gold)", color: "white" }}
                      >
                        Ver Seguros e Acordos <ChevronRight size={14} />
                      </Link>
                    </>
                  ) : v.isApp ? (
                    <div className="flex gap-2 mt-auto">
                      <a
                        href={v.playStore}
                        target="_blank"
                        rel="noreferrer"
                        className="flex-1 py-3 rounded-xl text-[10px] sm:text-xs font-bold uppercase tracking-wider transition-transform shadow-lg flex items-center justify-center hover:-translate-y-1"
                        style={{ background: "black", color: "white" }}
                      >
                        Play Store
                      </a>
                      <a
                        href={v.appStore}
                        target="_blank"
                        rel="noreferrer"
                        className="flex-1 py-3 rounded-xl text-[10px] sm:text-xs font-bold uppercase tracking-wider transition-transform shadow-lg flex items-center justify-center hover:-translate-y-1"
                        style={{ background: "black", color: "white" }}
                      >
                        App Store
                      </a>
                    </div>
                  ) : (
                    <div
                      className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-bold w-fit mt-auto"
                      style={{ background: "#e8f5ee", color: "var(--forest)" }}
                    >
                      <CheckCircle size={14} style={{ color: "var(--gold)" }} />
                      {v.highlight}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

        </div>

        {/* O antigo modal "Seguros e Protocolos" (só abria com JavaScript,
           por isso invisível para crawlers) foi substituído pela página
           própria /seguros-e-acordos — ver mais abaixo, componente
           SegurosEAcordosPage — que tem o mesmo conteúdo, já no HTML
           pré-renderizado. */}
      </div>
    );
  };
  /* ABOUT PAGE */
  const AboutPage = ({ setPage }) => (
    <div
      className="pt-28 pb-24 min-h-screen"
      style={{ background: "var(--cream)" }}
    >
      <div className="max-w-7xl mx-auto px-6">
        {/* Cabeçalho */}
        <div className="text-center mb-20 fade-up">
          <p
            className="text-xs font-semibold tracking-widest uppercase mb-3"
            style={{ color: "var(--gold)" }}
          >
            Quem Somos
          </p>
          <h1
            className="font-display mb-6"
            style={{
              fontSize: "clamp(2.5rem,5vw,4rem)",
              color: "var(--forest)",
              lineHeight: 1.1,
            }}
          >
            A Óptica 13
          </h1>
          <p
            className="text-lg max-w-2xl mx-auto leading-relaxed"
            style={{ color: "#666" }}
          >
            A Óptica 13 reúne um espaço dedicado aos serviços óticos e de imagem
            desde 1986, na típica vila da Parede.
          </p>
        </div>

        {/* História e Valores */}
        <div className="grid lg:grid-cols-2 gap-16 lg:gap-24 items-center mb-32 fade-up-1">
          {/* Lado da Imagem com Selo */}
          <div className="relative">
            <div
              className="rounded-3xl overflow-hidden shadow-2xl img-zoom"
              style={{ height: "550px" }}
            >
              <Img
                src="/fotos/sobre-1.webp"
                alt="Interior da Óptica 13"
                className="w-full h-full object-cover"
              />
            </div>
            {/* Selo Desde 1986 */}
            <div
              className="absolute -bottom-8 -right-4 md:-right-8 w-36 h-36 rounded-full flex flex-col items-center justify-center shadow-2xl border-4 border-white"
              style={{ background: "var(--gold)", color: "white" }}
            >
              <span className="text-xs font-semibold uppercase tracking-widest opacity-90 mb-1">
                Desde
              </span>
              <CountUp end={1986} className="font-display text-4xl font-bold" />
            </div>
          </div>

          {/* Lado do Texto */}
          <div>
            <h2
              className="font-display text-3xl font-semibold mb-6"
              style={{ color: "var(--forest)", lineHeight: 1.2 }}
            >
              A sua satisfação é a nossa prioridade.
            </h2>
            <p
              className="text-base leading-relaxed mb-6"
              style={{ color: "#555" }}
            >
              Para os que trabalham neste projeto, o importante é que os
              clientes se sintam bem no espaço e recebam o carinho e a boa
              disposição desta equipa empenhada na satisfação das suas
              expectativas.
            </p>
            <p
              className="text-base leading-relaxed mb-10"
              style={{ color: "#555" }}
            >
              E, para tornar a sua visita mais agradável, oferecemos-lhe algumas
              comodidades como um pequeno espaço infantil. Conheça o nosso
              espaço e a nossa simpática equipa. Esperamos por si!
            </p>

            {/* Missão e Visão em Colunas */}
            <div
              className="grid sm:grid-cols-2 gap-8 pt-8 border-t"
              style={{ borderColor: "var(--mist)" }}
            >
              <div>
                <h3
                  className="font-bold text-base mb-4 flex items-center gap-2"
                  style={{ color: "var(--forest)" }}
                >
                  <Star size={16} style={{ color: "var(--gold)" }} /> A nossa
                  Missão
                </h3>
                <ul className="space-y-3 text-sm" style={{ color: "#666" }}>
                  <li className="flex items-start gap-2">
                    <CheckCircle
                      size={16}
                      className="flex-shrink-0"
                      style={{ color: "var(--gold)" }}
                    />{" "}
                    Comodidade ao cliente
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle
                      size={16}
                      className="flex-shrink-0"
                      style={{ color: "var(--gold)" }}
                    />{" "}
                    Visão e conforto
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle
                      size={16}
                      className="flex-shrink-0"
                      style={{ color: "var(--gold)" }}
                    />{" "}
                    Cuidado personalizado
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle
                      size={16}
                      className="flex-shrink-0"
                      style={{ color: "var(--gold)" }}
                    />{" "}
                    Inovar e satisfazer
                  </li>
                </ul>
              </div>
              <div>
                <h3
                  className="font-bold text-base mb-4 flex items-center gap-2"
                  style={{ color: "var(--forest)" }}
                >
                  <Eye size={16} style={{ color: "var(--gold)" }} /> A nossa
                  Visão
                </h3>
                <ul className="space-y-3 text-sm" style={{ color: "#666" }}>
                  <li className="flex items-start gap-2">
                    <CheckCircle
                      size={16}
                      className="flex-shrink-0"
                      style={{ color: "var(--gold)" }}
                    />{" "}
                    Excelência em saúde ocular
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle
                      size={16}
                      className="flex-shrink-0"
                      style={{ color: "var(--gold)" }}
                    />{" "}
                    Cliente como prioridade
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle
                      size={16}
                      className="flex-shrink-0"
                      style={{ color: "var(--gold)" }}
                    />{" "}
                    Acessibilidade para todos
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle
                      size={16}
                      className="flex-shrink-0"
                      style={{ color: "var(--gold)" }}
                    />{" "}
                    Tecnologia de ponta
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Secção da Equipa */}
        <div
          className="bg-white rounded-3xl p-8 md:p-16 border shadow-sm fade-up-2 text-center relative overflow-hidden"
          style={{ borderColor: "var(--mist)" }}
        >
          {/* Decoração de fundo */}
          <div
            className="absolute top-0 right-0 w-64 h-64 rounded-full opacity-5 pointer-events-none"
            style={{
              background: "var(--gold)",
              transform: "translate(30%, -30%)",
            }}
          ></div>

          <p
            className="text-xs font-semibold tracking-widest uppercase mb-4 relative z-10"
            style={{ color: "var(--gold)" }}
          >
            A Nossa Equipa
          </p>
          <h2
            className="font-display text-3xl md:text-4xl font-semibold mb-10 max-w-3xl mx-auto relative z-10"
            style={{ color: "var(--forest)", lineHeight: 1.3 }}
          >
            Temos <CountUp end={YEARS_IN_BUSINESS} /> anos de especialização na ótica, totalmente focados em
            satisfazer as suas necessidades.
          </h2>

          <div
            className="mt-8 rounded-2xl overflow-hidden mx-auto shadow-lg border relative z-10"
            style={{ maxWidth: "800px", borderColor: "var(--mist)" }}
          >
            {/* NOTA: Substituir o SRC desta imagem pelo URL da fotografia real da vossa equipa */}
            <Img
              src="/fotos/sobre-2.webp"
              alt="Equipa Óptica 13"
              className="w-full h-auto object-cover"
              style={{ maxHeight: "500px" }}
            />
          </div>

          <div className="mt-12 relative z-10">
            <button
              onClick={() => setPage("contact")}
              className="btn-forest px-10 py-4 rounded-xl font-semibold text-sm tracking-wide inline-flex items-center gap-2 shadow-xl hover:-translate-y-1 transition-transform"
            >
              Entre Em Contacto
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  /* CONTACT */
  const ContactPage = ({ openBook }) => {
    const [form, setForm] = useState({
      name: "",
      email: "",
      phone: "",
      msg: "",
    });
    const [sent, setSent] = useState(false);
    const [sending, setSending] = useState(false);
    const [sendError, setSendError] = useState(false);

    const handleSend = async () => {
      if (!form.name || !form.email || !form.msg) return;
      setSending(true);
      setSendError(false);
      try {
        const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            service_id: 'service_jd2hmsh',
            template_id: 'template_5wkk8d9',
            user_id: 'r1iXXbQSD6eraiqvx',
            template_params: {
              name: form.name,
              email: form.email,
              phone: form.phone,
              service: `Mensagem de contacto do site: ${form.msg}`,
            },
          }),
        });
        if (!res.ok) throw new Error(`EmailJS respondeu ${res.status}`);
        setSent(true);
      } catch (err) {
        console.error("Erro ao enviar mensagem de contacto:", err);
        setSendError(true);
      } finally {
        setSending(false);
      }
    };

    return (
      <div
        className="pt-28 pb-24 min-h-screen"
        style={{ background: "var(--cream)" }}
      >
        <div className="max-w-5xl mx-auto px-6">
          <p
            className="text-xs font-semibold tracking-widest uppercase mb-3"
            style={{ color: "var(--gold)" }}
          >
            Contactos
          </p>
          <h1
            className="font-display mb-12"
            style={{
              fontSize: "clamp(2.5rem,5vw,4rem)",
              color: "var(--forest)",
            }}
          >
            Fale <em>Connosco</em>
          </h1>
          <div className="grid lg:grid-cols-2 gap-10">
            <div>
              <div className="space-y-5 mb-10">
                {[
                  [
                    Phone,
                    "Contactos Telefónicos",
                    "Fixo: 214 578 119\nMóvel: 934 421 310",
                  ],
                  [Mail, "Email", "info@optica13.com"],
                  [
                    MapPin,
                    "As nossas lojas",
                    "Sede: Rua 31 de Janeiro 8-B, 2775-295 Parede\n\nLoja 2: Rua José Relvas 105-B, 2775-222 Parede",
                  ],
                  [
                    Clock,
                    "Horário",
                    "Dias Úteis: 9:30 – 19:30\nSábados: 9h30–13h30 / 15h00–18h00",
                  ],
                ].map(([Icon, l, v]) => (
                  <div
                    key={l}
                    className="flex items-start gap-4 p-5 rounded-xl"
                    style={{
                      background: "white",
                      border: "1px solid var(--mist)",
                    }}
                  >
                    <div
                      className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{ background: "#e8f5ee" }}
                    >
                      <Icon size={18} style={{ color: "var(--forest)" }} />
                    </div>
                    <div>
                      <p
                        className="text-xs uppercase tracking-wide mb-0.5"
                        style={{ color: "#aaa" }}
                      >
                        {l}
                      </p>
                      <p className="text-sm font-semibold whitespace-pre-line">
                        {v}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
              <button
                onClick={() => openBook("Consulta de Optometria")}
                className="btn-forest w-full py-4 rounded-xl font-semibold text-sm flex items-center justify-center gap-2"
              >
                <Calendar size={15} /> Agendar Consulta Gratuita
              </button>
            </div>
            <div
              className="rounded-2xl p-8"
              style={{ background: "white", border: "1px solid var(--mist)" }}
            >
              {sent ? (
                <div className="text-center py-10">
                  <CheckCircle
                    size={40}
                    className="mx-auto mb-4"
                    style={{ color: "var(--forest)" }}
                  />
                  <p
                    className="font-display text-2xl font-semibold mb-2"
                    style={{ color: "var(--forest)" }}
                  >
                    Mensagem enviada!
                  </p>
                  <p className="text-sm" style={{ color: "#666" }}>
                    Responderemos em menos de 24 horas.
                  </p>
                </div>
              ) : (
                <>
                  <p
                    className="font-display text-2xl font-semibold mb-6"
                    style={{ color: "var(--forest)" }}
                  >
                    Enviar mensagem
                  </p>
                  <div className="space-y-4">
                    {[
                      ["text", "Nome", "name"],
                      ["email", "Email", "email"],
                      ["tel", "Telefone", "phone"],
                    ].map(([t, p, k]) => (
                      <input
                        key={k}
                        type={t}
                        placeholder={p}
                        value={form[k]}
                        onChange={(e) =>
                          setForm({ ...form, [k]: e.target.value })
                        }
                        className="w-full px-4 py-3.5 rounded-xl text-sm border-2 transition-all"
                        style={{
                          borderColor: "var(--mist)",
                          fontFamily: "Nord, Jost, sans-serif",
                        }}
                      />
                    ))}
                    <textarea
                      placeholder="Mensagem"
                      rows={4}
                      value={form.msg}
                      onChange={(e) =>
                        setForm({ ...form, msg: e.target.value })
                      }
                      className="w-full px-4 py-3.5 rounded-xl text-sm border-2 transition-all resize-none"
                      style={{
                        borderColor: "var(--mist)",
                        fontFamily: "Nord, Jost, sans-serif",
                      }}
                    />
                    <button
                      onClick={handleSend}
                      disabled={sending || !form.name || !form.email || !form.msg}
                      className="btn-forest w-full py-4 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      <Send size={15} /> {sending ? "A enviar..." : "Enviar Mensagem"}
                    </button>
                    {sendError && (
                      <p className="text-xs mt-3 text-center" style={{ color: "#c0392b" }}>
                        Não foi possível enviar agora. Ligue-nos para 934 421 310 ou tente novamente.
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* MAPA INTERATIVO */}
          <div className="mt-16">
            <h2
              className="font-display text-3xl font-semibold mb-6"
              style={{ color: "var(--forest)" }}
            >
              Visite-nos
            </h2>
            <div
              className="relative rounded-2xl overflow-hidden"
              style={{ height: "400px", background: "var(--forest)" }}
            >
              <iframe
                title="Mapa Optica 13 Parede"
                src="https://maps.google.com/maps?q=R.%2031%20de%20Janeiro%208%20B%202775-295%20Parede&t=&z=15&ie=UTF8&iwloc=&output=embed"
                width="100%"
                height="100%"
                style={{
                  border: 0,
                  filter:
                    "grayscale(1) invert(0.9) contrast(1.2) brightness(0.95)",
                }}
                allowFullScreen={true}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-4 mt-6">
              <a
                href="https://www.google.com/maps/search/?api=1&query=R.+31+de+Janeiro+8+B,+2775-295+Parede"
                target="_blank"
                rel="noreferrer"
                className="btn-forest px-6 py-4 rounded-xl font-semibold text-sm tracking-wide flex items-center justify-center gap-2 shadow-lg"
              >
                <MapPin size={16} /> Abrir no Google Maps
              </a>
              <a
                href="https://waze.com/ul?q=Rua+31+de+Janeiro+8+B+Parede"
                target="_blank"
                rel="noreferrer"
                className="btn-gold px-6 py-4 rounded-xl font-semibold text-sm tracking-wide flex items-center justify-center gap-2 shadow-lg"
              >
                <MapPin size={16} /> Abrir no Waze
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  };
 /* TERMS & PRIVACY PAGE */
  const TermsPage = () => (
    <div className="pt-28 pb-24 min-h-screen" style={{ background: "var(--cream)" }}>
      <div className="max-w-4xl mx-auto px-6">
        <div className="text-center mb-16 fade-up">
          <p className="text-xs font-semibold tracking-widest uppercase mb-3" style={{ color: "var(--gold)" }}>
            Informação Legal
          </p>
          <h1 className="font-display text-4xl md:text-5xl font-semibold mb-6" style={{ color: "var(--forest)" }}>
            Termos e Políticas
          </h1>
        </div>

        <div className="bg-white rounded-3xl p-8 md:p-12 border shadow-sm fade-up-1" style={{ borderColor: "var(--mist)" }}>
          <div className="prose prose-sm md:prose-base max-w-none text-gray-600">
            
            {/* 1. TERMOS E CONDIÇÕES */}
            <h3 className="text-black font-bold mb-4 text-xl">1. Termos e Condições Gerais</h3>
            <p className="mb-4 text-sm">
              Bem-vindo à loja online da Óptica 13. Ao aceder e utilizar este site, o utilizador concorda em vincular-se aos presentes Termos e Condições.
            </p>
            <p className="mb-8 text-sm">
              Todos os preços indicados incluem IVA à taxa legal em vigor em Portugal. A Óptica 13 reserva-se o direito de alterar os preços a qualquer momento. Comercializamos exclusivamente óculos de sol e armações não graduadas através do nosso portal online. Para serviços de optometria e aquisição de lentes graduadas, o cliente deverá agendar uma visita às nossas lojas físicas.
            </p>

            {/* 2. POLÍTICA DE PRIVACIDADE (RGPD) */}
            <h3 className="text-black font-bold mb-4 text-xl">2. Política de Privacidade (RGPD)</h3>
            <p className="mb-4 text-sm">
              A sua privacidade é fundamental para a Óptica 13. Comprometemo-nos a proteger os seus dados pessoais de acordo com o Regulamento Geral sobre a Proteção de Dados (RGPD).
            </p>
            <ul className="list-disc pl-5 mb-8 text-sm space-y-2">
              <li><strong>Recolha e Uso:</strong> Recolhemos apenas os dados estritamente necessários para o envio da sua encomenda (nome, morada, telefone). Os seus dados não serão vendidos ou cedidos a terceiros, exceto à transportadora responsável pela entrega.</li>
              <li><strong>Os Seus Direitos:</strong> Tem o direito de solicitar o acesso, retificação ou apagamento dos seus dados pessoais a qualquer momento, através do e-mail info@optica13.com.</li>
            </ul>

            {/* 3. POLÍTICA DE ENVIOS */}
            <h3 className="text-black font-bold mb-4 text-xl">3. Política de Envios e Entregas</h3>
            <p className="mb-4 text-sm">
              As encomendas são processadas e expedidas no prazo de 3 a 5 dias úteis após a confirmação do pagamento.
            </p>
            <ul className="list-disc pl-5 mb-8 text-sm space-y-2">
              <li><strong>Portugal Continental:</strong> Entregas via transportadora expresso, com prazo estimado de 3 a 5 dias úteis após expedição.</li>
              <li><strong>Ilhas (Açores e Madeira):</strong> Entregas via CTT Expresso, com prazo estimado de 3 a 5 dias úteis.</li>
              <li>Em caso de rutura de stock que atrase o envio, o cliente será imediatamente contactado para escolher entre aguardar a reposição ou o reembolso integral.</li>
            </ul>

            {/* 4. POLÍTICA DE DEVOLUÇÕES */}
            <h3 className="text-black font-bold mb-4 text-xl">4. Política de Devoluções</h3>
            <p className="mb-4 text-sm">
              De acordo com o Direito de Livre Resolução (Decreto-Lei n.º 24/2014), o consumidor dispõe de um prazo de <strong>14 dias seguidos</strong>, a contar da data de receção do produto, para efetuar a devolução da sua encomenda online, sem necessidade de indicar o motivo.
            </p>
            <ul className="list-disc pl-5 mb-4 text-sm space-y-2">
              <li>O artigo deve ser devolvido na sua embalagem original, sem sinais de uso, acompanhado de todos os acessórios originais (estojos, panos) e fatura.</li>
              <li>Os custos de envio da devolução ficam a cargo do cliente, salvo em caso de defeito de fabrico ou erro no envio por parte da Óptica 13.</li>
            </ul>
            <p className="text-sm">
              Para iniciar uma devolução, contacte a nossa equipa através do e-mail info@optica13.com. O reembolso será processado no prazo máximo de 14 dias após a verificação dos artigos devolvidos, utilizando o mesmo método de pagamento da compra original.
            </p>

          </div>
        </div>
      </div>
    </div>
  );

/* ── SEO: título, meta description, imagem OG e canonical por página ──
   SITE_URL é o domínio de produção — usado para construir URLs absolutos
   (canonical, og:url, og:image) exigidos pelo Open Graph e pelos crawlers.
   upsertHeadTag/setJsonLd escrevem diretamente no <head>, tal como já se
   fazia aqui para o <title>/meta description — sem bibliotecas novas. */
const SITE_URL = "https://optica13.shop";

function upsertHeadTag(selector, tagName, attrs) {
  let el = document.querySelector(selector);
  if (!el) {
    el = document.createElement(tagName);
    Object.entries(attrs).forEach(([k, v]) => {
      if (k !== "content" && k !== "href") el.setAttribute(k, v);
    });
    document.head.appendChild(el);
  }
  if (attrs.content !== undefined) el.setAttribute("content", attrs.content);
  if (attrs.href !== undefined) el.setAttribute("href", attrs.href);
  return el;
}

function setJsonLd(id, data) {
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement("script");
    el.type = "application/ld+json";
    el.id = id;
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify(data);
}

function removeJsonLd(id) {
  document.getElementById(id)?.remove();
}

/* ── Devolução e envio, para o JSON-LD "Offer" dos produtos ──────────────
   Política de devolução: mesmo texto já publicado em /terms ("Política de
   Devoluções", Decreto-Lei n.º 24/2014) — 14 dias, só para compras online
   (produtos sem graduação), custos de envio da devolução a cargo do
   cliente salvo defeito/erro da loja. Se o texto de /terms mudar, atualizar
   aqui também (não há ligação automática entre os dois). */
const MERCHANT_RETURN_POLICY = {
  "@type": "MerchantReturnPolicy",
  applicableCountry: "PT",
  returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
  merchantReturnDays: 14,
  returnMethod: "https://schema.org/ReturnByMail",
  returnFees: "https://schema.org/ReturnShippingFees",
};

/* ⚠️ VALOR FIXO — ATUALIZAR À MÃO sempre que o preço/prazo de envio mudar
   no Shopify. Lido manualmente numa simulação de checkout (não há ligação
   viva à API de Shipping Rates do Shopify); última verificação: dez/2026.
   Âmbito: só Portugal Continental. As Ilhas (Açores e Madeira) são
   servidas por uma transportadora diferente (ver /terms, "Política de
   Envios") e o preço para lá não foi confirmado — por isso ficam de fora
   deste schema, para não prometer um preço/prazo que não se aplica a todo
   o país. */
const SHIPPING_DETAILS = {
  "@type": "OfferShippingDetails",
  shippingRate: { "@type": "MonetaryAmount", value: "4.90", currency: "EUR" },
  shippingDestination: {
    "@type": "DefinedRegion",
    addressCountry: "PT",
    addressRegion: ["Norte", "Centro", "Área Metropolitana de Lisboa", "Alentejo", "Algarve"],
  },
  deliveryTime: {
    "@type": "ShippingDeliveryTime",
    transitTime: { "@type": "QuantitativeValue", minValue: 2, maxValue: 4, unitCode: "DAY" },
  },
};

// Título e descrição da homepage em cada língua (a PT está em PAGE_META.home).
const HOME_META_INTL = {
  en: {
    title: "Óptica 13 | Optician in Parede, Cascais",
    description: "Optician in Parede since 1986. Eye exam free with the purchase of new glasses, contact lenses, premium brands and image consulting.",
  },
  es: {
    title: "Óptica 13 | Óptica en Parede, Cascais",
    description: "Óptica en Parede desde 1986. Examen de la vista gratuito con la compra de sus gafas, lentes de contacto, marcas premium y asesoría de imagen.",
  },
  fr: {
    title: "Óptica 13 | Opticien à Parede, Cascais",
    description: "Opticien à Parede depuis 1986. Examen de vue gratuit pour l'achat de vos lunettes, lentilles de contact, marques premium et conseil en image.",
  },
  de: {
    title: "Óptica 13 | Optiker in Parede, Cascais",
    description: "Optiker in Parede seit 1986. Kostenloser Sehtest beim Kauf Ihrer Brille, Kontaktlinsen, Premium-Marken und Imageberatung.",
  },
};

const PAGE_META = {
  home: {
    title: "Óptica 13 | Especialistas na sua Visão",
    description: "Na Óptica 13 na Parede cuidamos da sua visão. Marque a sua consulta gratuita, descubra a nossa coleção premium e aproveite os nossos descontos exclusivos.",
    image: SITE_URL + "/fotos/front-cuidado.webp",
  },
  services: {
    title: "Serviços | Óptica 13",
    description: "Optometria, contactologia, certificados de condução e mais. Conheça os serviços especializados da Óptica 13 na Parede.",
    image: SITE_URL + "/fotos/serv-acompanhamento.webp",
  },
  vantagens: {
    title: "Vantagens e Benefícios | Óptica 13",
    description: "Seguros, pagamentos facilitados, ótica ao domicílio e outras vantagens exclusivas para os clientes da Óptica 13.",
    image: SITE_URL + "/fotos/vant-openday.webp",
  },
  mindthelook: {
    title: "Coleção MindTheLook | Óptica 13",
    description: "Descubra a coleção MindTheLook na Óptica 13. Armações e óculos de sol premium para homem e mulher, das melhores marcas.",
    image: SITE_URL + "/fotos/front-mindthelook.webp",
  },
  outlet: {
    title: "Outlet | Óptica 13",
    description: "Óculos premium com desconto na Óptica 13. Modelos de coleções anteriores com preços de saldo, por tempo limitado.",
    image: SITE_URL + "/fotos/front-outlet.webp",
  },
  saldos: {
    title: "Saldos | Óptica 13",
    description: "Liquidação de stock na Óptica 13: aros e óculos de sol de várias marcas com 50% de desconto, até esgotar. Disponíveis em loja.",
    image: SITE_URL + "/fotos/scroll-outlet.webp",
  },
  quiz: {
    title: "Quiz de Estilo | Óptica 13",
    description: "Não sabe quais os óculos que lhe ficam melhor? Faça o nosso quiz interativo e descubra o seu par perfeito em minutos.",
    image: SITE_URL + "/fotos/serv-acompanhamento.webp",
    // O URL canónico passa a ser /quiz-de-estilo — o /quiz continua a
    // funcionar (todos os botões internos já usam "quiz"), mas declara-se
    // a si próprio como versão alternativa do mesmo conteúdo.
    canonicalOverride: "quiz-de-estilo",
  },
  "quiz-de-estilo": {
    title: "Quiz de Estilo | Óptica 13",
    description: "Não sabe quais os óculos que lhe ficam melhor? Faça o nosso quiz interativo e descubra o seu par perfeito em minutos.",
    image: SITE_URL + "/fotos/serv-acompanhamento.webp",
  },
  "consultoria-de-imagem": {
    title: "Consultoria de Imagem e Visagismo | Óptica 13 MindTheLook",
    description: "Escolha os óculos certos para o seu rosto com a consultoria de imagem da Óptica 13, em parceria com o MindTheLook. Análise facial, coloração pessoal e curadoria de marcas.",
    image: SITE_URL + "/fotos/serv-acompanhamento.webp",
  },
  "exame-de-vista-gratuito": {
    title: "Exame de Vista Gratuito em Parede | Óptica 13",
    description: "Marque o seu exame de vista gratuito na Óptica 13, em Parede. Avaliação completa com os nossos especialistas, sem custo na compra dos seus óculos.",
    image: SITE_URL + "/fotos/scroll-exame.webp",
  },
  "seguros-e-acordos": {
    title: "Seguros de Saúde com Acordo Direto | Óptica 13 Parede",
    description: "Acordo direto com Multicare, Médis, AdvanceCare, Allianz, Tranquilidade, Victoria e Future Healthcare. Comparticipação na loja, na Parede.",
    image: SITE_URL + "/fotos/vant-seguranca.webp",
  },
  about: {
    title: "Sobre Nós | Óptica 13",
    description: "Conheça a Óptica 13, na vila da Parede desde 1986. A nossa história, missão e equipa dedicada à sua visão.",
    image: SITE_URL + "/fotos/sobre-1.webp",
  },
  contact: {
    title: "Contactos | Óptica 13",
    description: "Contacte a Óptica 13 na Parede. Telefone, morada, horário e formulário de contacto.",
    image: SITE_URL + "/fotos/logo-optica13.png",
  },
  terms: {
    title: "Termos e Privacidade | Óptica 13",
    description: "Termos e condições, política de privacidade, envios e devoluções da Óptica 13.",
    image: SITE_URL + "/fotos/logo-optica13.png",
  },
};

/* ══════════════════════════════════════════════════════════════
   MAIN APP COMPONENT
   ══════════════════════════════════════════════════════════════ */
export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/en/*" element={<MainLayout lng="en" />} />
        <Route path="/es/*" element={<MainLayout lng="es" />} />
        <Route path="/fr/*" element={<MainLayout lng="fr" />} />
        <Route path="/de/*" element={<MainLayout lng="de" />} />
        <Route path="/*" element={<MainLayout lng="pt" />} />
      </Routes>
    </Router>
  );
}

function MainLayout({ lng = "pt" }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, i18n } = useTranslation();

  // Prefixo de idioma no URL (PT na raiz; /en, /es, /fr, /de nas outras).
  const prefix = lng === "pt" ? "" : "/" + lng;
  const rel = (lng === "pt" ? location.pathname : location.pathname.slice(prefix.length)) || "/";
  const page = rel.replace(/^\/+/, "").replace(/\/+$/, "") || "home";

  // Sincroniza o idioma do i18n com o do URL.
  useEffect(() => { i18n.changeLanguage(lng); }, [lng, i18n]);

  const setPage = (newPage) => {
    navigate(newPage === "home" ? (prefix || "/") : prefix + "/" + newPage);
  };
  // Troca de idioma mantendo a página atual (e os filtros/query).
  const changeLang = (newLng) => {
    const np = newLng === "pt" ? "" : "/" + newLng;
    const rest = page === "home" ? "" : "/" + page;
    navigate((np + rest || "/") + (location.search || ""));
  };

  const [booking, setBooking] = useState(false);
  const [bookingService, setBookingService] = useState("Consulta Geral");
  const [cart, setCart] = useState(loadCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [exitIntent, setExitIntent] = useState(false);
  const exitShown = useRef(false);

  // Favoritos (guardados no navegador)
  const [favorites, setFavorites] = useState(loadFavorites);
  const [favoritesOpen, setFavoritesOpen] = useState(false);
  useEffect(() => {
    try { localStorage.setItem(FAV_KEY, JSON.stringify(favorites)); } catch (e) {}
  }, [favorites]);
  const toggleFavorite = (id) =>
    setFavorites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  // Pré-carrega o carrinho Shopify para o ícone do header funcionar sempre
  useEffect(() => { ensureShopify(); }, []);
  useEffect(() => { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) {} }, [cart]);

  // NOVO CÓDIGO AQUI: Faz o scroll para o topo quando a página muda (Atualizado para o Router)
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  // Atualiza o <title>, meta description, canonical e Open Graph por página,
  // para SEO e para as pré-visualizações ao partilhar o link (WhatsApp,
  // Instagram, etc.). Para subpáginas (ex.: /saldos/<slug>) usa a chave
  // base (saldos), mas o canonical/og:url usam sempre o URL completo real.
  useEffect(() => {
    const baseKey = page.split("/")[0];
    const intlHome = page === "home" ? HOME_META_INTL[lng] : undefined;
    const meta = { ...(PAGE_META[page] || PAGE_META[baseKey] || PAGE_META.home), ...intlHome };
    document.documentElement.lang = lng === "pt" ? "pt-PT" : lng;
    document.title = meta.title;
    const descTag = document.querySelector('meta[name="description"]');
    if (descTag) descTag.setAttribute("content", meta.description);

    const canonicalPath = meta.canonicalOverride
      ? prefix + "/" + meta.canonicalOverride
      : page === "home" ? prefix : prefix + rel;
    const canonicalUrl = SITE_URL + (canonicalPath || "/");

    upsertHeadTag('link[rel="canonical"]', "link", { rel: "canonical", href: canonicalUrl });
    upsertHeadTag('meta[property="og:title"]', "meta", { property: "og:title", content: meta.title });
    upsertHeadTag('meta[property="og:description"]', "meta", { property: "og:description", content: meta.description });
    upsertHeadTag('meta[property="og:image"]', "meta", { property: "og:image", content: meta.image || SITE_URL + "/fotos/logo-optica13.png" });
    upsertHeadTag('meta[property="og:type"]', "meta", { property: "og:type", content: "website" });
    upsertHeadTag('meta[property="og:url"]', "meta", { property: "og:url", content: canonicalUrl });

    // hreflang só nas homepages: são as únicas páginas com versão
    // pré-renderizada em todas as línguas. Todas listam o mesmo conjunto.
    document.querySelectorAll('link[rel="alternate"][hreflang]').forEach((el) => el.remove());
    if (page === "home") {
      [...SUPPORTED_LANGS, "x-default"].forEach((l) => {
        const path = l === "pt" || l === "x-default" ? "/" : "/" + l;
        upsertHeadTag(`link[hreflang="${l}"]`, "link", { rel: "alternate", hreflang: l, href: SITE_URL + path });
      });
    }

    // Só as homepages traduzidas têm tags twitter:*; ao navegar para outra
    // página retiram-se, para não ficarem com o texto da anterior.
    if (intlHome) {
      upsertHeadTag('meta[name="twitter:title"]', "meta", { name: "twitter:title", content: meta.title });
      upsertHeadTag('meta[name="twitter:description"]', "meta", { name: "twitter:description", content: meta.description });
    } else {
      document.querySelectorAll('meta[name^="twitter:"]').forEach((el) => el.remove());
    }

    // Sinal para o script de pré-renderização (scripts/prerender.mjs): só
    // depois disto é que o <head> e o conteúdo da rota atual estão prontos
    // para serem capturados como HTML estático.
    document.documentElement.setAttribute("data-prerender-ready", "true");
  }, [page, prefix, rel, lng]);

  // Deep-link dos Saldos: /saldos/<slug> abre o template de produto (modal)
  // correspondente. Permite partilhar o URL direto de cada artigo.
  useEffect(() => {
    const m = rel.match(/^\/?saldos\/(.+)$/);
    if (m) {
      const slug = decodeURIComponent(m[1]);
      const prod = SALDOS.find((p) => p.slug === slug);
      if (prod) setSelectedProduct(prod);
    }
  }, [location.pathname]);

  // Scroll-reveal: anima .fade-up/.fade-up-1..4 só quando entram no viewport,
  // em vez de na montagem (o que os fazia "gastar-se" fora de vista).
  // Um MutationObserver apanha elementos que aparecem depois (troca de página, modais).
  useEffect(() => {
    const REVEAL_SELECTOR = ".fade-up, .fade-up-1, .fade-up-2, .fade-up-3, .fade-up-4";
    const observed = new WeakSet();

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15, rootMargin: "0px 0px -10% 0px" }
    );

    const observeWithin = (root) => {
      root.querySelectorAll?.(REVEAL_SELECTOR).forEach((el) => {
        if (!observed.has(el)) {
          observed.add(el);
          io.observe(el);
        }
      });
    };

    observeWithin(document);

    const mo = new MutationObserver((mutations) => {
      mutations.forEach((m) => {
        m.addedNodes.forEach((node) => {
          if (node.nodeType !== 1) return;
          if (node.matches?.(REVEAL_SELECTOR) && !observed.has(node)) {
            observed.add(node);
            io.observe(node);
          }
          observeWithin(node);
        });
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, []);

 useEffect(() => {
    // 1. Gatilho de Saída (Para Computador)
    const h = (e) => {
      if (e.clientY <= 10 && !exitShown.current) {
        exitShown.current = true;
        setExitIntent(true);
      }
    };
    document.addEventListener("mouseout", h);

    // 2. Gatilho de Tempo - 12 Segundos (Para Telemóvel e Computador)
    const timer = setTimeout(() => {
      if (!exitShown.current) {
        exitShown.current = true;
        setExitIntent(true);
      }
    }, 12000);

    // 3. Limpeza de memória do React
    return () => {
      document.removeEventListener("mouseout", h);
      clearTimeout(timer);
    };
  }, []);

const openBook = (service = "Consulta Geral") => {
    setBookingService(service); // O site guarda o nome do serviço
    setBooking(true);
    setExitIntent(false);
  };
  const addToCart = (p) => {
    const ex = cart.find((x) => x.id === p.id);
    if (ex)
      setCart(cart.map((x) => (x.id === p.id ? { ...x, qty: x.qty + 1 } : x)));
    else setCart([...cart, { ...p, qty: 1 }]);
  };
  const removeFromCart = (id) => setCart(cart.filter((x) => x.id !== id));
  const updateQty = (id, q) => {
    if (q < 1) removeFromCart(id);
    else setCart(cart.map((x) => (x.id === id ? { ...x, qty: q } : x)));
  };

  return (
    <>
      <div
        className="min-h-screen"
        style={{ background: "var(--cream)", fontFamily: "Nord, Jost, sans-serif" }}
      >
       
        <Header page={page} setPage={setPage} openBook={openBook} lng={lng} changeLang={changeLang} favoritesCount={favorites.length} cartCount={cart.reduce((s, i) => s + i.qty, 0)} onOpenFavorites={() => setFavoritesOpen(true)} onOpenCart={() => setCartOpen(true)} />
        <div key={location.pathname} className="page-transition">
          <Routes>
            <Route index element={<HomePage setPage={setPage} openBook={openBook} setSelectedProduct={setSelectedProduct} />} />
            <Route path="services" element={<ServicesPage openBook={openBook} setPage={setPage} />} />
            <Route path="vantagens" element={<VantagensPage />} />
            <Route
              path="mindthelook"
              element={
                <CollectionPage
                  products={[...ALL_PRODUCTS].reverse()}
                  title={<>{t("collection.mtlTitlePre")} <em>MindTheLook</em></>}
                  eyebrow={t("collection.mtlEyebrow")}
                  showGenderFilter={true}
                  setSelectedProduct={setSelectedProduct}
                  favorites={favorites}
                  onToggleFavorite={toggleFavorite}
                />
              }
            />
            <Route
              path="outlet"
              element={
                <CollectionPage
                  products={PRODUCTS.outlet}
                  title={t("nav.outlet")}
                  eyebrow={t("nav.saldos")}
                  showDiscount={true}
                  showGenderFilter={true}
                  setSelectedProduct={setSelectedProduct}
                  favorites={favorites}
                  onToggleFavorite={toggleFavorite}
                />
              }
            />
            <Route path="saldos" element={<SaldosPage openBook={openBook} />} />
            <Route path="saldos/:slug" element={<SaldosPage openBook={openBook} />} />
            <Route path="men" element={<Navigate to={`${prefix}/mindthelook?genero=homem`} replace />} />
            <Route path="women" element={<Navigate to={`${prefix}/mindthelook?genero=mulher`} replace />} />
            <Route path="quiz" element={<QuizPage onSelectProduct={setSelectedProduct} />} />
            <Route path="quiz-de-estilo" element={<QuizPage onSelectProduct={setSelectedProduct} />} />
            <Route path="consultoria-de-imagem" element={<ConsultoriaImagemPage openBook={openBook} />} />
            <Route path="exame-de-vista-gratuito" element={<ExameVistaGratuitoPage openBook={openBook} />} />
            <Route path="seguros-e-acordos" element={<SegurosEAcordosPage openBook={openBook} />} />
            <Route path="about" element={<AboutPage setPage={setPage} />} />
            <Route path="contact" element={<ContactPage openBook={openBook} />} />
            <Route path="terms" element={<TermsPage />} />
          </Routes>
        </div>
        <BookingModal 
          isOpen={booking} 
          onClose={() => setBooking(false)} 
          service={bookingService}
          />
        {selectedProduct && (
          <ProductModal
            product={selectedProduct}
            onClose={() => {
              setSelectedProduct(null);
              if (rel.replace(/^\//, "").startsWith("saldos/")) navigate(prefix + "/saldos");
            }}
            onAdd={(p) => { addToCart(p); setSelectedProduct(null); setCartOpen(true); }}
            isFavorite={favorites.includes(selectedProduct.id)}
            onToggleFavorite={() => toggleFavorite(selectedProduct.id)}
            onBook={() => {
              const productName = selectedProduct.name;
              setSelectedProduct(null);
              openBook(`Reserva de "${productName}" na Loja`);
            }}
            onBookConsulta={() => {
              setSelectedProduct(null);
              openBook("Consulta de Optometria");
            }}
          />
        )}
        <FavoritesDrawer
          open={favoritesOpen}
          onClose={() => setFavoritesOpen(false)}
          favorites={favorites}
          onOpenProduct={(p) => setSelectedProduct(p)}
          onToggleFavorite={toggleFavorite}
        />
        <CartDrawer
          open={cartOpen}
          onClose={() => setCartOpen(false)}
          cart={cart}
          updateQty={updateQty}
          removeFromCart={removeFromCart}
        />
        {exitIntent && (
          <ExitPopup
            onBook={() => {
              setExitIntent(false);
              openBook();
            }}
            onClose={() => setExitIntent(false)}
          />
        )}

        <Footer setPage={setPage} />
        <WhatsAppBtn />
        <AssistantWidget setPage={setPage} openBook={openBook} />
        <CookieBanner />
        <Analytics />
      </div>
    </>
  );
}
