# Farmácia Economize — site

Site da Farmácia Economize (Lucas do Rio Verde - MT) com catálogo, sacola com retirada na loja, cadastro do cliente, chat de atendimento e painel da equipe.

## Rodar no computador

```
npm install
npm start
```

Abra http://localhost:3000

## Publicar no Railway

1. Suba esta pasta para um repositório no GitHub.
2. No Railway: **New Project → Deploy from GitHub repo** e escolha o repositório. O Railway detecta o Node e roda `npm start` sozinho.
3. Em **Variables**, crie `ADMIN_PASSWORD` com a senha do painel de atendimento.
4. Para não perder pedidos e conversas a cada atualização: em **Settings → Volumes**, adicione um volume montado em `/data` e crie a variável `DATA_DIR=/data`.
5. Em **Settings → Networking**, clique em **Generate Domain** (ou ligue o seu domínio).

## Onde mudar as coisas

- Produtos, preços e lojas/WhatsApp: no topo de `server.js` (`PRODUCTS` e `STORES`).
- Fotos dos produtos: `public/img/produtos/<sku>.webp`.
- Logo: `public/img/marca/economize.png`.
- Textos dos destaques: `SLIDES` em `public/app.js`.
- Painel da equipe: rodapé → "Painel de atendimento" (ou `/#painel`).
