/* ════════════════════════════════════════════════════════════════
   SINAIS DE ALARME — corre antes de tudo, nos dois assistentes.
   ----------------------------------------------------------------
   As regras das cinco línguas são sempre verificadas todas, seja qual
   for a língua do site. Cada regra é uma lista de grupos: dispara quando
   há pelo menos uma expressão de cada grupo. Na dúvida, é urgente: é
   preferível avisar a mais do que a menos.
   Os textos mostrados estão em src/i18n/locales, em assistant.alarme.
   ════════════════════════════════════════════════════════════════ */
import { palavras, encontrar } from "./texto";

const L = (s) => s.split("|").map((x) => x.trim()).filter(Boolean);

const REGRAS = {
  pt: {
    ignorar: L("exame de vista|exame à vista|consulta de vista|teste de vista|ácido hialurónico"),
    quimico: [[L("lixívia|ácido|químico|química|soda cáustica|amoníaco|detergente|desentupidor|diluente|acetona|cimento|cal|cloro|álcool|cola|supercola|produto de limpeza|inseticida|tinta|gasolina|decapante|spray"), L("olho|olhos|vista|vistas")]],
    urgente: [
      [L("perdi a visão|perdi visão|perdi a vista|perdeu a visão|perdeu a vista|perda de visão|perda da visão|perda súbita|fiquei cego|fiquei cega|ficou cego|ficou cega|fiquei sem ver|fiquei sem visão|fiquei sem vista|não vejo de um olho|não vejo do olho|não vê de um olho|não consigo ver de um olho|vejo tudo preto|vejo tudo escuro|visão desapareceu|vista desapareceu|visão apagou|vista apagou|fiquei às escuras")],
      [L("deixei de ver|deixou de ver|deixei de conseguir ver|não vejo nada|não consigo ver nada"), L("olho|olhos|visão|vista|de repente|repentinamente|subitamente|hoje|ontem|agora")],
      [L("de repente|repentino|repentina|repentinamente|súbito|súbita|subitamente|do nada"), L("visão|vista|vistas|ver|vejo|vê|olho|olhos")],
      [L("sombra|sombras|cortina|véu|mancha preta|mancha negra|mancha escura|manchas pretas|manchas escuras"), L("vejo|ver|vê|visão|vista|olho|olhos")],
      [L("clarão|clarões|flashes|relâmpagos|luzes a piscar|pontos luminosos|raios de luz")],
      [L("moscas volantes|corpos flutuantes")],
      [L("moscas|mosquitos|pontos pretos|pontinhos pretos"), L("vejo|ver|visão|vista|olho|olhos")],
      [L("visão dupla|visão a dobrar|vejo a dobrar|ver a dobrar|vejo tudo a dobrar|vejo dobrado|vejo duplo|ver duplo|vejo em duplicado|imagem dupla")],
      [L("dor forte|dores fortes|dor intensa|dor insuportável|dor horrível|dores horríveis|dor aguda|muita dor|muitas dores|dói muito|dói imenso|doem muito|dói-me muito"), L("olho|olhos|vista|vistas")],
      [L("pancada|murro|soco|bolada|levei com|bati com|bateu|golpe|cortei|corte|espetei|espetou|arranhei|arranhão|perfurou|objeto|corpo estranho|estilhaço|farpa|limalha|areia|faísca|entrou|saltou|queimei|queimadura|traumatismo|ferida|feri|sangue|sangrar|sangra"), L("olho|olhos")],
      [L("algo no olho|alguma coisa no olho|qualquer coisa no olho|vidro no olho|metal no olho|pó no olho|algo dentro do olho|preso no olho")],
    ],
    breve: [
      [L("vermelho|vermelhos|vermelhidão|inflamado|inflamados|infetado|infeção|inchado|inchados"), L("olho|olhos")],
      [L("conjuntivite|pus|remela|remelas|remeloso|fotofobia")],
      [L("sensibilidade à luz|sensível à luz|luz incomoda|luz dói|luz magoa")],
      [L("dor|dores|dói|doem|doer"), L("olho|olhos|vista|vistas")],
      [L("visão a piorar|vista a piorar|visão piorou|vista piorou|vejo cada vez pior|ver cada vez pior|vejo pior|a ver pior"), L("dia|dias|semana|semanas|ontem|hoje|depressa|rapidamente|rápido")],
    ],
  },
  en: {
    ignorar: L("eye test|eye exam|eye drops with hyaluronic acid|hyaluronic acid"),
    quimico: [[L("bleach|acid|chemical|chemicals|ammonia|detergent|drain cleaner|caustic|solvent|acetone|cement|lime|chlorine|alcohol|glue|superglue|cleaning product|oven cleaner|insecticide|paint|petrol|gasoline"), L("eye|eyes")]],
    urgente: [
      [L("lost vision|lost my vision|lost sight|lost my sight|loss of vision|vision loss|loss of sight|gone blind|went blind|going blind|can't see out of|cannot see out of|can't see from|cannot see from|everything went black|everything went dark")],
      [L("can't see anything|cannot see anything|stopped seeing"), L("eye|eyes|suddenly|today|now|vision")],
      [L("sudden|suddenly|all of a sudden|out of nowhere"), L("vision|sight|see|seeing|eye|eyes")],
      [L("shadow|shadows|curtain|veil|black spot|dark spot|black spots|dark spots"), L("vision|sight|see|seeing|eye|eyes")],
      [L("flashes of light|flashes|flashing lights|light flashes"), L("eye|eyes|vision|see|seeing|light|lights")],
      [L("floaters")],
      [L("double vision|seeing double|see double")],
      [L("severe pain|strong pain|intense pain|terrible pain|sharp pain|extreme pain|unbearable pain|awful pain|hurts a lot|hurts so much|hurts badly|very painful|excruciating"), L("eye|eyes")],
      [L("hit|punched|punch|blow|struck|poked|scratched|scratch|cut|pierced|object|foreign body|splinter|shard|sand|spark|burn|burned|burnt|injury|injured|bleeding|blood|got something|stuck|splashed"), L("eye|eyes")],
      [L("something in my eye|glass in my eye|metal in my eye")],
    ],
    breve: [
      [L("red|redness|bloodshot|inflamed|infected|infection|swollen"), L("eye|eyes")],
      [L("conjunctivitis|pink eye|pus|discharge|photophobia")],
      [L("sensitive to light|light sensitivity|sensitivity to light|light hurts")],
      [L("pain|painful|hurt|hurts|hurting|sore|ache|aching"), L("eye|eyes")],
      [L("vision getting worse|sight getting worse|vision is worse|vision worsening|seeing worse|vision worse"), L("day|days|week|weeks|yesterday|today|quickly|fast")],
    ],
  },
  es: {
    ignorar: L("examen de la vista|examen de vista|revisión de la vista|graduar la vista|ácido hialurónico"),
    quimico: [[L("lejía|ácido|químico|química|sosa cáustica|amoníaco|detergente|desatascador|disolvente|acetona|cemento|cal|cloro|alcohol|pegamento|producto de limpieza|insecticida|pintura|gasolina|spray"), L("ojo|ojos|vista")]],
    urgente: [
      [L("perdí la visión|perdí visión|perdí la vista|he perdido la visión|he perdido la vista|he perdido visión|perdido visión|pérdida de visión|pérdida de la visión|pérdida de vista|me quedé ciego|me quedé ciega|me he quedado ciego|me he quedado ciega|no veo de un ojo|no veo por un ojo|no veo con un ojo|lo veo todo negro|veo todo negro")],
      [L("dejé de ver|he dejado de ver|no veo nada|no puedo ver nada"), L("ojo|ojos|visión|vista|de repente|repentinamente|hoy|ayer|ahora")],
      [L("de repente|repentino|repentina|repentinamente|súbito|súbita|súbitamente|de golpe|de pronto"), L("visión|vista|ver|veo|ojo|ojos")],
      [L("sombra|sombras|cortina|velo|mancha negra|mancha oscura|manchas negras|manchas oscuras"), L("veo|ver|visión|vista|ojo|ojos")],
      [L("destellos|flashes|relámpagos|fogonazos|luces parpadeantes")],
      [L("moscas volantes|cuerpos flotantes")],
      [L("moscas|puntos negros"), L("veo|ver|visión|vista|ojo|ojos")],
      [L("visión doble|veo doble|ver doble")],
      [L("dolor fuerte|dolor muy fuerte|mucho dolor|dolor intenso|dolor insoportable|dolor horrible|dolor agudo|duele mucho|me duele muchísimo|duelen mucho"), L("ojo|ojos|vista")],
      [L("golpe|puñetazo|balonazo|pelotazo|me di con|corte|corté|clavé|clavó|arañazo|arañé|objeto|cuerpo extraño|astilla|esquirla|arena|chispa|entró|entrado|saltó|saltado|quemé|quemadura|traumatismo|herida|sangre|sangra"), L("ojo|ojos")],
      [L("algo en el ojo|cristal en el ojo|metal en el ojo|algo dentro del ojo")],
    ],
    breve: [
      [L("rojo|rojos|enrojecido|enrojecidos|inflamado|inflamados|infectado|infección|hinchado|hinchados"), L("ojo|ojos")],
      [L("conjuntivitis|pus|legaña|legañas|fotofobia")],
      [L("sensibilidad a la luz|sensible a la luz|molesta la luz|luz me molesta|duele la luz")],
      [L("dolor|dolores|duele|duelen"), L("ojo|ojos|vista")],
      [L("visión empeora|vista empeora|visión ha empeorado|vista ha empeorado|veo cada vez peor|veo peor"), L("día|días|semana|semanas|ayer|hoy|rápido|rápidamente")],
    ],
  },
  fr: {
    ignorar: L("examen de vue|examen de la vue|contrôle de la vue|test de vue|acide hyaluronique"),
    quimico: [[L("javel|eau de javel|acide|chimique|chimiques|soude caustique|soude|ammoniaque|détergent|déboucheur|solvant|acétone|ciment|chaux|chlore|alcool|colle|produit ménager|produit d'entretien|insecticide|peinture|essence|spray"), L("oeil|yeux")]],
    urgente: [
      [L("perdu la vue|perdu la vision|perdu de la vision|perte de vision|perte de la vision|perte de la vue|perte de vue|devenu aveugle|devenue aveugle|je ne vois plus|ne vois plus rien|vois plus d'un oeil|vois plus de l'oeil|vois rien d'un oeil|je vois tout noir")],
      [L("soudain|soudaine|soudainement|tout à coup|tout d'un coup|brusquement|brutale|brutalement|subitement|subite"), L("vision|vue|voir|vois|oeil|yeux")],
      [L("ombre|ombres|rideau|voile|tache noire|tache sombre|taches noires|taches sombres"), L("vois|voir|vision|vue|oeil|yeux|devant")],
      [L("éclairs|flashs|flashes|éclairs lumineux|lumières clignotantes"), L("vois|voir|vision|vue|oeil|yeux|lumineux|lumière")],
      [L("mouches volantes|corps flottants")],
      [L("mouches|points noirs"), L("vois|voir|vision|vue|oeil|yeux")],
      [L("vision double|vois double|voir double|vue double|vois en double")],
      [L("forte douleur|douleur forte|douleur intense|douleur très forte|douleur insupportable|douleur horrible|douleur aiguë|très mal|fait très mal|beaucoup mal|énormément mal"), L("oeil|yeux")],
      [L("coup|coup de poing|choc|ballon|balle|reçu|cogné|coupé|coupure|percé|planté|griffé|griffure|égratignure|objet|corps étranger|éclat|écharde|sable|étincelle|entré|brûlé|brûlure|traumatisme|blessé|blessure|sang|saigne"), L("oeil|yeux")],
      [L("quelque chose dans l'oeil|verre dans l'oeil|métal dans l'oeil")],
    ],
    breve: [
      [L("rouge|rouges|rougeur|enflammé|enflammés|infecté|infection|gonflé|gonflés"), L("oeil|yeux")],
      [L("conjonctivite|pus|photophobie")],
      [L("sensibilité à la lumière|sensible à la lumière|sensibles à la lumière|lumière me gêne|lumière fait mal")],
      [L("douleur|douleurs|douloureux|douloureuse|fait mal|font mal|ai mal|mal aux|mal à"), L("oeil|yeux")],
      [L("vision baisse|vue baisse|vision empire|vision s'aggrave|vois de moins en moins|vois de plus en plus mal|vois moins bien"), L("jour|jours|semaine|semaines|hier|aujourd'hui|vite|rapidement")],
    ],
  },
  de: {
    ignorar: L("sehtest|augenprüfung|hyaluronsäure"),
    quimico: [[L("bleiche|bleichmittel|chlorbleiche|säure|chemikalie|chemikalien|chemisch*|natronlauge|lauge|ammoniak|reinigungsmittel|putzmittel|rohrreiniger|lösungsmittel|verdünner|aceton|zement|kalk|chlor|alkohol|kleber|sekundenkleber|insektizid|benzin|wandfarbe|lack|spray|waschmittel"), L("auge|augen|ins auge")]],
    urgente: [
      [L("sehverlust|verlust der sehkraft|verlust des sehvermögens|sehkraft verloren|sehvermögen verloren|sicht verloren|erblindet|blind geworden|bin blind|sehe nichts mehr|sehe nicht mehr|sehe auf einem auge|sehe alles schwarz|kann nichts mehr sehen|kann nicht mehr sehen")],
      [L("plötzlich|plötzliche|plötzlicher|auf einmal|schlagartig"), L("sehen|sehe|sicht|sehkraft|auge|augen|blind")],
      [L("schatten|vorhang|schleier|schwarzer fleck|dunkler fleck|schwarze flecken|dunkle flecken"), L("sehe|sehen|sicht|auge|augen|blickfeld|sichtfeld")],
      [L("blitze|lichtblitze|lichtblitz|blitzen"), L("sehe|sehen|sicht|auge|augen|lichtblitze|lichtblitz")],
      [L("mouches volantes|fliegende mücken|glaskörpertrübung|glaskörperflocken")],
      [L("schwarze punkte|mücken"), L("sehe|sehen|sicht|auge|augen")],
      [L("doppelbilder|doppelt sehen|sehe doppelt|doppeltsehen|doppelsehen|sehe alles doppelt")],
      [L("starke schmerzen|starker schmerz|starken schmerzen|sehr starke schmerzen|heftige schmerzen|unerträgliche schmerzen|stechende schmerzen|große schmerzen|tut sehr weh|schmerzt sehr|tut extrem weh"), L("auge|augen")],
      [L("starke augenschmerzen|starken augenschmerzen|heftige augenschmerzen|sehr starke augenschmerzen")],
      [L("schlag|faustschlag|ball|gestoßen|getroffen|geschlagen|schnitt|geschnitten|gestochen|kratzer|gekratzt|gegenstand|fremdkörper|splitter|sand|funke|verbrannt|verbrennung|verletzung|verletzt|blut|blutet|etwas im|gespritzt|geflogen"), L("auge|augen")],
      [L("augenverletzung")],
    ],
    breve: [
      [L("rot|rote|rotes|roten|gerötet|gerötete|gerötetes|entzündet|entzündete|entzündetes|entzündung|geschwollen|geschwollenes"), L("auge|augen")],
      [L("bindehautentzündung|augenentzündung|eiter|eitrig|lichtempfindlich|lichtempfindlichkeit|lichtscheu|augenschmerzen")],
      [L("empfindlich gegen licht|licht tut weh|licht schmerzt")],
      [L("schmerz|schmerzen|schmerzt|tut weh|tun weh|weh"), L("auge|augen")],
      [L("sehe immer schlechter|sehe schlechter|sicht wird schlechter|sehkraft verschlechtert|sehen wird schlechter"), L("tag|tage|tagen|woche|wochen|gestern|heute|schnell")],
    ],
  },
};

// Formatos e cores de armação que se confundem com sintomas.
const IGNORAR_SEMPRE = L("cat eye|cat-eye|cateye|olho de gato|ojo de gato|oeil de chat|oeil-de-chat|katzenauge|katzenaugen|óculos vermelhos|armação vermelha|lentes vermelhas|aros vermelhos|red glasses|red frames|red sunglasses|gafas rojas|montura roja|lunettes rouges|monture rouge|rote brille|roten brille|rote fassung");

const preparar = (grupos) => grupos.map((regra) => regra.map((g) => g.map(palavras)));
const PRONTAS = Object.entries(REGRAS).map(([lng, r]) => ({
  lng,
  ignorar: [...IGNORAR_SEMPRE, ...r.ignorar].map(palavras),
  quimico: preparar(r.quimico),
  urgente: preparar(r.urgente),
  breve: preparar(r.breve),
}));

function semExpressoes(texto, expressoes) {
  let t = texto;
  for (const e of expressoes) {
    for (let m = encontrar(t, e, 0); m; m = encontrar(t, e, 0)) t = t.filter((_, i) => !m.posicoes.includes(i));
  }
  return t;
}

const dispara = (texto, regras) =>
  regras.some((regra) => regra.every((grupo) => grupo.some((e) => encontrar(texto, e, e.length > 1 ? 2 : 0))));

/**
 * Devolve null ou { nivel: "quimico" | "urgente" | "breve", lng }.
 * `lng` é a língua em que o cliente escreveu, dando preferência à do site.
 */
export function detetarAlarme(mensagem, lngSite = "pt") {
  const texto = palavras(mensagem);
  if (!texto.length) return null;
  const linguas = [...PRONTAS].sort((a, b) => (b.lng === lngSite) - (a.lng === lngSite));
  for (const nivel of ["quimico", "urgente", "breve"]) {
    for (const r of linguas) {
      if (dispara(semExpressoes(texto, r.ignorar), r[nivel])) return { nivel, lng: r.lng };
    }
  }
  return null;
}
