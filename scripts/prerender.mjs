// Pré-renderização em build-time (SSG "manual"): depois do `react-scripts
// build`, abre cada rota num Chromium headless, espera o conteúdo real da
// página carregar, e grava o HTML já preenchido em build/<rota>/index.html.
// O Vercel serve esse ficheiro estático diretamente (o rewrite para
// /index.html em vercel.json só entra se não houver ficheiro correspondente),
// por isso um crawler sem JavaScript passa a ver o conteúdo real na primeira
// resposta, sem depender de o browser correr a aplicação.
import puppeteer from "puppeteer-core";
import chromium from "@sparticuz/chromium";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { ALL_ROUTES } from "./routes.mjs";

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
          // Espelha o rewrite "/(.*) -> /index.html" do vercel.json.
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
  for (const { path: routePath } of ALL_ROUTES) {
    const page = await browser.newPage();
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
      const html = await page.content();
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

  await browser.close();
  server.close();

  console.log(`[prerender] ${ok}/${ALL_ROUTES.length} rotas pré-renderizadas.`);
  if (ok === 0) {
    console.error("[prerender] nenhuma rota foi pré-renderizada — a interromper o build para não publicar um site sem SEO.");
    process.exit(1);
  }
}

main();
