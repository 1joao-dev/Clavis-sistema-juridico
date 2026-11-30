import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import {
  downloadFromOneDrive, ensureClientFolder, graphRequest, uploadToOneDrive
} from "@/lib/microsoft";
import { createClient, getUserOrThrow } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

type Context = { params: Promise<{ action: string }> };
type SignatureRecord = {
  id: string;
  owner_id: string;
  client_id: string;
  source_file_id: string;
  source_file_name: string;
  source_file_size: number;
  source_file_sha256: string;
  method: "govbr" | "icp_brasil_a3";
  status: "awaiting_signature" | "received" | "validated" | "rejected" | "cancelled";
  signed_file_id: string | null;
  signed_file_name: string | null;
  signed_file_size: number | null;
  signed_file_sha256: string | null;
};
type DriveMetadata = {
  id: string;
  name: string;
  size: number;
  parentReference?: { id?: string };
  file?: { mimeType?: string };
};

function sha256(bytes: Buffer) {
  return createHash("sha256").update(bytes).digest("hex");
}

function safeFileName(value: string) {
  return value.replace(/[\\/:*?"<>|]/g, "-").replace(/[. ]+$/g, "").trim().slice(0, 110) || "Documento";
}

function pdfHasEmbeddedSignature(bytes: Buffer) {
  if (bytes.subarray(0, 5).toString("ascii") !== "%PDF-") return false;
  const text = bytes.toString("latin1");
  return /\/ByteRange\s*\[\s*0\s+\d+\s+\d+\s+\d+\s*\]/.test(text);
}

async function getOwnedRequest(id: string, ownerId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.from("signature_requests")
    .select("*").eq("id", id).eq("owner_id", ownerId).single();
  if (error || !data) throw new Error("Solicitação de assinatura não encontrada ou sem permissão.");
  return { supabase, record: data as SignatureRecord };
}

async function getClientFolderAndMetadata(userId: string, clientId: string, fileId: string) {
  const folder = await ensureClientFolder(userId, clientId);
  const metadata = await graphRequest(
    userId,
    "/me/drive/items/" + encodeURIComponent(fileId) + "?$select=id,name,size,parentReference,file"
  ) as DriveMetadata;
  if (!metadata.file || metadata.parentReference?.id !== folder.id) {
    throw new Error("O arquivo não pertence à pasta deste cliente no OneDrive.");
  }
  return { folder, metadata };
}

async function sendFile(userId: string, record: SignatureRecord, version: string) {
  const isOriginal = version === "original";
  const fileId = isOriginal ? record.source_file_id : record.signed_file_id;
  const expectedHash = isOriginal ? record.source_file_sha256 : record.signed_file_sha256;
  const fileName = isOriginal ? record.source_file_name : record.signed_file_name;
  if (!fileId || !expectedHash || !fileName) {
    throw new Error("Esta versão do documento ainda não está disponível.");
  }
  await getClientFolderAndMetadata(userId, record.client_id, fileId);
  const bytes = await downloadFromOneDrive(userId, fileId);
  if (sha256(bytes) !== expectedHash) {
    throw new Error("O arquivo foi alterado no OneDrive depois do registro. A integridade não pôde ser confirmada.");
  }
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(bytes.length),
      "Content-Disposition": "attachment; filename=\"" + fileName.replace(/["\\]/g, "_").replace(/[^\x20-\x7E]/g, "_") + "\"; filename*=UTF-8''" + encodeURIComponent(fileName),
      "Cache-Control": "private, no-store, max-age=0"
    }
  });
}

export async function GET(request: Request, context: Context) {
  const { action } = await context.params;
  if (action !== "download") return NextResponse.json({ error: "Ação não encontrada." }, { status: 404 });
  try {
    const user = await getUserOrThrow();
    const url = new URL(request.url);
    const requestId = url.searchParams.get("requestId") ?? "";
    const version = url.searchParams.get("version") ?? "signed";
    if (!requestId || !["original", "signed"].includes(version)) {
      return NextResponse.json({ error: "Solicitação ou versão inválida." }, { status: 400 });
    }
    const { record } = await getOwnedRequest(requestId, user.id);
    return await sendFile(user.id, record, version);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Não foi possível baixar o documento." }, { status: 400 });
  }
}

export async function POST(request: Request, context: Context) {
  const { action } = await context.params;
  try {
    const user = await getUserOrThrow();
    const supabase = await createClient();

    if (action === "prepare") {
      const body = await request.json() as {
        clientId?: string; sourceFileId?: string; method?: string; signerName?: string;
      };
      const clientId = body.clientId?.trim() ?? "";
      const sourceFileId = body.sourceFileId?.trim() ?? "";
      const method = body.method;
      const signerName = body.signerName?.trim().slice(0, 180) || null;
      if (!clientId || !sourceFileId || (method !== "govbr" && method !== "icp_brasil_a3")) {
        return NextResponse.json({ error: "Cliente, PDF e modalidade de assinatura são obrigatórios." }, { status: 400 });
      }
      const { data: client, error: clientError } = await supabase.from("clients")
        .select("id").eq("id", clientId).eq("owner_id", user.id).maybeSingle();
      if (clientError || !client) throw new Error("Cliente não encontrado ou sem permissão.");

      const { folder, metadata } = await getClientFolderAndMetadata(user.id, clientId, sourceFileId);
      if (!/\.pdf$/i.test(metadata.name) || metadata.size < 1 || metadata.size > 100 * 1024 * 1024) {
        throw new Error("Escolha um arquivo PDF de até 100 MB.");
      }
      const originalBytes = await downloadFromOneDrive(user.id, sourceFileId);
      if (originalBytes.subarray(0, 5).toString("ascii") !== "%PDF-") {
        throw new Error("O arquivo selecionado não é um PDF válido.");
      }
      if (originalBytes.length !== metadata.size) throw new Error("O arquivo mudou durante a preparação. Atualize a lista e tente novamente.");

      const { data, error } = await supabase.from("signature_requests").insert({
        owner_id: user.id,
        client_id: clientId,
        source_file_id: metadata.id,
        source_file_name: metadata.name,
        source_file_size: originalBytes.length,
        source_file_sha256: sha256(originalBytes),
        method,
        status: "awaiting_signature",
        signer_name: signerName
      }).select("id,source_file_name,method,status").single();
      if (error || !data) throw error ?? new Error("Não foi possível criar a solicitação.");
      return NextResponse.json({
        request: data,
        downloadUrl: "/api/signatures/download?requestId=" + encodeURIComponent(data.id) + "&version=original",
        clientFolderId: folder.id
      });
    }

    if (action === "upload") {
      const form = await request.formData();
      const requestId = String(form.get("requestId") ?? "");
      const file = form.get("signedFile");
      if (!requestId || !(file instanceof File)) {
        return NextResponse.json({ error: "Solicitação e PDF assinado são obrigatórios." }, { status: 400 });
      }
      if (file.size < 1 || file.size > 100 * 1024 * 1024 || !/\.pdf$/i.test(file.name)) {
        return NextResponse.json({ error: "Envie um PDF assinado de até 100 MB." }, { status: 400 });
      }
      const { record } = await getOwnedRequest(requestId, user.id);
      if (record.status === "cancelled") throw new Error("Esta solicitação foi cancelada.");
      const { folder } = await getClientFolderAndMetadata(user.id, record.client_id, record.source_file_id);
      const originalBytes = await downloadFromOneDrive(user.id, record.source_file_id);
      if (sha256(originalBytes) !== record.source_file_sha256) {
        throw new Error("O documento original foi alterado. Crie uma nova solicitação para assinar a versão atual.");
      }

      const signedBytes = Buffer.from(await file.arrayBuffer());
      if (!pdfHasEmbeddedSignature(signedBytes)) {
        throw new Error("Não foi detectada uma assinatura digital incorporada no PDF. Gere um PDF assinado no padrão PAdES; uma imagem de assinatura ou apenas o arquivo original não é suficiente.");
      }
      const signedHash = sha256(signedBytes);
      const baseName = safeFileName(record.source_file_name.replace(/\.pdf$/i, ""));
      const stamp = new Date().toISOString().replace(/[-:T.Z]/g, "").slice(0, 14);
      const signedName = baseName + "_assinado_" + stamp + ".pdf";
      const uploaded = await uploadToOneDrive(user.id, folder.id, signedName, signedBytes, "application/pdf");

      const { data, error } = await supabase.from("signature_requests").update({
        status: "received",
        signed_file_id: uploaded.id,
        signed_file_name: uploaded.name,
        signed_file_size: signedBytes.length,
        signed_file_sha256: signedHash,
        signed_at: new Date().toISOString(),
        validation_result: null,
        validation_notes: null,
        validation_checked_at: null
      }).eq("id", requestId).eq("owner_id", user.id).select("id").maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Não foi possível registrar o PDF assinado.");
      return NextResponse.json({ success: true, fileName: uploaded.name, sha256: signedHash });
    }

    if (action === "validate") {
      const body = await request.json() as { requestId?: string; result?: string; notes?: string };
      const requestId = body.requestId?.trim() ?? "";
      const result = body.result;
      const notes = body.notes?.trim().slice(0, 2000) ?? "";
      if (!requestId || !["valid", "invalid", "indeterminate"].includes(result ?? "")) {
        return NextResponse.json({ error: "Informe a solicitação e o resultado da conferência no VALIDAR." }, { status: 400 });
      }
      const { record } = await getOwnedRequest(requestId, user.id);
      if (!record.signed_file_id || !record.signed_file_sha256) {
        throw new Error("Envie primeiro o PDF assinado.");
      }
      await getClientFolderAndMetadata(user.id, record.client_id, record.signed_file_id);
      const signedBytes = await downloadFromOneDrive(user.id, record.signed_file_id);
      if (sha256(signedBytes) !== record.signed_file_sha256) {
        throw new Error("O PDF assinado foi alterado no OneDrive. A validação não foi registrada.");
      }
      const status = result === "valid" ? "validated" : result === "invalid" ? "rejected" : "received";
      const { data, error } = await supabase.from("signature_requests").update({
        status,
        validation_result: result,
        validation_notes: notes || null,
        validation_checked_at: new Date().toISOString()
      }).eq("id", requestId).eq("owner_id", user.id).select("id").maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Não foi possível registrar o resultado da validação.");
      return NextResponse.json({ success: true, status });
    }

    return NextResponse.json({ error: "Ação não encontrada." }, { status: 404 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Não foi possível concluir a operação." }, { status: 400 });
  }
}
