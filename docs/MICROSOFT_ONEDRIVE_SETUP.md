# Configuração do Microsoft OneDrive no CLAVIS

## 1. Criar o aplicativo no Microsoft Entra

1. Abra https://entra.microsoft.com/ e entre com a conta Microsoft que será usada no OneDrive.
2. Acesse **Identity > Applications > App registrations > New registration**.
3. Nome sugerido: **CLAVIS Legal Tech**.
4. Para aceitar contas pessoais e corporativas, selecione **Accounts in any organizational directory and personal Microsoft accounts**.
5. Em Redirect URI, escolha **Web** e informe exatamente:

   `https://clavis-legal-tech.vercel.app/api/microsoft/callback`

6. Registre o aplicativo e copie o **Application (client) ID**.

## 2. Permissões do Microsoft Graph

Em **API permissions > Add a permission > Microsoft Graph > Delegated permissions**, adicione:

- `User.Read`
- `Files.ReadWrite`

O CLAVIS usa autorização delegada: os arquivos são criados e acessados na conta OneDrive que autorizou a conexão.

## 3. Criar o Client Secret

1. Abra **Certificates & secrets > Client secrets > New client secret**.
2. Defina uma descrição e validade adequada.
3. Copie o campo **Value** imediatamente. O campo Secret ID não serve para autenticação.

## 4. Configurar o Vercel

No projeto **clavis-legal-tech**, abra **Settings > Environment Variables** e adicione as duas variáveis abaixo como **Sensitive**, para Production, Preview e Development:

- `MICROSOFT_CLIENT_ID` — Application (client) ID do Entra.
- `MICROSOFT_CLIENT_SECRET` — Value do Client Secret.

As variáveis `MICROSOFT_STATE_SECRET` e `MICROSOFT_TOKEN_ENCRYPTION_KEY` já foram geradas e cadastradas de forma sensível no Vercel pelo mantenedor do projeto. Não as substitua.

A variável `NEXT_PUBLIC_APP_URL` já aponta para `https://clavis-legal-tech.vercel.app`.

Depois de salvar as duas variáveis, faça um novo deployment de Production.

## 5. Testar

1. Entre no CLAVIS.
2. Abra **Word & Excel** e clique em **Conectar OneDrive**.
3. Entre na conta Microsoft desejada e aceite as permissões.
4. Volte ao CLAVIS e selecione um cliente.
5. Crie um DOCX e um XLSX e confirme que os arquivos aparecem na pasta do cliente no OneDrive.

## Observações de segurança

- Nunca coloque o Client Secret em código, em variáveis `NEXT_PUBLIC_*`, em commits ou em mensagens públicas.
- O CLAVIS guarda o cache de tokens criptografado no Supabase; os tokens não são enviados ao navegador.
- O callback OAuth deve permanecer exatamente igual ao URI cadastrado no Entra.


## Uso com contas individuais do CLAVIS

O registro do aplicativo Microsoft Entra é feito uma única vez pelo responsável técnico. Cada advogado cria sua própria conta no CLAVIS sem convite e, depois de entrar, abre Word & Excel e clica em Conectar minha conta Microsoft.

A autorização é delegada e individual: os arquivos são gravados no OneDrive da pessoa que conectou a conta. O CLAVIS armazena uma conexão por ID do usuário autenticado, sem compartilhar tokens ou arquivos entre logins. A conta usada para entrar no CLAVIS pode ter qualquer provedor de e-mail; a conta conectada ao OneDrive deve ser uma conta Microsoft, que também pode usar um endereço Gmail ou corporativo associado à Microsoft.
