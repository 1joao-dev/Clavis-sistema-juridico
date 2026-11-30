# CLAVIS Legal Tech

Primeira base do CLAVIS: gestão de clientes, fichas de atendimento, arquivos por cliente no OneDrive e criação de documentos Word/planilhas Excel.

## Stack

- Next.js 15 + TypeScript
- Supabase Auth + PostgreSQL com Row Level Security
- Microsoft Graph / OneDrive com OAuth 2.0 (MSAL)
- Geração de arquivos DOCX e XLSX

## Rodar localmente

1. Instale Node.js 20 ou superior.
2. Copie .env.example para .env.local.
3. Configure Supabase e Microsoft Entra ID conforme abaixo.
4. Execute npm install e npm run dev.

Sem Supabase configurado, a página inicial abre em modo demonstração. Nesse modo os dados são fictícios e não são gravados.

## Supabase

Crie um projeto dedicado ao CLAVIS. Não reutilize bancos de outros produtos. Execute o SQL de supabase/migrations/202611290001_clavis_core.sql no SQL Editor do projeto e configure NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY. A chave service role é somente de servidor e nunca deve ser exposta no navegador.

As tabelas têm políticas RLS por usuário. Cada usuário só pode consultar os próprios clientes, atendimentos, documentos e conexão Microsoft.

## OneDrive / Microsoft Entra ID

Registre um aplicativo no Microsoft Entra ID com suporte a contas organizacionais e contas Microsoft pessoais. Adicione a plataforma Web e a URI de redirecionamento https://SEU-DOMINIO/api/microsoft/callback.

Permissões delegadas solicitadas: User.Read e Files.ReadWrite. Files.ReadWrite permite que o usuário conectado autorize o CLAVIS a ler e gravar arquivos no OneDrive dessa conta. O usuário precisa consentir.

Configure MICROSOFT_CLIENT_ID, MICROSOFT_CLIENT_SECRET, MICROSOFT_STATE_SECRET, MICROSOFT_TOKEN_ENCRYPTION_KEY e NEXT_PUBLIC_APP_URL. Gere os segredos no seu ambiente; não os coloque no GitHub. Para MICROSOFT_TOKEN_ENCRYPTION_KEY use uma chave aleatória de 32 bytes codificada em Base64. O cache de tokens é criptografado com AES-256-GCM antes de ser salvo no banco.

Os arquivos são organizados em CLAVIS Legal Tech/Clientes dentro do OneDrive conectado, com uma pasta por cliente. O upload aceita arquivos de até 100 MB.

## Word e Excel

O CLAVIS cria arquivos .docx e .xlsx diretamente na pasta do cliente do OneDrive. O botão de edição abre o arquivo no Word para a Web ou Excel para a Web, onde as alterações são salvas pelo Microsoft 365.

**Limite importante:** a edição completa do Word/Excel dentro de um iframe do próprio CLAVIS exige integração WOPI e adesão ao Microsoft Cloud Storage Partner Program. Esta primeira versão usa a integração suportada com OneDrive e abre o editor oficial do Microsoft 365 em uma nova guia; não promete um editor Microsoft incorporado sem essa habilitação.

## Segurança e dados jurídicos

- Não use dados reais de clientes antes de configurar Supabase, autenticação, RLS, domínio HTTPS e Microsoft Entra.
- Não compartilhe SUPABASE_SERVICE_ROLE_KEY, MICROSOFT_CLIENT_SECRET ou MICROSOFT_TOKEN_ENCRYPTION_KEY.
- A desconexão remove o cache de tokens armazenado pelo CLAVIS. O usuário também pode revogar o consentimento do aplicativo na conta Microsoft.
- Faça backups e defina uma política de retenção de documentos antes de uso em produção.

## Escopo desta primeira entrega

- Cadastro de clientes.
- Ficha de atendimento com relato, resumo, objetivo, urgência, status e próximos passos.
- Listagem e upload de arquivos por cliente no OneDrive.
- Criação de documentos Word e planilhas Excel.
- Login por Supabase Auth.


## Contas individuais e OneDrive por login

O cadastro no CLAVIS é individual e não exige convite do proprietário. Cada advogado cria a própria conta, confirma o e-mail e entra com seu login.

Clientes, fichas de atendimento, documentos e a conexão Microsoft são vinculados ao ID do usuário autenticado. As políticas RLS impedem que um login consulte os registros de outro. Cada advogado conecta a própria conta Microsoft por OAuth delegado; os arquivos são gravados no OneDrive autorizado por aquele usuário. O registro do aplicativo Microsoft Entra é único para o CLAVIS, mas a autorização e o OneDrive são individuais por login.


## Acompanhamento processual TJPI / PJe

O CLAVIS inclui cadastro individual de processos e histórico de movimentações por usuário, com RLS e trilha de auditoria. Nesta etapa, as movimentações são registradas manualmente pelo advogado. O painel orienta a habilitação do PJe Push no próprio portal do TJPI, mas ainda não importa automaticamente os e-mails do PJe Push nem consulta o PJe em segundo plano. A automação depende de uma integração oficialmente autorizada pelo TJPI ou de uma solução de recebimento de e-mail autorizada por usuário.

Não utilizar a API pública DataJud como fonte comercial: a Portaria CNJ nº 374/2026 restringe o consumo a fins legais, não comerciais e autorizados, e veda exploração comercial. Consulte `docs/TJPI_PJE_MONITORING.md` antes de ampliar a integração.


## Agenda, prazos e tarefas

O CLAVIS oferece uma agenda individual por usuário para cadastrar prazos, audiências, reuniões e tarefas, associando cada registro opcionalmente a um cliente e a um processo. Inclui prioridade, data/hora, horário de lembrete, filtros, edição, conclusão, reabertura e sinalização de pendências vencidas. Os dados são protegidos por RLS e trilha de auditoria. Nesta etapa, os lembretes ficam registrados e visíveis dentro do sistema; envio externo por e-mail ou push ainda não está habilitado.


## Assinatura digital

O módulo de assinatura digital prepara PDFs vinculados a clientes e acompanha fluxos Gov.br e certificado ICP-Brasil A3 (token). Registra hashes SHA-256 do original e do PDF assinado, mantém histórico individual por usuário, armazena as versões no OneDrive e permite registrar o resultado consultado no VALIDAR do ITI.

O fluxo Gov.br abre o portal oficial; o fluxo A3 utiliza o software local da certificadora. Nesta etapa, o CLAVIS não acessa diretamente o token nem integra a API privada do Gov.br, e não declara uma assinatura válida sem conferência externa. Consulte [docs/ASSINATURA_DIGITAL.md](docs/ASSINATURA_DIGITAL.md) para os passos, requisitos e limites.
