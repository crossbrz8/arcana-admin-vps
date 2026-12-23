# Operação profissional · Arcana Control

A segunda etapa usa a mesma autenticação administrativa verificada, BFF do Next e autorização independente no serviço do jogo. Não muda o cliente nem instala dependências externas para a interface.

## Referências de organização
- [Microsoft PlayFab Game Manager](https://learn.microsoft.com/en-us/xbox/playfab/live-service-management/gamemanager/reference): inspiração na separação de resumo, diretório/perfil de jogadores, histórico, catálogo, economia e comunicação. O Arcana não captura e-mails ou IP em pesquisas administrativas e não replica permissões irrestritas de edição.
- [Amazon GameLift Servers: dashboard organization](https://docs.aws.amazon.com/gameliftservers/latest/developerguide/gamelift-servers-metrics-dashboards.html): separação da capacidade da sala, qualidade de conexão, simulação e métricas de host. O Arcana só mede o processo de jogo que efetivamente fornece telemetria; não há métricas de uma frota de servidores nem de CPU/RAM do provedor.

## Módulos
- **Infraestrutura:** estado do mundo, ocupação, histórico de amostras, p50/p95 do RTT e simulação, jitter, sondas, versões declaradas, regiões e contadores de falhas. Uma duração observada pelo relógio do runtime pode subestimar a duração real de CPU; não é métrica de CPU. Sondas não são ping ICMP. Histórico sem amostra não é linha de zero. Alertas também mostram transições.
- **Jogadores:** busca no servidor por prefixo de nome e referência exata, filtro de sessão, contas ainda sem personagem, paginação e histórico específico. Índice incompleto é informado separadamente. Perfil contém fonte/estado do save, espírito, tempo quando presente, sessão e dados de progressão. As ações existentes mantêm autorização e confirmação.
- **Catálogo:** leitura de definições versionadas, preço quando existente, disponibilidade, requisitos, origens e concessões. Definição não prova obtenção por um personagem; estoque e preço não são editáveis.
- **Reconciliação:** somente responsável. Comparação do saldo persistido com ledger disponível, saldo online apresentado separadamente, possíveis problemas e resultados da página. Não prova compra real, não reconstrói histórico após rollover, não corrige saves nem concede ARCANA.
- **Comunicados:** responsável/moderação. A prévia é validada no servidor, confirmação agenda uma ocorrência e registra motivo; o operador pode cancelar uma ocorrência pendente com motivo. Horário escolhido localmente convertido em epoch. O servidor revalida o cargo do criador na hora do envio. Perda de autorização revoga o agendamento sem emitir a mensagem. O limite de comunicados por janela é informado quando fornecido pelo backend. A emissão só alcança sessões presentes, sujeita a atraso e falha; não confirma leitura ou entrega e não altera gameplay/economia.
- **Recuperação:** responsável. Prontidão e referência de recuperação PITR do armazenamento. O painel pode solicitar captura/verificação de metadados quando o backend declara suporte; não restaura, exporta, promete backup externo nem testa recuperação automaticamente. Indisponível em homologação quando o runtime não suporta.
- **Qualidade e disponibilidade:** cada novo módulo informa serviço indisponível quando não conectado ou contrato ausente. Nenhuma estatística privada é simulada em produção. A falha da atualização do resumo informa eventual desatualização; consultas em aba oculta são pausadas.

## Segurança e limites
Papel explícito, e-mail verificado e mapeamento no servidor continuam obrigatórios. Catálogo é legível pelos quatro papéis; diretório/histórico por responsável/moderação/suporte; reconciliação e recuperação somente responsável; comunicados por responsável/moderação. O analista recebe somente indicadores agregados. Mutadores validam JSON/origem, não aceitam identificador de operador pelo browser, e exigem justificativa e ID idempotente. A autorização, consistência, limites e auditoria continuam sendo impostos pelo servidor.

Integração real em homologação: `test/liveops-integrated.mjs` exige QA_GAME_URL e QA_ADMIN_URL loopbacks, valida a condição staging antes de criar conta de teste e cancelar seu próprio comunicado. Não usar contra produção.

Verificação: `node test/liveops-browser.mjs` usa uma API **sintética** em portas temporárias e Better Auth real com SQLite descartável, sem tocar em credenciais de produção, navegador aberto ou ambiente de homologação. Exercita navegação, operações e papéis; não substitui os testes das implementações do backend nem valida recuperação de produção.
