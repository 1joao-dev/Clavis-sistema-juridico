# Acompanhamento processual — TJPI / PJe

## O que está implementado

- Cadastro individual de processos do TJPI por usuário autenticado.
- Vínculo opcional do processo a um cliente do mesmo usuário.
- Validação do formato CNJ de 20 dígitos e do segmento de tribunal 8.18 (TJPI).
- Histórico de movimentações com origem identificada.
- Registro manual de movimentações consultadas pelo advogado.
- Marcação de movimentações como lidas.
- Estado informativo para o advogado registrar que habilitou o PJe Push no portal.
- RLS em `tracked_processes` e `process_movements`: cada login só consulta e altera os próprios registros.
- Trilha de auditoria para inclusão, alteração e remoção.

## Como habilitar o PJe Push

O manual do PJe hospedado no portal do TJPI descreve o seguinte fluxo:

1. Acesse o PJe do TJPI com sua própria conta.
2. Abra o processo.
3. Acesse **Processo → Outras ações → Incluir no push**.
4. Na página **Minhas assinaturas**, informe o número do processo e, se desejar, uma observação.
5. Confirme a inclusão. O manual informa que os avisos são enviados ao e-mail cadastrado pelo usuário no PJe.

Portal oficial do TJPI: https://www.tjpi.jus.br/portaltjpi/pje/

Depois de concluir no PJe, o advogado pode marcar o status correspondente no CLAVIS. Essa marcação é autodeclarada; o CLAVIS ainda não confirma diretamente a assinatura no PJe.

## Limite atual da integração

A versão atual não lê automaticamente a caixa de e-mail e não consulta o PJe em segundo plano. O histórico manual é identificado como manual. A ingestão automática do PJe Push depende de uma solução de recebimento de e-mail autorizada e configurada por usuário, ou de uma API oficial disponibilizada/autorizada pelo TJPI.

Não automatizar login no PJe, não armazenar senha judicial, certificado digital ou PIN, não contornar CAPTCHA e não extrair conteúdo restrito.

## DataJud / CNJ

A API pública do DataJud não deve ser utilizada como fonte comercial do CLAVIS. A Portaria CNJ nº 374/2026 estabelece que o consumo dos dados públicos é exclusivamente para fins legais, não comerciais e autorizados, veda modificação, distribuição, venda ou exploração comercial e exclui/anonimiza dados de processos sob segredo de justiça.

## Próxima etapa para automação real

Solicitar formalmente à STIC/TJPI:
- documentação de API ou webservice autorizado para consulta/acompanhamento de processos;
- regras de autenticação e autorização para software de terceiros;
- ambiente de homologação;
- escopo de dados permitido, incluindo processos sigilosos e limites de acesso;
- política de auditoria, retenção e tratamento de dados.

Somente após autorização e documentação técnica será implementado o conector automático.
