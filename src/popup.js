/* Popup dos 20%: uma vez por visitante a cada 30 dias, e nunca mais depois de
   deixar o email. Guarda só a data em que apareceu, ou "inscrito". */
const CHAVE = "optica13_popup";
const DIAS_30 = 30 * 864e5;

const gravar = (valor) => { try { localStorage.setItem(CHAVE, valor); } catch (e) {} };

export function podeMostrarPopup(agora = Date.now()) {
  try {
    const valor = localStorage.getItem(CHAVE);
    return valor !== "inscrito" && !(agora - Number(valor) < DIAS_30);
  } catch (e) {
    return true;
  }
}
export const popupVisto = (agora = Date.now()) => gravar(String(agora));
export const popupInscrito = () => gravar("inscrito");
