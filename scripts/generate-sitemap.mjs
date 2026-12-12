// Gera build/sitemap.xml a partir da lista única de rotas (routes.mjs) —
// corre depois do "react-scripts build" (ver package.json). Nunca escrito
// à mão: para adicionar uma página ao sitemap basta acrescentá-la a
// scripts/routes.mjs.
import { writeFileSync } from "node:fs";
import path from "node:path";
import { SITE_URL, PT_ROUTES, INTL_HOME_ROUTES } from "./routes.mjs";

const today = new Date().toISOString().slice(0, 10);

const urls = [...PT_ROUTES, ...INTL_HOME_ROUTES]
  .map(
    ({ path: p, priority }) => `  <url>
    <loc>${SITE_URL}${p}</loc>
    <lastmod>${today}</lastmod>
    <priority>${priority}</priority>
  </url>`
  )
  .join("\n");

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;

const outPath = path.join(process.cwd(), "build", "sitemap.xml");
writeFileSync(outPath, xml, "utf8");
console.log(`[sitemap] escrito em ${outPath} (${PT_ROUTES.length + INTL_HOME_ROUTES.length} URLs)`);
