/* Peças comuns aos formulários do site. O envio está em ./enviarPedido.js. */
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Phone } from "lucide-react";
import { LOJA } from "../data/loja";
import { enviarPedido, nomeCompleto, novaReferencia, resumoPedido, simulado, whatsAppLoja } from "./enviarPedido";

/** Estado de um envio: "pronto" | "aEnviar" | "enviado" | "erro". */
export function usePedido() {
  const [estado, setEstado] = useState("pronto");
  const [referencia, setReferencia] = useState("");
  const [resumo, setResumo] = useState("");
  const ocupado = useRef(false);
  const armadilha = useRef(null);

  const enviar = async (campos) => {
    if (ocupado.current) return;
    ocupado.current = true;
    // A referência mantém-se nas novas tentativas, para a loja reconhecer repetidos.
    const ref = referencia || novaReferencia();
    setReferencia(ref);
    setEstado("aEnviar");
    try {
      setReferencia(await enviarPedido(campos, { referencia: ref, armadilha: armadilha.current?.value }));
      setEstado("enviado");
    } catch (e) {
      console.error("Pedido não enviado:", e);
      setResumo(resumoPedido(campos, ref));
      setEstado("erro");
    } finally {
      ocupado.current = false;
    }
  };
  const recomecar = () => { if (!ocupado.current) { setEstado("pronto"); setReferencia(""); } };

  return { estado, referencia, resumo, enviar, recomecar, armadilha, aEnviar: estado === "aEnviar", enviado: estado === "enviado", erro: estado === "erro" };
}

/** Campo invisível para pessoas; os robôs preenchem-no e o pedido não segue. */
export const Armadilha = ({ pedido }) => (
  <div aria-hidden="true" style={{ position: "absolute", left: "-9999px", width: 1, height: 1, overflow: "hidden" }}>
    <input ref={pedido.armadilha} type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
  </div>
);

const BOTAO = "px-4 py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2";

export function ErroEnvio({ pedido }) {
  const { t } = useTranslation();
  if (!pedido.erro) return null;
  return (
    <div role="alert" className="mt-5 p-5 rounded-xl border text-left" style={{ borderColor: "#c0392b", background: "#fff" }}>
      <p className="font-semibold mb-1" style={{ color: "#c0392b" }}>{t("pedido.erroTitulo")}</p>
      <p className="text-sm mb-4" style={{ color: "#555" }}>{t("pedido.erroTexto")}</p>
      <div className="grid sm:grid-cols-2 gap-3">
        <a href={`tel:${LOJA.telefoneLink}`} className={`btn-outline-forest ${BOTAO}`}><Phone size={15} /> {LOJA.telefone}</a>
        <a href={whatsAppLoja(pedido.resumo)} target="_blank" rel="noopener noreferrer" className={`btn-forest ${BOTAO}`}>WhatsApp</a>
      </div>
    </div>
  );
}

export function Referencia({ pedido }) {
  const { t } = useTranslation();
  return (
    <>
      <p className="text-sm mb-6" style={{ color: "#555" }}>
        {t("pedido.referencia")} <strong style={{ color: "var(--forest)" }}>{pedido.referencia}</strong>
      </p>
      {simulado() && <p className="text-xs mb-6 p-3 border" style={{ color: "#c0392b", borderColor: "#c0392b" }}>Pré-visualização: nada foi enviado.</p>}
    </>
  );
}

export const ErroCampo = ({ children }) => (children ? <p role="alert" className="text-xs mt-1.5" style={{ color: "#c0392b" }}>{children}</p> : null);

/** Lista de modelos (favoritos, quiz) para o cliente guardar. Não passa pela loja. */
export function PartilharLista({ titulo, itens }) {
  const { t } = useTranslation();
  const [copiado, setCopiado] = useState(null);
  const texto = [titulo, ...itens.map((p) => `• ${nomeCompleto(p)}: ${p.price} €`), "", "https://optica13.shop"].join("\n");
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
    } catch (e) {
      setCopiado(false);
    }
  };
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={copiar} className="btn-outline-forest px-3 py-3 text-xs font-semibold">{copiado ? t("pedido.copiada") : t("pedido.copiar")}</button>
        <a href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noopener noreferrer" className="btn-forest px-3 py-3 text-xs font-semibold text-center flex items-center justify-center">{t("pedido.porWhatsApp")}</a>
      </div>
      <p role="status" className="text-xs mt-2" style={{ color: "#c0392b" }}>{copiado === false ? t("pedido.copiarErro") : ""}</p>
    </>
  );
}

export function PedirOrcamento({ className = "btn-outline-forest px-8 py-4 rounded-xl font-semibold text-sm inline-flex items-center gap-2" }) {
  const { t, i18n } = useTranslation();
  return <Link to={`${i18n.language === "pt" ? "" : "/" + i18n.language}/orcamento`} className={className}>{t("pedido.pedirOrcamento")}</Link>;
}
