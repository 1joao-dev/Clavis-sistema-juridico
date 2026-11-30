import { ConfidentialClientApplication } from "@azure/msal-node";
import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { createClient } from "@/lib/supabase/server";

export const MICROSOFT_SCOPES = ["User.Read", "Files.ReadWrite"];

export function createMicrosoftClient() {
  const clientId = process.env.MICROSOFT_CLIENT_ID;
  const clientSecret = process.env.MICROSOFT_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error("Aplicativo Microsoft Entra não configurado.");
  return new ConfidentialClientApplication({
    auth: { clientId, authority: "https://login.microsoftonline.com/common", clientSecret }
  });
}

export function microsoftRedirectUri() {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!baseUrl) throw new Error("NEXT_PUBLIC_APP_URL não configurada.");
  return new URL("/api/microsoft/callback", baseUrl).toString();
}

export function assertMicrosoftConfiguration() {
  createMicrosoftClient();
  microsoftRedirectUri();
  stateSecret();
  encryptionKey();
}

function stateSecret() {
  const secret = process.env.MICROSOFT_STATE_SECRET;
  if (!secret || secret.length < 32) throw new Error("MICROSOFT_STATE_SECRET precisa ter ao menos 32 caracteres.");
  return secret;
}

export function createMicrosoftState(userId: string) {
  const payload = {
    userId,
    expiresAt: Date.now() + 10 * 60 * 1000,
    nonce: randomBytes(16).toString("hex")
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", stateSecret()).update(encoded).digest("base64url");
  return encoded + "." + signature;
}

export function verifyMicrosoftState(state: string) {
  const [encoded, signature] = state.split(".");
  if (!encoded || !signature) throw new Error("Parâmetro de segurança inválido.");
  const expected = createHmac("sha256", stateSecret()).update(encoded).digest();
  const received = Buffer.from(signature, "base64url");
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
    throw new Error("Assinatura de segurança inválida.");
  }
  const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as {
    userId: string; expiresAt: number; nonce: string;
  };
  if (!payload.userId || payload.expiresAt < Date.now()) throw new Error("A autorização expirou. Tente novamente.");
  return payload;
}

function encryptionKey() {
  const value = process.env.MICROSOFT_TOKEN_ENCRYPTION_KEY;
  if (!value) throw new Error("MICROSOFT_TOKEN_ENCRYPTION_KEY não configurada.");
  const key = Buffer.from(value, "base64");
  if (key.length !== 32) throw new Error("A chave de criptografia precisa ter 32 bytes em Base64.");
  return key;
}

export function encryptSecret(plainText: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
  return [iv.toString("base64"), cipher.getAuthTag().toString("base64"), encrypted.toString("base64")].join(".");
}

export function decryptSecret(value: string) {
  const [ivText, tagText, encryptedText] = value.split(".");
  if (!ivText || !tagText || !encryptedText) throw new Error("Cache Microsoft inválido.");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivText, "base64"));
  decipher.setAuthTag(Buffer.from(tagText, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(encryptedText, "base64")),
    decipher.final()
  ]).toString("utf8");
}

export async function getMicrosoftAccessToken(userId: string) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || user.id !== userId) throw new Error("Sessão não autenticada para o OneDrive.");
  const { data: connection, error } = await supabase.from("microsoft_connections")
    .select("token_cache_encrypted").eq("user_id", userId).maybeSingle();
  if (error || !connection?.token_cache_encrypted) {
    throw new Error("Conecte o OneDrive antes de acessar os arquivos.");
  }

  const client = createMicrosoftClient();
  const cache = client.getTokenCache();
  cache.deserialize(decryptSecret(connection.token_cache_encrypted));
  const accounts = await cache.getAllAccounts();
  if (!accounts.length) throw new Error("Sessão Microsoft expirada. Reconecte o OneDrive.");

  const result = await client.acquireTokenSilent({ account: accounts[0], scopes: MICROSOFT_SCOPES });
  await supabase.from("microsoft_connections").update({
    token_cache_encrypted: encryptSecret(cache.serialize()),
    updated_at: new Date().toISOString()
  }).eq("user_id", userId);
  return result.accessToken;
}

export async function graphRequest(userId: string, path: string, init: RequestInit = {}) {
  const token = await getMicrosoftAccessToken(userId);
  const headers = new Headers(init.headers);
  headers.set("Authorization", "Bearer " + token);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await fetch("https://graph.microsoft.com/v1.0" + path, {
    ...init, headers, cache: "no-store"
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error("Microsoft Graph " + response.status + ": " + detail.slice(0, 500));
  }
  if (response.status === 204) return null;
  return response.json();
}

type DriveItem = {
  id: string; name: string; size?: number; webUrl?: string;
  folder?: Record<string, unknown>; file?: Record<string, unknown>;
  lastModifiedDateTime?: string;
};

async function ensureFolder(userId: string, parentId: string | null, name: string): Promise<DriveItem> {
  const listPath = parentId
    ? "/me/drive/items/" + encodeURIComponent(parentId) + "/children?$select=id,name,folder"
    : "/me/drive/root/children?$select=id,name,folder";
  const listing = await graphRequest(userId, listPath) as { value?: DriveItem[] };
  const existing = (listing.value ?? []).find((item) => item.name === name && item.folder);
  if (existing) return existing;

  const createPath = parentId
    ? "/me/drive/items/" + encodeURIComponent(parentId) + "/children"
    : "/me/drive/root/children";
  return graphRequest(userId, createPath, {
    method: "POST",
    body: JSON.stringify({ name, folder: {}, "@microsoft.graph.conflictBehavior": "rename" })
  }) as Promise<DriveItem>;
}

export async function ensureClientFolder(userId: string, clientId: string) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || user.id !== userId) throw new Error("Sessão não autenticada para o OneDrive.");
  const { data: client, error } = await supabase.from("clients")
    .select("id,full_name,onedrive_folder_id")
    .eq("id", clientId).eq("owner_id", userId).single();
  if (error || !client) throw new Error("Cliente não encontrado ou sem permissão.");
  if (client.onedrive_folder_id) {
    return { id: client.onedrive_folder_id, name: client.full_name } as DriveItem;
  }

  const root = await ensureFolder(userId, null, "CLAVIS Legal Tech");
  const clients = await ensureFolder(userId, root.id, "Clientes");
  const safeClientName = client.full_name.replace(/[\\/:*?"<>|]/g, "-").replace(/[. ]+$/g, "").trim();
  const folder = await ensureFolder(userId, clients.id, client.id + " - " + safeClientName);
  await supabase.from("clients").update({ onedrive_folder_id: folder.id })
    .eq("id", client.id).eq("owner_id", userId);
  return folder;
}

export async function uploadToOneDrive(
  userId: string, parentId: string, fileName: string, bytes: Buffer, contentType: string
): Promise<DriveItem> {
  const path = "/me/drive/items/" + encodeURIComponent(parentId) + ":/" +
    encodeURIComponent(fileName) + ":/createUploadSession";
  const session = await graphRequest(userId, path, {
    method: "POST",
    body: JSON.stringify({ item: { "@microsoft.graph.conflictBehavior": "rename" } })
  }) as { uploadUrl: string };
  if (!session.uploadUrl) throw new Error("A Microsoft não retornou uma sessão de upload.");

  const chunkSize = 5 * 1024 * 1024;
  let uploaded: DriveItem | null = null;
  for (let start = 0; start < bytes.length; start += chunkSize) {
    const end = Math.min(start + chunkSize, bytes.length);
    const chunk = bytes.subarray(start, end);
    const response = await fetch(session.uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Length": String(chunk.length),
        "Content-Range": "bytes " + start + "-" + (end - 1) + "/" + bytes.length,
        "Content-Type": contentType
      },
      body: new Uint8Array(chunk)
    });
    if (!response.ok && response.status !== 202) throw new Error("Falha no envio ao OneDrive: HTTP " + response.status);
    if (response.status !== 202) uploaded = await response.json() as DriveItem;
  }
  if (!uploaded) throw new Error("O OneDrive não confirmou o arquivo enviado.");
  return uploaded;
}

export async function downloadFromOneDrive(userId: string, itemId: string): Promise<Buffer> {
  const token = await getMicrosoftAccessToken(userId);
  const response = await fetch(
    "https://graph.microsoft.com/v1.0/me/drive/items/" + encodeURIComponent(itemId) + "/content",
    {
      headers: { Authorization: "Bearer " + token },
      redirect: "manual",
      cache: "no-store"
    }
  );
  if (response.status === 302 || response.status === 301 || response.status === 303) {
    const location = response.headers.get("location");
    if (!location) throw new Error("O OneDrive não retornou o endereço seguro do arquivo.");
    const download = await fetch(location, { cache: "no-store" });
    if (!download.ok) throw new Error("Não foi possível baixar o arquivo do OneDrive.");
    return Buffer.from(await download.arrayBuffer());
  }
  if (!response.ok) {
    const detail = await response.text();
    throw new Error("Microsoft Graph " + response.status + ": " + detail.slice(0, 300));
  }
  return Buffer.from(await response.arrayBuffer());
}
