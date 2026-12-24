/* Sugestão de modelos reais, a partir dos dados que o site já tem.
   Nada aqui inventa modelos, preços ou stock. */
import { normalizar, palavras, encontrar } from "./texto";
import { temFoto } from "../data/produtos";
import { MARCAS_ALTERNATIVAS, MARCAS_IGNORADAS } from "../data/assistente";

export const ORCAMENTOS = {
  ate75: [0, 75],
  de75a150: [75, 150],
  mais150: [150, Infinity],
  tanto: null,
};
export const FORMATOS = ["round", "oval", "square", "heart"];

/** "sol", "armacao" ou os dois (modelos 2 em 1 com lente de sol). */
export function tiposDe(p) {
  if (p.isSaldo) return p.category === "Óculos de Sol" ? ["sol"] : ["armacao"];
  if (p.badge === "Outlet") return ["sol"];
  if (/2-in-1/i.test(p.name)) return ["sol", "armacao"];
  if (/lentes/i.test(`${p.color} ${p.material}`)) return ["sol"];
  return ["armacao"];
}

const marcaDe = (p) => {
  const m = normalizar(p.brand);
  return /mindthelook|vera velosa/.test(m) ? "mindthelook" : m;
};

export const vendaveis = (catalogo) => catalogo.filter((p) => Number(p.price) > 0);

/** Marca escrita pelo cliente, se existir no catálogo. */
export function detetarMarca(mensagem, catalogo) {
  const texto = palavras(mensagem);
  const candidatas = new Map();
  for (const p of vendaveis(catalogo)) {
    const m = marcaDe(p);
    if (!MARCAS_IGNORADAS.includes(m)) candidatas.set(m, m);
  }
  const existentes = [...candidatas.keys()];
  for (const [outra, marca] of Object.entries(MARCAS_ALTERNATIVAS)) {
    if (existentes.some((m) => m === marca || m.startsWith(marca + " "))) candidatas.set(normalizar(outra), marca);
  }
  // As marcas com mais palavras primeiro: "Tom Ford" antes de "Ford".
  const ordem = [...candidatas].sort((a, b) => b[0].split(" ").length - a[0].split(" ").length);
  for (const [escrita, marca] of ordem) {
    if (encontrar(texto, escrita.split(" "), 0)) return marca;
  }
  return null;
}

export const nomeDaMarca = (marca, catalogo) =>
  marca === "mindthelook" ? "MindTheLook" : (catalogo.find((p) => marcaDe(p) === marca) || {}).brand || marca;

/** Modelo da coleção referido pelo nome completo (ex.: "Ruby Fusion"). */
export function detetarModelo(mensagem, catalogo) {
  const texto = palavras(mensagem);
  return (
    vendaveis(catalogo).find((p) => {
      const nome = palavras(p.name.replace(/\(.*?\)/g, ""));
      return !p.isSaldo && nome.length > 1 && encontrar(texto, nome, 0);
    }) || null
  );
}

const NUM = "(\\d{2,4})(?:[.,]\\d{1,2})?";
const MOEDA = "\\s*(?:€|eur\\b|euros?\\b)";

/** Limites de preço escritos em qualquer das cinco línguas, ou null. */
export function detetarOrcamento(mensagem) {
  const s = String(mensagem).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/€\s*(\d+)/g, "$1 €");
  const acha = (re) => s.match(new RegExp(re));
  let m = acha(`(?:entre|between|zwischen|de|from|von)\\s+${NUM}(?:${MOEDA})?\\s*(?:e|a|y|et|and|to|und|bis|-)\\s*${NUM}`);
  if (m) return [Math.min(+m[1], +m[2]), Math.max(+m[1], +m[2])];
  m = acha(`(?:mais de|acima de|a partir de|more than|over|above|mas de|a partir de|plus de|a partir de|mehr als|uber|ab)\\s+${NUM}`);
  if (m) return [+m[1], Infinity];
  m = acha(`(?:ate(?: aos?)?|menos de|abaixo de|maximo(?: de)?|no maximo|up to|under|below|less than|max(?:imum)?|hasta|por debajo de|jusqu'?a|moins de|bis(?: zu)?|unter|weniger als|hochstens)\\s+${NUM}`);
  if (m) return [0, +m[1]];
  m = acha(`${NUM}${MOEDA}`);
  return m ? [0, +m[1]] : null;
}

/** Critérios que cada produto não cumpre. Os saldos não têm género nem
    formato nos dados: nesses, não se afirma que cumprem nem que falham. */
export function diferencas(p, c) {
  const d = [];
  if (c.tipo && !tiposDe(p).includes(c.tipo)) d.push("tipo");
  if (c.marca && !(marcaDe(p) === c.marca || marcaDe(p).startsWith(c.marca + " "))) d.push("marca");
  if (c.orcamento && (p.price < c.orcamento[0] || p.price > c.orcamento[1])) d.push("orcamento");
  if (!p.isSaldo) {
    if (c.genero && p.gender !== "Unisexo" && p.gender !== (c.genero === "homem" ? "Masculino" : "Feminino")) d.push("genero");
    if (c.formato && !(p.faceShape || []).includes(c.formato)) d.push("formato");
  }
  return d;
}

const PESO = { marca: 8, tipo: 6, genero: 4, orcamento: 2, formato: 1 };

/**
 * Até `max` modelos. { exatos: true, produtos } quando cumprem tudo; senão os
 * mais próximos, com { exatos: false, produtos, faltas } a dizer o que muda.
 *
 * Os modelos com fotografia vêm primeiro. Os artigos dos Saldos só entram se o
 * cliente pedir saldos ou uma marca, ou se mais nada servir (soSaldos: true).
 */
export function sugerirModelos(catalogo, criterios, max = 3) {
  const c = { ...criterios };
  if (c.tipo === "tanto") delete c.tipo;
  if (!c.genero || c.genero === "tanto") delete c.genero;
  if (!c.formato || c.formato === "naosei") delete c.formato;
  const longe = (p) => (!c.orcamento ? 0 : p.price < c.orcamento[0] ? c.orcamento[0] - p.price : p.price > c.orcamento[1] ? p.price - c.orcamento[1] : 0);
  const comSaldos = c.saldos || c.marca;
  const lista = vendaveis(catalogo).filter((p) => !c.saldos || p.isSaldo).map((p, i) => {
    const faltas = diferencas(p, c);
    return { p, i, faltas, custo: faltas.reduce((t, f) => t + PESO[f], 0), semDados: p.isSaldo && (c.genero || c.formato) ? 1 : 0 };
  });
  // Primeiro os modelos desse género, depois os unissexo.
  const unissexo = (x) => Number(!!c.genero && x.p.gender === "Unisexo");
  const semFoto = (x) => Number(!temFoto(x.p));
  const todos = lista.filter((x) => !x.faltas.length).sort((a, b) => semFoto(a) - semFoto(b) || a.semDados - b.semDados || unissexo(a) - unissexo(b) || Number(!!a.p.isSaldo) - Number(!!b.p.isSaldo) || a.i - b.i);
  const fora = todos.filter((x) => !x.p.isSaldo);
  const exatos = comSaldos || !fora.length ? todos : fora;
  if (exatos.length) return { exatos: true, soSaldos: !comSaldos && !fora.length, produtos: exatos.slice(0, max).map((x) => x.p), faltas: [], semDados: exatos.slice(0, max).some((x) => x.semDados) };
  const perto = lista.filter((x) => comSaldos || !x.p.isSaldo).sort((a, b) => a.custo - b.custo || semFoto(a) - semFoto(b) || longe(a.p) - longe(b.p) || a.i - b.i);
  const minimo = perto.length ? perto[0].custo : 0;
  const escolhidos = perto.filter((x) => x.custo === minimo).slice(0, max);
  return {
    exatos: false,
    produtos: escolhidos.map((x) => x.p),
    faltas: [...new Set(escolhidos.flatMap((x) => x.faltas))],
    semDados: escolhidos.some((x) => x.semDados),
  };
}
