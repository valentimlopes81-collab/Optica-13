/* ════════════════════════════════════════════════════════════════
   O QUE A VERA E O RODRIGO SABEM
   ----------------------------------------------------------------
   Os assistentes só dizem o que está neste ficheiro. Não há IA.

   Cada tema tem:
     id        nome interno (não mudar: liga às traduções)
     agente    "vera" ou "rodrigo"
     nome      texto do botão deste tema
     palavras  palavras e frases que o cliente pode escrever. Maiúsculas,
               acentos, plurais e pequenos erros não contam. Frases valem
               mais do que palavras soltas.
     resposta  1 a 3 frases
     botoes    (opcional) o que aparece por baixo da resposta
     ativo     true ou false (false = o assistente ignora o tema)

   Campanhas têm também  inicio: "2027-01-02", fim: "2027-01-31"  e só
   existem entre essas datas, inclusive (hora de Lisboa).

   Opções menos comuns:
     soSePerguntarem: true   nunca aparece em botões nem em sugestões
     privado: true           nunca é referido na mensagem do WhatsApp
     fluxo: "escolher"       em vez de responder, ajuda a escolher modelos
     fluxo: "marcar"         depois da resposta, pergunta qual o serviço

   Botões possíveis:
     "tema:<id>"  "escolher"  "marcar"  "marcar:<serviço>"  "galeria"
     "whatsapp"  "telefone"  "pagina:<endereço da página>"
   (os serviços estão em SERVICOS, no fim)

   {{telefone}}, {{whatsapp}}, {{morada}}, {{email}}, {{diretos}},
   {{outros}} e {{desconto}} são preenchidos com src/data/loja.js.

   TRADUÇÕES: ao mudar um texto aqui, mudar também o mesmo id em
   src/i18n/locales/{en,es,fr,de}.json, em assistant.temas.
   ════════════════════════════════════════════════════════════════ */

export const TEMAS = [
  /* ── RODRIGO ─────────────────────────────────────────────────── */
  {
    id: "exame_preco",
    agente: "rodrigo",
    nome: "Preço do exame",
    palavras: ["preço do exame", "quanto custa exame", "quanto custa consulta", "preço da consulta", "valor do exame", "valor da consulta", "exame gratuito", "exame gratis", "consulta gratuita", "consulta gratis", "exame é pago", "consulta é paga", "pagar o exame", "pagar a consulta", "custo do exame", "exame de vista gratuito"],
    resposta: "O exame de vista é gratuito na compra dos óculos na Óptica 13. Só o exame, sem compra, custa 50 €.",
    botoes: ["marcar:exame", "tema:duracao", "tema:horario"],
    ativo: true,
  },
  {
    id: "duracao",
    agente: "rodrigo",
    nome: "Duração da consulta",
    palavras: ["quanto tempo demora", "quanto tempo consulta", "quanto tempo exame", "duração da consulta", "duração do exame", "tempo da consulta", "consulta demora", "exame demora", "demora muito", "quanto demora", "duração"],
    resposta: "A consulta demora entre 40 minutos e 1 hora.",
    botoes: ["marcar:exame", "tema:exame_preco"],
    ativo: true,
  },
  {
    id: "marcacao",
    agente: "rodrigo",
    nome: "Marcar consulta",
    palavras: ["marcar", "marcação", "marcar consulta", "marcar exame", "agendar", "agendamento", "agendar consulta", "é preciso marcar", "sem marcação", "consulta", "exame", "exame de vista", "exame à vista", "optometria", "optometrista", "vaga", "disponibilidade", "desmarcar", "remarcar", "preciso de óculos", "saber se preciso de óculos"],
    resposta: "É preciso marcar: pelo site, pelo {{telefone}} ou pelo WhatsApp {{whatsapp}}. Que serviço procura?",
    fluxo: "marcar",
    ativo: true,
  },
  {
    id: "horario",
    agente: "rodrigo",
    nome: "Horário",
    palavras: ["horário", "horas", "a que horas", "aberto", "abertos", "aberta", "abre", "abrem", "fecha", "fecham", "fechado", "sábado", "domingo", "fim de semana", "hora de almoço", "abertos ao sábado", "abertos ao domingo", "abertos hoje"],
    resposta: "Estamos abertos nos dias úteis das 9h30 às 19h30. Aos sábados, das 9h30 às 13h30 e das 15h às 18h.",
    botoes: ["marcar", "tema:morada"],
    ativo: true,
  },
  {
    id: "morada",
    agente: "rodrigo",
    nome: "Morada",
    palavras: ["morada", "endereço", "onde fica", "onde ficam", "onde estão", "onde é a loja", "localização", "como chegar", "mapa", "direções", "loja", "lojas", "parede", "cascais"],
    resposta: "Estamos na {{morada}}. É aqui que fazemos o atendimento e as consultas.",
    botoes: ["pagina:contact", "tema:horario", "marcar"],
    ativo: true,
  },
  {
    id: "contactos",
    agente: "rodrigo",
    nome: "Contactos",
    palavras: ["contacto", "contactos", "contato", "telefone", "número de telefone", "telemóvel", "ligar", "whatsapp", "email", "e-mail"],
    resposta: "Pode ligar para o {{telefone}}, escrever pelo WhatsApp {{whatsapp}} ou enviar um email para {{email}}.",
    botoes: ["whatsapp", "telefone", "tema:horario"],
    ativo: true,
  },
  {
    id: "seguros",
    agente: "rodrigo",
    nome: "Seguros de saúde",
    palavras: ["seguro", "seguros", "seguro de saúde", "seguradora", "acordo", "acordo com seguro", "acordos", "comparticipação", "comparticipa", "seguro cobre", "seguro paga", "cartão de saúde", "apólice", "convenção", "que seguros aceitam"],
    resposta: "Temos acordo direto com {{diretos}}. A comparticipação é feita na loja e paga só a sua parte. Depende das condições da apólice.",
    botoes: ["pagina:seguros-e-acordos", "tema:protocolos", "marcar"],
    ativo: true,
  },
  {
    id: "protocolos",
    agente: "rodrigo",
    nome: "Outros protocolos",
    palavras: ["protocolo", "protocolos", "outros protocolos", "protocolo de desconto", "desconto do cartão", "parceria", "parcerias", "sócio"],
    resposta: "Temos também outros protocolos com {{outros}}, e protocolos de desconto com {{desconto}}. As condições estão na página de seguros e acordos.",
    botoes: ["pagina:seguros-e-acordos", "tema:seguros", "whatsapp"],
    ativo: true,
  },
  {
    id: "lentes_contacto",
    agente: "rodrigo",
    nome: "Lentes de contacto",
    palavras: ["lentes de contacto", "lentes de contato", "contactologia", "adaptação", "lentes gelatinosas", "lentes rígidas", "lentes diárias", "lentes mensais", "lentes tóricas", "usar lentes", "pôr lentes"],
    resposta: "Para usar lentes de contacto é necessária uma consulta de adaptação. O serviço inclui a oferta do 1.º par.",
    botoes: ["marcar:contacto", "tema:duracao", "whatsapp"],
    ativo: true,
  },
  {
    id: "graduados",
    agente: "rodrigo",
    nome: "Óculos graduados",
    palavras: ["óculos graduados", "lentes graduadas", "graduação", "graduados", "graduadas", "graduar", "óculos com graduação", "dioptrias", "receita", "receita médica", "óculos para ver", "óculos de ver", "óculos novos com graduação"],
    resposta: "Os óculos graduados fazem-se na loja, depois do exame. Não vendemos lentes graduadas online.",
    botoes: ["marcar:exame", "escolher", "tema:exame_preco"],
    ativo: true,
  },
  {
    id: "carta",
    agente: "rodrigo",
    nome: "Carta de condução",
    palavras: ["carta de condução", "exame de condução", "renovar a carta", "exame para a carta", "tirar a carta", "atestado médico", "certificado médico", "atestado", "aptidão visual", "imt"],
    resposta: "Fazemos o exame de aptidão visual e o relatório para o seu médico submeter o atestado.",
    botoes: ["marcar:carta", "tema:duracao", "tema:horario"],
    ativo: true,
  },
  {
    id: "tensao",
    agente: "rodrigo",
    nome: "Tensão ocular",
    palavras: ["tensão ocular", "pressão ocular", "tensão dos olhos", "pressão dos olhos", "tensão intraocular", "pressão intraocular", "medir a tensão", "medir a pressão", "tonometria"],
    resposta: "Sim, fazemos a medição da tensão ocular na loja.",
    botoes: ["marcar:tensao", "tema:horario"],
    privado: true,
    ativo: true,
  },
  {
    id: "domicilio",
    agente: "rodrigo",
    nome: "Ótica ao domicílio",
    palavras: ["domicílio", "ao domicílio", "ir a casa", "vêm a casa", "vão a casa", "em minha casa", "em casa", "deslocação", "não posso sair de casa", "lar de idosos", "mobilidade reduzida"],
    resposta: "Temos ótica ao domicílio para consertos, lentes e entregas, até 20 km da loja e com deslocação gratuita.",
    botoes: ["whatsapp", "telefone"],
    ativo: true,
  },
  {
    id: "criancas",
    agente: "rodrigo",
    nome: "Exame a crianças",
    palavras: ["criança", "crianças", "filho", "filha", "filhos", "neto", "neta", "bebé", "menino", "menina", "exame a crianças", "idade mínima", "a partir de que idade"],
    resposta: "Em geral, fazemos o exame a partir dos 8 anos. Se a criança for mais nova, fale connosco ou com o médico dela.",
    botoes: ["marcar:exame", "whatsapp", "telefone"],
    privado: true,
    ativo: true,
  },
  {
    id: "crianca_sim",
    agente: "rodrigo",
    nome: "Exame a crianças",
    palavras: [], // escolhido pelo motor quando a idade escrita é de 8 a 17 anos
    resposta: "Sim. Em geral, fazemos o exame a partir dos 8 anos.",
    botoes: ["marcar:exame", "tema:duracao", "whatsapp"],
    soSePerguntarem: true,
    privado: true,
    ativo: true,
  },
  {
    id: "crianca_nao",
    agente: "rodrigo",
    nome: "Exame a crianças",
    palavras: [], // escolhido pelo motor quando a idade escrita é inferior a 8 anos
    resposta: "Em geral, fazemos o exame a partir dos 8 anos. Como a criança é mais nova, fale connosco ou com o médico dela.",
    botoes: ["whatsapp", "telefone"],
    soSePerguntarem: true,
    privado: true,
    ativo: true,
  },
  {
    id: "segunda_opiniao",
    agente: "rodrigo",
    nome: "Segunda opinião",
    palavras: ["segunda opinião", "2ª opinião", "outra opinião", "orçamento de outra ótica", "orçamento outra ótica", "orçamento outra loja", "noutra ótica", "outra ótica", "noutra loja", "outra loja", "noutro oculista", "outro oculista", "comparar preços", "comparar orçamento", "comparar orçamentos", "podem comparar", "mais barato noutro lado", "cobrem o preço", "igualam o preço"],
    resposta: "Sim. Traga a receita ou o orçamento que já tem: vemos consigo e mostramos quanto ficaria aqui, sem custo e sem compromisso.",
    botoes: ["whatsapp", "tema:horario", "tema:morada"],
    soSePerguntarem: true,
    ativo: true,
  },
  {
    id: "estacionamento",
    agente: "rodrigo",
    nome: "Estacionamento",
    palavras: ["estacionamento", "estacionar", "parque", "parquear", "onde deixo o carro", "lugar para o carro", "parquímetro", "garagem"],
    resposta: "Não temos parque próprio. Se precisar de ajuda para chegar, fale connosco.",
    botoes: ["whatsapp", "telefone"],
    soSePerguntarem: true,
    ativo: true,
  },
  {
    id: "consertos",
    agente: "rodrigo",
    nome: "Consertos",
    palavras: ["conserto", "consertos", "consertar", "arranjar óculos", "arranjar", "arranjo", "reparar", "reparação", "parafuso", "partiu", "partiram", "partido", "partidos", "partida", "parti os óculos", "óculos partidos", "haste", "plaqueta", "plaquetas", "óculos tortos", "óculos largos", "ajustar óculos", "ajustar", "riscados", "problema com óculos", "problema óculos", "óculos estragados", "estragado", "soldar", "caiu a lente"],
    resposta: "Traga os óculos à loja para vermos o que é possível.",
    botoes: ["tema:morada", "tema:horario", "whatsapp"],
    ativo: true,
  },
  {
    id: "consertos_preco",
    agente: "rodrigo",
    nome: "Preço dos consertos",
    palavras: ["preço do conserto", "preço dos consertos", "quanto custa consertar", "quanto custa conserto", "quanto custa arranjar", "quanto custa arranjo", "quanto custa reparar", "quanto custa reparação", "quanto custa parafuso", "preço do arranjo", "preço da reparação"],
    resposta: "Não tenho essa informação. A nossa equipa pode ajudar pelo WhatsApp ou pelo {{telefone}}.",
    botoes: ["whatsapp", "telefone"],
    ativo: true,
  },
  {
    id: "encomenda",
    agente: "rodrigo",
    nome: "Os meus óculos estão prontos?",
    palavras: ["óculos prontos", "óculos estão prontos", "já estão prontos", "estão prontos", "prontos", "estado da encomenda", "encomenda", "a minha encomenda", "levantar óculos", "ir buscar óculos", "quando chegam óculos", "onde está encomenda", "seguir encomenda", "quanto tempo demora óculos", "quanto tempo demoram óculos", "quando ficam prontos"],
    resposta: "Não tenho acesso às encomendas. A nossa equipa confirma-lhe isso pelo WhatsApp ou pelo {{telefone}}.",
    botoes: ["whatsapp", "telefone"],
    ativo: true,
  },
  {
    id: "feriados",
    agente: "rodrigo",
    nome: "Feriados",
    palavras: ["feriado", "feriados", "abertos no feriado", "natal", "véspera de natal", "ano novo", "passagem de ano", "páscoa", "carnaval", "férias da loja", "horário especial", "horário de natal", "abertos no natal", "abrem natal", "abrem feriado", "abre natal", "abre feriado", "fecham natal", "fecham feriado"],
    resposta: "Não tenho informação sobre feriados nem horários especiais. Confirme connosco pelo WhatsApp ou pelo {{telefone}}.",
    botoes: ["whatsapp", "telefone", "tema:horario"],
    ativo: true,
  },
  {
    id: "saude",
    agente: "rodrigo",
    nome: "Saúde da visão",
    palavras: ["miopia", "míope", "astigmatismo", "hipermetropia", "presbiopia", "vista cansada", "vejo mal", "ver mal", "não vejo bem", "não consigo ver bem", "visão turva", "vejo desfocado", "vejo turvo", "ver ao perto", "ver ao longe", "dor de cabeça", "dói a cabeça", "comichão", "dores de cabeça", "olhos cansados", "olhos secos", "olho seco", "comichão nos olhos", "olhos a lacrimejar", "olhos a arder", "ardor nos olhos", "tremor no olho", "cataratas", "glaucoma", "retina", "diabetes", "queratocone", "daltonismo", "estrabismo", "gotas", "colírio", "sintomas", "cansaço visual"],
    resposta: "Não posso fazer diagnósticos nem recomendar tratamentos. Um exame de vista ajuda a perceber como está a sua visão. Se tiver sintomas que o preocupem, fale com o seu médico.",
    botoes: ["marcar:exame", "tema:exame_preco", "telefone"],
    privado: true,
    ativo: true,
  },

  /* ── VERA ────────────────────────────────────────────────────── */
  {
    id: "rayban_meta",
    agente: "vera",
    nome: "Ray-Ban Meta",
    palavras: ["ray-ban meta", "rayban meta", "óculos meta", "meta", "óculos inteligentes", "smart glasses", "óculos com câmara", "óculos com câmera", "óculos com inteligência artificial", "preço ray-ban meta", "quanto custam ray-ban meta"],
    resposta: "Os Ray-Ban Meta estão disponíveis na loja, em sol e para graduar. O preço é dado na loja ou pelo WhatsApp.",
    botoes: ["galeria", "marcar:rayban", "whatsapp"],
    ativo: true,
  },
  {
    id: "escolher",
    agente: "vera",
    nome: "Ajuda-me a escolher",
    palavras: ["ajuda a escolher", "ajudar a escolher", "ajuda-me a escolher", "ajude-me a escolher", "não sei qual escolher", "não sei o que quero", "o que me fica bem", "que me fica bem", "fica bem", "fica melhor", "que óculos", "recomendar", "recomenda", "recomendação", "aconselhar", "sugestão", "sugerir", "sugere", "formato de rosto", "formato do rosto", "rosto", "cara redonda", "cara oval", "cara quadrada", "estilo", "presente", "comprar óculos", "ver óculos", "ver modelos", "modelos", "óculos para homem", "óculos para mulher", "óculos de homem", "óculos de mulher", "procuro óculos", "quero óculos", "armação", "armações", "aros", "óculos de sol", "sol", "óculos escuros", "polarizados", "praia"],
    resposta: "",
    fluxo: "escolher",
    ativo: true,
  },
  {
    id: "saldos",
    agente: "vera",
    nome: "Saldos",
    palavras: ["saldo", "saldos", "promoção", "promoções", "desconto", "descontos", "liquidação", "barato", "baratos", "mais em conta", "coleções anteriores", "outlet", "oferta", "campanha", "reservar óculos"],
    resposta: "Os saldos são modelos de coleções anteriores, até esgotar, com desconto na armação. Reserva no site e vê na loja.",
    botoes: ["pagina:saldos", "escolher", "whatsapp"],
    ativo: true,
  },
  {
    id: "consultoria",
    agente: "vera",
    nome: "Consultoria incluída",
    palavras: ["consultoria", "análise do rosto", "análise de cores", "análise das cores", "cores que me ficam bem", "consultoria incluída", "consultoria gratuita", "visagismo"],
    resposta: "A análise do rosto e das cores está incluída na compra dos óculos.",
    botoes: ["escolher", "tema:consultoria_imagem", "whatsapp"],
    ativo: true,
  },
  {
    id: "consultoria_imagem",
    agente: "vera",
    nome: "Consultoria de Imagem Pessoal",
    palavras: ["consultoria de imagem", "consultoria de imagem pessoal", "imagem pessoal", "consultora de imagem", "preço da consultoria", "quanto custa consultoria", "coloração pessoal"],
    resposta: "A Consultoria de Imagem Pessoal é um serviço à parte e custa 97 €. A análise do rosto e das cores para escolher os óculos já está incluída na compra.",
    botoes: ["pagina:consultoria-de-imagem", "marcar:imagem", "whatsapp"],
    ativo: true,
  },
  {
    id: "prestacoes",
    agente: "vera",
    nome: "Pagamento em prestações",
    palavras: ["prestação", "prestações", "pagar em prestações", "pagamento em prestações", "pagar às prestações", "cofidis", "cofidis pay", "sem juros", "juros", "financiamento", "crédito", "pagar em vezes", "pagar aos poucos", "mensalidade", "mensalidades", "12 vezes"],
    resposta: "Sim, com o Cofidis Pay, até 12 vezes sem juros. As condições são confirmadas na loja.",
    botoes: ["whatsapp", "tema:morada", "escolher"],
    ativo: true,
  },
  {
    id: "seguro_oculos",
    agente: "vera",
    nome: "Seguro dos óculos",
    palavras: ["seguro dos óculos", "seguro para óculos", "seguro óculos", "seguro contra roubo", "seguro contra quebra", "io segurança", "óculos roubados", "roubo dos óculos", "segurar os óculos"],
    resposta: "Temos o seguro IO Segurança para os seus óculos, desde 19,99 €/ano.",
    botoes: ["pagina:vantagens", "whatsapp"],
    ativo: true,
  },
  {
    id: "envios",
    agente: "vera",
    nome: "Envios",
    palavras: ["envio", "envios", "enviam", "entrega", "entregas", "prazo de entrega", "prazo de envio", "quanto tempo demora entrega", "quanto tempo demora envio", "quanto tempo demora a chegar", "quanto tempo demora encomenda", "expedição", "transportadora", "correio", "comprar online", "compra online"],
    resposta: "A expedição demora 3 a 5 dias úteis, mais 3 a 5 dias úteis de entrega.",
    botoes: ["tema:devolucoes", "escolher", "whatsapp"],
    ativo: true,
  },
  {
    id: "devolucoes",
    agente: "vera",
    nome: "Devoluções online",
    palavras: ["devolver", "devolução", "devoluções", "devolver compra", "devolver compra online", "devolver encomenda", "trocar", "troca", "reembolso", "arrependi-me", "política de devolução", "devolver o dinheiro"],
    resposta: "Nas compras online tem 14 dias a contar da receção, com o artigo sem uso e na embalagem original. Os portes são a cargo do cliente, salvo defeito ou erro nosso. Faça o pedido para {{email}}.",
    botoes: ["pagina:terms", "tema:envios", "whatsapp"],
    ativo: true,
  },
  {
    id: "lentes_preco",
    agente: "vera",
    nome: "Preço das lentes",
    palavras: ["progressivas", "lentes progressivas", "quanto custam lentes progressivas", "preço das lentes", "quanto custam lentes", "preço lentes graduadas", "quanto custam óculos graduados", "preço dos óculos graduados", "bifocais", "antirreflexo", "luz azul", "lentes fotocromáticas", "fotocromáticas", "orçamento", "pedir orçamento", "trocar as lentes", "mudar as lentes"],
    resposta: "O preço das lentes depende da graduação e do tipo de lente. Fazemos o orçamento na loja.",
    botoes: ["pagina:orcamento", "marcar:exame", "whatsapp"],
    ativo: true,
  },

  /* ── EXEMPLO DE CAMPANHA (desligado) ───────────────────────────
     Copiar, mudar o id e os textos, pôr as datas e ativo: true.
     Sem tradução, a campanha só aparece no site em português. */
  {
    id: "campanha_exemplo",
    agente: "vera",
    nome: "Campanha de exemplo",
    palavras: ["campanha de exemplo"],
    resposta: "Texto da campanha.",
    botoes: ["whatsapp"],
    inicio: "2027-01-02",
    fim: "2027-01-31",
    ativo: false,
  },
];

/* Botões que aparecem com a primeira mensagem de cada um. */
export const INICIO = {
  vera: ["escolher", "tema:rayban_meta", "tema:saldos", "tema:consultoria", "tema:prestacoes"],
  rodrigo: ["marcar", "tema:exame_preco", "tema:horario", "tema:seguros", "tema:lentes_contacto", "tema:carta"],
};

/* Serviços dos pedidos de marcação. O valor é o texto que segue no
   formulário que já existe (chega assim ao email da loja). */
export const SERVICOS = {
  exame: "Consulta de Optometria",
  contacto: "Consulta de Contactologia",
  carta: "Exame Carta de Condução",
  tensao: "Medição da Tensão Ocular",
  rayban: "Visita — Ray-Ban Meta",
  imagem: "Consultoria de Imagem",
};
export const SERVICOS_A_PERGUNTAR = ["exame", "contacto", "carta", "tensao"];

/* Outras formas de escrever as marcas do catálogo. */
export const MARCAS_ALTERNATIVAS = {
  "mind the look": "mindthelook",
  "vera velosa": "mindthelook",
  rayban: "ray ban",
  boss: "hugo boss",
  tommy: "tommy hilfiger",
  etnia: "etnia barcelona",
  mykita: "mykita",
};
/* Marcas do catálogo que são palavras comuns: não contam como marca. */
export const MARCAS_IGNORADAS = ["one", "try", "green", "optica", "nano", "i love you", "no logo", "luxottica"];
/* Marcas conhecidas que o cliente pode pedir e que não estão no catálogo do
   site. Se entrarem no catálogo, o chat mostra os modelos na mesma. */
export const MARCAS_FORA = ["Gucci", "Persol", "Versace", "Dior", "Chanel", "Dolce Gabbana", "Armani", "Burberry", "Saint Laurent", "Balenciaga", "Cartier", "Miu Miu", "Bvlgari", "Arnette", "Marc Jacobs", "Swarovski", "Lindberg", "Silhouette", "Fendi", "Oliver Peoples"];
