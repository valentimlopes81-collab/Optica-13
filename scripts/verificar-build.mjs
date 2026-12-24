// Falha o build (e por isso o deploy) se sobrar algum texto provisório no que
// vai ser publicado: páginas pré-renderizadas, código, dados estruturados…
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PT_ROUTES } from "./routes.mjs";

const PROIBIDOS = ["A REVER", "[TO REVIEW]", "[REVISAR]", "[À REVOIR]", "[ZU PRÜFEN]", "i.postimg.cc", "myshopify.com/cdn", "images.unsplash.com", "fonts.googleapis.com"];
const ficheiros = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? ficheiros(path.join(dir, f.name)) : [path.join(dir, f.name)]));

const raiz = process.argv[2] || "build";
const textos = ficheiros(raiz).filter((f) => /\.(html|js|css|json|xml|txt|svg|md|map)$/.test(f));
// As páginas em português: um só H1, e título e descrição que não se repetem.
// (/quiz é a mesma página que /quiz-de-estilo, com canonical para ela.)
const vistos = new Map();
const errosSeo = raiz !== "build" ? [] : PT_ROUTES.filter((r) => r.path !== "/quiz").flatMap(({ path: p }) => {
  const html = readFileSync(path.join(raiz, p, "index.html"), "utf8");
  const h1 = html.match(/<h1[\s>]/g)?.length || 0;
  const repetidos = [html.match(/<title>([^<]*)/)?.[1], html.match(/name="description" content="([^"]*)/)?.[1]].filter((v) => {
    const igual = vistos.has(v);
    vistos.set(v, p);
    return igual || !v;
  });
  const preco = p === "/ray-ban-meta" && /€|euros|mensalidade/i.test(html.slice(html.indexOf('class="page-transition"'), html.lastIndexOf("<footer")));
  return [h1 !== 1 && `${p}: ${h1} H1`, repetidos.length && `${p}: título ou descrição repetidos`, preco && `${p}: fala de preço`].filter(Boolean);
});
const erros = textos.flatMap((f) => {
  const s = readFileSync(f, "utf8");
  return PROIBIDOS.filter((p) => s.includes(p)).map((p) => `${f}: "${p}"`);
}).concat(errosSeo, raiz !== "build" ? [] : textos.filter((f) => f.endsWith(".map")).map((f) => `${f}: código-fonte publicado`));
// Todas as imagens do site têm de existir no projeto (as dos Saldos só se usam
// quando existem, ver scripts/fotos-saldos.mjs).
if (raiz === "build") {
  const js = textos.filter((f) => f.endsWith(".js")).map((f) => readFileSync(f, "utf8")).join();
  const fotos = new Set(js.match(/\/fotos\/[\w/.-]+\.(webp|png|jpe?g|svg)/g));
  erros.push(...[...fotos].filter((f) => !f.startsWith("/fotos/saldos/") && !existsSync(path.join(raiz, f))).map((f) => `falta a imagem ${f}`));
  console.log(`[verificar] ${fotos.size} imagens encontradas.`);
}
if (!textos.length || erros.length) {
  console.error(`[verificar] FALHOU: ${erros.length ? "ver a lista" : "build vazio"}\n${erros.join("\n")}`);
  process.exit(1);
}
console.log(`[verificar] ${textos.length} ficheiros sem textos provisórios.`);
