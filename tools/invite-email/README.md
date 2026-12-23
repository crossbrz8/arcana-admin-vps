# Convite de jogador · Arcana

Uma única carta responsiva de Aurelion, com versões completas em português e inglês. O título e o botão continuam funcionando sem imagens, fontes remotas, CSS responsivo ou JavaScript. O e-mail não é um convite de administrador. Aceita exclusivamente o link de uso único do Worker de teste, com token no fragmento. Indica prazo real em UTC (até 72 h) e sessão de até 8 h, limitada pelo vencimento. O progresso é separado da produção.

**Uso no painel.** Importe `buildTesterInviteEmail({recipient, inviteUrl, expiresAt, locale})` ou `buildTesterInvitePreview(locale)` de `@/lib/email/tester-invite`. O retorno contém assunto, HTML, texto e rascunho RFC822/MIME (.eml). A prévia usa uma pessoa fictícia e um fragmento que não abre o teste. Nenhuma dessas funções faz requisições, envia email, guarda credenciais ou registra links. Use a prévia sem token antes de emitir um convite. Considere HTML, texto e .eml do convite emitido tão confidenciais quanto o link. O provedor de envio deve desativar a reescrita/rastreamento de cliques. No servidor de jogo, o consumo do convite deve exigir uma ação do jogador.

**Alterar ou regenerar** (Node 24+):
```
cd tools/invite-email
npm ci --ignore-scripts --no-audit
npm run generate
npm run check
npm run preview
cd ../..
node --test test/tester-invite-email.test.mjs
```
As prévias HTML, TXT e EML em `tools/invite-email/previews/` são locais e fictícias. Abra o HTML no navegador para revisar. Não use os dados da prévia no envio.

**Arquitetura.** O componente React em `invitation.jsx` é renderizado com [React Email](https://react.email/docs/utilities/render) antes da implantação (`render` e `toPlainText`). A saída bilíngue é versionada em `src/lib/email/tester-invite.generated.mjs`. Na Cloudflare o painel usa apenas APIs Web, um endereço de destino validado e substituição HTML com escape. O runtime não precisa enviar o compilador React Email, usar APIs Node ou carregar uma dependência adicional. O teste `npm run check` acusa divergência entre fonte e resultado. O pacote da ferramenta e o lockfile ficam isolados do aplicativo.

**Referência do design.** [Open Design · Email marketing](https://github.com/nexu-io/open-design/blob/main/design-templates/email-marketing/SKILL.md): uma coluna fluida, hierarquia, ritmo e um único CTA. A paleta de papel, tinta azul e dourado é própria de Aurelion; nada é carregado de terceiros.

