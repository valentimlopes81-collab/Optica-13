/* ── EQUIPA DE APOIO: VERA + RODRIGO (assistentes virtuais, SEM IA) ──
   Só o chat: o que dizem está em src/data/assistente.js e a forma como
   escolhem a resposta em ./motor.js. Corre tudo no browser e nada do que o
   cliente escreve sai daqui. A conversa fica em sessionStorage, só durante
   a visita. O chat nunca muda de página nem abre a marcação sozinho: só
   quando o cliente carrega num botão. */
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Send, X } from "lucide-react";
import { ESTADO_INICIAL, carregar, ligacao, ligacaoWhatsApp, lojaAberta, responder, rotulo, saudar, servico, ui } from "./motor";
import { temFoto } from "../data/produtos";
import pt from "../i18n/locales/pt.json";
import en from "../i18n/locales/en.json";
import es from "../i18n/locales/es.json";
import fr from "../i18n/locales/fr.json";
import de from "../i18n/locales/de.json";

export const TEXTOS = { pt: pt.assistant, en: en.assistant, es: es.assistant, fr: fr.assistant, de: de.assistant };

const AGENT_META = {
  vera: { color: "var(--wine)", initial: "V" },
  rodrigo: { color: "var(--forest)", initial: "R" },
};

function AssistantAvatar({ agent, size = 22 }) {
  const meta = AGENT_META[agent];
  if (!meta) return null;
  return (
    <div
      aria-hidden="true"
      className="flex items-center justify-center flex-shrink-0"
      style={{ width: size, height: size, borderRadius: "50%", background: meta.color, color: "#fff", fontSize: Math.round(size * 0.46), fontWeight: 700 }}
    >
      {meta.initial}
    </div>
  );
}

const PILL = "inline-flex items-center px-3 py-1.5 min-h-[40px] sm:min-h-0 rounded-full text-xs font-semibold border transition-all hover:-translate-y-0.5 normal-case text-left";
const HINT_KEY = "optica13_assistant_hint";
const CHAT_KEY = "optica13_assistant_chat";

const lerSessao = (k) => { try { return sessionStorage.getItem(k); } catch (e) { return null; } };
const gravarSessao = (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) {} };
function conversaGuardada() {
  try {
    const c = JSON.parse(lerSessao(CHAT_KEY));
    if (c && Array.isArray(c.mensagens) && c.estado) return { mensagens: c.mensagens, estado: { ...ESTADO_INICIAL, ...c.estado } };
  } catch (e) {}
  return { mensagens: [], estado: ESTADO_INICIAL };
}

export default function Assistente({ lng = "pt", catalogo, setPage, openBook, openProduct, openGallery, onBloquearPopup }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [conversa, setConversa] = useState(conversaGuardada);
  const { mensagens, estado } = conversa;
  const activeAgent = estado.agente;
  const [showPicker, setShowPicker] = useState(!activeAgent);
  const logRef = useRef(null);
  const ultimaDoCliente = useRef(null);
  const panelRef = useRef(null);
  const launcherRef = useRef(null);
  const devolverFoco = useRef(false);
  const ctx = useMemo(() => ({ lng, textos: TEXTOS, catalogo }), [lng, catalogo]);

  useEffect(() => { gravarSessao(CHAT_KEY, JSON.stringify(conversa)); }, [conversa]);

  // O popup dos 20% não abre com o chat aberto nem depois de um alarme.
  useEffect(() => { onBloquearPopup?.(open || estado.alarme); }, [open, estado.alarme, onBloquearPopup]);

  // Balão de boas-vindas junto ao ícone (uma vez por sessão).
  const [showHint, setShowHint] = useState(false);
  const dismissHint = () => { setShowHint(false); gravarSessao(HINT_KEY, "1"); };
  const openChat = () => { setOpen(true); dismissHint(); };
  const minimizar = (foco = true) => { devolverFoco.current = foco; setOpen(false); };

  // Aparece ~3s depois de carregar, se ainda não foi fechado nem o chat aberto.
  useEffect(() => {
    if (lerSessao(HINT_KEY) === "1") return;
    const timer = setTimeout(() => { if (lerSessao(HINT_KEY) !== "1") setShowHint(true); }, 3000);
    return () => clearTimeout(timer);
  }, []);

  // Fechar o balão ao clicar fora dele (sem abrir o chat).
  useEffect(() => {
    if (!showHint) return;
    const onDown = (e) => { if (!e.target.closest?.("[data-assistant-hint]")) dismissHint(); };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [showHint]);

  // Teclado: o foco entra no chat ao abrir e volta ao ícone ao fechar.
  useEffect(() => {
    if (open) panelRef.current?.focus({ preventScroll: true });
    else if (devolverFoco.current) launcherRef.current?.focus({ preventScroll: true });
    devolverFoco.current = false;
  }, [open]);

  // Mostra a última pergunta no topo, para a resposta se ler do princípio.
  useEffect(() => {
    const log = logRef.current;
    if (!log) return;
    log.scrollTop = ultimaDoCliente.current ? ultimaDoCliente.current.offsetTop - 12 : log.scrollHeight;
    // O botão carregado desaparece: sem isto, o foco do teclado perdia-se.
    if (open && document.activeElement === document.body) log.focus({ preventScroll: true });
  }, [mensagens, open, showPicker]);

  /** Junta a resposta à conversa, com separador se mudou a pessoa. */
  const juntar = (novasDoCliente, resposta) =>
    setConversa((c) => {
      const lista = [...c.mensagens, ...novasDoCliente];
      let agente = c.estado.agente;
      for (const m of resposta.mensagens) {
        if (agente && m.agente !== agente) lista.push({ de: "divider", agente: m.agente });
        agente = m.agente;
        lista.push({ de: "bot", ...m });
      }
      return { mensagens: lista, estado: { ...resposta.estado, agente } };
    });

  const pickAgent = (agent) => {
    setShowPicker(false);
    juntar([], saudar(agent, { ...estado, assunto: estado.assunto }, ctx));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const texto = input.trim();
    if (!texto || !activeAgent) return;
    setInput("");
    juntar([{ de: "user", texto }], responder(texto, estado, ctx));
  };

  const handleBotao = (botao, msg) => {
    const [tipo, valor] = botao.split(":");
    if (tipo === "pagina") { minimizar(false); setPage(valor); return; }
    if (tipo === "galeria") { minimizar(false); openGallery(); return; }
    if (tipo === "marcar" && valor) { minimizar(false); openBook(servico(botao)); return; }
    juntar([{ de: "user", texto: rotulo(botao, ctx, msg.lng) }], carregar(botao, estado, ctx, msg.lng));
  };

  const verModelo = (p) => {
    setConversa((c) => ({ ...c, estado: { ...c.estado, modelo: p.name } }));
    minimizar(false);
    openProduct(p);
  };

  const renderBotao = (botao, msg) => {
    const urgente = botao === "112" || botao === "sns24";
    const texto = rotulo(botao, ctx, msg.lng);
    const style = urgente
      ? { borderColor: "var(--wine)", color: "#fff", background: "var(--wine)" }
      : { borderColor: "var(--forest)", color: "var(--forest)", background: "#fff" };
    const href = ligacao(botao, estado, msg.lng ? { ...ctx, lng: msg.lng } : ctx);
    if (href) {
      const fora = href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {};
      return <a key={botao} href={href} {...fora} className={PILL} style={style}>{texto}</a>;
    }
    return <button key={botao} type="button" onClick={() => handleBotao(botao, msg)} className={PILL} style={style}>{texto}</button>;
  };

  const renderProduto = (id) => {
    const p = catalogo.find((x) => x.id === id);
    if (!p) return null;
    return (
      <li key={id} className="flex items-center gap-3 p-2 border" style={{ background: "#fff", borderColor: "var(--mist)" }}>
        {temFoto(p) && <img
          src={p.image}
          alt={p.name}
          className="w-20 h-16 object-contain flex-shrink-0"
          style={{ background: "#f5f4f0" }}
          onError={(e) => { e.currentTarget.style.display = "none"; }}
        />}
        <div className="min-w-0 flex-1 normal-case">
          <p className="text-[11px] truncate" style={{ color: "#777" }}>{p.brand}</p>
          <p className="text-sm font-semibold leading-tight" style={{ color: "var(--forest)" }}>{p.name}</p>
          {p.isSaldo && <p className="text-[11px] mt-0.5" style={{ color: "var(--wine)" }}>{ui(ctx, "saldosEtiqueta")}</p>}
          <div className="flex items-center justify-between gap-2 mt-1">
            <span className="text-sm">€{p.price}</span>
            <button type="button" onClick={() => verModelo(p)} aria-label={`${ui(ctx, "botoes.verModelo")}: ${p.name}`} className="text-xs font-semibold underline py-1.5" style={{ color: "var(--wine)", textTransform: "none" }}>
              {ui(ctx, "botoes.verModelo")}
            </button>
          </div>
        </div>
      </li>
    );
  };

  const idxUltimaCliente = mensagens.map((m) => m.de).lastIndexOf("user");
  const idxAlarme = mensagens.map((m) => !!m.alarme).lastIndexOf(true);
  const nomeAgente = (a) => t("assistant." + a + ".name");

  return (
    <>
      {/* Balão de boas-vindas junto ao ícone (por cima, alinhado à direita) */}
      {!open && showHint && (
        <div data-assistant-hint className="assistente fixed bottom-24 right-4 sm:right-6 z-50" style={{ width: "min(240px, calc(100vw - 6rem))" }}>
          <div
            className="relative rounded-2xl shadow-2xl transition-transform hover:-translate-y-0.5"
            style={{ background: "#fff", border: "1px solid var(--mist)", color: "var(--forest)", fontFamily: "'Jost', system-ui, -apple-system, 'Segoe UI', sans-serif", textTransform: "none" }}
          >
            <button type="button" onClick={openChat} className="block w-full text-left px-4 py-3 pr-8 text-sm font-medium leading-snug normal-case">
              {t("assistant.hint")}
            </button>
            <button
              type="button"
              onClick={dismissHint}
              aria-label={t("common.close")}
              className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full flex items-center justify-center transition-colors hover:bg-black/10"
              style={{ color: "#999" }}
            >
              <X size={13} />
            </button>
            {/* Bico a apontar para o ícone (canto inferior direito) */}
            <span className="absolute w-3 h-3 rotate-45" style={{ background: "#fff", borderRight: "1px solid var(--mist)", borderBottom: "1px solid var(--mist)", bottom: "-7px", right: "22px" }} />
          </div>
        </div>
      )}

      {/* Ícone do apoio — canto inferior direito (duo Vera + Rodrigo) */}
      {!open && (
        <button
          ref={launcherRef}
          type="button"
          onClick={openChat}
          aria-label={t("assistant.pickerTitle")}
          className="assistente fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full shadow-2xl transition-transform hover:scale-110"
          style={{ background: "var(--forest)" }}
        >
          <span className="absolute" style={{ left: 7, top: 7 }}><AssistantAvatar agent="vera" size={26} /></span>
          <span className="absolute" style={{ right: 7, bottom: 7, boxShadow: "0 0 0 2px var(--forest)", borderRadius: "50%" }}><AssistantAvatar agent="rodrigo" size={26} /></span>
        </button>
      )}

      {/* Painel de chat */}
      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label={ui(ctx, "conversaRotulo")}
          tabIndex={-1}
          onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); minimizar(); } }}
          className="assistente fixed bottom-6 right-4 sm:right-6 z-[60] flex flex-col rounded-2xl overflow-hidden shadow-2xl"
          style={{
            background: "white",
            border: "1px solid var(--mist)",
            width: "min(360px, calc(100vw - 2rem))",
            height: "min(560px, calc(100vh - 2rem))",
            // Chat legível: fonte com minúsculas (Nord é só maiúsculas) e sem uppercase.
            fontFamily: "'Jost', system-ui, -apple-system, 'Segoe UI', sans-serif",
            textTransform: "none",
          }}
        >
          {/* Cabeçalho */}
          <div className="assistente-topo flex items-center justify-between px-5 py-4 flex-shrink-0" style={{ background: "var(--forest)", color: "#fff" }}>
            {showPicker || !activeAgent ? (
              <p className="font-semibold text-sm leading-tight">Óptica 13</p>
            ) : (
              <div className="flex items-center gap-2.5 min-w-0">
                <AssistantAvatar agent={activeAgent} size={30} />
                <div className="min-w-0">
                  <p className="font-semibold text-sm leading-tight truncate">{nomeAgente(activeAgent)}</p>
                  <p className="text-[11px] opacity-80 leading-tight normal-case truncate">{ui(ctx, "virtual")}</p>
                </div>
              </div>
            )}
            <div className="flex items-center gap-1 flex-shrink-0">
              {activeAgent && (
                <button type="button" onClick={() => setShowPicker(!showPicker)} className="text-xs font-semibold underline opacity-90 hover:opacity-100 px-1.5 py-2" style={{ textTransform: "none" }}>
                  {t(showPicker ? "assistant.backToChat" : "assistant.switchLink")}
                </button>
              )}
              <button type="button" onClick={() => minimizar()} aria-label={t("common.close")} className="w-8 h-8 rounded-full flex items-center justify-center transition-colors hover:bg-white/15">
                <X size={16} />
              </button>
            </div>
          </div>

          {showPicker ? (
            /* Seletor: Vera ou Rodrigo */
            <div className="flex-1 overflow-y-auto scrollbar-hide p-4 space-y-3" style={{ background: "var(--cream-dark)" }}>
              <p className="font-semibold text-base mb-0.5 normal-case" style={{ color: "var(--forest)" }}>{t("assistant.pickerTitle")}</p>
              <p className="text-xs mb-3 normal-case" style={{ color: "#777" }}>{t("assistant.pickerSubtitle")}</p>
              {["vera", "rodrigo"].map((agent) => (
                <button key={agent} type="button" onClick={() => pickAgent(agent)} className="w-full text-left p-4 rounded-2xl border transition-all hover:-translate-y-0.5" style={{ borderColor: "var(--mist)", background: "#fff" }}>
                  <div className="flex items-center gap-3 mb-2">
                    <AssistantAvatar agent={agent} size={40} />
                    <div>
                      <p className="font-semibold text-sm normal-case" style={{ color: "var(--forest)" }}>{nomeAgente(agent)}</p>
                      <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--gold)" }}>{t("assistant." + agent + ".role")}</p>
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed mb-3 normal-case" style={{ color: "#666" }}>{t("assistant." + agent + ".desc")}</p>
                  <p className="text-xs font-semibold normal-case" style={{ color: "var(--forest)" }}>{t("assistant." + agent + ".cta")} →</p>
                </button>
              ))}
            </div>
          ) : (
            /* Mensagens */
            <div
              ref={logRef}
              role="log"
              aria-live="polite"
              aria-label={ui(ctx, "conversaRotulo")}
              tabIndex={0}
              className="relative flex-1 overflow-y-auto scrollbar-hide p-4 space-y-3"
              style={{ background: "var(--cream-dark)" }}
            >
              {mensagens.map((msg, idx) => {
                if (msg.de === "divider") {
                  return (
                    <div key={idx} className="flex justify-center my-1">
                      <span className="text-[10px] font-semibold tracking-wide px-3 py-1 rounded-full normal-case" style={{ color: "#666", background: "var(--mist)" }}>
                        {t("assistant.switchedTo" + (msg.agente === "vera" ? "Vera" : "Rodrigo"))}
                      </span>
                    </div>
                  );
                }
                const doCliente = msg.de === "user";
                return (
                  <div key={idx} ref={idx === idxUltimaCliente ? ultimaDoCliente : undefined}>
                    <div className={`flex items-end gap-1.5 ${doCliente ? "justify-end" : "justify-start"}`}>
                      {!doCliente && <AssistantAvatar agent={msg.agente} size={20} />}
                      <div
                        lang={msg.lng}
                        className="max-w-[78%] px-3.5 py-2.5 text-sm leading-snug normal-case break-words"
                        style={
                          doCliente
                            ? { background: "var(--forest)", color: "#fff", borderRadius: "14px 14px 3px 14px" }
                            : { background: "#fff", color: "#333", border: `1px solid var(${msg.alarme ? "--wine" : "--mist"})`, borderRadius: "14px 14px 14px 3px", fontWeight: msg.alarme ? 600 : undefined }
                        }
                      >
                        {msg.texto}
                      </div>
                    </div>
                    {/* Depois de um alarme, os produtos mostrados antes desaparecem. */}
                    {msg.produtos?.length > 0 && idx > idxAlarme && <ul className="mt-2 ml-6 space-y-2">{msg.produtos.map(renderProduto)}</ul>}
                    {/* Só a última resposta tem botões, para não carregar num passo antigo. */}
                    {idx === mensagens.length - 1 && msg.botoes?.length > 0 && (
                      <div className="mt-3 ml-6 flex flex-wrap gap-2">{msg.botoes.map((b) => renderBotao(b, msg))}</div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Passar para uma pessoa: sempre visível */}
          <div className="px-3 pt-2 pb-2 flex-shrink-0 border-t text-center" style={{ borderColor: "var(--mist)", background: "#fff" }}>
            <a href={ligacaoWhatsApp(estado, ctx)} target="_blank" rel="noopener noreferrer" className="inline-block text-xs font-semibold underline py-1" style={{ color: "var(--wine)", textTransform: "none" }}>
              {ui(ctx, "botoes.equipa")}
            </a>
            {!lojaAberta() && <p className="text-[11px] leading-tight normal-case" style={{ color: "#666" }}>{ui(ctx, "foraDeHoras")}</p>}
          </div>

          {/* Campo de texto livre */}
          {!showPicker && (
            <form onSubmit={handleSubmit} className="flex items-center gap-2 px-3 pb-3 flex-shrink-0" style={{ background: "#fff" }}>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t("assistant.placeholder")}
                aria-label={t("assistant.placeholder")}
                autoComplete="off"
                maxLength={300}
                className="flex-1 min-w-0 px-3 py-2.5 rounded-xl border text-base sm:text-sm normal-case"
                style={{ borderColor: "var(--mist)" }}
              />
              <button type="submit" aria-label={ui(ctx, "enviar")} className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform hover:scale-105" style={{ background: "var(--forest)", color: "#fff" }}>
                <Send size={16} />
              </button>
            </form>
          )}
        </div>
      )}
    </>
  );
}
