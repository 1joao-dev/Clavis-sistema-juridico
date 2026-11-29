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


## Contas individuais e convites da equipe

O proprietário pode liberar novos acessos em Configurações > Equipe e acessos. O CLAVIS cria uma autorização de cadastro para o e-mail informado; o proprietário compartilha o link de cadastro com essa pessoa. O cadastro só é aceito para e-mails previamente liberados.

Cada login do CLAVIS possui seu próprio conjunto de clientes, atendimentos, documentos e conexão Microsoft. Cada membro conecta o próprio OneDrive usando OAuth delegado. A aplicação Microsoft Entra é registrada uma única vez para o CLAVIS, mas cada usuário autoriza individualmente a própria conta Microsoft. Não existe uma conta OneDrive compartilhada entre os membros.

A conexão Microsoft é identificada pelo ID do usuário autenticado (microsoft_connections.user_id) e seu cache de tokens é criptografado no servidor. As políticas RLS mantêm os registros de cada usuário isolados.
