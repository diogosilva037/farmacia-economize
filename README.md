# Farmácia Economize — loja e painel de gestão

Loja online da Farmácia Economize (Lucas do Rio Verde - MT) com painel de gestão completo.

- **Loja:** catálogo, busca, sacola, retirada na loja ou entrega com taxa por bairro, pagamento na hora (Pix, cartão, dinheiro com troco) ou online (Mercado Pago), acompanhamento do pedido e chat.
- **Painel (`/admin`):** faturamento e vendas por período, por bairro (com mapa), por pagamento, por loja e por horário; pedidos com status, impressão e WhatsApp; produtos com edição de preço/estoque, promoções em lote, fotos e importação de planilha (Alpha7); bairros com taxa, mínimo e prazo; clientes; atendimento; lojas; usuários com níveis (dono, gerente, atendente) e histórico de alterações; configurações e banners; chaves de integração.

## Rodar no computador

Precisa do Node 22 ou mais novo.

```
npm install
npm start
```

Abra http://localhost:3000 (loja) e http://localhost:3000/admin (painel).

## Variáveis no Railway

| Variável | Para quê |
|---|---|
| `ADMIN_PASSWORD` | Senha de configuração, usada só no primeiro acesso ao `/admin` para criar a conta do dono. |
| `DATA_DIR` | Pasta do volume onde ficam o banco e as fotos (`/data`). |
| `MP_ACCESS_TOKEN` | (Opcional) Access Token de produção do Mercado Pago para ativar o pagamento online. |
| `PUBLIC_URL` | (Opcional) Endereço público do site, se usar domínio próprio. |

## Integração com o Alpha7

1. **Planilha:** exporte produtos/estoque do Alpha7 em Excel ou CSV e importe em Produtos › Importar planilha.
2. **API:** gere uma chave em Integração e use os endpoints `/api/integracao/produtos` e `/api/integracao/pedidos` (documentação na própria tela).
