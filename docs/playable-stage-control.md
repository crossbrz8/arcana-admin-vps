# Administração do teste jogável

Use **Operações → Jogadores → Homologação**. Isto é diferente do QA administrativo e da lista somente-leitura de presença/diretório. Caso a API privada de controle não esteja disponível, a guia de homologação mantém o diretório somente leitura; seus pseudônimos nunca habilitam comandos. O painel de controle seleciona o mundo real de homologação jogável, sem alternativa automática de QA ou produção.

1. Pesquise por nome do personagem ou referência administrativa da conta. A referência criptografada para operações vem diretamente do servidor de teste; pseudônimos de diretório e e-mails não são aceitos como alvos de comandos.
2. Clique no jogador na lista para abrir o perfil lateral acessível. Perfil, inventário, RUNAR, ARCANA, histórico de ações/denúncias/sanções/sessões e estado da suspensão vêm desse mundo. As denúncias existentes podem ser consultadas, mas triagem, criação e mutação de denúncias do teste jogável não são expostas por esta API.
3. Escolha a ação, preencha parâmetros e motivo, revise nome **e referência da conta**, ambiente, valor/item e justificativa. Confirme. O painel atualiza o perfil e o histórico depois da operação, e os detalhes a cada 15s.
4. Não confunda uma resposta incerta com uma operação aplicada. Uma tentativa sem alterar o formulário reutiliza o identificador do comando; editar gera novo pedido.

Permissões: responsável pode conceder itens elegíveis, ajustar RUNAR (não ARCANA), desconectar, suspender por até 168 horas e banir permanentemente. Só responsável pode remover banimento permanente. Moderação pode suspender temporariamente, remover suspensão temporária e desconectar. Suporte lê; análise não tem acesso à seção. Saves inválidos, conta em sincronização ou regras de saldo podem bloquear operações.

## Configuração privada
- Service Binding `ARCANA_STAGE_CONTROL` → `project-arcana-test` (não altere `ARCANA_GAME`, QA separado).
- Segredo `STAGING_CONTROL_TOKEN` no painel, igual ao `ADMIN_CONTROL_TOKEN` exclusivo do Worker de teste. Não reutilize chaves de outro binding.
- O Worker de teste preciso deve ter identidade administrativa estável e role map explícito, conforme `docs/STAGING_CONTROL.md` no repositório do jogo. O BFF transmite apenas o papel/e-mail da sessão autenticada; o servidor revalida o mapa. A resposta deve identificar `X-Arcana-Control-Environment: playable-test` ou a seção recusa o resultado.
- Recurso não habilita controle de produção, acesso SQL, alterações de preços, moedas premium nem bypass de permissões.

Teste: `node test/stage-control-browser.mjs` após compilação usa Worker privado e navegador reais com serviço de teste fictício, sem enviar comandos ao mundo real. O repositório do jogo inclui o teste de WebSocket/saves real em SQLite descartável.
