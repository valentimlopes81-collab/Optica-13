// Pré-renderização em build-time (SSG "manual"): depois do `react-scripts
// build`, abre cada rota num Chromium headless, espera o conteúdo real da
// página carregar, e grava o HTML já preenchido em build/<rota>/index.html.
// O Vercel serve esse ficheiro estático diretamente (e responde 404 se não
// houver ficheiro; as outras línguas usam o ficheiro português, ver vercel.json),
// por isso um crawler sem JavaScript passa a ver o conteúdo real na primeira
// resposta, sem depender de o browser correr a aplicação.
import puppeteer from "puppeteer-core";
import chromium from "@sparticuz/chromium";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { ALL_ROUTES } from "./routes.mjs";

// Página 404: um endereço que não existe, gravado em build/404.html (o Vercel
// serve-o, com o código 404, em tudo o que não tem ficheiro).
const ROTA_404 = "/404";
const ROTAS = [...ALL_ROUTES, { path: ROTA_404 }];

const BUILD_DIR = path.join(process.cwd(), "build");
const PORT = 4791;

const MIME = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".xml": "application/xml",
  ".txt": "text/plain",
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent(req.url.split("?")[0]);
      const filePath = path.join(BUILD_DIR, urlPath);
      fs.stat(filePath, (err, stats) => {
        if (!err && stats.isFile()) {
          res.writeHead(200, { "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream" });
          fs.createReadStream(filePath).pipe(res);
        } else {
          // Ainda não pré-renderizada: a aplicação abre na rota pedida.
          res.writeHead(200, { "Content-Type": "text/html" });
          fs.createReadStream(path.join(BUILD_DIR, "index.html")).pipe(res);
        }
      });
    });
    server.listen(PORT, () => resolve(server));
  });
}

async function main() {
  if (!fs.existsSync(path.join(BUILD_DIR, "index.html"))) {
    console.error("[prerender] build/index.html não encontrado — corre primeiro `react-scripts build`.");
    process.exit(1);
  }

  // Artigos dos Saldos (/saldos/<slug>): ficheiro base, preenchido no browser.
  // Sem ficheiro, o endereço dá 404.
  const base = fs.readFileSync(path.join(BUILD_DIR, "index.html"), "utf8");
  const slugs = [...fs.readFileSync("src/saldosData.js", "utf8").matchAll(/^ +slug: "([^"]+)"/gm)].map((m) => m[1]);

  const server = await startServer();
  // @sparticuz/chromium traz um Chromium compilado especificamente para
  // ambientes mínimos tipo Vercel/Lambda (sem as bibliotecas do sistema que
  // o Chrome normal precisa, como libnspr4/libnss3, que esses builds não
  // têm). Em desenvolvimento local, se houver um Chrome já instalado
  // (PUPPETEER_EXECUTABLE_PATH), usa-se esse em vez de descarregar outro.
  const launchOpts = process.env.PUPPETEER_EXECUTABLE_PATH
    ? {
        executablePath: process.env.PUPPETEER_EXECUTABLE_PATH,
        args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
        headless: true,
      }
    : {
        executablePath: await chromium.executablePath(),
        args: chromium.args,
        headless: chromium.headless,
      };
  const browser = await puppeteer.launch(launchOpts);

  let ok = 0;
  for (const { path: routePath } of ROTAS) {
    const page = await browser.newPage();
    // Sem temporizadores longos (popup dos 20%, carrossel) nem "rato a sair da
    // página" (popup): no Vercel disparavam antes da captura e ficavam no HTML.
    await page.evaluateOnNewDocument(() => {
      window.addEventListener("mouseout", (e) => e.stopImmediatePropagation(), true);
      for (const nome of ["setTimeout", "setInterval"]) {
        const original = window[nome];
        window[nome] = (f, ms, ...resto) => (ms >= 5000 ? 0 : original(f, ms, ...resto));
      }
    });
    try {
      // "domcontentloaded" chega — não se espera a rede ficar ociosa (há
      // imagens em hosts externos e analytics que nunca "acalmam" de todo).
      // A verdadeira condição de pronto é o atributo abaixo, posto pela app
      // já depois do React ter montado e preenchido o <head> da rota.
      await page.goto(`http://localhost:${PORT}${routePath}`, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForSelector('html[data-prerender-ready="true"]', { timeout: 15000 });
      // Antes de capturar, desfaz mutações puramente visuais feitas por
      // efeitos (ex.: a classe "in-view" da animação de scroll-reveal, que
      // o browser acrescenta assim que o elemento está visível). Não fazem
      // parte do conteúdo para SEO e, deixadas no HTML estático, divergem
      // da primeira renderização do React no cliente (aviso de hidratação
      // inofensivo, mas evitável).
      await page.evaluate(() => {
        document.querySelectorAll(".in-view").forEach((el) => el.classList.remove("in-view"));
      });
      if (await page.$(".modal-backdrop")) throw new Error("há uma janela aberta por cima da página");
      const html = await page.content();
      if (routePath === ROTA_404) {
        fs.writeFileSync(path.join(BUILD_DIR, "404.html"), html, "utf8");
        ok++;
        continue;
      }
      const outDir = routePath === "/" ? BUILD_DIR : path.join(BUILD_DIR, routePath);
      fs.mkdirSync(outDir, { recursive: true });
      fs.writeFileSync(path.join(outDir, "index.html"), html, "utf8");
      console.log(`[prerender] OK     ${routePath}`);
      ok++;
    } catch (err) {
      console.error(`[prerender] FALHOU ${routePath}: ${err.message}`);
    } finally {
      await page.close();
    }
  }

  for (const slug of slugs) {
    fs.mkdirSync(path.join(BUILD_DIR, "saldos", slug), { recursive: true });
    fs.writeFileSync(path.join(BUILD_DIR, "saldos", slug, "index.html"), base, "utf8");
  }
  console.log(`[prerender] ${slugs.length} artigos dos Saldos.`);

  await browser.close();
  server.close();

  console.log(`[prerender] ${ok}/${ROTAS.length} páginas pré-renderizadas.`);
  // Uma rota sem ficheiro passaria a dar 404 no site publicado.
  if (ok < ROTAS.length || !slugs.length) {
    console.error("[prerender] faltam páginas — a interromper o build.");
    process.exit(1);
  }
}

main();
