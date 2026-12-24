// Gera build/sitemap.xml a partir da lista única de rotas (routes.mjs) —
// corre depois da pré-renderização (ver package.json). Nunca escrito
// à mão: para adicionar uma página ao sitemap basta acrescentá-la a
// scripts/routes.mjs.
//
// lastmod: scripts/lastmod.json guarda, por página, uma impressão digital do
// título, da descrição e do conteúdo (sem menu nem rodapé) e a data em que
// mudou. Só quando a impressão muda é que a data passa a ser a do dia. O
// build local atualiza esse ficheiro: incluí-lo no commit.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { SITE_URL, PT_ROUTES, INTL_ROUTES } from "./routes.mjs";

const today = new Date().toISOString().slice(0, 10);

const REGISTO = path.join(process.cwd(), "scripts", "lastmod.json");
const antes = existsSync(REGISTO) ? JSON.parse(readFileSync(REGISTO, "utf8")) : {};
const agora = {};

function lastmod(p) {
  const html = readFileSync(path.join(process.cwd(), "build", p, "index.html"), "utf8");
  const cabeca = [html.match(/<title>([^<]*)/)?.[1], html.match(/name="description" content="([^"]*)/)?.[1]].join("\n");
  const corpo = html.slice(html.indexOf('class="page-transition"'), html.lastIndexOf("<footer"));
  const texto = corpo.replace(/<(script|style)[\s\S]*?<\/\1>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const marca = createHash("sha256").update(cabeca + texto).digest("hex").slice(0, 16);
  const igual = antes[p]?.marca === marca;
  agora[p] = { marca, data: igual ? antes[p].data : today };
  return agora[p].data;
}

const urls = [...PT_ROUTES, ...INTL_ROUTES]
  .map(
    ({ path: p, priority }) => `  <url>
    <loc>${SITE_URL}${p}</loc>
    <lastmod>${lastmod(p)}</lastmod>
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
writeFileSync(REGISTO, JSON.stringify(agora, null, 2) + "\n");
const mudaram = Object.keys(agora).filter((p) => antes[p]?.marca !== agora[p].marca);
if (mudaram.length) console.log(`[sitemap] páginas alteradas: ${mudaram.join(", ")}`);
console.log(`[sitemap] escrito em ${outPath} (${PT_ROUTES.length + INTL_ROUTES.length} URLs)`);
