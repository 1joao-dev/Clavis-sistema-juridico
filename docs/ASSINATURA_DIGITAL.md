# Assinatura digital no CLAVIS

## Modalidades

### Gov.br
1. Selecione um PDF já salvo na pasta do cliente no OneDrive.
2. Prepare a solicitação no CLAVIS e baixe o original.
3. Abra https://assinador.iti.br/ e entre com a conta Gov.br do próprio signatário (nível prata ou ouro).
4. Envie o PDF, posicione a assinatura, autorize pelo aplicativo/código Gov.br e baixe o arquivo assinado.
5. Não use a opção de imprimir para salvar: baixe o PDF original assinado.
6. Envie o PDF assinado de volta ao CLAVIS.
7. Confira o arquivo em https://validar.iti.gov.br/ e registre no CLAVIS o resultado consultado.

### Token A3 ICP-Brasil
1. Prepare a solicitação no CLAVIS e baixe o PDF original.
2. Conecte o token USB/cartão ao computador e abra o driver/assinador disponibilizado pela sua Autoridade Certificadora.
3. Assine o PDF com o certificado A3 do titular e gere um PDF com assinatura incorporada no padrão PAdES.
4. Envie o PDF assinado de volta ao CLAVIS.
5. Confira o arquivo em https://validar.iti.gov.br/ e registre o resultado consultado.

## Integridade e segurança

- O CLAVIS registra o hash SHA-256 do PDF original ao preparar a solicitação.
- Antes de receber a versão assinada, o sistema verifica se o original continua idêntico à versão preparada.
- O PDF assinado também recebe hash SHA-256; o CLAVIS verifica a integridade do arquivo ao disponibilizar o download e antes de registrar a conferência.
- Os arquivos permanecem no OneDrive do próprio usuário, dentro da pasta do cliente.
- A tabela `signature_requests` possui RLS por usuário e trilha de auditoria.
- O CLAVIS não solicita nem armazena senha Gov.br, PIN do token, certificado privado ou chave privada.
- O nome do signatário é apenas um campo de controle interno; a identidade deve ser conferida no documento/relatório de validação.

## Limites desta etapa

- O fluxo Gov.br usa o portal oficial com transferência segura do PDF. A API de integração direta do Gov.br exige credenciais aprovadas e, para produção, integração prévia ao Login Único e hospedagem em domínio oficial de governo; o domínio atual do CLAVIS não atende a esse requisito.
- O token A3 é usado no software local da certificadora/assinador. O navegador do CLAVIS não acessa diretamente o hardware nem recebe o PIN.
- O CLAVIS detecta a presença da estrutura PAdES no PDF, mas isso não prova que a assinatura é válida. A validação criptográfica deve ser feita no serviço VALIDAR do ITI.
- O resultado da validação é registrado manualmente pelo operador após a consulta externa; não é uma consulta automática ao ITI.
- Esta versão recebe PDF com assinatura incorporada (PAdES). Assinatura destacada em arquivo `.p7s` separado ainda não está contemplada.

## Referências oficiais

- Portal Gov.br: https://assinador.iti.br/
- Serviço de assinatura eletrônica: https://www.gov.br/pt-br/servicos/assinatura-eletronica
- Validador oficial do ITI: https://validar.iti.gov.br/
- Manual da API Gov.br: https://manual-integracao-assinatura-eletronica.servicos.gov.br/pt-br/latest/
