# Arcana Control · Operação do jogo

O painel depende da API privada do jogo. **Uma branch ou uma interface disponível não significa que uma alteração foi implantada em produção.**

## Configuração do operador

Configure Better Auth e o endpoint interno conforme o README. Exija e-mail verificado em `ADMIN_EMAILS` e um papel explícito em `ADMIN_ROLE_MAP_JSON` (JSON com chaves de e-mail normalizadas em minúsculas). Use a mesma tabela de papéis nos dois serviços. Em ambiente isolado, adicione explicitamente o operador sintético de teste. Configuração ausente, mapeamento inválido ou papel desconhecido negam acesso. Nunca use credenciais reais no smoke.

| Papel | Acesso |
|---|---|
| owner | Resumo, métricas, contas, sessões, logs, auditoria, anúncios, denúncias e comandos habilitados no backend |
| moderator | Resumo, métricas, contas, sessões, logs, auditoria, anúncios, denúncias e moderação. Não concede itens nem ajusta a economia |
| support | Resumo, consulta de contas e leitura de denúncias. Sem mutações |
| analyst | Resumo e estatísticas agregadas. Sem identificadores, sessões, logs, auditoria ou denúncias |

As rotas do painel usam a sessão verificada para preencher o ator nos pedidos internos. O navegador não escolhe o operador. O papel e a capacidade só habilitam a interface: o servidor do jogo precisa verificar a autorização novamente. Cada mutação requer origem e JSON válidos, justificativa, confirmação explícita e um ID de idempotência. Um timeout não prova que uma operação falhou.

## Leitura e interpretação

- **Audiência:** DAU, WAU, MAU, CCU e pico observado. A série diária só contém os dias comunicados pelo servidor. Os intervalos começam e terminam em UTC. D1/D7 medem regresso no dia exato após a primeira atividade observada, não após o cadastro. `null` = em observação, distinto de 0%.
- **Alertas:** os limites e o estado vêm do backend. “Sem amostra” não significa saudável. Tempo HTTP, ping WebSocket e duração do tick são indicadores diferentes.
- **Denúncias:** páginas de 50 e histórico de 100 por página. Sem captura livre de chat. Notas e decisões não devem conter e-mail, IP ou URL. Mute, remoção e transição de estado exigem perfil autorizado.
- **Economia:** RUNAR e ARCANA não são Zeny. O extrato é específico da conta e a movimentação agregada é observada pelo horário do save. Não há conversão no painel. Ajuste de RUNAR só quando as capacidades globais e da conta estiverem habilitadas para o owner; o limite e a operação de saldo são impostos pelo servidor. ARCANA permanece somente leitura. Dados indisponíveis ou parciais não são apresentados como zero.
- **Privacidade:** leitura de relatórios, sessões e auditoria exige autorização. O endpoint agregado entrega apenas campos conhecidos e descarta históricos individuais. Não há captura de logs brutos, IPs, senhas, tokens ou conteúdo de chat nesta funcionalidade.

## Verificação

- `node --test test/liveops-permissions.test.mjs`
- `npx tsc --noEmit --incremental false`; `npx eslint src test`; `npx next build --webpack`
- Opcional: `node test/liveops-browser.mjs` com Chrome e `../arcana/node_modules/playwright-core`. Usa portas efêmeras loopback, perfis novos, Better Auth real, SQLite temporário e um servidor de jogo **sintético**. Verifica interfaces desktop/mobile, nota no histórico, erros, permissões de cada papel e separação de dados. Não usa a sessão aberta, o storage atual nem as credenciais de produção.
