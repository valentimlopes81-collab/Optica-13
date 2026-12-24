// Falha o build (e por isso o deploy) se sobrar algum texto provisório no que
// vai ser publicado: páginas pré-renderizadas, código, dados estruturados…
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const PROIBIDOS = ["A REVER", "[TO REVIEW]", "[REVISAR]", "[À REVOIR]", "[ZU PRÜFEN]"];
const ficheiros = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? ficheiros(path.join(dir, f.name)) : [path.join(dir, f.name)]));

const raiz = process.argv[2] || "build";
const textos = ficheiros(raiz).filter((f) => /\.(html|js|css|json|xml|txt|svg|md|map)$/.test(f));
const erros = textos.flatMap((f) => {
  const s = readFileSync(f, "utf8");
  return PROIBIDOS.filter((p) => s.includes(p)).map((p) => `${f}: "${p}"`);
});
if (!textos.length || erros.length) {
  console.error(`[verificar] FALHOU: ${erros.length ? "texto provisório no build" : "build vazio"}\n${erros.join("\n")}`);
  process.exit(1);
}
console.log(`[verificar] ${textos.length} ficheiros sem textos provisórios.`);
