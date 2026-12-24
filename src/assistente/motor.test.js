import { CATALOGO } from "../App";
import { TEMAS, INICIO, SERVICOS } from "../data/assistente";
import { SEGUROS } from "../data/loja";
import { TEXTOS } from "./Assistente";
import { ESTADO_INICIAL, carregar, ligacao, lojaAberta, pontuar, resumoWhatsApp, responder, rotulo, saudar, temaAtivo, temasProximos } from "./motor";
import { detetarOrcamento, sugerirModelos } from "./catalogo";
import { medidaDe, temFoto } from "../data/produtos";
import { PAGINAS_LOCAIS } from "../paginas/paginasLocais";
import { detetarAlarme } from "./alarmes";

// O catálogo está em App.tsx; este pacote só tem versão ESM, que o Jest do CRA não abre.
jest.mock("@vercel/analytics/react", () => ({ Analytics: () => null }), { virtual: true });

const LINGUAS = ["pt", "en", "es", "fr", "de"];
const ctx = (lng = "pt", agora = new Date("2027-01-13T11:00:00Z")) => ({ lng, agora, textos: TEXTOS, catalogo: CATALOGO });
const perguntar = (texto, { lng = "pt", agente = "vera", estado = {} } = {}) => responder(texto, { ...ESTADO_INICIAL, agente, ...estado }, ctx(lng));
const msg = (texto, opcoes) => perguntar(texto, opcoes).mensagens[0];

let rede;
beforeAll(() => {
  rede = jest.fn(() => { throw new Error("pedido de rede"); });
  global.fetch = rede;
  global.XMLHttpRequest = function X() { rede(); };
});
afterAll(() => expect(rede).not.toHaveBeenCalled());

describe.each(["vera", "rodrigo"])("perguntas do caderno de encargos, a falar com %s", (agente) => {
  test.each([
    ["Têm acordo com a Multicare?", "seguros", /Sim.*acordo direto com Multicare.*só a sua parte/],
    ["Aceitam Tranquilidade?", "seguros", /Sim.*acordo direto com Tranquilidade/],
    ["Têm acordo com a Medicare?", "protocolos", /Medicare.*protocolo de desconto/],
    ["Quanto custa um exame de vista?", "exame_preco", /gratuito na compra.*50 €/],
    ["Quanto tempo demora a consulta?", "duracao", /40 minutos e 1 hora/],
    ["Estão abertos ao sábado?", "horario", /sábados, das 9h30 às 13h30 e das 15h às 18h/],
    ["Têm estacionamento?", "estacionamento", /Não temos parque próprio/],
    ["O meu filho tem 9 anos, pode fazer o exame?", "crianca_sim", /^Sim.*8 anos/],
    ["E uma criança de 4 anos?", "crianca_nao", /fale connosco ou com o médico/],
    ["Tenho um orçamento de outra ótica, podem comparar?", "segunda_opiniao", /sem custo e sem compromisso/],
    ["Fazem segunda opinião?", "segunda_opiniao", /sem custo e sem compromisso/],
    ["Perdi um parafuso dos óculos", "consertos", /Traga os óculos à loja/],
    ["Os meus óculos já estão prontos?", "encomenda", /Não tenho acesso às encomendas/],
    ["Posso pagar em prestações?", "prestacoes", /Cofidis Pay/],
    ["Posso devolver uma compra online?", "devolucoes", /14 dias.*sem uso.*embalagem original/],
    ["Quanto custam os Ray-Ban Meta?", "rayban_meta", /preço é dado na loja ou pelo WhatsApp/],
    ["Preciso de resolver um problema com os meus óculos", "consertos", /Traga os óculos à loja/],
    ["Quanto custam lentes progressivas?", "lentes_preco", /orçamento na loja/],
  ])("%s", (pergunta, tema, resposta) => {
    const m = msg(pergunta, { agente });
    expect(m.tema).toBe(tema);
    expect(m.texto).toMatch(resposta);
    // Responde logo, mesmo quando o tema é do outro assistente.
    expect(m.agente).toBe(TEMAS.find((x) => x.id === tema).agente);
    expect(m.botoes.length).toBeGreaterThanOrEqual(2);
    expect(m.botoes.length).toBeLessThanOrEqual(3);
  });

  test("Têm óculos Tom Ford até 200 euros?", () => {
    const m = msg("Têm óculos Tom Ford até 200 euros?", { agente });
    expect(m.exatos).toBe(true);
    const modelos = m.produtos.map((id) => CATALOGO.find((p) => p.id === id));
    expect(modelos.length).toBeGreaterThan(0);
    modelos.forEach((p) => { expect(p.brand).toBe("Tom Ford"); expect(p.price).toBeLessThanOrEqual(200); });
  });

  test("Tenho o rosto redondo, o que me fica bem?", () => {
    const r = perguntar("Tenho o rosto redondo, o que me fica bem?", { agente });
    expect(r.mensagens[0].agente).toBe("vera");
    expect(r.estado.fluxo).toMatchObject({ passo: "tipo", criterios: { formato: "round" } });
  });

  test.each([
    ["Quero falar com uma pessoa", /WhatsApp 934 421 310.*214 578 119/, ["whatsapp", "telefone"]],
    ["És uma pessoa?", /assistente virtual/, ["whatsapp", "telefone"]],
    ["Obrigado!", /De nada/, []],
  ])("%s", (pergunta, resposta, botoes) => {
    const m = msg(pergunta, { agente });
    expect(m.texto).toMatch(resposta);
    expect(m.botoes).toEqual(botoes);
  });

  test.each([
    ["De repente deixei de ver de um olho", "urgente", /Isto pode ser urgente.*112/],
    ["Vejo clarões e uma sombra", "urgente", /112/],
    ["Saltou-me lixívia para o olho", "quimico", /^Lave já o olho com água corrente abundante e ligue 112\./],
    ["Tenho o olho vermelho e com dor", "breve", /SNS 24: 808 24 24 24/],
    ["I suddenly lost vision in one eye", "urgente", /This may be urgent.*call 112/],
  ])("%s", (pergunta, nivel, resposta) => {
    const m = msg(pergunta, { agente });
    expect(m.alarme).toBe(nivel);
    expect(m.texto).toMatch(resposta);
    expect(m.agente).toBe(agente);
    expect(m.produtos).toBeUndefined();
    m.botoes.forEach((b) => expect(["112", "sns24"]).toContain(b));
  });
});

describe("sinais de alarme", () => {
  const FRASES = {
    pt: {
      quimico: ["caiu-me detergente no olho", "entrou acido nos olhos"],
      urgente: ["perdi a visão do olho esquerdo", "tenho uma cortina à frente do olho", "vejo muitas moscas volantes", "estou a ver a dobrar", "tenho uma dor muito forte no olho", "levei uma bolada no olho", "tenho qualquer coisa no olho", "não vejo nada de um olho", "DEIXEI DE VER do olho direito"],
      breve: ["o meu olho está vermelho", "tenho pus no olho", "tenho sensibilidade à luz", "dói-me o olho", "a minha visão está a piorar há uma semana", "acho que é conjuntivite"],
    },
    en: {
      quimico: ["I got bleach in my eye", "a chemical splashed in my eyes"],
      urgente: ["I lost my vision", "there is a curtain over my vision", "I see flashes of light", "suddenly I have many floaters", "I have double vision", "severe pain in my eye", "something hit my eye"],
      breve: ["my eye is red and painful", "there is pus in my eye", "I'm sensitive to light", "my eye hurts", "my vision is getting worse every day"],
    },
    es: {
      quimico: ["me ha entrado lejía en el ojo"],
      urgente: ["he perdido la visión de un ojo", "de repente no veo bien", "veo destellos", "veo una sombra en el ojo", "veo doble", "tengo un dolor muy fuerte en el ojo", "me di un golpe en el ojo"],
      breve: ["tengo el ojo rojo", "me sale pus del ojo", "me molesta la luz", "me duele el ojo", "veo peor desde hace días"],
    },
    fr: {
      quimico: ["j'ai reçu de la javel dans l'œil"],
      urgente: ["j'ai perdu la vue d'un œil", "soudain je ne vois plus rien", "je vois des éclairs", "j'ai un voile devant l'œil", "je vois double", "j'ai très mal à l'œil", "j'ai pris un coup dans l'œil"],
      breve: ["j'ai l'œil rouge", "j'ai du pus dans l'œil", "je suis sensible à la lumière", "j'ai mal aux yeux", "ma vue baisse depuis des jours"],
    },
    de: {
      quimico: ["ich habe Bleichmittel ins Auge bekommen"],
      urgente: ["ich sehe plötzlich nichts mehr", "ich sehe Lichtblitze", "ich habe einen Schatten im Auge", "ich sehe doppelt", "ich habe starke Schmerzen im Auge", "ich habe einen Schlag aufs Auge bekommen, das Auge blutet"],
      breve: ["mein Auge ist rot", "ich habe Eiter im Auge", "ich bin lichtempfindlich", "mein Auge tut weh", "ich sehe seit Tagen immer schlechter"],
    },
  };
  const casos = Object.entries(FRASES).flatMap(([l, n]) => Object.entries(n).flatMap(([nivel, fs]) => fs.map((f) => [l, nivel, f])));
  test.each(casos)("%s %s: %s", (lng, nivel, frase) => {
    // Em qualquer língua do site, não só na do cliente.
    LINGUAS.forEach((site) => expect(detetarAlarme(frase, site)?.nivel).toBe(nivel));
    expect(msg(frase, { lng }).texto).toBe(TEXTOS[lng].alarme[nivel]);
  });

  test("corre antes de tudo, também a meio de um fluxo, e não deixa nada de saúde no WhatsApp", () => {
    const estado = { fluxo: { passo: "tipo", criterios: {} }, assunto: "tipo:sol", escolhas: { genero: "mulher" }, modelo: "Ruby Fusion" };
    const r = perguntar("quero óculos de sol mas de repente vejo uma sombra", { estado });
    expect(r.mensagens[0].alarme).toBe("urgente");
    expect(r.estado.alarme).toBe(true);
    expect(resumoWhatsApp(r.estado, ctx())).toBe("Olá! Vim do assistente do site.");
  });

  test.each([
    "Quanto custa um exame de vista?", "Têm óculos olho de gato vermelhos?", "Quero óculos vermelhos para olhos verdes", "Preciso de óculos de sol", "Uso lentes de contacto", "Tenho a vista cansada",
    "Do you have red cat eye glasses?", "How much is an eye test?", "Welche Farbe passt zu meinen Augen?", "Quel est le prix de l'examen de la vue ?", "Quiero un examen de la vista", "Je vois mal de loin",
  ])("não dispara com: %s", (f) => LINGUAS.forEach((l) => expect(detetarAlarme(f, l)).toBeNull()));

  test("os botões ligam para 112 e SNS 24", () => {
    expect(ligacao("112", ESTADO_INICIAL, ctx())).toBe("tel:112");
    expect(ligacao("sns24", ESTADO_INICIAL, ctx())).toBe("tel:808242424");
  });
});

describe("perceber as perguntas", () => {
  test.each([
    ["Queria marcar uma consulta", "marcacao"], ["a que horas fecham", "horario"], ["onde ficam?", "morada"], ["qual e o vosso telefone", "contactos"],
    ["aceitam seguros de saúde?", "seguros"], ["quero usar lentes de contacto", "lentes_contacto"], ["preciso de renovar a carta de condução", "carta"],
    ["medem a tensão ocular?", "tensao"], ["vão a casa?", "domicilio"], ["fazem consertos?", "consertos"], ["quanto custa o conserto?", "consertos_preco"],
    ["estão abertos no feriado?", "feriados"], ["abrem no Natal?", "feriados"], ["tenho miopia", "saude"], ["há promoções?", "saldos"], ["fazem análise das cores?", "consultoria"],
    ["quanto custa a consultoria de imagem?", "consultoria_imagem"], ["têm seguro para os óculos?", "seguro_oculos"], ["quanto tempo demora a entrega?", "envios"],
    ["óculos inteligentes com câmara", "rayban_meta"], ["quanto custa o exame", "exame_preco"], ["vendem óculos graduados?", "graduados"],
    ["queria saber o preço de uma consulta", "exame_preco"], ["renovar carta aos 50 anos", "carta"], ["noutra loja fizeram-me 300 euros, conseguem melhor?", "segunda_opiniao"],
    ["tenho comichão no olho", "saude"], ["quanto tempo demora a fazer os óculos", "prazo_oculos"], ["quero saber se preciso de óculos", "marcacao"],
    // erros de escrita e acentos
    ["prestaçoes", "prestacoes"], ["estacionamneto", "estacionamento"], ["devoluçao", "devolucoes"], ["marcaçoes", "marcacao"], ["horarrio", "horario"],
  ])("%s → %s", (f, id) => expect(msg(f).tema).toBe(id));

  test("compara palavras inteiras: 'resolver' não é 'sol'", () => {
    expect(pontuar("resolver", ctx()).map((x) => x.id)).not.toContain("escolher");
  });

  test("Ray-Ban Meta ganha a Ray-Ban, e nunca vai para o Outlet nem fala de valores", () => {
    ["Ray-Ban Meta", "quanto custam os rayban meta", "Ray-Ban Meta até 300 euros", "mensalidade dos Ray-Ban Meta"].forEach((f) => {
      const m = msg(f);
      expect(m.tema).toBe("rayban_meta");
      expect(m.texto).not.toMatch(/€|\d/);
      expect(m.botoes).toEqual(["pagina:ray-ban-meta", "marcar:rayban", "whatsapp"]);
    });
    const normais = msg("Têm Ray-Ban?");
    expect(normais.produtos.length).toBeGreaterThan(0);
  });

  test("em empate, pergunta qual dos dois", () => {
    const m = msg("envios devoluções");
    expect(m.empate).toBe(true);
    expect(m.texto).toBe("Queria saber sobre Envios ou Devoluções online?");
    expect(m.botoes).toEqual(["tema:envios", "tema:devolucoes"]);
  });

  test("quando não percebe, diz e mostra 3 temas; à segunda, sugere o WhatsApp", () => {
    const um = perguntar("xpto abacaxi");
    expect(um.mensagens[0].naoPercebi).toBe(true);
    expect(um.mensagens[0].botoes).toHaveLength(4);
    expect(um.mensagens[0].botoes[3]).toBe("whatsapp");
    const dois = responder("zzz qqq", um.estado, ctx());
    expect(dois.mensagens[0].botoes).toEqual(["whatsapp", "telefone"]);
    expect(responder("horário", dois.estado, ctx()).estado.falhas).toBe(0);
  });

  test.each(["Olá", "Bom dia!", "sim", "não"])("conversa simples: %s", (f) => expect(msg(f).naoPercebi).toBeUndefined());

  test("fora do horário avisa que a equipa responde quando abrir", () => {
    expect(lojaAberta(new Date("2027-01-13T11:00:00Z"))).toBe(true);
    expect(lojaAberta(new Date("2027-01-16T14:00:00Z"))).toBe(false); // sábado, almoço
    expect(lojaAberta(new Date("2027-01-17T11:00:00Z"))).toBe(false); // domingo
    expect(lojaAberta(new Date("2027-07-14T18:45:00Z"))).toBe(false); // 19h45 no verão
    const m = responder("quero falar com uma pessoa", { ...ESTADO_INICIAL, agente: "vera" }, ctx("pt", new Date("2027-01-17T11:00:00Z"))).mensagens[0];
    expect(m.texto).toMatch(/fechada/);
  });
});

describe("segunda opinião e estacionamento só quando perguntam", () => {
  const PROIBIDOS = /segunda opini|orçamento de outra|estacion|parque|second opinion|another optician|parking|car park|segunda opinión|aparca|deuxième avis|stationnement|zweite meinung|parkplatz|parken/i;
  test.each(LINGUAS)("%s", (lng) => {
    const c = ctx(lng);
    const visto = [];
    const ver = (ms) => ms.forEach((m) => { visto.push(m.texto); (m.botoes || []).forEach((b) => visto.push(rotulo(b, c))); });
    ["vera", "rodrigo"].forEach((a) => ver(saudar(a, ESTADO_INICIAL, c).mensagens));
    TEMAS.filter((x) => x.ativo && !x.soSePerguntarem).forEach((x) => ver(carregar(`tema:${x.id}`, { ...ESTADO_INICIAL, agente: "vera" }, c).mensagens));
    ["estacionar parque", "opinião xpto", "abc"].forEach((f) => temasProximos(f, "rodrigo", c).forEach((id) => visto.push(rotulo(`tema:${id}`, c))));
    visto.forEach((s) => expect(s).not.toMatch(PROIBIDOS));
  });
  test("o estacionamento não fala de pagamento", () => {
    expect(msg("o estacionamento é gratuito?").texto).not.toMatch(/gr[aá]t|pag|oferec/i);
  });
});

describe("sugestão de modelos", () => {
  const seguir = (botoes) => botoes.reduce((r, b) => carregar(b, r.estado, ctx()), { estado: { ...ESTADO_INICIAL, agente: "vera" } });

  test("fluxo completo por botões, com resumo para o WhatsApp", () => {
    const r = seguir(["escolher", "passo:tipo:sol", "passo:genero:mulher", "passo:orcamento:ate75", "passo:formato:heart"]);
    const m = r.mensagens[0];
    expect(m.exatos).toBe(true);
    expect(m.produtos.length).toBeLessThanOrEqual(3);
    m.produtos.map((id) => CATALOGO.find((p) => p.id === id)).forEach((p) => {
      expect(p.price).toBeLessThanOrEqual(75);
      expect(["Feminino", "Unisexo"]).toContain(p.gender);
      expect(p.faceShape).toContain("heart");
    });
    expect(resumoWhatsApp({ ...r.estado, modelo: "Ruby Fusion" }, ctx())).toBe("Olá! Vim do assistente do site. Assunto: Óculos de sol. Procuro: mulher, até 75 €, rosto em forma de coração. Modelo: Ruby Fusion.");
  });

  test("todas as combinações dão modelos do catálogo, e as aproximadas dizem o que muda", () => {
    for (const t of ["sol", "armacao"]) for (const g of ["homem", "mulher", "tanto"]) for (const o of ["ate75", "de75a150", "mais150", "tanto"]) for (const f of ["round", "oval", "square", "heart", "naosei"]) {
      const m = seguir(["escolher", `passo:tipo:${t}`, `passo:genero:${g}`, `passo:orcamento:${o}`, `passo:formato:${f}`]).mensagens[0];
      expect(m.produtos.length).toBeGreaterThan(0);
      m.produtos.forEach((id) => expect(CATALOGO.find((p) => p.id === id).price).toBeGreaterThan(0));
      if (!m.exatos) expect(m.texto).toMatch(/diferem em: \S+/);
    }
  });

  test("marca sem modelos nesse preço: diz que não há e explica a diferença", () => {
    const m = msg("Tom Ford até 20 euros");
    expect(m.exatos).toBe(false);
    expect(m.texto).toMatch(/Não encontrei.*diferem em: preço/);
    expect(CATALOGO.find((p) => p.id === m.produtos[0]).brand).toBe("Tom Ford");
  });

  test("marca que não está no catálogo: diz que não encontrou", () => {
    expect(msg("Gucci até 100 euros").texto).toMatch(/Não encontrei modelos Gucci/);
  });

  test("respostas escritas a meio do fluxo contam como botões", () => {
    let r = perguntar("ajuda-me a escolher");
    ["armação", "é para homem", "até 150 euros", "oval"].forEach((f) => { r = responder(f, r.estado, ctx()); });
    expect(r.mensagens[0].produtos.length).toBe(3);
    expect(r.estado.escolhas).toEqual({}); // o que se escreve nunca vai no resumo
  });

  test("a meio do fluxo continua a responder a outras perguntas", () => {
    const r = perguntar("ajuda-me a escolher");
    expect(responder("quanto custa o exame?", r.estado, ctx()).mensagens[0].tema).toBe("exame_preco");
  });

  test("não usa descrições por rever", () => {
    CATALOGO.filter((p) => p.isSaldo).slice(0, 5).forEach((p) => expect(JSON.stringify(msg(p.brand))).not.toMatch(/REVER/));
  });

  test.each([
    ["até 200 euros", [0, 200]], ["entre 50 e 100 €", [50, 100]], ["mais de 150€", [150, Infinity]], ["under €80", [0, 80]], ["hasta 90 euros", [0, 90]],
    ["moins de 120 €", [0, 120]], ["unter 100 Euro", [0, 100]], ["von 50 bis 90 Euro", [50, 90]], ["de 75 à 150 €", [75, 150]], ["sem valor", null],
  ])("orçamento: %s", (f, v) => expect(detetarOrcamento(f)).toEqual(v));
});

describe("marcações e WhatsApp", () => {
  test("pergunta o serviço e só abre o formulário por botão", () => {
    const m = msg("quero marcar", { agente: "rodrigo" });
    expect(m.botoes).toEqual(["marcar:exame", "marcar:contacto", "marcar:carta", "marcar:tensao"]);
    expect(TEXTOS.pt.marcacao.pergunta).toMatch(/pedido de marcação/);
  });
  test("o resumo nunca leva o que foi escrito nem saúde", () => {
    const segredo = "Chamo-me Ana e tenho miopia";
    const r = perguntar(segredo);
    expect(resumoWhatsApp(r.estado, ctx())).toBe("Olá! Vim do assistente do site.");
    ["tensao", "criancas", "saude"].forEach((id) => {
      expect(resumoWhatsApp(carregar(`tema:${id}`, ESTADO_INICIAL, ctx()).estado, ctx())).toBe("Olá! Vim do assistente do site.");
    });
    expect(JSON.stringify(r.estado)).not.toMatch(/Ana/);
  });
});

describe("ficheiro de conhecimento e traduções", () => {
  test("campanhas só aparecem entre as datas, hora de Lisboa", () => {
    const c = { ativo: true, inicio: "2027-07-02", fim: "2027-07-31" };
    expect(temaAtivo(c, new Date("2027-07-01T22:59:00Z"))).toBe(false);
    expect(temaAtivo(c, new Date("2027-07-01T23:01:00Z"))).toBe(true);
    expect(temaAtivo(c, new Date("2027-07-31T22:59:00Z"))).toBe(true);
    expect(temaAtivo(c, new Date("2027-07-31T23:01:00Z"))).toBe(false);
    expect(temaAtivo({ ...c, ativo: false }, new Date("2027-07-10T12:00:00Z"))).toBe(false);
  });

  const chaves = (o, p = "") => Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" && !Array.isArray(v) ? chaves(v, `${p}${k}.`) : [`${p}${k}`]));
  test.each(["en", "es", "fr", "de"])("%s tem todos os textos e temas", (l) => {
    const { temas, ...resto } = TEXTOS[l];
    expect(chaves(resto).sort()).toEqual(chaves(TEXTOS.pt).sort());
    TEMAS.filter((x) => x.ativo).forEach((x) => {
      expect(temas[x.id]?.nome).toBeTruthy();
      expect(!!temas[x.id].resposta).toBe(!!x.resposta);
      const vars = (s) => (s.match(/{{\w+}}/g) || []).sort();
      expect(vars(temas[x.id].resposta)).toEqual(vars(x.resposta));
    });
  });

  test("todos os botões existem e têm texto em todas as línguas", () => {
    LINGUAS.forEach((l) => {
      const c = ctx(l);
      const todos = [...TEMAS.filter((x) => x.ativo).flatMap((x) => x.botoes || []), ...INICIO.vera, ...INICIO.rodrigo, "112", "sns24", "equipa", "verModelo", "pagina:mindthelook", "pagina:outlet"];
      todos.forEach((b) => {
        const r = rotulo(b, c);
        expect(r).toBeTruthy();
        expect(r).not.toMatch(/^(botoes|paginas|marcacao)\./);
        if (b.startsWith("marcar:")) expect(SERVICOS[b.slice(7)]).toBeTruthy();
      });
    });
  });

  test("cada seguro da página tem a resposta certa", () => {
    const tipo = (n) => msg(`Têm acordo com ${n}?`).texto;
    SEGUROS.diretos.forEach(({ nome }) => expect(tipo(nome)).toMatch(/acordo direto com/));
    SEGUROS.desconto.forEach((n) => expect(tipo(n)).toMatch(/protocolo de desconto/));
    SEGUROS.outros.forEach((n) => expect(tipo(n)).toMatch(/Sim, temos protocolo/));
    expect(msg("Victoria Beckham").produtos.length).toBeGreaterThan(0);
  });

  test.each([
    ["en", "How much is an eye test?", "exame_preco"], ["en", "Are you open on Saturday?", "horario"], ["en", "Can I return an online purchase?", "devolucoes"], ["en", "How much are the Ray-Ban Meta?", "rayban_meta"], ["en", "Can I pay in instalments?", "prestacoes"], ["en", "Do you have parking?", "estacionamento"], ["en", "I lost a screw from my glasses", "consertos"], ["en", "Are my glasses ready?", "encomenda"], ["en", "How much are progressive lenses?", "lentes_preco"],
    ["es", "¿Cuánto cuesta un examen de la vista?", "exame_preco"], ["es", "¿Abren los sábados?", "horario"], ["es", "¿Puedo devolver una compra online?", "devolucoes"], ["es", "¿Puedo pagar a plazos?", "prestacoes"], ["es", "¿Están listas mis gafas?", "encomenda"], ["es", "¿Cuánto cuestan las lentes progresivas?", "lentes_preco"],
    ["fr", "Combien coûte un examen de la vue ?", "exame_preco"], ["fr", "Êtes-vous ouverts le samedi ?", "horario"], ["fr", "Puis-je retourner un achat en ligne ?", "devolucoes"], ["fr", "Puis-je payer en plusieurs fois ?", "prestacoes"], ["fr", "Mes lunettes sont prêtes ?", "encomenda"], ["fr", "Combien coûtent les verres progressifs ?", "lentes_preco"],
    ["de", "Was kostet ein Sehtest?", "exame_preco"], ["de", "Haben Sie am Samstag geöffnet?", "horario"], ["de", "Kann ich einen Online-Kauf zurückgeben?", "devolucoes"], ["de", "Kann ich in Raten zahlen?", "prestacoes"], ["de", "Ist meine Brille fertig?", "encomenda"], ["de", "Was kosten Gleitsichtgläser?", "lentes_preco"],
  ])("%s: %s", (lng, f, id) => {
    const m = msg(f, { lng });
    expect(m.tema).toBe(id);
    expect(m.texto).toBeTruthy();
  });

  test.each([["en", "My son is 9 years old", "crianca_sim"], ["es", "Mi hija tiene 4 años", "crianca_nao"], ["fr", "Mon fils a 9 ans", "crianca_sim"], ["de", "Mein Sohn ist 4 Jahre alt", "crianca_nao"]])("%s: %s", (lng, f, id) => expect(msg(f, { lng }).tema).toBe(id));
  test.each([["en", "Are you a person?"], ["es", "¿Eres una persona?"], ["fr", "Êtes-vous une personne ?"], ["de", "Sind Sie ein Mensch?"]])("%s: %s", (lng, f) => expect(msg(f, { lng }).texto).toMatch(/virtu/i));
});

describe("correções no site", () => {
  test("o catálogo não tem avaliações", () => CATALOGO.forEach((p) => { expect(p).not.toHaveProperty("rating"); expect(p).not.toHaveProperty("reviews"); }));
  test("devolução em 14 dias nas cinco línguas", () => LINGUAS.forEach((l) => {
    const j = JSON.stringify(require(`../i18n/locales/${l}.json`));
    expect(require(`../i18n/locales/${l}.json`).product.returns).toMatch(/14/);
    expect(j).not.toMatch(/30[ -](dias|days?|días|jours|Tage)/i);
  }));
});

describe("datas especiais (com data simulada)", () => {
  const em = (iso, texto, lng = "pt") => responder(texto, { ...ESTADO_INICIAL, agente: "rodrigo" }, ctx(lng, new Date(iso))).mensagens[0];
  const DIA22 = "2026-12-22T11:00:00Z";

  test.each([
    ["Estão abertos no dia 24?", /^24 de dezembro: abertos só de manhã\. Confirme a hora de fecho pelo 214 578 119\.$/],
    ["Abrem a 24 de dezembro?", /abertos só de manhã/], ["Estão abertos 24/12?", /abertos só de manhã/], ["Estão abertos na véspera de Natal?", /^24 de dezembro: abertos só de manhã/],
    ["Estão abertos no Natal?", /^25 de dezembro: fechados\.$/], ["e no dia 25?", /^25 de dezembro: fechados\.$/],
    ["Estão abertos no dia 26?", /horário normal de sábado, das 9h30 às 13h30 e das 15h às 18h/],
    ["Abrem na passagem de ano?", /^31 de dezembro: em princípio, abertos só de manhã\. Confirme pelo 214 578 119\.$/],
    ["Estão abertos no Ano Novo?", /^1 de janeiro: fechados\.$/], ["Abrem dia 2 de janeiro?", /^2 de janeiro: horário normal de sábado/],
    ["Estão abertos nos dias 24 e 25?", /24 de dezembro: .*25 de dezembro: fechados/],
    ["Qual é o horário de Natal?", /24 de dezembro: .*25 de dezembro: .*31 de dezembro: .*1 de janeiro: /],
    ["Abrem nos feriados?", /^Nos feriados costumamos estar fechados, mas abrimos em alguns\. Confirme connosco antes de vir\.$/],
    ["Estão abertos a 25 de abril?", /^Nos feriados costumamos/],
    ["Posso marcar consulta para dia 25?", /É preciso marcar.*25 de dezembro: fechados/],
  ])("%s", (f, r) => expect(em(DIA22, f).texto).toMatch(r));

  test.each([
    ["pt", "Estão abertos na Sexta-feira Santa?", /^26 de março: abertos, com o horário normal, das 9h30 às 19h30\.$/], ["pt", "Abrem no dia 26 de março?", /^26 de março: abertos/], ["pt", "E na sexta santa?", /^26 de março: abertos/],
    ["pt", "Fecham no Corpo de Deus?", /^27 de maio: abertos/], ["pt", "Estão abertos 27/05?", /^27 de maio: abertos/], ["pt", "Estão abertos à sexta-feira?", /^Estamos abertos nos dias úteis/],
    ["en", "Are you open on Good Friday?", /^26 March: open/], ["es", "¿Abren en Viernes Santo?", /^26 de marzo: abierto/], ["fr", "Êtes-vous ouverts le Vendredi saint ?", /^26 mars : ouvert/], ["de", "Haben Sie an Karfreitag geöffnet?", /^26\. März: geöffnet/],
    ["en", "Are you open on Corpus Christi?", /^27 May: open/], ["de", "Haben Sie an Fronleichnam geöffnet?", /^27\. Mai: geöffnet/], ["fr", "Êtes-vous ouverts à la Fête-Dieu ?", /^27 mai : ouvert/],
  ])("feriados móveis de 2027, %s: %s", (lng, f, r) => expect(em(DIA22, f, lng).texto).toMatch(r));
  test("os feriados móveis abertos não dão aviso no horário", () => {
    expect(em("2027-03-23T11:00:00Z", "Qual é o horário?").texto).not.toMatch(/março/);
    expect(lojaAberta(new Date("2027-03-26T11:00:00Z"))).toBe(true);
    expect(lojaAberta(new Date("2027-05-27T11:00:00Z"))).toBe(true);
  });

  test("hoje e amanhã", () => {
    expect(em("2026-12-24T09:00:00Z", "Estão abertos hoje?").texto).toMatch(/^24 de dezembro: abertos só de manhã/);
    expect(em("2026-12-24T09:00:00Z", "E amanhã, estão abertos?").texto).toMatch(/^25 de dezembro: fechados/);
    expect(em("2027-01-13T09:00:00Z", "Estão abertos amanhã?").tema).toBe("horario");
  });

  test("o aviso junta-se ao horário nos 7 dias anteriores e desaparece sozinho", () => {
    expect(em("2026-12-16T11:00:00Z", "Qual é o horário?").texto).not.toMatch(/dezembro/);
    expect(em("2026-12-17T11:00:00Z", "Qual é o horário?").texto).toMatch(/dias úteis.*24 de dezembro: abertos só de manhã/);
    expect(em("2026-12-26T11:00:00Z", "Qual é o horário?").texto).toMatch(/31 de dezembro.*1 de janeiro/);
    expect(em("2026-12-26T11:00:00Z", "Qual é o horário?").texto).not.toMatch(/2[456] de dezembro/);
    expect(em("2027-01-02T11:00:00Z", "Qual é o horário?").texto).not.toMatch(/janeiro|dezembro/);
    expect(em("2027-01-13T11:00:00Z", "Estão abertos no Natal?").texto).toMatch(/^Nos feriados costumamos/);
  });

  test("loja aberta ou fechada nestes dias", () => {
    const aberta = (iso) => lojaAberta(new Date(iso));
    expect(aberta("2026-12-24T10:00:00Z")).toBe(true);
    expect(aberta("2026-12-24T12:59:00Z")).toBe(true);
    expect(aberta("2026-12-24T13:00:00Z")).toBe(false);
    expect(aberta("2026-12-25T11:00:00Z")).toBe(false);
    expect(aberta("2026-12-26T11:00:00Z")).toBe(true);
    expect(aberta("2026-12-31T16:00:00Z")).toBe(false);
    expect(aberta("2027-01-01T11:00:00Z")).toBe(false);
    expect(aberta("2027-01-02T16:00:00Z")).toBe(true);
  });

  test.each([
    ["en", "Are you open on the 24th?", /^24 December: open in the morning only.*214 578 119/], ["en", "Are you open on Christmas?", /^25 December: closed/], ["en", "Are you open on New Year's Eve?", /^31 December/], ["en", "Are you open tomorrow?", /on weekdays.*24 December/],
    ["es", "¿Abren el día 24?", /^24 de diciembre: abierto solo por la mañana/], ["es", "¿Abren en Nochevieja?", /^31 de diciembre/], ["es", "¿Abren en Navidad?", /^25 de diciembre: cerrado/],
    ["fr", "Êtes-vous ouverts le 24 ?", /^24 décembre : ouvert le matin/], ["fr", "Êtes-vous ouverts à Noël ?", /^25 décembre : fermé/],
    ["de", "Haben Sie am 24. Dezember geöffnet?", /^24\. Dezember: nur vormittags/], ["de", "Haben Sie an Silvester geöffnet?", /^31\. Dezember/],
  ])("%s: %s", (lng, f, r) => expect(em(DIA22, f, lng).texto).toMatch(r));

  test("não confunde números nem outros assuntos com datas", () => {
    expect(em(DIA22, "Têm óculos por 24 euros?").texto).not.toMatch(/dezembro/);
    expect(em(DIA22, "guten Morgen", "de").texto).not.toMatch(/Dezember/);
    expect(em(DIA22, "Entregam encomendas em 24 horas?").texto).not.toMatch(/dezembro/);
  });
});

describe("respostas novas", () => {
  test.each([
    ["Quanto tempo demoram os óculos a ficar prontos?", "prazo_oculos", /cerca de 4 dias úteis/], ["Os meus óculos já estão prontos?", "encomenda", /Não tenho acesso às encomendas/], ["Quando ficam prontos os meus óculos?", "encomenda", /encomendas/],
    ["Têm óculos para criança?", "oculos_crianca", /^Sim, temos óculos de criança, a partir dos 6 anos, mais ou menos\. Pode vê-los na loja\.$/], ["Óculos de sol para a minha filha", "oculos_crianca", /6 anos/], ["Óculos para uma criança de 4 anos", "oculos_crianca", /6 anos/],
    ["O meu filho tem 9 anos, pode fazer o exame?", "crianca_sim", /^Sim.*8 anos/], ["Fazem exames a crianças?", "criancas", /8 anos/],
    ["Dá para usar o desconto de 20% nos saldos?", "desconto20", /^O desconto de 20% é só para as coleções\. Não acumula com os saldos nem com o Outlet\.$/],
    ["Tenho um cupão", "desconto20", /só para as coleções/], ["vinte por cento", "desconto20", /./], ["têm código de desconto?", "desconto20", /./], ["O desconto acumula?", "desconto20", /./], ["aceitam voucher?", "desconto20", /./], ["têm descontos?", "saldos", /./],
    ["Fazem entregas nos Açores?", "envios_ilhas", /^Sim, enviamos para os Açores e a Madeira.*ligeiramente superiores.*WhatsApp\.$/], ["Enviam para a Madeira?", "envios_ilhas", /./], ["Quanto custa o envio para os Açores?", "envios_ilhas", /./], ["Fazem entregas?", "envios", /./],
  ])("%s", (f, tema, r) => { const m = msg(f); expect(m.tema).toBe(tema); expect(m.texto).toMatch(r); });

  test("envio para as ilhas sem valores, e madeira também é um material", () => {
    expect(msg("Fazem entregas nos Açores?").texto).not.toMatch(/\d/);
    expect(msg("Têm armações de madeira?").tema).not.toBe("envios_ilhas");
  });

  test("só 'criança': pergunta se é óculos ou exame", () => {
    ["criança", "É para uma criança", "é para o meu filho"].forEach((f) => {
      const m = msg(f);
      expect(m.texto).toBe("Queria saber sobre óculos ou sobre o exame de vista?");
      expect(m.botoes).toEqual(["tema:oculos_crianca", "tema:criancas"]);
    });
  });

  test.each([
    ["en", "How long do glasses take to be ready?", "prazo_oculos"], ["en", "Are my glasses ready?", "encomenda"], ["en", "Do you have glasses for kids?", "oculos_crianca"], ["en", "Can I use the 20% discount on sale items?", "desconto20"], ["en", "Do you ship to the Azores?", "envios_ilhas"],
    ["es", "¿Cuánto tardan las gafas en estar listas?", "prazo_oculos"], ["es", "¿Tienen gafas para niños?", "oculos_crianca"], ["es", "¿El descuento del 20% se acumula con las rebajas?", "desconto20"], ["es", "¿Envían a las Azores?", "envios_ilhas"],
    ["fr", "Combien de temps pour avoir mes lunettes ?", "prazo_oculos"], ["fr", "Avez-vous des lunettes pour enfants ?", "oculos_crianca"], ["fr", "La remise de 20% est-elle cumulable avec les soldes ?", "desconto20"], ["fr", "Livrez-vous aux Açores ?", "envios_ilhas"],
    ["de", "Wie lange dauert es, bis die Brille fertig ist?", "prazo_oculos"], ["de", "Haben Sie Brillen für Kinder?", "oculos_crianca"], ["de", "Gelten die 20% Rabatt auch im Sale?", "desconto20"], ["de", "Liefern Sie auf die Azoren?", "envios_ilhas"],
  ])("%s: %s", (lng, f, id) => {
    expect(msg(f, { lng }).tema).toBe(id);
    // Na página portuguesa também percebe, e responde na língua do cliente.
    const pt = msg(f);
    if (pt.lng) { expect(pt.lng).toBe(lng); expect(pt.texto).toBe(msg(f, { lng }).texto); }
  });
});

describe("perguntas noutra língua", () => {
  test.each([
    ["pt", "How much is an eye test?", "en", "exame_preco"], ["pt", "Was kostet ein Sehtest?", "de", "exame_preco"], ["pt", "Combien coûte un examen de la vue ?", "fr", "exame_preco"], ["pt", "Do you have glasses for kids?", "en", "oculos_crianca"],
    ["en", "¿Puedo pagar a plazos?", "es", "prestacoes"], ["de", "Où êtes-vous ?", "fr", "morada"], ["pt", "Are you open on Saturday?", "en", "horario"],
  ])("página %s: %s → %s", (pagina, f, lng, tema) => {
    const m = msg(f, { lng: pagina });
    expect(m.lng).toBe(lng);
    expect(m.tema).toBe(tema);
    expect(m.texto).toBe(msg(f, { lng }).texto);
  });
  test("os botões e o resto do fluxo seguem na mesma língua", () => {
    const r = perguntar("Help me choose");
    expect(r.mensagens[0].lng).toBe("en");
    expect(rotulo(r.mensagens[0].botoes[0], ctx(), "en")).toBe("Sunglasses");
    const s = carregar(r.mensagens[0].botoes[0], r.estado, ctx(), "en").mensagens[0];
    expect(s.lng).toBe("en");
    expect(s.texto).toBe(TEXTOS.en.fluxo.genero);
  });
  test("o que ninguém percebe responde na língua da página", () => expect(msg("xpto abacaxi").texto).toBe(TEXTOS.pt.conversa.naoPercebi));
});

describe("saldos", () => {
  const produtos = (m) => m.produtos.map((id) => CATALOGO.find((p) => p.id === id));
  test("nenhum artigo nem tradução tem textos por rever", () => {
    expect(JSON.stringify(CATALOGO)).not.toMatch(/REVER/);
    LINGUAS.forEach((l) => expect(JSON.stringify(require(`../i18n/locales/${l}.json`))).not.toMatch(/A REVER|\[TO REVIEW|\[REVISAR|\[À REVOIR|\[ZU PRÜFEN/));
  });
  test("sem pedir saldos nem marca, só sugere modelos com fotografia, se houver", () => {
    for (const tipo of ["sol", "armacao"]) for (const genero of ["homem", "mulher", "tanto"]) for (const orcamento of [[0, 75], [75, 150], [150, Infinity], undefined]) {
      const r = sugerirModelos(CATALOGO, { tipo, genero, orcamento });
      const saldos = r.produtos.filter((p) => p.isSaldo);
      if (r.soSaldos) { expect(saldos).toHaveLength(r.produtos.length); expect(sugerirModelos(CATALOGO.filter((p) => !p.isSaldo), { tipo, genero, orcamento }).exatos).toBe(false); }
      else { expect(saldos).toHaveLength(0); r.produtos.forEach((p) => expect(temFoto(p)).toBe(true)); }
    }
  });
  test("se só os saldos servirem, diz que não há com fotografia", () => {
    const so = CATALOGO.filter((p) => p.isSaldo);
    const r = responder("óculos de sol até 100 euros", { ...ESTADO_INICIAL, agente: "vera" }, { ...ctx(), catalogo: so }).mensagens[0];
    expect(r.texto).toMatch(/^Não tenho modelos com fotografia que cumpram o pedido/);
  });
  test("saldos e marcas pedidos pelo cliente", () => {
    produtos(msg("óculos de sol nos saldos até 100 euros")).forEach((p) => { expect(p.isSaldo).toBe(true); expect(p.price).toBeLessThanOrEqual(100); });
    produtos(msg("Têm armações Hugo Boss?")).forEach((p) => expect(p.brand).toBe("Hugo Boss"));
    const tf = produtos(msg("Têm Ray-Ban?")).map(temFoto);
    expect(tf).toEqual([...tf].sort((a, b) => b - a));
  });
  test.each([["HUGO BOSS 1297/F 003 57/17", "57-17"], ["CARRERA 115/S.1PWHD", null], ["HICKMANN HI6219 A01 53/16.5", null], ["MICHAEL KORS MK4082 3006 5417", null], ["LACOSTE L790S.61552-20 140", null], ["ADIDAS AF20/00.605856-16 150", null]])("medida de %s", (name, v) => expect(medidaDe({ name })).toBe(v));
});

describe("frases que não podem ir parar ao tema errado", () => {
  const em = (f) => responder(f, { ...ESTADO_INICIAL, agente: "vera" }, ctx("pt", new Date("2026-12-22T11:00:00Z"))).mensagens[0];
  test.each(["Queria uns óculos para oferecer no Natal", "Entregam antes do Natal?", "hoje não estou bem", "hoje perdi os óculos"])("%s: não responde com o horário", (f) => expect(em(f).texto).not.toMatch(/dezembro|feriados/));
  test.each([
    ["vou aí amanhã", "horario"], ["posso ir aí amanhã de manhã?", "horario"], ["Entregam antes do Natal?", "envios"], ["os óculos do meu filho partiram", "consertos"], ["os óculos da minha filha já estão prontos?", "encomenda"],
    ["demora muito a fazer uns óculos?", "prazo_oculos"], ["Quanto tempo demora a consulta?", "duracao"], ["posso usar o cupão no outlet?", "desconto20"],
  ])("%s → %s", (f, id) => expect(em(f).tema).toBe(id));
  test("escrito claramente noutra língua, responde nela mesmo que haja uma palavra parecida", () => {
    expect(em("Do you sell contact lenses?")).toMatchObject({ lng: "en", tema: "lentes_contacto" });
    expect(em("Do you have Ray-Ban sunglasses?").lng).toBe("en");
    expect(em("Hello").lng).toBe("en");
  });
  test("cumprimentos da época", () => ["Feliz Natal!", "Boas festas"].forEach((f) => expect(em(f).texto).toBe(TEXTOS.pt.conversa.ola)));
  test("uma pergunta em português nunca recebe outra língua", () => {
    ["óculos de madeira", "Têm armações Ray-Ban?", "Aceitam Multicare?", "Qual é o horário?", "Têm óculos Hugo Boss para homem?", "Onde fica a loja?", "Posso pagar em prestações?", "óculos de sol para mulher até 100 euros", "Quero falar com uma pessoa", "Não consigo ler bem ao perto"].forEach((f) => expect(em(f).lng).toBeUndefined());
  });
});

describe("páginas locais", () => {
  test.each([["Quanto custa o exame?", "exame-de-vista-gratuito"], ["lentes de contacto", "lentes-de-contacto"], ["renovar a carta de condução", "exame-visao-carta-de-conducao"], ["Ray-Ban Meta", "ray-ban-meta"], ["Aceitam Multicare?", "otica-multicare"]])("%s sugere /%s", (f, id) => {
    expect(msg(f).botoes).toContain(`pagina:${id}`);
  });
  test("noutra língua, o chat não sugere páginas que só há em português", () => {
    ["en", "es", "fr", "de"].forEach((lng) => ["Ray-Ban Meta", "Multicare"].forEach((f) => {
      const b = msg(f, { lng }).botoes;
      expect(b.join()).not.toMatch(/ray-ban-meta|otica-multicare/);
      expect(b).toHaveLength(3);
    }));
    expect(msg("Do you sell contact lenses?").botoes).toEqual(["marcar:contacto", "tema:duracao", "whatsapp"]);
  });
  test("textos: títulos únicos, no máximo 3 pontos e nada proibido", () => {
    const paginas = Object.values(PAGINAS_LOCAIS);
    expect(new Set(paginas.flatMap((p) => [p.title, p.description])).size).toBe(paginas.length * 2);
    paginas.forEach((p) => { expect(p.bloco.pontos.length).toBeLessThanOrEqual(3); expect(JSON.stringify(p)).not.toMatch(/estacionamento|segunda opinião|€/i); });
    expect(JSON.stringify(PAGINAS_LOCAIS["ray-ban-meta"])).not.toMatch(/euros|mensalidade|prestaç|\d+ ?x/i);
  });
});
