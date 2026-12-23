# Arcana Control — hospedagem privada do painel (staging QA)

O dashboard mantém Next.js + shadcn UI. O caminho original `npm run dev` mantém Better Auth e SQLite locais no Node. O adaptador vinext usa Workers e só ativa um modo privado explícito: `google` (OIDC dedicado sem Zero Trust) ou `access` (alternativo). Sem modo/configuração/política o Worker retorna 503/403, inclusive JS/CSS e páginas de prévia, e **nunca** cai para autenticação local.

## Configuração e lançamento fechado

A configuração versionada define `arcana-admin`, sem rotas e com `workersDev:false`, `previewUrls:false`. O backend é exclusivamente o service binding `ARCANA_GAME` → `project-arcana-admin-qa` nesta fase (homologação fechada); o token da API fica só no servidor. `ADMIN_SESSIONS` é um Durable Object SQLite próprio e isolado do dashboard. A classe e migration são declaradas, não existe ID de banco ou credencial no código. `OAUTH_IP_LIMIT` e `OAUTH_TOTAL_LIMIT` limitam start/callback antes de qualquer troca de código: 10/min por IP e 60/min por localidade, com falha fechada caso binding ausente. Não é quota global distribuída.

```sh
npm ci
npm run test:access
node --test test/liveops-permissions.test.mjs
npx tsc --noEmit --incremental false
npm run lint
npm run build:vinext
node test/worker-private-smoke.mjs
npx --no-install vinext-cloudflare deploy --dry-run
node tools/private-wrangler-config.mjs
```

O último comando gera um equivalente Wrangler **fechado** da configuração do artefato, ignorado pelo Git. Com o CLI Wrangler já instalado, o dry-run auditado é:

```sh
wrangler deploy --dry-run --config .cloudflare/output/v1/workers/default/wrangler-qa-dry-run.jsonc --outdir .cloudflare/wrangler-dry-run
```

Somente quando autorizado, primeiro deploy **ainda fechado**, sem OAuth: `npx --no-install vinext-cloudflare deploy` (adaptador oficial), ou o mesmo comando Wrangler acima **sem** `--dry-run`, usando exatamente o arquivo auditado. Não executar os dois deploys por redundância. Confirmar Worker, self-binding/migration do namespace, e service binding alvo QA no painel antes de ativar host. Não usar nomes de produção, não copiar dados reais e não permitir Workers Preview.

## Google OIDC privado sem Zero Trust

Crie um cliente OAuth **Web application dedicado ao dashboard**, não reutilize a licença/client ID de login dos jogadores. O callback da implantação esperada é exatamente:

`https://arcana-admin.crossbrz8.workers.dev/auth/google/callback`

O Google OAuth consent screen deve ter somente os test users autorizados durante homologação (inclusive o parceiro depois de confirmar o e-mail); adicione o URI exato, não wildcards. Não é necessário usar Zero Trust nesse modo. O endereço de login poderá ser alcançado publicamente depois de ativado, mas o painel, API, RSC e assets exigem sessão e autorização privada. Se a exigência for URL em si inacessível a terceiros, use Access posteriormente, quando disponível.

Variáveis runtime a configurar (valores reais ficam apenas no ambiente Cloudflare, nunca neste repositório):

| Nome | Valor/uso |
|---|---|
| ADMIN_EDGE_AUTH_MODE | `google` ou `access` |
| ADMIN_PUBLIC_ORIGIN | Origem HTTPS exata do dashboard, sem path |
| ADMIN_GOOGLE_CLIENT_ID | Client ID dedicado do dashboard |
| ADMIN_GOOGLE_CLIENT_SECRET | Segredo OAuth dedicado (secret) |
| ADMIN_SESSION_SECRET | Segredo aleatório independente, >=32 bytes, diferente do token do jogo (secret) |
| ADMIN_GOOGLE_EMAILS | E-mails exatos autorizados, separados por vírgulas |
| ADMIN_ROLE_MAP_JSON | Mapa de email normalizado para papel conhecido: owner, moderator, support ou analyst |
| ADMIN_GOOGLE_SUB_MAP_JSON | Mapa opcional de email para Google subject fixado; obrigatório para endereço não Gmail; recomendado para owner/parceiro após verificação, não inventar IDs |
| ARCANA_ADMIN_TOKEN | Mesmo segredo de serviço do backend QA (secret, nunca frontend) |

As verificações OIDC usam JWKS fixo do Google, assinatura RS256, issuer esperado, audience do cliente dedicado, exp, iat com limite de idade, sub, nonce, email_verified, azp quando necessário e allowlist/role. OAuth usa code flow, PKCE S256, state e nonce aleatórios em cookie transitório assinado, expiração de 5 minutos, troca no backend, callback e redirect URI fixos, sem refresh tokens. A conta não é cadastrada por clicar no login. Não guardamos Access/ID tokens Google. A sessão assinada dura uma hora e contém jti aleatório; toda requisição valida também seu registro no Durable Object. O registro guarda somente hash do par jti/subject e expiração, limpa expirados ao emitir e limita 2048 registros. Logout exige origin e revoga no DO antes de apagar cookie, bloqueando novas solicitações mesmo que o cookie antigo tenha sido copiado. Não cancela uma operação já em andamento. Remoção do e-mail/papel ou rotação de secret também revoga o acesso. Cookies `__Host-` Secure, HttpOnly, SameSite=Lax; mutações administrativas só aceitam Origin exata e JSON. Respostas privadas no-store e não indexadas.

Depois de inserir/configurar segredos e allowlist, valide a política fechada e altere **explicitamente** `workersDev:true` no `cloudflare.config.ts` (ou ative a rota privada autorizada no host confirmado). Mantenha `previewUrls:false`, `runWorkerFirst:true`, binding QA e sem prévias. Recompile, confira manifest, e só publique essa alteração com autorização. Nunca ativar o hostname antes da política de login/role e dos secrets. Para revogação emergencial, desativar hostname e/ou rotacionar secret; não trocar para preview.

## Access alternativo

Defina ADMIN_EDGE_AUTH_MODE=access, ADMIN_PUBLIC_ORIGIN, CF_ACCESS_TEAM_DOMAIN (origem `https://<team>.cloudflareaccess.com`) e CF_ACCESS_AUD específico, além de role map e token upstream. Configure a aplicação/política de Access antes de habilitar a rota. `Cf-Access-Jwt-Assertion` passa por JWKS do issuer configurado, RS256, issuer/aud/exp/sub/email e role em todas as requisições. Os assets também entram pelo Worker primeiro; depois da verificação, somente chunks estáticos requisitados são encaminhados ao binding ASSETS. Não dependemos de `ctx.access`. Este modo pode exigir ativação Zero Trust/condições da conta; não foi necessário para Google dedicado.

O transporte backend aceita binding privado. Fallback HTTPS só com ARCANA_ADMIN_API_URL e ARCANA_ADMIN_ALLOWED_ORIGIN exatamente iguais em origem, redirects proibidos. Modo dev local permite HTTP loopback somente pela configuração Better Auth staging. Não existe fallback para URL pública do jogo.

## Evidências e limites

- Vinext check 100% dos imports/config/libs detectados. Build Next-compatible Worker completo sem deploy. Types globais gerados de Worker ficam excluídos apenas do tsconfig DOM/Next; binding tem interface explícita e o Worker foi executado no simulador real.
- 4/4 testes Access/Google/registry e 4/4 permissões LiveOps. RSA e provedor Google sintéticos, troca de código simulada. Registry SQLite em memória incl token copiado negado após logout.
- Smoke local do **binário Worker** com Miniflare e Durable Object real efêmero, service binding de jogo simulado: login 200, admin anônimo 303, overview/preview/CSS anônimo 403, admin e overview autorizado 200, CSS autorizado 200, preview autorizado 404, POST cross-origin 403, cookie copiado após logout negado. Nenhum e-mail/segredo OAuth real.
- Dry-run vinext oficial PASS, Wrangler dry-run PASS (131 módulos, 29 assets): 1.447,89 KiB bruto e 431,28 KiB gzip no artefato final; size limit atual 64 MiB bruto, gzip não é mais limite. Fonte [Cloudflare limits](https://developers.cloudflare.com/workers/platform/limits/). Free mantém 10 ms CPU/request e outros limites; o dry-run não prova custo, startup, CPU ou latência em produção. Medir login/render/requisições em homologação fechada, confirmar quotas/conta, sem cartão/upgrade.
- OAuth com Google real, cliente dedicado, callback, acesso do parceiro, e deploy fechado precisam de confirmação no ambiente; os testes locais não certificam essas ações. A instalação do adaptador reportou cinco vulnerabilidades moderadas no auditor npm; reavaliar antes de liberar hostname, não aplicar upgrade forçado sem revisão.

Referências: [vinext para Next.js](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/), [migração de Next.js](https://developers.cloudflare.com/workers/static-assets/migration-guides/vercel-to-workers/nextjs/), [Cloudflare Access JWT](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/), [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect).

## Homologação verificada no Cloudflare (23/12/2026)

O endereço https://arcana-admin.crossbrz8.workers.dev foi ativado somente para autenticação Google do proprietário. O catálogo real do backend QA exibiu 561 definições após login; o logout voltou à tela privada. Visita sem sessão: /login 200; /admin 303; /api/admin/overview, CSS e /preview 403. A URL expõe somente a página de login; toda informação administrativa permanece autenticada. A configuração versionada continua fechada por padrão e a variante de implantação ativa está no artefato local ignorado pelo Git. O backend produtivo não foi conectado. O fornecedor PITR permitiu captura de bookmark mas a consulta histórica ainda não foi verificada; nenhuma restauração executada. Não colocar segredos no Git.