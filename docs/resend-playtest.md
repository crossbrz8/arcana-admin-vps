# Envio de convites pelo Arcana Control

O painel preserva a prévia React Email e as opções de copiar, baixar `.eml` e usar Gmail. Criar convite **não envia e-mail**. Depois de criar, **Revisar e enviar pelo painel** exibe o conteúdo; **Confirmar envio** envia exclusivamente ao endereço do convite. O provedor pode aceitar a solicitação, mas isso **não é prova de entrega, leitura ou resgate**.

## Configuração (Cloudflare Worker privado do painel somente)
- Crie uma chave Resend com acesso de envio ("Sending access"), restrita ao domínio verificado, se disponível. Armazene o valor como segredo `RESEND_API_KEY`; nunca em Git, browser ou variáveis públicas.
- `RESEND_FROM_EMAIL`: endereço de envio sem nome de exibição. Arcana adiciona o nome.
- Para testar sem domínio próprio, use `onboarding@resend.dev` e configure `RESEND_TEST_RECIPIENT` com o endereço permitido pelo Resend para a conta. O painel não tenta enviar para outros endereços nessa configuração. Esses convites continuam disponíveis por envio manual.
- Para envio normal a convidados arbitrários, verifique um domínio próprio no Resend (DNS), configure o endereço desse domínio e remova `RESEND_TEST_RECIPIENT` quando autorizado. Verifique no painel do Resend que rastreamento de abertura e cliques está desligado e configure `RESEND_TRACKING_DISABLED=true` no Worker. O flag é uma declaração explícita do operador, não uma verificação independente do provedor. Sem ele, remetentes de domínio próprio ficam desabilitados.
- Não é necessário instalar SDK: REST HTTPS em `https://api.resend.com/emails`. Ausência de configuração desabilita envio automático.
- Verifique limites do plano e mantenha rastreamento de cliques e aberturas desativados no Resend: os convites incluem links de acesso secretos. O envio pelo painel impõe 5 tentativas/minuto e 90 em qualquer período de 24 horas.
- O ID estável por convite é passado ao provedor como chave de idempotência. O digest inclui a credencial de envio, sem persistir a chave. Se ela mudar, convites anteriores não poderão ser reenviados pelo painel; consulte o histórico do provedor antes de usar outra forma de envio. Solicitação sem confirmação permite nova tentativa explícita dentro de 23h e após pelo menos um minuto. Depois disso, consulte o painel do Resend antes de criar outro convite; não reenvie automaticamente.

O histórico de envio é separado da admissão do jogo. O ledger usa outra instância interna da classe Durable Object já existente (sem alterar a migração no Cloudflare) e persiste apenas digest do conteúdo emitido vinculado à credencial, ID de convite e estado/horários; não persiste o link, endereço, corpo ou chave. Uma repetição não usa conteúdo diferente daquele revisado. Convites anteriores à implantação desse recurso podem continuar sendo enviados manualmente.

Referências oficiais: [Enviar email](https://resend.com/docs/api-reference/emails/send-email), [Idempotency keys](https://resend.com/docs/dashboard/emails/idempotency-keys), [Permissões de chaves](https://resend.com/docs/dashboard/api-keys/permissions), [Domínios](https://resend.com/docs/dashboard/domains/introduction), [Preços](https://resend.com/pricing).
