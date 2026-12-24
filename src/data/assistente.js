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

   Feriados e horários especiais: ver DATAS_ESPECIAIS, a seguir aos temas.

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
    botoes: ["marcar:exame", "pagina:exame-de-vista-gratuito", "tema:horario"],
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
    botoes: ["marcar:contacto", "pagina:lentes-de-contacto", "whatsapp"],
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
    botoes: ["marcar:carta", "pagina:exame-visao-carta-de-conducao", "tema:horario"],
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
    palavras: ["óculos prontos", "óculos estão prontos", "já estão prontos", "estão prontos", "prontos", "estado da encomenda", "encomenda", "a minha encomenda", "levantar óculos", "ir buscar óculos", "quando chegam óculos", "onde está encomenda", "seguir encomenda", "quando ficam prontos"],
    resposta: "Não tenho acesso às encomendas. A nossa equipa confirma-lhe isso pelo WhatsApp ou pelo {{telefone}}.",
    botoes: ["whatsapp", "telefone"],
    ativo: true,
  },
  {
    id: "feriados",
    agente: "rodrigo",
    nome: "Feriados",
    // Natal e Ano Novo estão em PALAVRAS, para "prenda de Natal" não vir aqui parar.
    palavras: ["feriado", "feriados", "abertos no feriado", "páscoa", "carnaval", "férias da loja", "horário especial", "abrem feriado", "abre feriado", "fecham feriado"],
    resposta: "Nos feriados costumamos estar fechados, mas abrimos em alguns. Confirme connosco antes de vir.",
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
    botoes: ["pagina:ray-ban-meta", "marcar:rayban", "whatsapp"],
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
    palavras: ["entregam", "envio", "envios", "enviam", "entrega", "entregas", "prazo de entrega", "prazo de envio", "quanto tempo demora entrega", "quanto tempo demora envio", "quanto tempo demora a chegar", "quanto tempo demora encomenda", "expedição", "transportadora", "correio", "comprar online", "compra online"],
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

  {
    id: "prazo_oculos",
    agente: "rodrigo",
    nome: "Prazo dos óculos graduados",
    palavras: ["quanto tempo demora óculos", "quanto tempo demoram óculos", "quanto tempo demoram óculos ficar prontos", "quanto tempo demora fazer óculos", "quanto tempo levam óculos", "quanto tempo para óculos", "quantos dias demoram óculos", "quantos dias para óculos", "demoram óculos ficar prontos", "prazo dos óculos", "prazo óculos graduados", "quanto tempo demoram lentes", "em quanto tempo ficam prontos", "quanto tempo ficam prontos", "demora fazer óculos", "demoram óculos", "demora óculos"],
    resposta: "Em geral, os óculos graduados demoram cerca de 4 dias úteis: pedimos as lentes ao fornecedor e fazemos a montagem na loja. O prazo pode variar com o tipo de lente.",
    botoes: ["marcar:exame", "pagina:orcamento", "whatsapp"],
    ativo: true,
  },
  {
    id: "oculos_crianca",
    agente: "vera",
    nome: "Óculos de criança",
    palavras: ["óculos para criança", "óculos de criança", "óculos crianças", "óculos infantis", "armações para criança", "armações de criança", "óculos para filho", "óculos para filha", "óculos para bebé"],
    resposta: "Sim, temos óculos de criança, a partir dos 6 anos, mais ou menos. Pode vê-los na loja.",
    botoes: ["tema:morada", "tema:criancas", "whatsapp"],
    ativo: true,
  },
  {
    id: "desconto20",
    agente: "vera",
    nome: "Desconto de 20%",
    palavras: ["20%", "desconto de 20%", "vinte por cento", "desconto de vinte por cento", "código de desconto", "código promocional", "cupão", "cupão de desconto", "voucher", "acumula", "acumular", "acumulável", "acumula com saldos", "desconto acumula", "acumular descontos", "usar desconto nos saldos", "usar desconto no outlet", "cupão outlet", "cupão saldos", "voucher outlet", "voucher saldos", "código outlet", "código saldos"],
    resposta: "O desconto de 20% é só para as coleções. Não acumula com os saldos nem com o Outlet.",
    botoes: ["escolher", "tema:saldos", "whatsapp"],
    ativo: true,
  },
  {
    id: "envios_ilhas",
    agente: "vera",
    nome: "Envios para as ilhas",
    // "madeira" sozinha também é o material: por isso só em expressões.
    palavras: ["açores", "enviam açores", "envio açores", "entregam açores", "entrega açores", "entregas açores", "quanto custa açores", "ilhas", "envio ilhas", "envios ilhas", "enviam ilhas", "entregas ilhas", "para a madeira", "ilha da madeira", "açores e madeira", "madeira e açores", "enviam madeira", "envio madeira", "envios madeira", "entregam madeira", "entregas madeira", "entregas na madeira", "funchal", "ponta delgada", "porto santo"],
    resposta: "Sim, enviamos para os Açores e a Madeira. O custo e o prazo são ligeiramente superiores aos de Portugal continental. Confirmamos-lhe os valores pelo WhatsApp.",
    botoes: ["whatsapp", "tema:envios", "tema:devolucoes"],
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

/* ════════════════════════════════════════════════════════════════
   DATAS ESPECIAIS (hora de Lisboa)
     data   "AAAA-MM-DD"
     loja   "fechada", "manha" (o chat dá a loja como fechada a partir das
            13h) ou "normal" (o horário desse dia da semana)
     texto  aparece depois do dia, ex.: "24 de dezembro: abertos só …".
            Começa com minúscula. Sem uma das línguas, usa-se o português.
     nomes  (opcional) como o cliente chama ao dia, por língua, quando a data
            muda de ano para ano
     ativo  true ou false

   As datas passadas deixam de aparecer sozinhas. Os avisos "fechada" e
   "manha" juntam-se à resposta sobre o horário nos 7 dias anteriores.
   ════════════════════════════════════════════════════════════════ */
const FECHADOS = { pt: "fechados.", en: "closed.", es: "cerrado.", fr: "fermé.", de: "geschlossen." };
const SABADO_NORMAL = {
  pt: "horário normal de sábado, das 9h30 às 13h30 e das 15h às 18h.",
  en: "normal Saturday hours, from 9:30 to 13:30 and from 15:00 to 18:00.",
  es: "horario normal de sábado, de 9:30 a 13:30 y de 15:00 a 18:00.",
  fr: "horaires habituels du samedi, de 9h30 à 13h30 et de 15h à 18h.",
  de: "normale Samstagszeiten, von 9:30 bis 13:30 und von 15 bis 18 Uhr.",
};
const SEMANA_NORMAL = {
  pt: "abertos, com o horário normal, das 9h30 às 19h30.",
  en: "open, with normal hours, from 9:30 to 19:30.",
  es: "abierto, con el horario normal, de 9:30 a 19:30.",
  fr: "ouvert, aux horaires habituels, de 9h30 à 19h30.",
  de: "geöffnet, zu den normalen Zeiten, von 9:30 bis 19:30 Uhr.",
};
export const DATAS_ESPECIAIS = [
  {
    data: "2026-12-24",
    loja: "manha",
    texto: {
      pt: "abertos só de manhã. Confirme a hora de fecho pelo {{telefone}}.",
      en: "open in the morning only. Please confirm the closing time on {{telefone}}.",
      es: "abierto solo por la mañana. Confirme la hora de cierre en el {{telefone}}.",
      fr: "ouvert le matin seulement. Confirmez l'heure de fermeture au {{telefone}}.",
      de: "nur vormittags geöffnet. Bitte fragen Sie unter {{telefone}} nach der Schließzeit.",
    },
    ativo: true,
  },
  { data: "2026-12-25", loja: "fechada", texto: FECHADOS, ativo: true },
  { data: "2026-12-26", loja: "normal", texto: SABADO_NORMAL, ativo: true },
  {
    data: "2026-12-31",
    loja: "manha",
    texto: {
      pt: "em princípio, abertos só de manhã. Confirme pelo {{telefone}}.",
      en: "most likely open in the morning only. Please confirm on {{telefone}}.",
      es: "en principio, abierto solo por la mañana. Confírmelo en el {{telefone}}.",
      fr: "en principe, ouvert le matin seulement. Confirmez au {{telefone}}.",
      de: "voraussichtlich nur vormittags geöffnet. Bitte fragen Sie unter {{telefone}} nach.",
    },
    ativo: true,
  },
  { data: "2027-01-01", loja: "fechada", texto: FECHADOS, ativo: true },
  { data: "2027-01-02", loja: "normal", texto: SABADO_NORMAL, ativo: true },
  {
    data: "2027-03-26",
    loja: "normal",
    texto: SEMANA_NORMAL,
    nomes: { pt: ["sexta-feira santa", "sexta santa"], en: ["good friday"], es: ["viernes santo"], fr: ["vendredi saint"], de: ["karfreitag"] },
    ativo: true,
  },
  {
    data: "2027-05-27",
    loja: "normal",
    texto: SEMANA_NORMAL,
    nomes: { pt: ["corpo de deus"], en: ["corpus christi"], es: ["corpus christi", "corpus"], fr: ["fête-dieu"], de: ["fronleichnam"] },
    ativo: true,
  },
];

/* Feriados nacionais de data fixa e vésperas ("MM-DD"). Sem uma data especial
   acima, a resposta é a do tema "feriados". */
export const FERIADOS = ["01-01", "04-25", "05-01", "06-10", "08-15", "10-05", "11-01", "12-01", "12-08", "12-24", "12-25", "12-31"];

/* Palavras que o motor procura, por língua (os temas têm as suas). */
export const PALAVRAS = {
  pt: {
    hoje: ["hoje"], amanha: ["amanhã"],
    "12-24": ["véspera de natal", "vésperas de natal", "noite de natal", "consoada"], "12-31": ["passagem de ano", "véspera de ano novo", "fim de ano", "fim do ano", "réveillon"], "12-25": ["natal", "dia de natal"], "01-01": ["ano novo", "dia de ano novo"],
    // perguntar se a loja abre, ou dizer que lá vai
    abrir: ["aberto", "abertos", "aberta", "abertas", "abre", "abrem", "abrir", "fecha", "fecham", "fechado", "fechados", "fechada", "horário", "horários", "horas", "ir", "vou", "posso", "passar", "visitar", "aí", "manhã", "tarde", "loja", "vocês", "trabalham", "funcionam"],
    epoca: ["horário de natal", "horário natal", "horário das festas", "horário especial", "horários especiais", "horário de fim de ano"],
    crianca: ["criança", "crianças", "filho", "filha", "filhos", "neto", "neta", "bebé", "menino", "menina", "miúdo", "miúda", "infantil", "infantis"],
    oculos: ["óculos", "armação", "armações", "aros"], exame: ["exame", "exames", "consulta", "consultas", "optometria", "idade mínima", "idade", "marcar", "observar"],
    saldos: ["saldo", "saldos", "liquidação"],
  },
  en: {
    hoje: ["today"], amanha: ["tomorrow"],
    "12-24": ["christmas eve"], "12-31": ["new year's eve", "new years eve"], "12-25": ["christmas", "christmas day", "xmas"], "01-01": ["new year", "new year's day", "new years day"],
    // perguntar se a loja abre, ou dizer que lá vai
    abrir: ["open", "opens", "opening", "close", "closed", "closes", "morning", "afternoon", "hours", "come", "visit", "store", "shop", "go"],
    epoca: ["christmas hours", "christmas opening hours", "holiday hours", "special hours", "festive hours"],
    crianca: ["child", "children", "children's", "kid", "kids", "son", "daughter", "grandson", "granddaughter", "baby", "toddler"],
    oculos: ["glasses", "sunglasses", "eyeglasses", "frame", "frames"], exame: ["test", "tests", "exam", "exams", "appointment", "book", "age", "tested"],
    saldos: ["on sale", "sale", "sales", "clearance"],
  },
  es: {
    hoje: ["hoy"], amanha: ["mañana"],
    "12-24": ["nochebuena", "víspera de navidad"], "12-31": ["nochevieja", "fin de año"], "12-25": ["navidad", "día de navidad"], "01-01": ["año nuevo"],
    // perguntar se a loja abre, ou dizer que lá vai
    abrir: ["abierto", "abiertos", "abierta", "abre", "abren", "mañana", "tarde", "cierra", "cierran", "cerrado", "horario", "ir", "puedo", "pasar", "visitar", "tienda"],
    epoca: ["horario de navidad", "horario navidad", "horario especial", "horarios especiales"],
    crianca: ["niño", "niña", "niños", "niñas", "hijo", "hija", "hijos", "nieto", "nieta", "bebé", "infantil", "infantiles"],
    oculos: ["gafas", "montura", "monturas"], exame: ["examen", "exámenes", "consulta", "cita", "edad", "revisión"],
    saldos: ["rebaja", "rebajas", "liquidación"],
  },
  fr: {
    hoje: ["aujourd'hui"], amanha: ["demain"],
    "12-24": ["réveillon de noël", "veille de noël"], "12-31": ["réveillon", "saint sylvestre", "fin d'année"], "12-25": ["noël", "jour de noël"], "01-01": ["nouvel an", "jour de l'an"],
    // perguntar se a loja abre, ou dizer que lá vai
    abrir: ["matin", "après-midi", "ouvert", "ouverts", "ouverte", "ouvrez", "fermé", "fermés", "fermez", "horaire", "horaires", "venir", "passer", "puis-je", "magasin"],
    epoca: ["horaires de noël", "horaire de noël", "horaires spéciaux", "horaire spécial", "horaires des fêtes"],
    crianca: ["enfant", "enfants", "fils", "fille", "petit-fils", "petite-fille", "bébé", "garçon"],
    oculos: ["lunettes", "monture", "montures"], exame: ["examen", "examens", "consultation", "rendez-vous", "âge", "contrôle"],
    saldos: ["solde", "soldes", "déstockage"],
  },
  de: {
    hoje: ["heute"], amanha: ["morgen"],
    "12-24": ["heiligabend", "heilig abend"], "12-31": ["silvester"], "12-25": ["weihnachten", "weihnachtstag"], "01-01": ["neujahr", "neujahrstag"],
    // perguntar se a loja abre, ou dizer que lá vai
    abrir: ["morgen", "vormittag", "nachmittag", "geöffnet", "offen", "öffnen", "geschlossen", "schließen", "öffnungszeiten", "kommen", "kann", "geschäft", "laden", "auf"],
    epoca: ["öffnungszeiten an weihnachten", "öffnungszeiten weihnachten", "sonderöffnungszeiten", "feiertagsöffnungszeiten"],
    crianca: ["kind", "kinder", "sohn", "tochter", "enkel", "enkelin", "baby", "kleinkind"],
    oculos: ["brille", "brillen", "kinderbrille", "kinderbrillen", "sonnenbrille", "sonnenbrillen", "fassung", "fassungen"], exame: ["sehtest", "sehtests", "untersuchung", "termin", "alter", "mindestalter"],
    saldos: ["im sale", "sale", "schlussverkauf", "ausverkauf"],
  },
};

/* Botões que aparecem com a primeira mensagem de cada um. */
export const INICIO = {
  vera: ["escolher", "tema:rayban_meta", "tema:saldos", "tema:consultoria", "tema:prestacoes"],
  rodrigo: ["marcar", "tema:exame_preco", "tema:horario", "tema:seguros", "tema:lentes_contacto", "tema:carta"],
};

/* Páginas que só existem em português, e o botão que as substitui no chat
   quando a conversa é noutra língua. */
export const SO_EM_PORTUGUES = {
  "pagina:ray-ban-meta": "galeria",
  "pagina:otica-multicare": "pagina:seguros-e-acordos",
  "pagina:lentes-de-contacto": "tema:duracao",
  "pagina:exame-visao-carta-de-conducao": "tema:duracao",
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
