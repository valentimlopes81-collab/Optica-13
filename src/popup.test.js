import { podeMostrarPopup, popupInscrito, popupVisto } from "./popup";

const DIA = 864e5;
const HOJE = Date.parse("2026-12-24T12:00:00Z");
beforeEach(() => localStorage.clear());

test("aparece a quem nunca o viu", () => expect(podeMostrarPopup(HOJE)).toBe(true));
test("depois de visto, só volta passados 30 dias", () => {
  popupVisto(HOJE);
  expect(podeMostrarPopup(HOJE + 1000)).toBe(false);
  expect(podeMostrarPopup(HOJE + 29 * DIA)).toBe(false);
  expect(podeMostrarPopup(HOJE + 30 * DIA)).toBe(true);
});
test("quem deixou o email não o volta a ver", () => {
  popupInscrito();
  expect(podeMostrarPopup(HOJE + 4000 * DIA)).toBe(false);
});
