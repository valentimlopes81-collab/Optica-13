# Secção Saldos

A secção **Saldos / Liquidação** (`/saldos`) é uma **lista editorial sem
fotografias**: os 231 artigos são modelos de coleções anteriores, muitos já
descontinuados pelos fornecedores, pelo que não há (nem vai haver) foto de cada
um. Por isso a página **não** usa grelha de produto com imagem — apresenta uma
lista agrupada por marca, e a ação de cada artigo é **"Reservar para ver em
loja"** (reaproveita a marcação já existente), nunca uma compra direta.

## Onde está o quê

- **Dados** — `src/saldosData.js` (gerado de `saldos_items.json`, 231 artigos,
  sem marcas premium). Campos `image`/`color`/etc. existem mas não são usados na
  lista; podem ser preenchidos campo a campo no futuro se se quiser.
- **Listagem** — componente `SaldosPage` em `src/App.tsx` (lista por marca +
  separador de categoria Aros/Óculos de Sol + pesquisa por marca/modelo).
- **Página de produto** — `/saldos/<slug>` abre a ficha só com os dados que
  existem (marca, modelo, referência, categoria, preço e, se vier no nome, a
  medida). Campos vazios nunca se mostram.

## Estado: VISÍVEL e indexável

A secção está no menu (desktop/mobile) e no rodapé, e é indexável pelos motores
de busca (sem `noindex`; `robots.txt` permite tudo).

## Fotos (opcional)

Para mostrar a foto de um artigo, basta pôr aqui o ficheiro `<CODIGO>.jpg`. No
build seguinte aparece sozinha na ficha, nos favoritos e no chat, e o botão
"Pedir fotografia" desse artigo desaparece. A lista `/saldos` continua sem fotos.
