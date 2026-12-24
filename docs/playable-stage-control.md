# Operações por jogador

Em **Jogadores**, escolha **Homologação** (jogo de teste) ou **Oficial** (jogo com dados reais). **QA administrativo** é um terceiro mundo: seus dados e comandos nunca substituem outro servidor. A lista permite buscar contas com ou sem personagem, filtrar estado e paginar. Clique no nome ou na seta para abrir o perfil com inventário, personagens, carteira e históricos.

Neste diretório de contas jogáveis, apenas o responsável e moderação podem consultar perfis; suporte e análise não recebem detalhes desta rota.

O painel só oferece ações autorizadas pelo servidor para o cargo e para o save. O diretório somente leitura não fornece referências de escrita. Sem controle configurado, o painel mostra essa limitação; ambiente indisponível não é zero jogadores.

| Grupo | Controles quando autorizados |
|---|---|
| Sessão e sanção | Desconectar, suspender temporariamente, remover suspensão. Banimento permanente e remoção dele: responsável. |
| Carteira | Responsável: ajustes assinados de RUNAR e ARCANA, se a carteira real autorizar. Limites de saldo e diários são aplicados pelo jogo. |
| Inventário | Conceder itens e selos permitidos pelo catálogo; sem edição arbitrária do save. |
| Selos | Escolher personagem, equipamento e selo; encaixe e retirada mantêm a quantidade do inventário. |
| Runas de forja | Escolher equipamento, runa e espaço. A alteração é persistente e compartilhada por tipo de equipamento na conta; não altera as runas transitórias de combate. |
| Denúncias | Responsável e moderação: registrar uma categoria/motivo e revisar denúncias daquela conta. Não é possível usar o perfil para alterar a denúncia de outro jogador. |

Preencha o motivo e revise o nome, a referência curta, o ambiente e o valor/objeto. Nenhuma mutação ocorre ao apertar **Revisar comando**. No **Oficial**, é necessário digitar `OFICIAL <referência da conta>` antes de confirmar. Uma resposta incerta não significa sucesso: repetir o mesmo pedido revisado, sem editar, reutiliza o ID idempotente. O perfil recarrega após confirmação e enquanto aberto. Mudanças concorrentes de encaixe ou estado da denúncia são verificadas no jogo.

## Isolamento e ativação

- Homologação: `ARCANA_STAGE_CONTROL` é exclusivo de `project-arcana-test`; `STAGING_CONTROL_TOKEN` no painel corresponde a `ADMIN_CONTROL_TOKEN` do jogo de teste. Marcador de resposta esperado: `playable-test`.
- **O pacote padrão não cria binding, credencial nem flag para operações oficiais.** Não há alteração de produção ao instalar esta revisão em homologação. Os bindings de diretório e presença são distintos e também não são habilitados para produção por padrão.
- Só após release aprovado, backup com restauração verificada e validação separada, configurar o binding `ARCANA_PROD_CONTROL` exclusivamente ao Worker oficial, um `PRODUCTION_CONTROL_TOKEN` independente e `PRODUCTION_CONTROL_ENABLED` explícito no painel. O valor `approved-read-only-v1` restringe a consultas; `approved-production-v1` permite comandos apenas se o jogo também os autorizar. O lado do jogo possui sua própria chave, identidade e controle de modo; siga o runbook desse repositório. Não copiar dados ou credenciais da homologação.
- A rota BFF usa a sessão autenticada para identidade/cargo; não aceita e-mail ou papel de quem faz a requisição. Para o oficial, cada escrita exige origem local, confirmação de ambiente/alvo, verificação de capacidades antes do comando e marcador de origem na resposta. O jogo repete as verificações de autorização, alvo e ambiente e mantém sua auditoria própria. Nunca use uma URL pública no lugar de um binding.
- A configuração gerada por `tools/private-wrangler-config.mjs` é fechada e recusa um binding oficial por padrão. Não retire esse bloqueio para testar. Controles desabilitados não devem ser ligados contra produção como atalho.
- Para verificar esta UI sem tocar em nenhum jogador: compile, execute `node --test test/*.test.mjs` e `node test/stage-control-browser.mjs`. Este último usa o Worker privado e navegador headless reais com **serviços de jogo simulados e identidades fictícias**. Para validar o contrato real entre os dois repositórios, execute `node test/playable-cross-stack.mjs <checkout-local-do-jogo>` após a compilação da dashboard e a instalação das dependências do jogo. O teste usa dois Workers locais independentes, uma conta descartável e WebSocket real; a página e as mutações passam pela mesma rota autenticada usada pelo administrador. As regras de persistência e transações também são testadas no repositório do jogo.
