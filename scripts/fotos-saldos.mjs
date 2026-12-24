// Lista as fotografias dos Saldos que existem em public/fotos/saldos/, para o
// site só mostrar imagem nos artigos que a têm. Corre antes do build.
import { readdirSync, writeFileSync } from "node:fs";

const codigos = readdirSync("public/fotos/saldos").filter((f) => f.endsWith(".jpg")).map((f) => f.slice(0, -4)).sort();
writeFileSync("src/data/fotosSaldos.json", JSON.stringify(codigos) + "\n");
console.log(`[fotos] ${codigos.length} artigos dos Saldos com fotografia.`);
