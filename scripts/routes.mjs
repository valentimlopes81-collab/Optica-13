// Lista única de rotas reais do site — usada tanto para gerar o
// sitemap.xml como para a pré-renderização (scripts/prerender.mjs).
// Manter esta lista atualizada sempre que se adiciona uma rota nova em
// src/App.tsx (<Route path="..." />) é o suficiente para que apareça
// automaticamente no sitemap e seja pré-renderizada no build seguinte.

export const SITE_URL = "https://optica13.shop";

// Rotas em português (raiz do site), por ordem de prioridade para o sitemap.
export const PT_ROUTES = [
  { path: "/", priority: "1.0" },
  { path: "/outlet", priority: "0.9" },
  { path: "/mindthelook", priority: "0.9" },
  { path: "/quiz-de-estilo", priority: "0.8" },
  { path: "/saldos", priority: "0.8" },
  { path: "/orcamento", priority: "0.8" },
  { path: "/services", priority: "0.7" },
  { path: "/consultoria-de-imagem", priority: "0.7" },
  { path: "/exame-de-vista-gratuito", priority: "0.7" },
  { path: "/ray-ban-meta", priority: "0.7" },
  { path: "/otica-multicare", priority: "0.7" },
  { path: "/lentes-de-contacto", priority: "0.7" },
  { path: "/exame-visao-carta-de-conducao", priority: "0.7" },
  { path: "/seguros-e-acordos", priority: "0.6" },
  { path: "/vantagens", priority: "0.6" },
  { path: "/contact", priority: "0.6" },
  { path: "/about", priority: "0.5" },
  { path: "/quiz", priority: "0.3" },
  { path: "/terms", priority: "0.3" },
];

// Páginas pré-renderizadas também nas outras línguas (as de META_INTL em
// src/App.tsx; prefixo de URL — ver src/i18n/README.md).
export const INTL_ROUTES = ["/en", "/es", "/fr", "/de"].flatMap((p) => [
  { path: p, priority: "0.5" },
  { path: p + "/orcamento", priority: "0.5" },
]);

// Todas as rotas a pré-renderizar no build (PT completo + as traduzidas). O sitemap usa só PT_ROUTES + INTL_ROUTES (mesma lista).
export const ALL_ROUTES = [...PT_ROUTES, ...INTL_ROUTES];
