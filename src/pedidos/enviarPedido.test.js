import { EMAILJS, TIPOS, emailValido, enviarPedido, novaReferencia, resumoPedido, telefoneValido } from "./enviarPedido";
import pt from "../i18n/locales/pt.json";
import en from "../i18n/locales/en.json";
import es from "../i18n/locales/es.json";
import fr from "../i18n/locales/fr.json";
import de from "../i18n/locales/de.json";

const pedido = (extra) => ({ tipo: TIPOS.marcacao, nome: "Ana", telefone: "912345678", email: "ana@exemplo.pt", assunto: "Consulta de Optometria", data_hora: "terça-feira, 05/01/2027, às 10:00", detalhes: "Serviço: Consulta de Optometria", ...extra });
const corpo = () => JSON.parse(global.fetch.mock.calls[0][1].body);

beforeEach(() => {
  EMAILJS.modeloLoja = "template_teste";
  global.fetch = jest.fn(() => Promise.resolve({ ok: true, status: 200 }));
});

test("envia todos os campos e nunca um destinatário", async () => {
  const ref = await enviarPedido(pedido());
  const { template_id, template_params: p } = corpo();
  expect(template_id).toBe("template_teste");
  expect(Object.keys(p).sort()).toEqual(["assunto", "data_hora", "detalhes", "email", "nome", "preferencia", "referencia", "telefone", "tipo"]);
  expect(p).toMatchObject({ telefone: "912345678", tipo: "Pedido de marcação", preferencia: "Não indicado", referencia: ref });
});
test("o mesmo pedido não segue duas vezes", async () => {
  const p = pedido({ nome: "Repetido" });
  const a = await enviarPedido(p);
  expect(await enviarPedido(p)).toBe(a);
  expect(global.fetch).toHaveBeenCalledTimes(1);
});
test("falha dá erro e deixa tentar de novo", async () => {
  global.fetch.mockResolvedValueOnce({ ok: false, status: 429 });
  const p = pedido({ nome: "Falha" });
  await expect(enviarPedido(p)).rejects.toThrow("429");
  await enviarPedido(p);
  expect(global.fetch).toHaveBeenCalledTimes(2);
});
test("sem ID do modelo dá erro, não finge que enviou", async () => {
  EMAILJS.modeloLoja = "";
  await expect(enviarPedido(pedido({ nome: "Sem modelo" }))).rejects.toThrow("modelo");
  expect(global.fetch).not.toHaveBeenCalled();
});
test("robô não gasta envios", async () => {
  await enviarPedido(pedido({ nome: "Robô" }), { armadilha: "http://x" });
  expect(global.fetch).not.toHaveBeenCalled();
});
test("referência curta", () => expect(novaReferencia()).toMatch(/^O13-[2-9A-HJKMNP-Z]{4}$/));
test("resumo para o WhatsApp", () => expect(resumoPedido(pedido(), "O13-7F3K")).toMatch(/Telefone: 912345678[\s\S]*às 10:00[\s\S]*O13-7F3K/));

test.each([["912 345 678", true], ["214578119", true], ["+351 912 345 678", true], ["00351912345678", true], ["+44 7911 123456", true], ["12345", false], ["812345678", false], ["", false], ["+351 123", false], ["abc", false]])("telefone %s", (n, v) => expect(telefoneValido(n)).toBe(v));
test.each([["a@b.pt", true], [" a@b.pt ", true], ["a@b", false], ["a b@c.pt", false], ["a@b.pt,c@d.pt", false], ["", false]])("email %s", (n, v) => expect(emailValido(n)).toBe(v));

const chaves = (o, p = "") => Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? chaves(v, `${p}${k}.`) : `${p}${k}`)).sort();
const vars = (s) => (JSON.stringify(s).match(/{{\w+}}/g) || []).sort();
test.each([["en", en], ["es", es], ["fr", fr], ["de", de]])("traduções completas: %s", (_, l) => {
  for (const k of ["pedido", "orcamento", "booking", "fav", "quiz"]) {
    expect(chaves(l[k])).toEqual(chaves(pt[k]));
    expect(vars(l[k])).toEqual(vars(pt[k]));
  }
});
