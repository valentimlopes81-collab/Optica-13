/* Textos das 4 páginas feitas para o Google. Só existem em português.
   O aspeto está em PaginaLocal.jsx. Para criar outra página, acrescentar
   também a rota em scripts/routes.mjs.

   Ray-Ban Meta: nunca indicar preço nem mensalidades.

   Botões: { marcar: serviço } | { pagina } | "whatsapp" | "telefone"
   Pontos: texto, ou [título, texto]. Respostas: texto, ou lista de pedaços
   em que { texto, para } é uma ligação. */
import { SERVICOS } from "../data/assistente";
import { LOJA, SEGUROS } from "../data/loja";
import { SITE_URL } from "../seo";

const outrosSeguros = SEGUROS.diretos.map((s) => s.nome).filter((n) => n !== "Multicare");

export const PAGINAS_LOCAIS = {
  "ray-ban-meta": {
    title: "Ray-Ban Meta em Cascais | Óptica 13, Parede",
    description: "Veja e experimente os Ray-Ban Meta na Óptica 13, na Parede, em Cascais. Versões de sol e para graduar, com aconselhamento na loja.",
    image: SITE_URL + "/fotos/raybanmeta.webp",
    h1: "Ray-Ban Meta na Parede, Cascais",
    frase: "Os óculos Ray-Ban com câmara, som e assistente de IA da Meta. Venha vê-los e experimentá-los na nossa loja.",
    botoes: [{ marcar: SERVICOS.rayban, texto: "Marcar visita" }, "whatsapp"],
    galeria: true,
    bloco: {
      titulo: "Na nossa loja",
      pontos: [
        ["Experimentar com calma", "vê como assentam e tira dúvidas com a nossa equipa."],
        ["De sol ou para graduar", "ajudamos a perceber qual a versão certa para si."],
        ["Exame de vista incluído", "gratuito na compra dos seus óculos."],
      ],
    },
    perguntas: [
      ["Posso ter Ray-Ban Meta com a minha graduação?", "Temos versões para graduar. Depende da sua graduação, por isso confirmamos consigo na loja."],
      ["Quanto custam?", "O preço depende do modelo e das lentes. Damos-lhe o valor na loja ou pelo WhatsApp."],
      ["É preciso marcar?", "Pode marcar uma visita para ser atendido com mais tempo."],
    ],
  },
  "otica-multicare": {
    title: "Ótica com Acordo Multicare em Cascais | Óptica 13",
    description: "A Óptica 13, na Parede, tem acordo direto com a Multicare. A comparticipação é feita na loja e paga só a sua parte.",
    image: SITE_URL + "/fotos/vant-seguranca.webp",
    h1: "Ótica com acordo Multicare na Parede, Cascais",
    frase: "Temos acordo direto com a Multicare. A comparticipação é feita na loja e paga só a sua parte.",
    botoes: [{ marcar: SERVICOS.exame, texto: "Marcar exame" }, { pagina: "orcamento", texto: "Pedir orçamento" }],
    foto: { src: "/fotos/vant-seguranca.webp", alt: "Óculos graduados sem aro", largura: 933, altura: 1400 },
    bloco: {
      titulo: "Como funciona",
      numerado: true,
      pontos: [
        "Traga o seu cartão Multicare e, se tiver, a receita.",
        "Vemos consigo as condições da sua apólice.",
        "Escolhe os óculos e paga só a sua parte.",
      ],
      nota: "O valor da comparticipação depende das condições da sua apólice.",
    },
    perguntas: [
      ["Tenho de pagar tudo e pedir o reembolso?", "Não. Com o acordo direto, a comparticipação é feita na loja."],
      ["Quanto é que a Multicare paga?", "Depende da sua apólice. Ajudamos a perceber as condições."],
      ["Têm acordo com outros seguros?", ["Sim: ", { texto: `${outrosSeguros.slice(0, -1).join(", ")} e ${outrosSeguros.at(-1)}`, para: "/seguros-e-acordos" }, "."]],
    ],
  },
  "lentes-de-contacto": {
    title: "Lentes de Contacto na Parede, Cascais | Óptica 13",
    description: "Consulta de adaptação de lentes de contacto na Óptica 13, na Parede. Inclui a oferta do primeiro par de lentes.",
    h1: "Lentes de contacto na Parede",
    frase: "Vai usar pela primeira vez ou quer mudar de lentes? Ajudamos a encontrar as certas para os seus olhos.",
    botoes: [{ marcar: SERVICOS.contacto, texto: "Marcar consulta" }, "whatsapp"],
    bloco: {
      titulo: "A consulta de adaptação",
      pontos: ["Avaliamos a sua visão e a adaptação aos vários materiais.", "O primeiro par de lentes é oferta.", "Acompanhamos a sua adaptação."],
    },
    perguntas: [
      ["Posso comprar lentes sem consulta?", "Para começar a usar lentes de contacto é necessária uma consulta de adaptação."],
      ["Há lentes para ver ao perto e ao longe?", "Sim. Na consulta vemos se são indicadas para si."],
      ["O que faço se tiver o olho vermelho ou com dor?", ["Retire as lentes e fale com um médico ou ligue para o SNS 24: ", { texto: "808 24 24 24", para: "tel:808242424" }, "."]],
    ],
  },
  "exame-visao-carta-de-conducao": {
    title: "Exame de Visão para a Carta de Condução, Parede | Óptica 13",
    description: "Vai tirar ou renovar a carta? Fazemos o exame de aptidão visual na Parede, em Cascais, e o relatório para o seu médico.",
    h1: "Exame de visão para a carta de condução",
    frase: "Vai tirar ou renovar a carta? Fazemos o exame de aptidão visual e entregamos o relatório para o seu médico.",
    botoes: [{ marcar: SERVICOS.carta, texto: "Marcar exame" }, "telefone"],
    bloco: {
      titulo: "O que avaliamos",
      pontos: ["Acuidade visual, com e sem correção", "Campo visual e visão periférica", "Cores e sensibilidade ao contraste"],
    },
    perguntas: [
      ["Passam o atestado médico?", "Não. Entregamos o relatório da visão, e é o seu médico que submete o atestado."],
      ["Devo levar os óculos?", "Sim, traga os óculos ou as lentes de contacto que usa para conduzir."],
    ],
  },
};

export const LIGACAO_BOTAO = {
  whatsapp: { texto: "Falar no WhatsApp", href: `https://wa.me/${LOJA.whatsappLink}`, fora: true },
  telefone: { texto: "Ligar", href: `tel:${LOJA.telefoneLink}` },
};
