/* Regras sobre os dados dos produtos, usadas na ficha, nos favoritos e no chat. */
import FOTOS_SALDOS from "./fotosSaldos.json"; // feito no build: scripts/fotos-saldos.mjs

/** Os artigos dos Saldos só têm fotografia se o ficheiro existir. */
export const temFoto = (p) => (p.isSaldo ? FOTOS_SALDOS.includes(p.codigo) : !!p.image);

/** "54-17" a partir de um nome como "ADIDAS OR5016 002 54/17". Só quando a
    medida está isolada e é plausível; na dúvida, null. */
export function medidaDe(p) {
  const achadas = [...String(p.name).matchAll(/(?:^|\s)(\d{2})\/(\d{2})(?=\s|$)/g)];
  if (achadas.length !== 1) return null;
  const [, lente, ponte] = achadas[0];
  return +lente >= 38 && +lente <= 65 && +ponte >= 12 && +ponte <= 25 ? `${lente}-${ponte}` : null;
}
