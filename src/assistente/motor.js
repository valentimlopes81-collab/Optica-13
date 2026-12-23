/* ════════════════════════════════════════════════════════════════
   MOTOR DE RESPOSTAS DA VERA E DO RODRIGO
   ----------------------------------------------------------------
   Regras e pontuação, sem IA e sem rede. Só funções puras: recebem a
   mensagem, o estado da conversa e o contexto, e devolvem as mensagens a
   mostrar e o novo estado. Quem abre páginas ou a marcação é sempre o
   chat, e só quando o cliente carrega num botão.

   contexto = {
     lng,           "pt" | "en" | "es" | "fr" | "de"
     textos,        { [lng]: assistant.* de src/i18n/locales/<lng>.json }
     catalogo,      lista de produtos do site
     agora,         Date (opcional, para testes)
   }
   ════════════════════════════════════════════════════════════════ */
import { TEMAS, INICIO, MARCAS_FORA, SERVICOS, SERVICOS_A_PERGUNTAR } from "../data/assistente";
import { LOJA, SEGUROS } from "../data/loja";
import { detetarAlarme } from "./alarmes";
import { normalizar, palavras, singular, encontrar } from "./texto";
import { ORCAMENTOS, FORMATOS, detetarMarca, detetarModelo, detetarOrcamento, nomeDaMarca, sugerirModelos } from "./catalogo";

export const ESTADO_INICIAL = {
  agente: null,
  falhas: 0, // vezes seguidas sem perceber
  fluxo: null, // { passo, criterios }
  assunto: null, // id do tema, para o resumo do WhatsApp
  escolhas: {}, // só o que foi escolhido em botões
  modelo: null,
  alarme: false,
};

/* ── Textos ──────────────────────────────────────────────────────── */
export const preencher = (s, v = {}) => String(s).replace(/{{\s*(\w+)\s*}}/g, (_, k) => (v[k] ?? ""));

const ler = (obj, chave) => chave.split(".").reduce((o, k) => (o == null ? o : o[k]), obj);
export function ui(ctx, chave, vars, lng = ctx.lng) {
  const s = ler(ctx.textos[lng], chave) ?? ler(ctx.textos.pt, chave) ?? chave;
  return preencher(s, vars);
}

const lista = (nomes, ctx) =>
  nomes.length < 2 ? nomes.join("") : `${nomes.slice(0, -1).join(", ")} ${ui(ctx, "e")} ${nomes[nomes.length - 1]}`;

const dadosLoja = (ctx) => ({
  telefone: LOJA.telefone,
  whatsapp: LOJA.whatsapp,
  morada: `${LOJA.morada}, ${LOJA.codigoPostal}`,
  email: LOJA.email,
  diretos: lista(SEGUROS.diretos.map((s) => s.nome), ctx),
  outros: lista(SEGUROS.outros, ctx),
  desconto: lista(SEGUROS.desconto, ctx),
});

/* ── Hora de Lisboa ──────────────────────────────────────────────── */
export function horaDeLisboa(agora = new Date()) {
  const p = {};
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(agora).forEach((x) => { p[x.type] = x.value; });
  const data = `${p.year}-${p.month}-${p.day}`;
  return { data, hora: `${p.hour}:${p.minute}`, dia: new Date(`${data}T12:00:00Z`).getUTCDay() };
}

export function lojaAberta(agora) {
  const { hora, dia } = horaDeLisboa(agora);
  return LOJA.horas[dia].some(([de, ate]) => hora >= de && hora < ate);
}

/* ── Temas ───────────────────────────────────────────────────────── */
export function temaAtivo(tema, agora) {
  if (!tema.ativo) return false;
  const { data } = horaDeLisboa(agora);
  return (!tema.inicio || data >= tema.inicio) && (!tema.fim || data <= tema.fim);
}

/** Tema na língua pedida; null se não existir, estiver desligado ou por traduzir. */
export function lerTema(id, ctx) {
  const tema = TEMAS.find((x) => x.id === id);
  if (!tema || !temaAtivo(tema, ctx.agora)) return null;
  if (ctx.lng === "pt") return tema;
  const tr = ler(ctx.textos[ctx.lng], `temas.${id}`);
  // Quem lê o site noutra língua também pode escrever em português.
  return tr ? { ...tema, ...tr, palavras: [...(tr.palavras || []), ...tema.palavras] } : null;
}
const temasAtivos = (ctx) => TEMAS.map((x) => lerTema(x.id, ctx)).filter(Boolean);

/* ── Pontuação ───────────────────────────────────────────────────── */
// Palavras de ligação: contam pouco, para não darem peso a uma frase.
const LIGACAO = new Set(palavras(
  "a o as os um uma uns umas de do da dos das em no na nos nas e ou que se com por para ao aos me lhe meu minha meus minhas seu sua " +
  "the an of in on at to for and or is are my your i it you do does can with " +
  "el la los las un una unos unas del y en con por para mi su al es " +
  "le les une des du et ou au aux mon ma mes je vous est sont pour avec " +
  "der die das den dem ein eine einen und oder ist sind mein meine ich sie fur mit zu im am"
));
const peso = (p) => (LIGACAO.has(p) ? 0.15 : 1);

let cache = { chave: null };
function indice(ctx) {
  const temas = temasAtivos(ctx);
  const chave = ctx.lng + "|" + temas.map((x) => x.id).join();
  if (cache.chave === chave) return cache;
  const conhecidas = new Set();
  const usos = new Map();
  const entradas = temas.map((tema) => {
    const vistas = new Set();
    const expressoes = [];
    for (const texto of tema.palavras) {
      // "preço de uma consulta" também tem de encontrar "preço da consulta":
      // com 2 ou mais palavras com peso, as de ligação não são exigidas.
      const todas = palavras(texto);
      const comPeso = todas.filter((p) => !LIGACAO.has(p));
      const e = comPeso.length >= 2 ? comPeso : todas;
      const id = e.map(singular).join(" ");
      if (!e.length || vistas.has(id)) continue;
      vistas.add(id);
      e.forEach((p) => conhecidas.add(singular(p)));
      usos.set(id, (usos.get(id) || 0) + 1);
      expressoes.push({ e, id });
    }
    return { tema, expressoes };
  });
  cache = { chave, conhecidas, usos, entradas };
  return cache;
}

/** Temas que correspondem à mensagem, do melhor para o pior: [{ id, pontos }]. */
export function pontuar(mensagem, ctx) {
  const texto = palavras(mensagem);
  const { entradas, conhecidas, usos } = indice(ctx);
  return entradas
    .map(({ tema, expressoes }) => {
      const achados = expressoes
        .map(({ e, id }) => {
          const m = encontrar(texto, e, e.length > 1 ? 3 : 0, conhecidas);
          if (!m) return null;
          const soma = e.reduce((t, p) => t + peso(p), 0);
          // Frases valem mais do que palavras soltas; o que é partilhado por
          // vários temas vale menos.
          return { posicoes: m.posicoes, pontos: (Math.pow(soma, 1.7) * m.qualidade) / Math.sqrt(usos.get(id)) };
        })
        .filter(Boolean)
        .sort((a, b) => b.pontos - a.pontos);
      if (!achados.length) return null;
      const usadas = new Set(achados[0].posicoes);
      let pontos = achados[0].pontos;
      for (const a of achados.slice(1)) {
        if (a.posicoes.some((i) => usadas.has(i))) continue;
        a.posicoes.forEach((i) => usadas.add(i));
        pontos += a.pontos * 0.4;
      }
      return { id: tema.id, pontos };
    })
    .filter((x) => x && x.pontos >= 0.6)
    .sort((a, b) => b.pontos - a.pontos);
}

/** Os 3 temas mais parecidos com o que foi escrito, para quando não percebe. */
export function temasProximos(mensagem, agente, ctx) {
  const pares = (p) => { const s = new Set(); for (let i = 0; i < p.length - 1; i++) s.add(p.slice(i, i + 2)); return s; };
  const escritas = palavras(mensagem).filter((p) => p.length > 3).map((p) => pares(singular(p)));
  const semelhanca = (a, b) => (2 * [...a].filter((x) => b.has(x)).length) / (a.size + b.size || 1);
  const iniciais = [...INICIO[agente], ...INICIO[agente === "vera" ? "rodrigo" : "vera"]].map((b) => (b.startsWith("tema:") ? b.slice(5) : b === "marcar" ? "marcacao" : b));
  const nota = (id) => (iniciais.includes(id) ? 0.3 - iniciais.indexOf(id) * 0.01 : 0);
  return indice(ctx).entradas
    .filter(({ tema }) => !tema.soSePerguntarem)
    .map(({ tema, expressoes }) => {
      let melhor = 0;
      for (const { e } of expressoes) for (const p of e) if (p.length > 3) {
        const alvo = pares(singular(p));
        for (const escrita of escritas) melhor = Math.max(melhor, semelhanca(escrita, alvo));
      }
      return { id: tema.id, nota: Math.max(melhor >= 0.55 ? melhor : 0, nota(tema.id)) };
    })
    .sort((a, b) => b.nota - a.nota)
    .slice(0, 3)
    .map((x) => x.id);
}

/* ── Seguros pelo nome ───────────────────────────────────────────── */
export function detetarSeguro(mensagem) {
  const texto = palavras(mensagem);
  const tem = (nome) => encontrar(texto, palavras(nome), 0);
  const curto = (nome) => nome.replace(/ Seguros$/, "");
  const procurar = (nomes) => nomes.find((n) => {
    const m = tem(n) || tem(curto(n));
    // Victoria Beckham é uma marca de óculos, não a seguradora.
    return m && !(n === "Victoria" && texto[m.posicoes[0] + 1] === "beckham");
  });
  for (const [tipo, nomes] of [["direto", SEGUROS.diretos.map((s) => s.nome)], ["desconto", SEGUROS.desconto], ["outro", SEGUROS.outros]]) {
    const nome = procurar(nomes);
    if (nome) return { tipo, nome };
  }
  const forado = ["Fidelidade", "Generali", "Ocidental", "Zurich", "Liberty", "MGEN", "Mapfre", "Bupa", "Cigna", "AXA", "Real Vida", "Una Seguros"].find(tem);
  return forado ? { tipo: "desconhecido", nome: forado } : null;
}

/* ── Idade da criança ────────────────────────────────────────────── */
export function detetarIdade(mensagem, ctx) {
  const s = normalizar(mensagem);
  const m = s.match(/\b(\d{1,2}) ?(anos?|meses|mes|years?|yrs?|months?|yo|anos de|ans|mois|jahre?n?|monate?n?|anitos)\b/);
  if (!m) return null;
  const idade = /^m(es|on|oi)/.test(m[2]) ? 0 : +m[1];
  if (idade >= 18) return null;
  const crianca = pontuar(mensagem, ctx).some((x) => x.id === "criancas");
  return crianca || idade < 16 ? idade : null;
}

/* ── Conversa simples ────────────────────────────────────────────── */
const temExpressao = (texto, expressoes, folga = 1) => expressoes.some((e) => encontrar(texto, palavras(e), folga));
function conversa(mensagem, ctx) {
  const texto = palavras(mensagem);
  const linguas = ctx.lng === "pt" ? ["pt"] : [ctx.lng, "pt"];
  const frases = (k) => linguas.flatMap((l) => ler(ctx.textos[l], `frases.${k}`) || []);
  return {
    robo: temExpressao(texto, frases("robo")),
    pessoa: temExpressao(texto, frases("pessoa"), 2),
    obrigado: temExpressao(texto, frases("obrigado"), 0),
    ola: temExpressao(texto, frases("ola"), 0),
    sim: texto.length <= 3 && temExpressao(texto, frases("sim"), 0),
    nao: texto.length <= 3 && temExpressao(texto, frases("nao"), 0),
  };
}

/* ── Fluxo da Vera: escolher modelos ─────────────────────────────── */
const PASSOS = ["tipo", "genero", "orcamento", "formato"];
const OPCOES = {
  tipo: ["sol", "armacao"],
  genero: ["homem", "mulher", "tanto"],
  orcamento: ["ate75", "de75a150", "mais150", "tanto"],
  formato: [...FORMATOS, "naosei"],
};

/** Critérios ditos por palavras: { tipo, genero, formato, orcamento, marca }. */
export function lerCriterios(mensagem, ctx) {
  const texto = palavras(mensagem);
  const linguas = ctx.lng === "pt" ? ["pt"] : [ctx.lng, "pt"];
  const c = {};
  for (const passo of ["tipo", "genero", "formato"]) {
    for (const opcao of OPCOES[passo]) {
      const formas = linguas.flatMap((l) => ler(ctx.textos[l], `criterios.${passo}.${opcao}`) || []);
      if (!c[passo] && temExpressao(texto, formas, 2)) c[passo] = opcao;
    }
  }
  const orcamento = detetarOrcamento(mensagem);
  if (orcamento) c.orcamento = orcamento;
  const marca = detetarMarca(mensagem, ctx.catalogo);
  if (marca) c.marca = marca;
  return c;
}

function perguntarPasso(fluxo, estado, ctx) {
  const passo = PASSOS.find((p) => fluxo.criterios[p] === undefined);
  if (!passo) return mostrarModelos(fluxo.criterios, estado, ctx);
  return {
    mensagens: [{ agente: "vera", texto: ui(ctx, `fluxo.${passo}`), botoes: OPCOES[passo].map((o) => `passo:${passo}:${o}`) }],
    estado: { ...estado, fluxo: { ...fluxo, passo }, assunto: assuntoDoTipo(fluxo.criterios, estado) },
  };
}
const assuntoDoTipo = (c, estado) => (c.tipo === "sol" ? "tipo:sol" : c.tipo === "armacao" ? "tipo:armacao" : estado.assunto);

function mostrarModelos(c, estado, ctx) {
  const criterios = { ...c, orcamento: typeof c.orcamento === "string" ? ORCAMENTOS[c.orcamento] : c.orcamento };
  const r = sugerirModelos(ctx.catalogo, criterios);
  const marca = c.marca ? nomeDaMarca(c.marca, ctx.catalogo) : "";
  const texto = r.exatos
    ? ui(ctx, marca ? "fluxo.encontreiMarca" : "fluxo.encontrei", { marca })
    : ui(ctx, "fluxo.aproximados", { faltas: lista(r.faltas.map((f) => ui(ctx, `faltas.${f}`)), ctx) });
  return {
    mensagens: [{
      agente: "vera",
      texto: r.semDados ? `${texto} ${ui(ctx, "fluxo.saldosSemDados")}` : texto,
      produtos: r.produtos.map((p) => p.id),
      exatos: r.exatos,
      botoes: ["escolher", c.tipo === "armacao" ? "pagina:mindthelook" : "pagina:outlet", "whatsapp"],
    }],
    estado: { ...estado, fluxo: null, assunto: assuntoDoTipo(c, estado) || "escolher" },
  };
}

function comecarEscolha(estado, ctx, criterios = {}) {
  const r = perguntarPasso({ criterios }, estado, ctx);
  if (r.mensagens[0].produtos) return r;
  r.mensagens[0].texto = `${ui(ctx, "fluxo.inicio")} ${r.mensagens[0].texto}`;
  return r;
}

/* ── Respostas ───────────────────────────────────────────────────── */
const botoesValidos = (ids, ctx) => (ids || []).filter((b) => !b.startsWith("tema:") || lerTema(b.slice(5), ctx));

const perguntarServico = (ctx) => ({ agente: "rodrigo", texto: ui(ctx, "marcacao.pergunta"), botoes: SERVICOS_A_PERGUNTAR.map((s) => `marcar:${s}`) });

function responderTema(id, estado, ctx, extra = {}) {
  const tema = lerTema(id, ctx);
  if (tema.fluxo === "escolher") return comecarEscolha({ ...estado, assunto: "escolher", falhas: 0 }, ctx, extra.criterios);
  const botoes = tema.fluxo === "marcar" ? SERVICOS_A_PERGUNTAR.map((s) => `marcar:${s}`) : botoesValidos(tema.botoes, ctx);
  return {
    mensagens: [{ agente: tema.agente, tema: id, texto: preencher(extra.texto || tema.resposta, dadosLoja(ctx)), botoes }],
    estado: { ...estado, fluxo: null, falhas: 0, assunto: tema.privado ? null : id },
  };
}

const foraDeHoras = (ctx) => (lojaAberta(ctx.agora) ? "" : " " + ui(ctx, "foraDeHoras"));

function simples(chave, estado, ctx, botoes) {
  return {
    mensagens: [{ agente: estado.agente, texto: ui(ctx, `conversa.${chave}`, dadosLoja(ctx)) + (chave === "pessoa" ? foraDeHoras(ctx) : ""), botoes: botoesValidos(botoes, ctx) }],
    estado: { ...estado, falhas: 0 },
  };
}

function naoPercebi(mensagem, estado, ctx) {
  const falhas = estado.falhas + 1;
  if (falhas >= 2) {
    return {
      mensagens: [{ agente: estado.agente, naoPercebi: true, texto: ui(ctx, "conversa.naoPercebiOutraVez", dadosLoja(ctx)) + foraDeHoras(ctx), botoes: ["whatsapp", "telefone"] }],
      estado: { ...estado, falhas, fluxo: null },
    };
  }
  return {
    mensagens: [{ agente: estado.agente, naoPercebi: true, texto: ui(ctx, "conversa.naoPercebi"), botoes: [...temasProximos(mensagem, estado.agente, ctx).map((id) => (id === "escolher" ? "escolher" : `tema:${id}`)), "whatsapp"] }],
    estado: { ...estado, falhas, fluxo: null },
  };
}

function alarme(a, estado, ctx) {
  const texto = ui(ctx, `alarme.${a.nivel}`, undefined, a.lng);
  return {
    mensagens: [{ agente: estado.agente, alarme: a.nivel, lng: a.lng, texto, botoes: a.nivel === "breve" ? ["sns24", "112"] : ["112"] }],
    // Nada sobre saúde segue para o WhatsApp.
    estado: { ...estado, alarme: true, fluxo: null, falhas: 0, assunto: null, escolhas: {}, modelo: null },
  };
}

/** Resposta a uma mensagem escrita. */
export function responder(mensagem, estadoAnterior, ctx) {
  const estado = { ...ESTADO_INICIAL, ...estadoAnterior, agente: estadoAnterior.agente || "vera" };

  // 1. Segurança, antes de tudo.
  const a = detetarAlarme(mensagem, ctx.lng);
  if (a) return alarme(a, estado, ctx);

  const c = conversa(mensagem, ctx);
  if (c.robo) return simples("robo", estado, ctx, ["whatsapp", "telefone"]);
  if (c.pessoa) return simples("pessoa", estado, ctx, ["whatsapp", "telefone"]);

  const criterios = lerCriterios(mensagem, ctx);

  // 2. A meio do fluxo, uma resposta escrita vale como um botão.
  if (estado.fluxo) {
    const { passo } = estado.fluxo;
    const novos = { ...criterios };
    if (novos[passo] === undefined) {
      const escolhida = OPCOES[passo].find((o) => encontrar(palavras(mensagem), palavras(ui(ctx, `opcoes.${passo}.${o}`)), 0));
      if (escolhida) novos[passo] = escolhida;
    }
    if (novos[passo] === undefined && temTantoFaz(mensagem, ctx)) novos[passo] = passo === "formato" ? "naosei" : "tanto";
    if (passo === "orcamento" && novos.orcamento === undefined && /^\s*\d{2,4}\s*$/.test(mensagem)) novos.orcamento = [0, +mensagem];
    if (novos[passo] !== undefined) {
      return perguntarPasso({ criterios: { ...estado.fluxo.criterios, ...novos } }, { ...estado, falhas: 0 }, ctx);
    }
  }

  // 3. Seguro, idade ou modelo referidos pelo nome.
  const seguro = detetarSeguro(mensagem);
  if (seguro) {
    const base = seguro.tipo === "direto" || seguro.tipo === "desconhecido" ? "seguros" : "protocolos";
    const r = responderTema(base, estado, ctx, { texto: ui(ctx, `seguros.${seguro.tipo}`, { seguro: seguro.nome }) });
    if (seguro.tipo === "desconhecido") r.mensagens[0].botoes = ["whatsapp", "telefone", "pagina:seguros-e-acordos"];
    return r;
  }
  const resultados = pontuar(mensagem, ctx);
  const [primeiro, segundo] = resultados;
  const idade = detetarIdade(mensagem, ctx);
  if (idade !== null && (!primeiro || ["criancas", "marcacao", "saude"].includes(primeiro.id))) {
    return responderTema(idade >= 8 ? "crianca_sim" : "crianca_nao", estado, ctx);
  }

  // 4. Produtos: um modelo, uma marca, ou tipo + preço.
  const outroTema = primeiro && !["escolher", "saldos"].includes(primeiro.id) && primeiro.pontos >= 2;
  if (!outroTema && !(primeiro && primeiro.id === "rayban_meta")) {
    const modelo = detetarModelo(mensagem, ctx.catalogo);
    if (modelo) {
      return {
        mensagens: [{ agente: "vera", texto: ui(ctx, "fluxo.modelo"), produtos: [modelo.id], exatos: true, botoes: ["escolher", "whatsapp"] }],
        estado: { ...estado, fluxo: null, falhas: 0, modelo: modelo.name },
      };
    }
    if (criterios.marca || (criterios.orcamento && (criterios.tipo || (primeiro && primeiro.id === "escolher")))) {
      return mostrarModelos(criterios, { ...estado, falhas: 0 }, ctx);
    }
    const fora = MARCAS_FORA.find((m) => encontrar(palavras(mensagem), palavras(m), 0));
    if (fora) {
      return {
        mensagens: [{ agente: "vera", texto: ui(ctx, "fluxo.semMarca", { marca: fora }), botoes: ["escolher", "whatsapp", "telefone"] }],
        estado: { ...estado, fluxo: null, falhas: 0, assunto: "escolher" },
      };
    }
  }

  // 5. Temas.
  if (primeiro) {
    if (segundo && segundo.pontos >= primeiro.pontos * 0.97) {
      const [x, y] = [primeiro, segundo].map((r) => lerTema(r.id, ctx));
      return {
        mensagens: [{ agente: estado.agente, empate: true, texto: ui(ctx, "conversa.empate", { a: x.nome, b: y.nome }), botoes: [x, y].map((t) => (t.id === "escolher" ? "escolher" : `tema:${t.id}`)) }],
        estado: { ...estado, falhas: 0 },
      };
    }
    return responderTema(primeiro.id, estado, ctx, { criterios });
  }
  if (criterios.tipo || criterios.genero || criterios.formato) return comecarEscolha({ ...estado, falhas: 0 }, ctx, criterios);

  // 6. Conversa.
  if (c.obrigado) return simples("obrigado", estado, ctx, []);
  if (c.sim) return simples("sim", estado, ctx, INICIO[estado.agente].slice(0, 3));
  if (c.nao) return simples("nao", estado, ctx, ["whatsapp"]);
  if (c.ola) return simples("ola", estado, ctx, INICIO[estado.agente].slice(0, 3));
  return naoPercebi(mensagem, estado, ctx);
}

const temTantoFaz = (mensagem, ctx) =>
  temExpressao(palavras(mensagem), [ctx.lng, "pt"].flatMap((l) => ler(ctx.textos[l], "frases.tantoFaz") || []));

/** Resposta a um botão que fica dentro do chat (tema, escolher, marcar, passo). */
export function carregar(botao, estadoAnterior, ctx) {
  const estado = { ...ESTADO_INICIAL, ...estadoAnterior, falhas: 0 };
  const [tipo, a, b] = botao.split(":");
  if (tipo === "tema" && lerTema(a, ctx)) return responderTema(a, estado, ctx);
  if (tipo === "escolher") return comecarEscolha({ ...estado, assunto: "escolher", escolhas: {}, modelo: null }, ctx);
  if (tipo === "marcar") return { mensagens: [perguntarServico(ctx)], estado: { ...estado, fluxo: null, assunto: "marcacao" } };
  if (tipo === "passo") {
    const criterios = { ...(estado.fluxo ? estado.fluxo.criterios : {}), [a]: b };
    return perguntarPasso({ criterios }, { ...estado, escolhas: { ...estado.escolhas, [a]: b } }, ctx);
  }
  return { mensagens: [], estado };
}

/** Primeira mensagem de cada assistente. */
export const saudar = (agente, estado, ctx) => ({
  mensagens: [{ agente, texto: ui(ctx, `${agente}.greeting`), botoes: botoesValidos(INICIO[agente], ctx) }],
  estado: { ...ESTADO_INICIAL, ...estado, agente, fluxo: null },
});

/* ── Botões ──────────────────────────────────────────────────────── */
export function rotulo(botao, ctx, lng) {
  const [tipo, a, b] = botao.split(":");
  if (tipo === "tema") return (lerTema(a, ctx) || {}).nome || "";
  if (tipo === "passo") return ui(ctx, `opcoes.${a}.${b}`);
  if (tipo === "marcar") return a ? ui(ctx, `marcacao.${a}`) : ui(ctx, "botoes.marcar");
  if (tipo === "pagina") return ui(ctx, `paginas.${a}`);
  return ui(ctx, `botoes.${tipo}`, undefined, lng);
}

/** Destino dos botões que são ligações; null para os outros. */
export function ligacao(botao, estado, ctx) {
  if (botao === "whatsapp") return ligacaoWhatsApp(estado, ctx);
  if (botao === "telefone") return `tel:${LOJA.telefoneLink}`;
  if (botao === "112") return "tel:112";
  if (botao === "sns24") return "tel:808242424";
  return null;
}

export const servico = (botao) => SERVICOS[botao.split(":")[1]];

/* ── WhatsApp ────────────────────────────────────────────────────── */
/** Só leva o tema, as escolhas feitas em botões e o modelo. Nunca o que o
    cliente escreveu nem nada sobre saúde. */
export function resumoWhatsApp(estado, ctx) {
  const e = { ...ESTADO_INICIAL, ...estado };
  const partes = [ui(ctx, "resumo.inicio")];
  if (e.assunto) {
    const [tipo, valor] = e.assunto.split(":");
    const tema = tipo === "tipo" ? null : lerTema(e.assunto, ctx);
    const nome = tipo === "tipo" ? ui(ctx, `opcoes.tipo.${valor}`) : tema && !tema.privado ? tema.nome : "";
    if (nome) partes.push(ui(ctx, "resumo.assunto", { assunto: nome }));
  }
  const escolhas = ["genero", "orcamento", "formato"]
    .filter((k) => e.escolhas[k] && !["tanto", "naosei"].includes(e.escolhas[k]))
    .map((k) => ui(ctx, `resumo.${k}.${e.escolhas[k]}`));
  if (escolhas.length) partes.push(ui(ctx, "resumo.procuro", { escolhas: escolhas.join(", ") }));
  if (e.modelo) partes.push(ui(ctx, "resumo.modelo", { modelo: e.modelo }));
  return partes.join(" ");
}
export const ligacaoWhatsApp = (estado, ctx) =>
  `https://wa.me/${LOJA.whatsappLink}?text=${encodeURIComponent(resumoWhatsApp(estado, ctx))}`;
