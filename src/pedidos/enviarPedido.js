/* ── PEDIDOS DO SITE → EMAIL DA LOJA ────────────────────────────
   Único sítio que envia pedidos. O EmailJS manda o aviso para a loja: o
   destinatário está fixo no painel do EmailJS, nunca vem do browser. A
   confirmação ao cliente é a resposta automática desse modelo; o site
   nunca a chama.

   "service" aparece no email do cliente: só leva textos fixos e curtos (ver
   SERVICO e SERVICOS). O que o cliente escreve vai sempre em "detalhes".

   Plano gratuito: 200 envios por mês, e cada pedido gasta 2 (aviso +
   confirmação). Acima disso o EmailJS deixa de entregar. */
import { LOJA } from "../data/loja";

export const EMAILJS = {
  servico: "service_jd2hmsh",
  modeloLoja: "template_5wkk8d9", // "Aviso para a loja"
  chave: "r1iXXbQSD6eraiqvx",
};

export const TIPOS = {
  marcacao: "Pedido de marcação",
  reserva: "Reserva de modelo",
  visita: "Pedido de visita",
  mensagem: "Mensagem",
  orcamento: "Pedido de orçamento",
};

/** Texto fixo de "service"; as marcações usam o nome do serviço escolhido. */
export const SERVICO = {
  [TIPOS.reserva]: "Reserva de modelo para ver na loja",
  [TIPOS.visita]: "Visita Ray-Ban Meta",
  [TIPOS.mensagem]: "Mensagem de contacto",
  [TIPOS.orcamento]: "Pedido de orçamento",
};

const CAMPOS = ["tipo", "name", "phone", "email", "preferencia", "service", "date", "time", "detalhes"];
const ROTULOS = { tipo: "Tipo", name: "Nome", phone: "Telefone", email: "Email", preferencia: "Prefere resposta por", service: "Serviço", date: "Data pedida", time: "Hora pedida" };
const LIMITE = 4000; // o plano gratuito aceita até 50 KB por pedido
const ESPERA = 20000;
const REPETIDO = 10 * 60 * 1000;

/* ── Validação ─────────────────────────────────────────────────── */
export const emailValido = (s) => /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/.test(String(s).trim());

/** 9 algarismos portugueses, ou número estrangeiro com indicativo (+ ou 00). */
export function telefoneValido(s) {
  const n = String(s).trim().replace(/[\s().-]/g, "").replace(/^00/, "+").replace(/^(\+)?351(?=\d{9}$)/, "");
  return /^[29]\d{8}$/.test(n) || /^\+(?!351)[1-9]\d{7,14}$/.test(n);
}

/* ── Referência ────────────────────────────────────────────────── */
// Sem 0/O, 1/I/L, para se poder ditar ao telefone.
const LETRAS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export function novaReferencia() {
  const n = window.crypto?.getRandomValues ? [...window.crypto.getRandomValues(new Uint32Array(4))] : Array.from({ length: 4 }, () => Math.floor(Math.random() * 1e9));
  return "O13-" + n.map((x) => LETRAS[x % LETRAS.length]).join("");
}

/* ── Envio ─────────────────────────────────────────────────────── */
const limpar = (campos) => Object.fromEntries(CAMPOS.map((c) => [c, String(campos[c] ?? "").trim().slice(0, LIMITE)]));

/* Fora do site publicado o envio é simulado, para não saírem emails de teste.
   Na pré-visualização, abrir o site com ?enviar envia mesmo, e com ?falhar
   mostra o erro (valem até recarregar a página). */
const OPCOES = window.location.search;
export const simulado = () => !/(^|\.)optica13\.(shop|com)$/.test(window.location.hostname) && !/[?&]enviar\b/.test(OPCOES);

const enviados = new Map(); // conteúdo → { referencia, quando }

/** Envia o pedido à loja e devolve a referência. Dá erro se não seguir. */
export async function enviarPedido(campos, { referencia = novaReferencia(), armadilha = "" } = {}) {
  if (armadilha) return referencia; // robô: finge que correu bem
  const dados = limpar(campos);
  const conteudo = JSON.stringify(dados);
  const antes = enviados.get(conteudo);
  if (antes && Date.now() - antes.quando < REPETIDO) return antes.referencia;

  if (simulado()) {
    await new Promise((r) => setTimeout(r, 600));
    if (/[?&]falhar\b/.test(OPCOES)) throw new Error("Falha simulada");
  } else {
    const controlo = new AbortController();
    const relogio = setTimeout(() => controlo.abort(), ESPERA);
    try {
      const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controlo.signal,
        body: JSON.stringify({
          service_id: EMAILJS.servico,
          template_id: EMAILJS.modeloLoja,
          user_id: EMAILJS.chave,
          template_params: { ...Object.fromEntries(Object.entries(dados).map(([k, v]) => [k, v || (k === "detalhes" ? "" : "—")])), referencia },
        }),
      });
      if (!res.ok) throw new Error(`EmailJS respondeu ${res.status}`);
    } finally {
      clearTimeout(relogio);
    }
  }
  enviados.set(conteudo, { referencia, quando: Date.now() });
  return referencia;
}

/* ── WhatsApp ──────────────────────────────────────────────────── */
export const whatsAppLoja = (texto) => `https://wa.me/${LOJA.whatsappLink}?text=${encodeURIComponent(texto)}`;

/** Resumo para a loja quando o envio falha. Sempre em português. */
export function resumoPedido(campos, referencia) {
  const d = limpar(campos);
  const linhas = Object.entries(ROTULOS).filter(([k]) => d[k]).map(([k, r]) => `${r}: ${d[k]}`);
  return ["Olá! Tentei enviar este pedido no site e não consegui.", "", ...linhas, ...(d.detalhes ? ["", d.detalhes.slice(0, 1200)] : []), "", `Referência: ${referencia}`].join("\n");
}

/** Linhas "Rótulo: valor", sem as vazias. */
export const linhas = (pares) => pares.filter(([, v]) => v !== undefined && v !== null && v !== "").map(([r, v]) => `${r}: ${v}`).join("\n");

/** "Marca Modelo", sem repetir a marca quando já faz parte do nome. */
export const nomeCompleto = (p) => (p.name.toLowerCase().startsWith(p.brand.toLowerCase()) ? p.name : `${p.brand} ${p.name}`);

/** Dados de um modelo do site, para a loja o encontrar. */
export const referenciaDoModelo = (p) => p.codigo || p.shopifyId || `site ${p.id}`;
export const dadosDoModelo = (p) => [["Marca", p.brand], ["Modelo", p.name], ["Referência do modelo", referenciaDoModelo(p)], ["Preço no site", `${p.price} €`]];
