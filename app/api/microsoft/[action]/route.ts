import { NextResponse } from "next/server";
import { Document, HeadingLevel, Packer, Paragraph } from "docx";
import ExcelJS from "exceljs";
import {
  createMicrosoftClient, MICROSOFT_SCOPES, microsoftRedirectUri,
  assertMicrosoftConfiguration, createMicrosoftState, verifyMicrosoftState, encryptSecret,
  ensureClientFolder, graphRequest, uploadToOneDrive
} from "@/lib/microsoft";
import { createClient, getUserOrThrow } from "@/lib/supabase/server";

export const runtime = "nodejs";
type Context = { params: Promise<{ action: string }> };

function safeFileName(value: string) {
  return value.replace(/[\\/:*?"<>|]/g, "-").trim().slice(0, 90) || "Documento CLAVIS";
}

export async function GET(request: Request, context: Context) {
  const { action } = await context.params;

  if (action === "auth") {
    try {
      const user = await getUserOrThrow();
      assertMicrosoftConfiguration();
      const client = createMicrosoftClient();
      const authUrl = await client.getAuthCodeUrl({
        scopes: MICROSOFT_SCOPES,
        redirectUri: microsoftRedirectUri(),
        state: createMicrosoftState(user.id),
        prompt: "select_account"
      });
      return NextResponse.redirect(authUrl);
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      const missingConfiguration = /Aplicativo Microsoft Entra não configurado|MICROSOFT_|NEXT_PUBLIC_APP_URL/.test(message);
      const destination = new URL("/", request.url);
      destination.searchParams.set("onedrive", missingConfiguration ? "setup-required" : "error");
      return NextResponse.redirect(destination);
    }
  }

  if (action === "callback") {
    const url = new URL(request.url);
    if (url.searchParams.get("error")) {
      const reason = url.searchParams.get("error") === "access_denied" ? "cancelled" : "error";
      return NextResponse.redirect(new URL("/?onedrive=" + reason, request.url));
    }
    try {
      const code = url.searchParams.get("code");
      const state = url.searchParams.get("state");
      if (!code || !state) throw new Error("Retorno da Microsoft incompleto.");
      const payload = verifyMicrosoftState(state);
      const user = await getUserOrThrow();
      if (payload.userId !== user.id) throw new Error("A conta autenticada mudou durante a autorização.");

      const client = createMicrosoftClient();
      const result = await client.acquireTokenByCode({
        code, scopes: MICROSOFT_SCOPES, redirectUri: microsoftRedirectUri()
      });
      if (!result.accessToken) throw new Error("A Microsoft não retornou um token de acesso.");

      const profileResponse = await fetch("https://graph.microsoft.com/v1.0/me?$select=displayName,mail,userPrincipalName", {
        headers: { Authorization: "Bearer " + result.accessToken }, cache: "no-store"
      });
      if (!profileResponse.ok) throw new Error("Não foi possível confirmar a conta Microsoft.");
      const profile = await profileResponse.json() as { mail?: string; userPrincipalName?: string };
      const supabase = await createClient();
      const { error } = await supabase.from("microsoft_connections").upsert({
        user_id: user.id,
        email: profile.mail || profile.userPrincipalName || result.account?.username || "Conta Microsoft",
        token_cache_encrypted: encryptSecret(client.getTokenCache().serialize()),
        connected_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }, { onConflict: "user_id" });
      if (error) throw error;
      return NextResponse.redirect(new URL("/?onedrive=connected", request.url));
    } catch {
      return NextResponse.redirect(new URL("/?onedrive=error", request.url));
    }
  }

  if (action === "status") {
    try {
      const user = await getUserOrThrow();
      const supabase = await createClient();
      const { data, error } = await supabase.from("microsoft_connections")
        .select("email,connected_at").eq("user_id", user.id).maybeSingle();
      if (error) throw error;
      return NextResponse.json({ connected: Boolean(data), email: data?.email ?? null, connectedAt: data?.connected_at ?? null });
    } catch {
      return NextResponse.json({ connected: false }, { status: 401 });
    }
  }

  if (action === "files") {
    try {
      const user = await getUserOrThrow();
      const clientId = new URL(request.url).searchParams.get("clientId");
      if (!clientId) return NextResponse.json({ error: "Selecione um cliente." }, { status: 400 });
      const folder = await ensureClientFolder(user.id, clientId);
      const result = await graphRequest(
        user.id,
        "/me/drive/items/" + encodeURIComponent(folder.id) + "/children?$select=id,name,size,webUrl,file,folder,lastModifiedDateTime"
      ) as { value?: unknown[] };
      return NextResponse.json({ files: result.value ?? [] });
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : "Não foi possível listar os arquivos." }, { status: 400 });
    }
  }

  return NextResponse.json({ error: "Ação não encontrada." }, { status: 404 });
}

export async function POST(request: Request, context: Context) {
  const { action } = await context.params;

  if (action === "disconnect") {
    try {
      const user = await getUserOrThrow();
      const supabase = await createClient();
      const { error } = await supabase.from("microsoft_connections").delete().eq("user_id", user.id);
      if (error) throw error;
      return NextResponse.json({ success: true });
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : "Falha ao desconectar." }, { status: 400 });
    }
  }

  if (action === "files") {
    try {
      const user = await getUserOrThrow();
      const form = await request.formData();
      const clientId = String(form.get("clientId") ?? "");
      const file = form.get("file");
      if (!clientId || !(file instanceof File)) {
        return NextResponse.json({ error: "Cliente e arquivo são obrigatórios." }, { status: 400 });
      }
      if (file.size === 0 || file.size > 100 * 1024 * 1024) {
        return NextResponse.json({ error: "O arquivo precisa ter até 100 MB." }, { status: 400 });
      }
      const folder = await ensureClientFolder(user.id, clientId);
      const bytes = Buffer.from(await file.arrayBuffer());
      const item = await uploadToOneDrive(user.id, folder.id, file.name, bytes, file.type || "application/octet-stream");
      const supabase = await createClient();
      const { error } = await supabase.from("documents").insert({
        owner_id: user.id, client_id: clientId, name: item.name,
        mime_type: file.type || "application/octet-stream", size_bytes: file.size,
        onedrive_item_id: item.id, web_url: item.webUrl ?? null
      });
      if (error) throw error;
      return NextResponse.json({ file: item });
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : "Falha no upload." }, { status: 400 });
    }
  }

  if (action === "office") {
    try {
      const user = await getUserOrThrow();
      const body = await request.json() as { clientId?: string; kind?: string; title?: string };
      const clientId = body.clientId ?? "";
      const kind = body.kind;
      if (!clientId || (kind !== "word" && kind !== "excel")) {
        return NextResponse.json({ error: "Tipo de arquivo ou cliente inválido." }, { status: 400 });
      }

      const supabase = await createClient();
      const { data: client, error: clientError } = await supabase.from("clients")
        .select("id,full_name").eq("id", clientId).eq("owner_id", user.id).single();
      if (clientError || !client) throw new Error("Cliente não encontrado.");

      const baseTitle = safeFileName(body.title || (kind === "word" ? "Documento jurídico" : "Planilha jurídica"));
      const folder = await ensureClientFolder(user.id, clientId);
      let bytes: Buffer;
      let fileName: string;
      let contentType: string;

      if (kind === "word") {
        fileName = baseTitle + ".docx";
        contentType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        const document = new Document({ sections: [{ children: [
          new Paragraph({ text: baseTitle, heading: HeadingLevel.TITLE }),
          new Paragraph({ text: "CLAVIS LEGAL TECH", heading: HeadingLevel.HEADING_2 }),
          new Paragraph({ text: "Cliente: " + client.full_name }),
          new Paragraph({ text: "Data: " + new Date().toLocaleDateString("pt-BR") }),
          new Paragraph({ text: "" }),
          new Paragraph({ text: "1. OBJETO", heading: HeadingLevel.HEADING_2 }),
          new Paragraph({ text: "Descreva o objeto deste documento." }),
          new Paragraph({ text: "2. FUNDAMENTAÇÃO E INFORMAÇÕES", heading: HeadingLevel.HEADING_2 }),
          new Paragraph({ text: "Insira aqui os fundamentos, fatos e informações relevantes." }),
          new Paragraph({ text: "3. PROVIDÊNCIAS", heading: HeadingLevel.HEADING_2 }),
          new Paragraph({ text: "Registre as providências e próximos passos." })
        ] }] });
        bytes = await Packer.toBuffer(document);
      } else {
        fileName = baseTitle + ".xlsx";
        contentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
        const workbook = new ExcelJS.Workbook();
        workbook.creator = "CLAVIS Legal Tech";
        workbook.created = new Date();
        const sheet = workbook.addWorksheet("Controle");
        sheet.columns = [
          { header: "Data", key: "date", width: 18 },
          { header: "Descrição", key: "description", width: 42 },
          { header: "Valor (R$)", key: "amount", width: 18 },
          { header: "Status", key: "status", width: 18 },
          { header: "Observações", key: "notes", width: 36 }
        ];
        sheet.getRow(1).font = { bold: true, color: { argb: "FFD7AD62" } };
        sheet.addRow({ date: new Date().toLocaleDateString("pt-BR"), description: "Cliente: " + client.full_name, amount: "", status: "Em aberto", notes: "" });
        sheet.views = [{ state: "frozen", ySplit: 1 }];
        bytes = Buffer.from(await workbook.xlsx.writeBuffer());
      }

      const item = await uploadToOneDrive(user.id, folder.id, fileName, bytes, contentType);
      const { error } = await supabase.from("documents").insert({
        owner_id: user.id, client_id: clientId, name: item.name, mime_type: contentType,
        size_bytes: bytes.length, onedrive_item_id: item.id, web_url: item.webUrl ?? null
      });
      if (error) throw error;
      return NextResponse.json({ file: item });
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : "Não foi possível criar o arquivo." }, { status: 400 });
    }
  }

  return NextResponse.json({ error: "Ação não encontrada." }, { status: 404 });
}