/* Dias e horas que se podem escolher nos calendários do site. Os feriados e os
   dias com horário especial vêm de src/data/assistente.js, a mesma lista do chat. */
import { horaDeLisboa, lojaNoDia } from "./assistente/datas";

const HORAS_SEMANA = ["10:00", "10:30", "11:00", "11:30", "12:00", "12:30", "15:00", "15:30", "16:00", "16:30", "17:00", "17:30", "18:00", "18:30", "19:00"];
const HORAS_SABADO = ["10:30", "11:00", "11:30", "12:00", "12:30", "13:00", "15:00", "15:30", "16:00", "16:30", "17:00", "17:30"];
const ULTIMA_DA_MANHA = "12:30"; // nos dias "só de manhã"

const dois = (n) => String(n).padStart(2, "0");

/** Horas que se podem pedir num dia (vazio: o dia não se pode escolher). */
export function horasDoDia(dia, agora = new Date()) {
  if (!dia || dia.getDay() === 0) return [];
  const data = `${dia.getFullYear()}-${dois(dia.getMonth() + 1)}-${dois(dia.getDate())}`;
  const hoje = horaDeLisboa(agora);
  const loja = lojaNoDia(data);
  if (data < hoje.data || loja === "fechada") return [];
  return (dia.getDay() === 6 ? HORAS_SABADO : HORAS_SEMANA).filter(
    (h) => (loja !== "manha" || h <= ULTIMA_DA_MANHA) && (data > hoje.data || h > hoje.hora)
  );
}

export const diaIndisponivel = (dia, agora) => horasDoDia(dia, agora).length === 0;
