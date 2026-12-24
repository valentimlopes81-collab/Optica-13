/* Modelo único das 4 páginas para o Google (textos em paginasLocais.js).
   Usa só os estilos que o site já tem. */
import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight, ChevronDown, Clock, MapPin, Phone, Send } from "lucide-react";
import { LOJA } from "../data/loja";
import { SITE_URL, removeJsonLd, setJsonLd } from "../seo";
import { LIGACAO_BOTAO, PAGINAS_LOCAIS } from "./paginasLocais";

const BOTAO = "px-8 py-4 rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-2";
const VERDE = { color: "var(--forest)" };
const FOTOS_GALERIA = [5, 3]; // uma de sol e uma para graduar

function Botao({ b, principal, openBook }) {
  const classe = `${principal ? "btn-forest shadow-lg" : "btn-outline-forest"} ${BOTAO}`;
  if (b.marcar) return <button onClick={() => openBook(b.marcar)} className={classe}>{b.texto} <ArrowRight size={16} /></button>;
  if (b.pagina) return <Link to={`/${b.pagina}`} className={classe}>{b.texto}</Link>;
  const { texto, href, fora } = LIGACAO_BOTAO[b];
  return <a href={href} className={classe} {...(fora && { target: "_blank", rel: "noopener noreferrer" })}>{texto}</a>;
}

const Resposta = ({ r }) => [].concat(r).map((x, i) => {
  if (typeof x === "string") return x;
  const props = { key: i, className: "font-semibold underline", style: VERDE };
  return x.para.startsWith("/") ? <Link {...props} to={x.para}>{x.texto}</Link> : <a {...props} href={x.para}>{x.texto}</a>;
});

export default function PaginaLocal({ id, openBook, openGallery }) {
  const { t } = useTranslation();
  const p = PAGINAS_LOCAIS[id];
  const { titulo, pontos, numerado, nota } = p.bloco;

  useEffect(() => {
    setJsonLd("service-jsonld", {
      "@context": "https://schema.org",
      "@type": "Service",
      name: p.h1,
      description: p.frase,
      url: `${SITE_URL}/${id}`,
      areaServed: "Parede, Cascais",
      // A loja está descrita em public/index.html, com este mesmo @id.
      provider: { "@type": "Optician", "@id": `${SITE_URL}/#optician`, name: "Óptica 13" },
    });
    return () => removeJsonLd("service-jsonld");
  }, [id, p]);

  const Lista = numerado ? "ol" : "ul";
  const temFoto = p.galeria || p.foto;

  return (
    <div className="pt-28 pb-24 min-h-screen" style={{ background: "var(--cream)" }}>
      <div className="max-w-5xl mx-auto px-6">
        <div className="text-center mb-20 fade-up">
          <h1 className="font-display mb-6" style={{ fontSize: "clamp(2.2rem,4.4vw,3.4rem)", color: "var(--forest)", lineHeight: 1.1, textWrap: "balance" }}>{p.h1}</h1>
          <p className="text-base leading-relaxed mx-auto mb-10" style={{ maxWidth: 620, color: "var(--forest-light)" }}>{p.frase}</p>
          <div className="flex flex-col sm:flex-row justify-center gap-4">
            {p.botoes.map((b, i) => <Botao key={i} b={b} principal={i === 0} openBook={openBook} />)}
          </div>
        </div>

        <div className={`mb-20 fade-up-1 ${temFoto ? "grid lg:grid-cols-2 gap-12 lg:gap-16 items-center" : "max-w-2xl mx-auto p-8 rounded-2xl bg-white border"}`} style={{ borderColor: "var(--mist)" }}>
          {p.foto && (
            <div className="relative rounded-3xl overflow-hidden shadow-xl h-[360px] lg:h-[460px] img-zoom">
              <img src={p.foto.src} alt={p.foto.alt} width={p.foto.largura} height={p.foto.altura} loading="lazy" decoding="async" className="w-full h-full object-cover" />
            </div>
          )}
          {p.galeria && (
            <div className="text-center">
              <div className="grid grid-cols-2 gap-3 mb-5">
                {FOTOS_GALERIA.map((n) => (
                  <button key={n} onClick={openGallery} aria-label="Ver galeria" className="relative overflow-hidden img-zoom" style={{ aspectRatio: "3 / 4" }}>
                    <img src={`/fotos/raybanmeta/gallery-${n}-thumb.webp`} alt="Óculos Ray-Ban Meta" width={480} height={640} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
              <button onClick={openGallery} className="text-sm font-semibold underline" style={VERDE}>Ver galeria</button>
            </div>
          )}
          <div>
            <h2 className="font-display text-2xl font-semibold mb-6" style={VERDE}>{titulo}</h2>
            <Lista className="space-y-4 text-base leading-relaxed" style={{ color: "#555" }}>
              {pontos.map((x, i) => (
                <li key={i} className="flex items-start gap-3">
                  {numerado
                    ? <span className="w-5 font-semibold flex-shrink-0" style={{ color: "var(--gold)" }}>{i + 1}.</span>
                    : <span className="w-1.5 h-1.5 mt-2.5 rounded-full flex-shrink-0" style={{ background: "var(--gold)" }} />}
                  <span>{Array.isArray(x) ? <><strong>{x[0]}:</strong> {x[1]}</> : x}</span>
                </li>
              ))}
            </Lista>
            {nota && <p className="text-sm mt-6" style={{ color: "#666" }}>{nota}</p>}
          </div>
        </div>

        <div className="mb-20 fade-up-2 max-w-2xl mx-auto">
          <h2 className="font-display text-2xl font-semibold mb-6 text-center" style={VERDE}>Perguntas frequentes</h2>
          {p.perguntas.map(([q, r]) => (
            <details key={q} className="group border-b" style={{ borderColor: "var(--mist)" }}>
              <summary className="flex items-center justify-between gap-4 py-5 cursor-pointer list-none font-semibold" style={VERDE}>
                {q}
                <ChevronDown size={18} className="flex-shrink-0 transition-transform group-open:rotate-180" />
              </summary>
              <p className="text-sm leading-relaxed pb-5" style={{ color: "#555" }}><Resposta r={r} /></p>
            </details>
          ))}
        </div>

        <div className="fade-up-3 p-8 rounded-2xl bg-white border grid sm:grid-cols-2 lg:flex lg:justify-between gap-8 text-sm" style={{ borderColor: "var(--mist)", color: "#555" }}>
          {[
            [MapPin, <>{LOJA.morada}<br />{LOJA.codigoPostal}<br /><a href={LOJA.mapa} target="_blank" rel="noopener noreferrer" className="font-semibold underline" style={VERDE}>Ver no mapa</a></>],
            [Clock, <>{t("footer.hoursWeek")}<br />{t("footer.hoursSat")}</>],
            [Phone, <a href={LIGACAO_BOTAO.telefone.href} className="font-semibold underline" style={VERDE}>{LOJA.telefone}</a>],
            [Send, <>WhatsApp<br /><a href={LIGACAO_BOTAO.whatsapp.href} target="_blank" rel="noopener noreferrer" className="font-semibold underline" style={VERDE}>{LOJA.whatsapp}</a></>],
          ].map(([Icone, conteudo], i) => (
            <div key={i} className="flex items-start gap-3">
              <Icone size={16} className="mt-0.5 flex-shrink-0" style={{ color: "var(--gold)" }} />
              <div className="leading-relaxed lg:whitespace-nowrap">{conteudo}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
