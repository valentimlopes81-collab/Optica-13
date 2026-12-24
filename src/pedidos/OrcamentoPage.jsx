/* ── PEDIDO DE ORÇAMENTO (/orcamento) ───────────────────────────
   Um passo por ecrã. Não calcula preços e não pede a receita nem a
   graduação: são dados de saúde e não podem passar pelo EmailJS. */
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { CheckCircle, Search, X } from "lucide-react";
import { PRAZO_ORCAMENTO } from "../data/loja";
import { normalizar } from "../assistente/texto";
import { SERVICO, TIPOS, emailValido, linhas, nomeCompleto, referenciaDoModelo, telefoneValido, whatsAppLoja } from "./enviarPedido";
import { Armadilha, ErroCampo, ErroEnvio, Referencia, usePedido } from "./Pedido";

const OPCOES = {
  tipo: ["graduados", "progressivos", "computador", "sol", "contacto", "naosei"],
  receita: ["recente", "antiga", "nao"],
  armacao: ["nova", "tenho", "modelo"],
  valor: ["ate150", "de150a300", "de300a500", "mais500", "semvalor"],
  outra: ["sim", "nao"],
  preferencia: ["whatsapp", "telefone", "email"],
};
const INICIAL = { tipo: "", receita: "", armacao: "", modelo: null, valor: "", seguro: "", outra: "", obs: "", nome: "", telefone: "", email: "", preferencia: "whatsapp", autorizo: false };

const CARTAO = "bg-white p-4 sm:p-5 rounded-2xl border text-left font-semibold hover:border-black transition-all w-full";
const CAMPO = "w-full px-4 py-3.5 rounded-xl border-2 bg-white text-base";

export default function OrcamentoPage({ catalogo, openBook }) {
  const { t, i18n } = useTranslation();
  const lng = i18n.language;
  const [params] = useSearchParams();
  const [r, setR] = useState(() => {
    const modelo = catalogo.find((p) => String(p.id) === params.get("modelo"));
    return modelo ? { ...INICIAL, armacao: "modelo", modelo } : INICIAL;
  });
  const [indice, setIndice] = useState(0);
  const [mostrarErros, setMostrarErros] = useState(false);
  const pedido = usePedido();
  const topo = useRef(null);
  const mudou = useRef(false);

  // Nas lentes de contacto não há armação para escolher.
  const passos = ["tipo", "receita", ...(r.tipo === "contacto" ? [] : ["armacao"]), "valor", "extras", "contacto"];
  const passo = passos[indice];

  useEffect(() => {
    if (!mudou.current) return;
    window.scrollTo(0, 0);
    topo.current?.focus({ preventScroll: true });
  }, [indice, pedido.enviado]);

  const ir = (n) => { mudou.current = true; setMostrarErros(false); setIndice(n); };
  const mudar = (campos) => setR((a) => ({ ...a, ...campos }));
  const escolher = (campo, valor, avancar) => { mudar({ [campo]: valor }); if (avancar) ir(indice + 1); };

  const erros = {
    nome: r.nome.trim() ? "" : t("pedido.erroNome"),
    telefone: telefoneValido(r.telefone) ? "" : t("pedido.erroTelefone"),
    email: emailValido(r.email) ? "" : t("pedido.erroEmail"),
    autorizo: r.autorizo ? "" : t("orcamento.erroAutorizo"),
  };
  const erro = (campo) => (mostrarErros ? erros[campo] : "");

  const enviar = (e) => {
    e.preventDefault();
    if (Object.values(erros).some(Boolean)) { setMostrarErros(true); return; }
    // A loja recebe sempre em português, seja qual for a língua do site.
    const pt = i18n.getFixedT("pt");
    const op = (campo) => (r[campo] ? pt(`orcamento.op.${campo}.${r[campo]}`) : "");
    mudou.current = true;
    pedido.enviar({
      tipo: TIPOS.orcamento,
      name: r.nome,
      phone: r.telefone,
      email: r.email,
      preferencia: op("preferencia"),
      service: SERVICO[TIPOS.orcamento],
      detalhes: linhas([
        ["O que procura", op("tipo")],
        ["Tem receita", op("receita")],
        ["Armação", r.tipo === "contacto" ? "" : op("armacao")],
        ["Modelo", r.tipo !== "contacto" && r.armacao === "modelo" && r.modelo ? `${nomeCompleto(r.modelo)} (ref. ${referenciaDoModelo(r.modelo)}, ${r.modelo.price} €)` : ""],
        ["Valor em mente", op("valor")],
        ["Seguro de saúde", r.seguro.trim() || "Não indicado"],
        ["Já tem orçamento de outra ótica", op("outra") || "Não indicado"],
        ["Observações", r.obs.trim()],
        ["Autorizou o uso dos dados para resposta", "Sim"],
        ["Língua do site", lng.toUpperCase()],
      ]),
    });
  };

  const opcoes = (campo, avancar = () => true) => (
    <div className="grid gap-3">
      {OPCOES[campo].map((o) => (
        <button
          key={o}
          type="button"
          aria-pressed={r[campo] === o}
          onClick={() => escolher(campo, o, avancar(o))}
          className={CARTAO}
          style={{ borderColor: r[campo] === o ? "var(--forest)" : "var(--mist)", boxShadow: r[campo] === o ? "inset 0 0 0 1px var(--forest)" : "none" }}
        >
          {t(`orcamento.op.${campo}.${o}`)}
        </button>
      ))}
    </div>
  );
  const pequenas = (campo) => (
    <div className="flex flex-wrap gap-2">
      {OPCOES[campo].map((o) => (
        <button
          key={o}
          type="button"
          aria-pressed={r[campo] === o}
          onClick={() => mudar({ [campo]: r[campo] === o && campo === "outra" ? "" : o })}
          className="px-5 py-3 rounded-xl border-2 text-sm font-semibold"
          style={r[campo] === o ? { background: "var(--forest)", color: "#fff", borderColor: "var(--forest)" } : { background: "#fff", borderColor: "var(--mist)" }}
        >
          {t(`orcamento.op.${campo}.${o}`)}
        </button>
      ))}
    </div>
  );

  // Continua-se com um botão só onde escolher não chega para avançar.
  const continuar =
    (passo === "receita" && r.receita === "nao") ||
    (passo === "armacao" && r.armacao === "modelo" && r.modelo) ||
    passo === "extras";

  return (
    <div className="pt-28 pb-24 min-h-screen" style={{ background: "var(--cream)" }}>
      <div className="max-w-2xl mx-auto px-6">
        <h1 className="font-display text-center mb-3" style={{ fontSize: "clamp(1.4rem,4vw,2.8rem)", color: "var(--forest)", lineHeight: 1.15 }}>
          {t("orcamento.h1")}
        </h1>

        {pedido.enviado ? (
          <div className="text-center mt-10">
            <CheckCircle size={44} className="mx-auto mb-5" style={{ color: "#16a34a" }} />
            <h2 ref={topo} tabIndex={-1} className="font-display text-2xl font-semibold mb-3 outline-none" style={{ color: "var(--forest)" }}>{t("pedido.recebido")}</h2>
            <p className="text-base leading-relaxed mb-5" style={{ color: "#555" }}>{t("orcamento.fim", { prazo: PRAZO_ORCAMENTO[lng] || PRAZO_ORCAMENTO.pt })}</p>
            <Referencia pedido={pedido} />
            {r.receita === "nao" ? (
              <div className="p-6 rounded-2xl border bg-white" style={{ borderColor: "var(--mist)" }}>
                <p className="text-sm mb-4" style={{ color: "#555" }}>{t("orcamento.semReceita")}</p>
                <button type="button" onClick={() => openBook("Consulta de Optometria")} className="btn-forest px-6 py-3.5 rounded-xl font-semibold text-sm">{t("header.book")}</button>
              </div>
            ) : (
              <div className="p-6 rounded-2xl border bg-white" style={{ borderColor: "var(--mist)" }}>
                <p className="text-sm mb-4" style={{ color: "#555" }}>{t("orcamento.receitaTexto")}</p>
                <a href={whatsAppLoja(t("orcamento.receitaMensagem", { referencia: pedido.referencia }))} target="_blank" rel="noopener noreferrer" className="btn-forest px-6 py-3.5 rounded-xl font-semibold text-sm inline-block">{t("orcamento.receitaBotao")}</a>
              </div>
            )}
          </div>
        ) : (
          <>
            <p className="text-center text-sm mb-8" style={{ color: "#666" }}>{t("orcamento.sub")}</p>
            <div className="mb-8">
              <p className="text-xs font-semibold mb-2" style={{ color: "#777" }}>{t("orcamento.passo", { n: indice + 1, total: passos.length })}</p>
              <div role="progressbar" aria-valuemin={1} aria-valuemax={passos.length} aria-valuenow={indice + 1} aria-label={t("orcamento.progresso")} className="h-1.5 w-full" style={{ background: "var(--mist)" }}>
                <div className="h-full transition-all duration-300" style={{ width: `${((indice + 1) / passos.length) * 100}%`, background: "var(--forest)" }} />
              </div>
            </div>
            <h2 ref={topo} tabIndex={-1} className="font-display text-xl sm:text-2xl font-semibold mb-5 outline-none" style={{ color: "var(--forest)" }}>{t(`orcamento.q.${passo}`)}</h2>

            {["tipo", "valor"].includes(passo) && opcoes(passo)}

            {passo === "receita" && (
              <>
                {opcoes("receita", (o) => o !== "nao")}
                {r.receita === "nao" && <p role="status" className="mt-4 p-4 rounded-xl border bg-white text-sm" style={{ borderColor: "var(--mist)", color: "#555" }}>{t("orcamento.semReceita")}</p>}
              </>
            )}

            {passo === "armacao" && (
              <>
                {opcoes("armacao", (o) => o !== "modelo")}
                {r.armacao === "modelo" && <EscolherModelo catalogo={catalogo} modelo={r.modelo} onEscolher={(modelo) => mudar({ modelo })} />}
              </>
            )}

            {passo === "extras" && (
              <div className="space-y-6">
                <div>
                  <label htmlFor="orc-seguro" className="block text-sm font-semibold mb-2">{t("orcamento.seguro")}</label>
                  <input id="orc-seguro" type="text" maxLength={80} value={r.seguro} onChange={(e) => mudar({ seguro: e.target.value })} className={CAMPO} style={{ borderColor: "var(--mist)" }} />
                </div>
                <div role="group" aria-labelledby="orc-outra">
                  <p id="orc-outra" className="text-sm font-semibold mb-2">{t("orcamento.outra")}</p>
                  {pequenas("outra")}
                </div>
                <div>
                  <label htmlFor="orc-obs" className="block text-sm font-semibold mb-2">{t("orcamento.obs")}</label>
                  <textarea id="orc-obs" rows={3} maxLength={1000} aria-describedby="orc-aviso" value={r.obs} onChange={(e) => mudar({ obs: e.target.value })} className={`${CAMPO} resize-none`} style={{ borderColor: "var(--mist)" }} />
                  <p id="orc-aviso" className="text-xs mt-1" style={{ color: "#777" }}>{t("orcamento.aviso")}</p>
                </div>
              </div>
            )}

            {passo === "contacto" && (
              <form onSubmit={enviar} noValidate className="space-y-4">
                {[
                  ["nome", "text", "name", "namePlaceholder"],
                  ["telefone", "tel", "tel", "phonePlaceholder"],
                  ["email", "email", "email", "emailPlaceholder"],
                ].map(([campo, type, auto, rotulo]) => (
                  <div key={campo}>
                    <label htmlFor={`orc-${campo}`} className="block text-sm font-semibold mb-2">{t(`booking.${rotulo}`)}</label>
                    <input id={`orc-${campo}`} type={type} autoComplete={auto} maxLength={120} aria-invalid={!!erro(campo)} value={r[campo]} onChange={(e) => mudar({ [campo]: e.target.value })} className={CAMPO} style={{ borderColor: erro(campo) ? "#c0392b" : "var(--mist)" }} />
                    <ErroCampo>{erro(campo)}</ErroCampo>
                  </div>
                ))}
                <div role="group" aria-labelledby="orc-pref">
                  <p id="orc-pref" className="text-sm font-semibold mb-2">{t("orcamento.preferencia")}</p>
                  {pequenas("preferencia")}
                </div>
                <div>
                  <label className="flex items-start gap-3 text-sm leading-relaxed">
                    <input type="checkbox" checked={r.autorizo} onChange={(e) => mudar({ autorizo: e.target.checked })} className="mt-1 w-5 h-5 flex-shrink-0" />
                    <span>
                      {t("orcamento.autorizo")}{" "}
                      <a href={`${lng === "pt" ? "" : "/" + lng}/terms#privacidade`} target="_blank" rel="noopener noreferrer" className="underline font-semibold">{t("orcamento.politica")}</a>
                    </span>
                  </label>
                  <ErroCampo>{erro("autorizo")}</ErroCampo>
                </div>
                <Armadilha pedido={pedido} />
                <div className="flex gap-3 pt-2">
                  <button type="button" onClick={() => ir(indice - 1)} disabled={pedido.aEnviar} className="btn-outline-forest px-6 py-4 rounded-xl font-semibold text-sm">{t("booking.back")}</button>
                  <button type="submit" disabled={pedido.aEnviar} className="btn-forest flex-1 py-4 rounded-xl font-semibold text-sm disabled:opacity-50">{pedido.aEnviar ? t("booking.sending") : t("booking.confirm")}</button>
                </div>
                <ErroEnvio pedido={pedido} />
              </form>
            )}

            {passo !== "contacto" && (indice > 0 || continuar) && (
              <div className="flex gap-3 mt-8">
                {indice > 0 && <button type="button" onClick={() => ir(indice - 1)} className="btn-outline-forest px-6 py-4 rounded-xl font-semibold text-sm">{t("booking.back")}</button>}
                {continuar && <button type="button" onClick={() => ir(indice + 1)} className="btn-forest flex-1 py-4 rounded-xl font-semibold text-sm">{t("booking.continue")}</button>}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function EscolherModelo({ catalogo, modelo, onEscolher }) {
  const { t } = useTranslation();
  const [texto, setTexto] = useState("");
  const achados = useMemo(() => {
    const partes = normalizar(texto).split(" ").filter(Boolean);
    if (!partes.length) return [];
    return catalogo.filter((p) => { const alvo = normalizar(`${p.brand} ${p.name} ${p.codigo || ""}`); return partes.every((x) => alvo.includes(x)); }).slice(0, 8);
  }, [texto, catalogo]);

  if (modelo) {
    return (
      <div className="mt-4 p-4 rounded-xl border bg-white flex items-center justify-between gap-3" style={{ borderColor: "var(--forest)" }}>
        <p className="text-sm font-semibold min-w-0">{nomeCompleto(modelo)} · {modelo.price} €</p>
        <button type="button" onClick={() => onEscolher(null)} aria-label={t("orcamento.trocarModelo")} className="w-10 h-10 flex-shrink-0 flex items-center justify-center"><X size={16} /></button>
      </div>
    );
  }
  return (
    <div className="mt-4">
      <label htmlFor="orc-modelo" className="block text-sm font-semibold mb-2">{t("orcamento.procurar")}</label>
      <div className="relative">
        <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2" style={{ color: "#999" }} />
        <input id="orc-modelo" type="search" autoComplete="off" value={texto} onChange={(e) => setTexto(e.target.value)} className={CAMPO} style={{ borderColor: "var(--mist)", paddingLeft: 44 }} />
      </div>
      <ul className="mt-2 bg-white">
        {achados.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => onEscolher(p)} className="w-full text-left px-4 py-3 border border-t-0 text-sm flex justify-between gap-3 hover:bg-gray-50" style={{ borderColor: "var(--mist)" }}>
              <span className="min-w-0">{nomeCompleto(p)}</span><span className="font-semibold whitespace-nowrap">{p.price} €</span>
            </button>
          </li>
        ))}
      </ul>
      {texto.trim() && !achados.length && <p role="status" className="text-sm mt-2" style={{ color: "#777" }}>{t("orcamento.semModelos")}</p>}
    </div>
  );
}
