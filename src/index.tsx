import React from "react";
import ReactDOM from "react-dom/client";
import "./i18n";
import App from "./App";

const rootElement = document.getElementById("root")!;

// As páginas pré-renderizadas em build-time (scripts/prerender.mjs) chegam
// ao browser com o #root já cheio de HTML real — isso já garante o
// objetivo de SEO (conteúdo visível sem JS). No browser, o React continua
// a desenhar a aplicação a partir do zero com createRoot (em vez de
// hydrateRoot): esta app tem vários pedaços de estado só do cliente
// (carrinho/favoritos em localStorage, hora atual, etc.) que podem
// legitimamente diferir do que foi capturado no build, e createRoot lida
// com isso de forma simples e sem avisos — o visitante já viu o conteúdo
// estático primeiro, e este novo render substitui-o em seguida.
ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
