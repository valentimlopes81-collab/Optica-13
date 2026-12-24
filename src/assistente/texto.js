/* Comparação de texto por palavras inteiras, tolerante a acentos, plurais e
   um erro de escrita em palavras com 6 ou mais letras. */

export const normalizar = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/ß/g, "ss")
    .replace(/ª|º/g, "")
    .replace(/%/g, " por cento ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9€]+/g, " ")
    .trim();

export const palavras = (s) => normalizar(s).split(" ").filter(Boolean);

/** Forma singular aproximada. Só serve para comparar, nunca para mostrar. */
export function singular(p) {
  if (p.length < 4 || !p.endsWith("s")) return p;
  if (/(oes|aes)$/.test(p)) return p.slice(0, -3) + "ao";
  if (/ais$/.test(p)) return p.slice(0, -2) + "l";
  if (/ns$/.test(p)) return p.slice(0, -2) + "m";
  if (/(r|z)es$/.test(p)) return p.slice(0, -2);
  if (/ss$/.test(p)) return p;
  return p.slice(0, -1);
}

/** Verdadeiro se `a` e `b` diferem no máximo numa letra (ou em duas trocadas). */
export function umErro(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  let fa = a.length - 1;
  let fb = b.length - 1;
  while (fa >= i && fb >= i && a[fa] === b[fb]) { fa--; fb--; }
  const ra = fa - i + 1;
  const rb = fb - i + 1;
  if (ra <= 1 && rb <= 1) return true;
  return ra === 2 && rb === 2 && a[i] === b[i + 1] && a[i + 1] === b[i];
}

/** 0 = diferentes, 1 = iguais (ou plural), 0.8 = um erro de escrita. */
export function comparar(escrita, chave, conhecidas) {
  if (escrita === chave) return 1;
  if (chave.endsWith("*")) return escrita.startsWith(chave.slice(0, -1)) ? 1 : 0;
  const a = singular(escrita);
  const b = singular(chave);
  if (a === b) return 1;
  // Uma palavra que já conhecemos não é um erro de escrita de outra.
  if (a.length >= 6 && b.length >= 6 && !conhecidas?.has(a) && umErro(a, b)) return 0.8;
  return 0;
}

/**
 * Procura a expressão pela ordem, com até `folga` palavras pelo meio.
 * Devolve { posicoes, qualidade } ou null.
 */
export function encontrar(texto, expressao, folga = 1, conhecidas) {
  for (let inicio = 0; inicio < texto.length; inicio++) {
    let qualidade = comparar(texto[inicio], expressao[0], conhecidas);
    if (!qualidade) continue;
    const posicoes = [inicio];
    for (let e = 1; e < expressao.length; e++) {
      const de = posicoes[e - 1] + 1;
      let achou = false;
      for (let i = de; i <= de + folga && i < texto.length; i++) {
        const q = comparar(texto[i], expressao[e], conhecidas);
        if (q) {
          posicoes.push(i);
          qualidade = Math.min(qualidade, q);
          achou = true;
          break;
        }
      }
      if (!achou) break;
    }
    if (posicoes.length === expressao.length) return { posicoes, qualidade };
  }
  return null;
}
