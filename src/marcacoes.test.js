import { diaIndisponivel, horasDoDia } from "./marcacoes";

const AGORA = new Date("2026-12-20T12:00:00Z");
const horas = (a, m, d, agora = AGORA) => horasDoDia(new Date(a, m - 1, d), agora);

test("25/12/2026 e 01/01/2027: fechados", () => {
  expect(horas(2026, 12, 25)).toEqual([]);
  expect(diaIndisponivel(new Date(2027, 0, 1), AGORA)).toBe(true);
});
test("24 e 31/12/2026: só de manhã, até às 12:30", () => {
  [24, 31].forEach((d) => expect(horas(2026, 12, d)).toEqual(["10:00", "10:30", "11:00", "11:30", "12:00", "12:30"]));
});
test("02/01/2027: sábado normal", () => {
  expect(horas(2027, 1, 2)).toHaveLength(12);
  expect(horas(2027, 1, 2)).toContain("17:30");
});
test("26/03/2027 e 27/05/2027: abertos, com o horário normal", () => {
  expect(horas(2027, 3, 26)).toHaveLength(15);
  expect(horas(2027, 5, 27)).toHaveLength(15);
});
test("feriados sem data especial: fechados; vésperas dos outros anos: só de manhã", () => {
  expect(horas(2027, 6, 10)).toEqual([]);
  expect(horas(2027, 12, 8)).toEqual([]);
  expect(horas(2027, 12, 24).at(-1)).toBe("12:30");
});
test("domingos e dias passados: não se podem escolher", () => {
  expect(horas(2026, 12, 27)).toEqual([]);
  expect(horas(2026, 12, 19)).toEqual([]);
});
test("hoje: só as horas que faltam, e o dia fecha quando acabam (hora de Lisboa)", () => {
  expect(horas(2026, 12, 22, new Date("2026-12-22T17:45:00Z"))).toEqual(["18:00", "18:30", "19:00"]);
  expect(horas(2026, 12, 22, new Date("2026-12-22T19:00:00Z"))).toEqual([]);
  expect(horas(2026, 12, 24, new Date("2026-12-24T12:30:00Z"))).toEqual([]);
  expect(horas(2027, 7, 1, new Date("2027-07-01T17:45:00Z"))).toEqual(["19:00"]);
});
test("uma data especial aberta ganha ao feriado", () => {
  const { DATAS_ESPECIAIS } = require("./data/assistente");
  DATAS_ESPECIAIS.push({ data: "2027-06-10", loja: "normal", texto: {}, ativo: true });
  expect(horas(2027, 6, 10)).toHaveLength(15);
  DATAS_ESPECIAIS.pop();
});
