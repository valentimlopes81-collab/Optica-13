/* Dados da loja usados em vários sítios do site (rodapé, botão do WhatsApp,
   página /seguros-e-acordos e assistentes). Mudar aqui muda em todos eles. */
export const LOJA = {
  telefone: "214 578 119",
  telefoneLink: "+351214578119",
  whatsapp: "934 421 310",
  whatsappLink: "351934421310",
  morada: "R. 31 de Janeiro 8-B",
  codigoPostal: "2775-295 Parede",
  email: "info@optica13.com",
  mapa: "https://www.google.com/maps/search/?api=1&query=R.+31+de+Janeiro+8+B,+2775-295+Parede",
  // Horas de abertura por dia da semana (0 = domingo). Serve só para o chat
  // avisar que a loja está fechada. O texto do horário está em assistente.js.
  horas: {
    0: [],
    1: [["09:30", "19:30"]],
    2: [["09:30", "19:30"]],
    3: [["09:30", "19:30"]],
    4: [["09:30", "19:30"]],
    5: [["09:30", "19:30"]],
    6: [["09:30", "13:30"], ["15:00", "18:00"]],
  },
};

export const SEGUROS = {
  // Acordo direto: a comparticipação é feita na loja.
  diretos: [
    { nome: "Multicare", novo: true },
    { nome: "Médis" },
    { nome: "AdvanceCare" },
    { nome: "Allianz" },
    { nome: "Tranquilidade" },
    { nome: "Victoria" },
    { nome: "Future Healthcare" },
  ],
  outros: ["Ageas", "Lusitânia Seguros", "CGD"],
  desconto: ["Medicare", "ADM", "SAMS", "ACP", "SAD GNR", "ADSE"],
};

/* Prazo de resposta aos pedidos de orçamento. Mudar nas cinco línguas:
   entra a meio da frase "Vamos preparar o seu orçamento e responder …". */
export const PRAZO_ORCAMENTO = {
  pt: "até ao fim do próximo dia útil",
  en: "by the end of the next working day",
  es: "antes del final del próximo día laborable",
  fr: "avant la fin du prochain jour ouvré",
  de: "bis zum Ende des nächsten Werktags",
};
