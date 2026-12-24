/* Datas escritas pelo cliente e dias com horário especial (hora de Lisboa). */
import { DATAS_ESPECIAIS, FERIADOS, PALAVRAS } from "../data/assistente";
import { normalizar, palavras, encontrar } from "./texto";

export function horaDeLisboa(agora = new Date()) {
  const p = {};
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(agora).forEach((x) => { p[x.type] = x.value; });
  const data = `${p.year}-${p.month}-${p.day}`;
  return { data, hora: `${p.hour}:${p.minute}`, dia: new Date(`${data}T12:00:00Z`).getUTCDay() };
}

const somarDias = (data, n) => new Date(Date.parse(`${data}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const dataEspecial = (data) => DATAS_ESPECIAIS.find((d) => d.ativo && d.data === data);
export const eFeriado = (data) => FERIADOS.includes(data.slice(5));

/** "normal" | "manha" | "fechada". Uma data especial ganha ao feriado; as
    vésperas de Natal e de Ano Novo sem data especial são só de manhã. */
export const lojaNoDia = (data) =>
  dataEspecial(data)?.loja || (!eFeriado(data) ? "normal" : ["12-24", "12-31"].includes(data.slice(5)) ? "manha" : "fechada");

/** Fechos e horários reduzidos entre hoje e daqui a `dias`. */
export const avisosProximos = (agora, dias = 7) => {
  const hoje = horaDeLisboa(agora).data;
  const fim = somarDias(hoje, dias);
  return DATAS_ESPECIAIS.filter((d) => d.ativo && d.loja !== "normal" && d.data >= hoje && d.data <= fim).map((d) => d.data);
};

export const porExtenso = (data, lng) =>
  new Intl.DateTimeFormat(lng === "en" ? "en-GB" : lng, { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${data}T12:00:00Z`));

const existe = (data) => { const d = new Date(`${data}T12:00:00Z`); return !Number.isNaN(+d) && d.toISOString().slice(0, 10) === data; };
const dois = (n) => String(n).padStart(2, "0");

/** A mensagem só fala de datas e de abrir ou lá ir? ("e no dia 25?") */
export function soSobreDatas(mensagem, lng, deLigacao) {
  const linguas = [...new Set([lng, "pt"])];
  const conhecidas = new Set(linguas.flatMap((l) => [...Object.entries(PALAVRAS[l]).filter(([k]) => /^(hoje|amanha|abrir|epoca|\d\d-\d\d)$/.test(k)).flatMap(([, e]) => e.flatMap(palavras)), ...DATAS_ESPECIAIS.flatMap((d) => d.nomes?.[l] || []).flatMap(palavras), ...mesesDe(l), "dia", "dias"]));
  return palavras(mensagem).every((p) => /^\d/.test(p) || deLigacao.has(p) || conhecidas.has(p));
}

/** Próxima vez que este dia (e mês, se for dito) acontece, a contar de hoje. */
function proxima(dia, mes, hoje) {
  const [ano, mesAtual] = hoje.split("-").map(Number);
  for (let i = 0; i < 24; i++) {
    const m = ((mesAtual - 1 + i) % 12) + 1;
    const data = `${ano + Math.floor((mesAtual - 1 + i) / 12)}-${dois(m)}-${dois(dia)}`;
    if ((!mes || m === mes) && data >= hoje && existe(data)) return data;
  }
  return null;
}

const MESES = {};
const mesesDe = (lng) => (MESES[lng] ||= Array.from({ length: 12 }, (_, i) =>
  normalizar(new Intl.DateTimeFormat(lng, { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2026, i, 15))))));

const N = "(\\d{1,2})(?:st|nd|rd|th|er)?";
const E = "(?: (?:e|and|y|et|und|ou|or|o|oder) (?:o |the |el |le |den )?(?:dia )?)";
// O que vem antes de um dia sem mês: "no dia 24", "the 24th", "le 24", "am 24."
const ANTES = { pt: "dias?", es: "dias?", en: "(?:the|on)", fr: "le", de: "(?:am|den|dem)" };
const NAO_E_DIA = "(?! ?(?:€|h\\b|horas?|euros?|anos?|hours?|years?|percent|por|pour|prozent|uhr|minut|\\d))";

/**
 * Datas na mensagem: { datas: ["AAAA-MM-DD"], tipo }.
 * tipo: "nome" (Natal), "dia" (dia 24), "relativa" (hoje, amanhã), "epoca".
 */
export function detetarDatas(mensagem, lng, agora) {
  const hoje = horaDeLisboa(agora).data;
  const linguas = lng === "pt" ? ["pt"] : [lng, "pt"];
  let texto = palavras(mensagem);
  const tem = (chave) => linguas.some((l) => PALAVRAS[l][chave].some((e) => encontrar(texto, palavras(e), 1)));
  if (tem("epoca")) return { tipo: "epoca", datas: DATAS_ESPECIAIS.filter((d) => d.ativo && d.loja !== "normal" && d.data >= hoje).map((d) => d.data) };

  // As vésperas primeiro: "véspera de Natal" também tem a palavra Natal.
  const nomes = DATAS_ESPECIAIS.filter((d) => d.ativo && d.data >= hoje && linguas.some((l) => d.nomes?.[l]?.some((e) => encontrar(texto, palavras(e), 0)))).map((d) => d.data);
  for (const chave of ["12-24", "12-31", "12-25", "01-01"]) {
    for (const l of linguas) for (const e of PALAVRAS[l][chave]) {
      const m = encontrar(texto, palavras(e), 1);
      if (!m) continue;
      nomes.push(proxima(+chave.slice(3), +chave.slice(0, 2), hoje));
      texto = texto.filter((_, i) => !m.posicoes.includes(i));
    }
  }
  if (nomes.length) return { tipo: "nome", datas: [...new Set(nomes)].sort() };

  const s = normalizar(mensagem);
  const dias = [];
  const juntar = (d, m) => { const x = +d >= 1 && +d <= 31 ? proxima(+d, m, hoje) : null; if (x) dias.push(x); };
  for (const l of linguas) {
    mesesDe(l).forEach((nome, i) => {
      const mes = `(?:${nome}|${nome.slice(0, 3)})\\b`;
      let m = s.match(new RegExp(`\\b(?:(\\d{1,2})${E})?${N} (?:de |of |d )?${mes}`));
      if (!m) m = s.match(new RegExp(`\\b${mes} (?:the )?()${N}\\b`));
      if (m) { if (m[1]) juntar(m[1], i + 1); juntar(m[2], i + 1); }
    });
    if (dias.length) break;
  }
  const barra = !dias.length && String(mensagem).match(/\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](?:20)?\d{2})?\b/);
  if (barra && +barra[2] >= 1 && +barra[2] <= 12) juntar(barra[1], +barra[2]);
  if (!dias.length) {
    for (const l of linguas) {
      const m = s.match(new RegExp(`\\b${ANTES[l]} ${N}${E}${N}\\b${NAO_E_DIA}`)) || s.match(new RegExp(`\\b${ANTES[l]} ${N}\\b${NAO_E_DIA}`));
      if (m) { juntar(m[1]); if (m[2]) juntar(m[2]); break; }
    }
  }
  if (dias.length) return { tipo: "dia", datas: [...new Set(dias)].sort() };

  // "de la mañana" e "guten Morgen" não são amanhã.
  const amanha = linguas.some((l) => PALAVRAS[l].amanha.some((e) => {
    const m = encontrar(texto, palavras(e), 0);
    return m && !["la", "esta", "por", "de", "guten", "am"].includes(texto[m.posicoes[0] - 1]);
  }));
  if (tem("hoje")) return { tipo: "relativa", datas: [hoje] };
  if (amanha) return { tipo: "relativa", datas: [somarDias(hoje, 1)] };
  return null;
}
