# Portfólio

Página central dos sistemas: catálogo, contas de cliente, licenças, descargas protegidas e painel. O nome muda-se no painel, em Definições. A pasta e as variáveis continuam a chamar-se Prumo, o nome antigo.

## Abrir
Dois cliques em `Abrir Portfolio.cmd` (precisa do Node.js 24 ou mais recente). Página em http://localhost:8770, painel em http://localhost:8770/painel.
**Primeira vez:** a janela preta mostra um código. Abra o painel, escreva o código e crie a sua conta de administração.

## Pôr à venda
1. **Definições:** fotografia do rodapé (escolher, ajustar o recorte, guardar), telefone, WhatsApp, email, número M-Pesa ou e-Mola e titular.
2. **Ferramentas, Editar, Licenças e preços:** crie a licença com preço. Sem preço, o botão «Comprar licença» não aparece.
3. O cliente pede, paga pelo telemóvel e escreve a referência.
4. **Pedidos:** veja se o dinheiro entrou e confirme. Só aí nasce a licença e se abre a descarga.

## Versão nova de um sistema
Ferramentas, Editar, Ficheiros e versões, Carregar versão. A antiga continua para quem já não tem direito a actualizações. O catálogo tem cópias dos instaladores: gerar um novo na pasta do sistema não muda nada aqui até o carregar.

## Regras das licenças
- **Vitalícia:** não acaba. Se tiver dias de actualizações, dá as versões carregadas até essa data.
- **Subscrição e demonstração:** acabam na data. A demonstração dá-se uma vez por cliente e ferramenta, sem pagamento.
- O pedido guarda o preço e as condições do dia.
- O site controla a **descarga**. Os programas instalados ainda não verificam a licença: quem já tem o ficheiro pode copiá-lo.

## Dados
Tudo em `dados/`: base, instaladores, imagens e uma cópia da base por dia (as últimas 14). As cópias não levam os instaladores nem as imagens e ficam no mesmo disco: copie a pasta `dados` inteira para outro sítio. Nunca a ponha na internet nem no GitHub.
Cliente sem palavra-passe: Clientes, «Código para palavra-passe nova».

## Cloudflare: só a parte pública
O Cloudflare publica a pasta `site/`: páginas prontas com o catálogo, os contactos e as descargas gratuitas. Não tem contas, pedidos nem painel, e os instaladores pagos nunca lá entram.
Para mudar o site: mude o que quiser no painel deste computador, corra `npm run site` e envie para o GitHub. O Cloudflare publica sozinho. Não edite `site/` à mão.

## Pôr na internet completo, com contas e vendas
Precisa de um servidor com Node.js, disco que não se apague e https (um VPS pequeno serve). Alojamento só de ficheiros não chega, por causa das contas e das descargas pagas. Variáveis: `PRUMO_URL=https://o-seu-endereco`, `PRUMO_PROXY=1` se houver um servidor à frente a tratar do https, `PRUMO_DADOS` e `PORT`. Crie a administração antes de abrir ao público.

## Por fazer
- Confirmação automática por M-Pesa e e-Mola: exige contrato de comerciante. Liga-se em `servidor/vendas.mjs`, na função `confirmarPagamento`.
- Email automático (confirmar conta, repor palavra-passe): exige uma conta de envio.

## Para programar
`npm test`. Regras de venda e descarga em `servidor/vendas.mjs`; páginas públicas em `servidor/paginas.mjs`; movimento em `publico/site.js`; primeiro catálogo em `servidor/semente.mjs`. Sem dependências.

## Fotografias da entrada
Estão em `publico/slide/`. A lista e a descrição de cada uma estão em `slide.json`. Use imagens quadradas (720 × 720) e só as que tem direito a publicar.
