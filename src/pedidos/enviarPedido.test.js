import pt from "../i18n/locales/pt.json";
import en from "../i18n/locales/en.json";
import es from "../i18n/locales/es.json";
import fr from "../i18n/locales/fr.json";
import de from "../i18n/locales/de.json";

// ?enviar tem de estar no endereço antes de o módulo carregar.
window.history.replaceState(null, "", "/?enviar");
const { TIPOS, emailValido, enviarPedido, novaReferencia, resumoPedido, telefoneValido } = require("./enviarPedido");

const pedido = (extra) => ({ tipo: TIPOS.marcacao, name: "Ana", phone: "912345678", email: "ana@exemplo.pt", service: "Consulta de Optometria", date: "terça-feira, 05/01/2027", time: "10:00", detalhes: "Língua do site: PT", ...extra });
const corpo = () => JSON.parse(global.fetch.mock.calls[0][1].body);

beforeEach(() => {
  global.fetch = jest.fn(() => Promise.resolve({ ok: true, status: 200 }));
});

test("envia todos os campos e nunca um destinatário", async () => {
  const ref = await enviarPedido(pedido());
  const { template_id, template_params: p } = corpo();
  expect(template_id).toBe("template_5wkk8d9");
  expect(Object.keys(p).sort()).toEqual(["date", "detalhes", "email", "name", "phone", "preferencia", "referencia", "service", "time", "tipo"]);
  expect(p).toMatchObject({ phone: "912345678", tipo: "Pedido de marcação", preferencia: "—", referencia: ref });
});
test("o mesmo pedido não segue duas vezes", async () => {
  const p = pedido({ name: "Repetido" });
  const a = await enviarPedido(p);
  expect(await enviarPedido(p)).toBe(a);
  expect(global.fetch).toHaveBeenCalledTimes(1);
});
test("falha dá erro e deixa tentar de novo", async () => {
  global.fetch.mockResolvedValueOnce({ ok: false, status: 429 });
  const p = pedido({ name: "Falha" });
  await expect(enviarPedido(p)).rejects.toThrow("429");
  await enviarPedido(p);
  expect(global.fetch).toHaveBeenCalledTimes(2);
});
test("fora do site publicado não sai nenhum email", async () => {
  window.history.replaceState(null, "", "/");
  let m;
  jest.isolateModules(() => { m = require("./enviarPedido"); });
  expect(await m.enviarPedido(pedido({ name: "Simulado" }))).toMatch(/^O13-/);
  expect(global.fetch).not.toHaveBeenCalled();
});
test("robô não gasta envios", async () => {
  await enviarPedido(pedido({ name: "Robô" }), { armadilha: "http://x" });
  expect(global.fetch).not.toHaveBeenCalled();
});
test("referência curta", () => expect(novaReferencia()).toMatch(/^O13-[2-9A-HJKMNP-Z]{4}$/));
test("resumo para o WhatsApp", () => expect(resumoPedido(pedido(), "O13-7F3K")).toMatch(/Telefone: 912345678[\s\S]*10:00[\s\S]*O13-7F3K/));

test.each([["912 345 678", true], ["214578119", true], ["+351 912 345 678", true], ["00351912345678", true], ["+44 7911 123456", true], ["12345", false], ["812345678", false], ["", false], ["+351 123", false], ["abc", false]])("telefone %s", (n, v) => expect(telefoneValido(n)).toBe(v));
test.each([["a@b.pt", true], [" a@b.pt ", true], ["a@b", false], ["a b@c.pt", false], ["a@b.pt,c@d.pt", false], ["", false]])("email %s", (n, v) => expect(emailValido(n)).toBe(v));

const chaves = (o, p = "") => Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? chaves(v, `${p}${k}.`) : `${p}${k}`)).sort();
const vars = (s) => (JSON.stringify(s).match(/{{\w+}}/g) || []).sort();
test.each([["en", en], ["es", es], ["fr", fr], ["de", de]])("traduções completas: %s", (_, l) => {
  for (const k of ["pedido", "orcamento", "booking", "fav", "quiz", "privacidade"]) {
    expect(chaves(l[k])).toEqual(chaves(pt[k]));
    expect(vars(l[k])).toEqual(vars(pt[k]));
  }
});
