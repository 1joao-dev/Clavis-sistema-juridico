"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import {
  Activity, AlertCircle, AlertTriangle, ArrowUpRight, BadgeCheck, Bell, CalendarClock, CalendarDays, CheckCircle2, ChevronDown,
  Clock3, Cloud, Download, ExternalLink, File, FileCheck2, FilePlus2, FileSpreadsheet, FileText, Fingerprint, Folder, House, LogOut,
  Eye, LockKeyhole, PenLine, Pencil, Plus, Scale, Search, Settings, ShieldCheck, Trash2, Upload, Users, X
} from "lucide-react";
import BrandMark from "@/components/brand";

type View = "overview" | "clients" | "attendances" | "agenda" | "processes" | "documents" | "signatures" | "office" | "settings";
type ClientAddress = {
  street?: string; number?: string; complement?: string; neighborhood?: string;
  city?: string; state?: string; zip_code?: string;
};
type Client = {
  id: string; full_name: string; cpf?: string | null; rg?: string | null;
  email?: string | null; phone?: string | null; birth_date?: string | null;
  occupation?: string | null; address?: ClientAddress | null; notes?: string | null;
  onedrive_folder_id?: string | null; created_at?: string; updated_at?: string;
};
type ClientForm = {
  full_name: string; cpf: string; rg: string; email: string; phone: string;
  birth_date: string; occupation: string; street: string; number: string;
  complement: string; neighborhood: string; city: string; state: string;
  zip_code: string; notes: string;
};
function emptyClientForm(): ClientForm {
  return {
    full_name: "", cpf: "", rg: "", email: "", phone: "", birth_date: "",
    occupation: "", street: "", number: "", complement: "", neighborhood: "",
    city: "", state: "", zip_code: "", notes: ""
  };
}
function clientAddressLabel(address?: ClientAddress | null) {
  if (!address) return "Endereço não informado.";
  const lines = [
    [address.street, address.number].filter(Boolean).join(", "),
    address.complement,
    address.neighborhood,
    [address.city, address.state].filter(Boolean).join(" / "),
    address.zip_code ? "CEP " + address.zip_code : ""
  ].filter(Boolean);
  return lines.join(" · ") || "Endereço não informado.";
}
type Attendance = {
  id: string; client_id: string; title: string; area: string; case_type?: string | null;
  urgency: string; status: string; meeting_date?: string | null; created_at?: string;
  case_summary?: string | null; client_statement?: string | null;
  desired_outcome?: string | null; next_step?: string | null; notes?: string | null;
};
type DriveFile = {
  id: string; name: string; size?: number; webUrl?: string;
  lastModifiedDateTime?: string; file?: Record<string, unknown>; folder?: Record<string, unknown>;
};
type TrackedProcess = {
  id: string; owner_id: string; client_id: string | null; case_number: string;
  court: string; system: string; title?: string | null; notes?: string | null;
  status: "active" | "paused" | "archived"; pje_push_configured: boolean;
  pje_push_configured_at?: string | null; last_movement_at?: string | null; created_at: string;
};
type ProcessMovement = {
  id: string; owner_id: string; process_id: string; source: "manual" | "pje_push_email" | "official_api";
  title: string; description?: string | null; occurred_at: string; detected_at: string; read_at?: string | null;
};
type AgendaItem = {
  id: string; owner_id: string; client_id: string | null; process_id: string | null;
  title: string; description?: string | null;
  category: "deadline" | "hearing" | "meeting" | "task" | "other";
  priority: "low" | "normal" | "high" | "urgent";
  status: "pending" | "completed" | "cancelled";
  scheduled_at: string; ends_at?: string | null; reminder_at?: string | null;
  completed_at?: string | null; created_at: string;
};
type SignatureRequest = {
  id: string; owner_id: string; client_id: string;
  source_file_id: string; source_file_name: string; source_file_size: number; source_file_sha256: string;
  method: "govbr" | "icp_brasil_a3";
  status: "awaiting_signature" | "received" | "validated" | "rejected" | "cancelled";
  signer_name?: string | null;
  signed_file_id?: string | null; signed_file_name?: string | null; signed_file_size?: number | null;
  signed_file_sha256?: string | null; signed_at?: string | null;
  validation_result?: "valid" | "invalid" | "indeterminate" | null;
  validation_notes?: string | null; validation_checked_at?: string | null;
  created_at: string; updated_at: string;
};
function signatureMethodLabel(value: SignatureRequest["method"]) {
  return value === "govbr" ? "Gov.br · avançada" : "ICP-Brasil A3 · token";
}
function signatureStatusLabel(value: SignatureRequest["status"]) {
  const labels = {
    awaiting_signature: "Aguardando assinatura",
    received: "Recebido · validar",
    validated: "Validação registrada",
    rejected: "Resultado inválido",
    cancelled: "Cancelado"
  };
  return labels[value] ?? value;
}
function agendaCategoryLabel(value: AgendaItem["category"]) {
  const labels = { deadline: "Prazo", hearing: "Audiência", meeting: "Reunião", task: "Tarefa", other: "Outro" };
  return labels[value] ?? value;
}
function agendaPriorityLabel(value: AgendaItem["priority"]) {
  const labels = { low: "Baixa", normal: "Normal", high: "Alta", urgent: "Urgente" };
  return labels[value] ?? value;
}
function agendaStatusLabel(value: AgendaItem["status"]) {
  const labels = { pending: "Pendente", completed: "Concluído", cancelled: "Cancelado" };
  return labels[value] ?? value;
}
function localDateTimeFromIso(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
function dateTimeLabel(value?: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString("pt-BR", {
    day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit"
  });
}
function formatTjpiCnj(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.length !== 20 || digits[13] !== "8" || digits.slice(14, 16) !== "18") return null;
  return digits.slice(0, 7) + "-" + digits.slice(7, 9) + "." + digits.slice(9, 13) + "." + digits.slice(13, 14) + "." + digits.slice(14, 16) + "." + digits.slice(16, 20);
}

const navigation = [
  { id: "overview" as View, label: "Dashboard", icon: House },
  { id: "clients" as View, label: "Clientes", icon: Users },
  { id: "attendances" as View, label: "Atendimentos", icon: CalendarDays },
  { id: "agenda" as View, label: "Agenda & prazos", icon: CalendarClock },
  { id: "processes" as View, label: "Processos", icon: Scale },
  { id: "documents" as View, label: "Documentos", icon: FileText },
  { id: "signatures" as View, label: "Assinatura digital", icon: PenLine },
  { id: "office" as View, label: "Word & Excel", icon: FileSpreadsheet }
];
const titles: Record<View, string> = {
  overview: "Visão geral", clients: "Clientes", attendances: "Fichas de atendimento",
  agenda: "Agenda e prazos", processes: "Acompanhamento processual", documents: "Documentos", signatures: "Assinatura digital", office: "Word & Excel", settings: "Configurações"
};
const demoClients: Client[] = [
  { id: "demo-1", full_name: "Ana Souza", cpf: "000.000.000-00", email: "ana@email.com", phone: "(86) 99999-0001", occupation: "Empresária" },
  { id: "demo-2", full_name: "Marcos Oliveira", cpf: "000.000.000-00", email: "marcos@email.com", phone: "(86) 99999-0002", occupation: "Comerciante" },
  { id: "demo-3", full_name: "Carla Mendes", cpf: "000.000.000-00", email: "carla@email.com", phone: "(86) 99999-0003", occupation: "Professora" }
];
const demoAttendances: Attendance[] = [
  { id: "att-1", client_id: "demo-1", title: "Análise de contrato", area: "Cível", urgency: "alta", status: "em_andamento", created_at: new Date().toISOString(), case_summary: "Revisão de cláusulas contratuais." },
  { id: "att-2", client_id: "demo-2", title: "Orientação trabalhista", area: "Trabalhista", urgency: "normal", status: "aguardando", created_at: new Date().toISOString() },
  { id: "att-3", client_id: "demo-3", title: "Consulta inicial", area: "Família", urgency: "baixa", status: "concluido", created_at: new Date().toISOString() }
];

function localDateTimeValue() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
function dateLabel(value?: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("pt-BR");
}
function statusLabel(status: string) {
  const labels: Record<string, string> = { novo: "Novo", em_andamento: "Em andamento", aguardando: "Aguardando", concluido: "Concluído", arquivado: "Arquivado" };
  return labels[status] ?? status;
}
function urgencyLabel(value: string) {
  const labels: Record<string, string> = { baixa: "Baixa", normal: "Normal", alta: "Alta", urgente: "Urgente" };
  return labels[value] ?? value;
}
function fileSize(value?: number) {
  if (!value) return "—";
  return value < 1024 * 1024 ? Math.round(value / 1024) + " KB" : (value / (1024 * 1024)).toFixed(1) + " MB";
}

export default function Dashboard({ demoMode = false, userEmail = "", userRole = "lawyer", displayName: suppliedDisplayName = "" }: { demoMode?: boolean; userEmail?: string; userRole?: string; displayName?: string }) {
  const supabase = useMemo(() => {
    if (demoMode || !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return null;
    return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  }, [demoMode]);

  const [activeView, setActiveView] = useState<View>("overview");
  const [clients, setClients] = useState<Client[]>([]);
  const [attendances, setAttendances] = useState<Attendance[]>([]);
  const [trackedProcesses, setTrackedProcesses] = useState<TrackedProcess[]>([]);
  const [processMovements, setProcessMovements] = useState<ProcessMovement[]>([]);
  const [agendaItems, setAgendaItems] = useState<AgendaItem[]>([]);
  const [signatureRequests, setSignatureRequests] = useState<SignatureRequest[]>([]);
  const [signatureMethod, setSignatureMethod] = useState<SignatureRequest["method"]>("govbr");
  const [signatureFileId, setSignatureFileId] = useState("");
  const [signatureSignerName, setSignatureSignerName] = useState("");
  const [signaturePreparing, setSignaturePreparing] = useState(false);
  const [signatureUploadingId, setSignatureUploadingId] = useState("");
  const [validationModal, setValidationModal] = useState<SignatureRequest | null>(null);
  const [validationResult, setValidationResult] = useState<"valid" | "invalid" | "indeterminate">("valid");
  const [validationNotes, setValidationNotes] = useState("");
  const [validationSaving, setValidationSaving] = useState(false);
  const [agendaModal, setAgendaModal] = useState(false);
  const [editingAgendaItem, setEditingAgendaItem] = useState<AgendaItem | null>(null);
  const [agendaFilter, setAgendaFilter] = useState<"all" | "pending" | "today" | "overdue" | "completed">("all");
  const [agendaForm, setAgendaForm] = useState({
    title: "", description: "", category: "task" as AgendaItem["category"],
    priority: "normal" as AgendaItem["priority"], scheduled_at: localDateTimeValue(),
    reminder_at: "", client_id: "", process_id: ""
  });
  const [processModal, setProcessModal] = useState(false);
  const [movementModal, setMovementModal] = useState(false);
  const [movementProcessId, setMovementProcessId] = useState("");
  const [processForm, setProcessForm] = useState({ client_id: "", case_number: "", title: "", notes: "" });
  const [movementForm, setMovementForm] = useState({ title: "", description: "", occurred_at: localDateTimeValue() });
  const [selectedClient, setSelectedClient] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [clientModal, setClientModal] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [viewClient, setViewClient] = useState<Client | null>(null);
  const [attendanceModal, setAttendanceModal] = useState(false);
  const [viewAttendance, setViewAttendance] = useState<Attendance | null>(null);
  const [notice, setNotice] = useState("");
  const [driveConnected, setDriveConnected] = useState(false);
  const [driveEmail, setDriveEmail] = useState("");
  const [driveLoading, setDriveLoading] = useState(false);
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [officeBusy, setOfficeBusy] = useState(false);
  const [officeTitle, setOfficeTitle] = useState("");
  const [clientForm, setClientForm] = useState<ClientForm>(emptyClientForm);
  const [attendanceForm, setAttendanceForm] = useState({
    client_id: "", title: "", area: "Cível", case_type: "", urgency: "normal",
    status: "novo", meeting_date: "", client_statement: "", case_summary: "",
    desired_outcome: "", next_step: "", notes: ""
  });

  const loadData = useCallback(async () => {
    if (demoMode) {
      setClients(demoClients);
      setAttendances(demoAttendances);
      setTrackedProcesses([]);
      setProcessMovements([]);
      setAgendaItems([]);
      setLoading(false);
      return;
    }
    if (!supabase) { setLoading(false); return; }
    setLoading(true);
    try {
      const [clientResult, attendanceResult, processResult, movementResult, agendaResult] = await Promise.all([
        supabase.from("clients").select("*").order("created_at", { ascending: false }),
        supabase.from("attendances").select("*").order("created_at", { ascending: false }),
        supabase.from("tracked_processes").select("*").order("created_at", { ascending: false }),
        supabase.from("process_movements").select("*").order("occurred_at", { ascending: false }),
        supabase.from("agenda_items").select("*").order("scheduled_at", { ascending: true })
      ]);
      if (clientResult.error) throw clientResult.error;
      if (attendanceResult.error) throw attendanceResult.error;
      if (processResult.error) throw processResult.error;
      if (movementResult.error) throw movementResult.error;
      if (agendaResult.error) throw agendaResult.error;
      setClients((clientResult.data ?? []) as Client[]);
      setAttendances((attendanceResult.data ?? []) as Attendance[]);
      setTrackedProcesses((processResult.data ?? []) as TrackedProcess[]);
      setProcessMovements((movementResult.data ?? []) as ProcessMovement[]);
      setAgendaItems((agendaResult.data ?? []) as AgendaItem[]);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Não foi possível carregar os registros.");
    } finally {
      setLoading(false);
    }
  }, [demoMode, supabase]);

  useEffect(() => { void loadData(); }, [loadData]);
  useEffect(() => {
    if (!selectedClient && clients.length) setSelectedClient(clients[0].id);
    if (attendanceForm.client_id === "" && clients.length) {
      setAttendanceForm((current) => ({ ...current, client_id: clients[0].id }));
    }
  }, [clients, selectedClient, attendanceForm.client_id]);

  const loadDriveStatus = useCallback(async () => {
    if (demoMode) return;
    try {
      const response = await fetch("/api/microsoft/status", { cache: "no-store" });
      const result = await response.json();
      setDriveConnected(Boolean(result.connected));
      setDriveEmail(result.email ?? "");
    } catch { setDriveConnected(false); }
  }, [demoMode]);
  useEffect(() => { void loadDriveStatus(); }, [loadDriveStatus]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const result = params.get("onedrive");
    if (!result) return;

    if (result === "connected") {
      setNotice("OneDrive conectado com sucesso. Seus arquivos já podem ser organizados por cliente.");
      void loadDriveStatus();
    } else if (result === "setup-required") {
      setNotice("A integração Microsoft ainda precisa ser configurada no Vercel. Cadastre o Client ID e o Client Secret do Microsoft Entra para continuar.");
    } else if (result === "cancelled") {
      setNotice("A conexão com a Microsoft foi cancelada. Você pode tentar novamente quando quiser.");
    } else {
      setNotice("Não foi possível concluir a conexão com o OneDrive. Confira a configuração Microsoft e tente novamente.");
    }

    params.delete("onedrive");
    const query = params.toString();
    window.history.replaceState({}, "", window.location.pathname + (query ? "?" + query : "") + window.location.hash);
  }, [loadDriveStatus]);

  const loadFiles = useCallback(async () => {
    if (demoMode || !selectedClient || !driveConnected) { setFiles([]); return; }
    setDriveLoading(true);
    try {
      const response = await fetch("/api/microsoft/files?clientId=" + encodeURIComponent(selectedClient));
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível carregar os arquivos.");
      setFiles(result.files ?? []);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Falha ao carregar arquivos.");
    } finally { setDriveLoading(false); }
  }, [demoMode, selectedClient, driveConnected]);
  useEffect(() => {
    if (activeView === "documents" || activeView === "office" || activeView === "overview" || activeView === "signatures") void loadFiles();
  }, [activeView, loadFiles]);

  const loadSignatureRequests = useCallback(async () => {
    if (demoMode || !supabase || !selectedClient) { setSignatureRequests([]); return; }
    const { data, error } = await supabase.from("signature_requests").select("*")
      .eq("client_id", selectedClient).order("created_at", { ascending: false });
    if (error) { setNotice(error.message); return; }
    setSignatureRequests((data ?? []) as SignatureRequest[]);
  }, [demoMode, supabase, selectedClient]);

  useEffect(() => {
    if (activeView === "signatures") void loadSignatureRequests();
  }, [activeView, loadSignatureRequests]);

  useEffect(() => { setSignatureFileId(""); }, [selectedClient]);

  function openNewClient() {
    setEditingClient(null);
    setClientForm(emptyClientForm());
    setClientModal(true);
  }

  function openEditClient(client: Client) {
    const address = client.address ?? {};
    setEditingClient(client);
    setViewClient(null);
    setClientForm({
      full_name: client.full_name ?? "",
      cpf: client.cpf ?? "",
      rg: client.rg ?? "",
      email: client.email ?? "",
      phone: client.phone ?? "",
      birth_date: client.birth_date?.slice(0, 10) ?? "",
      occupation: client.occupation ?? "",
      street: address.street ?? "",
      number: address.number ?? "",
      complement: address.complement ?? "",
      neighborhood: address.neighborhood ?? "",
      city: address.city ?? "",
      state: address.state ?? "",
      zip_code: address.zip_code ?? "",
      notes: client.notes ?? ""
    });
    setClientModal(true);
  }

  async function saveClient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (demoMode || !supabase) {
      setNotice("Modo demonstração: conecte o Supabase para salvar clientes reais.");
      return;
    }
    setSaving(true);
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error("Sua sessão expirou. Entre novamente.");

      const payload = {
        full_name: clientForm.full_name.trim(),
        cpf: clientForm.cpf.trim() || null,
        rg: clientForm.rg.trim() || null,
        email: clientForm.email.trim() || null,
        phone: clientForm.phone.trim() || null,
        birth_date: clientForm.birth_date || null,
        occupation: clientForm.occupation.trim() || null,
        address: {
          street: clientForm.street.trim(),
          number: clientForm.number.trim(),
          complement: clientForm.complement.trim(),
          neighborhood: clientForm.neighborhood.trim(),
          city: clientForm.city.trim(),
          state: clientForm.state.trim().toUpperCase(),
          zip_code: clientForm.zip_code.trim()
        },
        notes: clientForm.notes.trim() || null
      };

      if (editingClient) {
        const { data, error } = await supabase.from("clients")
          .update(payload)
          .eq("id", editingClient.id)
          .eq("owner_id", user.id)
          .select("id")
          .maybeSingle();
        if (error) throw error;
        if (!data) throw new Error("Cliente não encontrado ou sem permissão para editar.");
      } else {
        const { data, error } = await supabase.from("clients")
          .insert({ ...payload, owner_id: user.id })
          .select("id")
          .single();
        if (error) throw error;
        if (!data) throw new Error("O banco não confirmou o cadastro do cliente.");
      }

      setClientForm(emptyClientForm());
      setClientModal(false);
      setNotice(editingClient ? "Cadastro do cliente atualizado com sucesso." : "Cliente cadastrado com sucesso.");
      setEditingClient(null);
      await loadData();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Não foi possível salvar o cliente.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteClient(client: Client) {
    if (demoMode || !supabase) {
      setNotice("A exclusão fica disponível somente com o banco de dados conectado.");
      return;
    }
    if (client.onedrive_folder_id) {
      setNotice("Este cliente possui uma pasta vinculada ao OneDrive. Preserve os arquivos e organize a pasta antes de excluir o cadastro.");
      return;
    }
    if (!window.confirm("Deseja excluir o cadastro de " + client.full_name + "? Esta ação não poderá ser desfeita.")) return;

    setSaving(true);
    try {
      const [attendanceCountResult, documentCountResult] = await Promise.all([
        supabase.from("attendances").select("id", { count: "exact", head: true }).eq("client_id", client.id),
        supabase.from("documents").select("id", { count: "exact", head: true }).eq("client_id", client.id)
      ]);
      if (attendanceCountResult.error) throw attendanceCountResult.error;
      if (documentCountResult.error) throw documentCountResult.error;

      const attendanceCount = attendanceCountResult.count ?? 0;
      const documentCount = documentCountResult.count ?? 0;
      if (attendanceCount > 0 || documentCount > 0) {
        setNotice(
          "Este cliente possui " + attendanceCount + " ficha(s) e " + documentCount +
          " documento(s) vinculado(s). A exclusão foi bloqueada para preservar o histórico."
        );
        return;
      }

      const { data, error } = await supabase.from("clients")
        .delete()
        .eq("id", client.id)
        .select("id")
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Cliente não encontrado ou sem permissão para excluir.");

      if (selectedClient === client.id) {
        setSelectedClient("");
        setFiles([]);
      }
      setViewClient(null);
      setNotice("Cliente excluído com sucesso.");
      await loadData();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Não foi possível excluir o cliente.");
    } finally {
      setSaving(false);
    }
  }

  async function createAttendance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (demoMode || !supabase) { setNotice("Modo demonstração: conecte o Supabase para salvar atendimentos reais."); return; }
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Sua sessão expirou. Entre novamente.");
      const { error } = await supabase.from("attendances").insert({
        ...attendanceForm, owner_id: user.id,
        meeting_date: attendanceForm.meeting_date ? new Date(attendanceForm.meeting_date).toISOString() : null
      });
      if (error) throw error;
      setAttendanceForm({
        client_id: clients[0]?.id ?? "", title: "", area: "Cível", case_type: "",
        urgency: "normal", status: "novo", meeting_date: "", client_statement: "",
        case_summary: "", desired_outcome: "", next_step: "", notes: ""
      });
      setAttendanceModal(false);
      setNotice("Ficha de atendimento registrada.");
      await loadData();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Não foi possível salvar a ficha.");
    } finally { setSaving(false); }
  }

  async function saveTrackedProcess(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (demoMode || !supabase) { setNotice("O acompanhamento processual real exige uma conta conectada."); return; }
    const formattedNumber = formatTjpiCnj(processForm.case_number);
    if (!formattedNumber) {
      setNotice("Informe um número CNJ válido do TJPI. Confira os 20 dígitos e o segmento 8.18.");
      return;
    }
    setSaving(true);
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error("Sua sessão expirou. Entre novamente.");
      const { error } = await supabase.from("tracked_processes").insert({
        owner_id: user.id,
        client_id: processForm.client_id || null,
        case_number: formattedNumber,
        court: "TJPI",
        system: "PJe",
        title: processForm.title.trim() || null,
        notes: processForm.notes.trim() || null
      });
      if (error?.code === "23505") throw new Error("Este processo já está cadastrado na sua conta.");
      if (error) throw error;
      setProcessForm({ client_id: "", case_number: "", title: "", notes: "" });
      setProcessModal(false);
      setNotice("Processo adicionado ao seu acompanhamento.");
      await loadData();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Não foi possível cadastrar o processo.");
    } finally { setSaving(false); }
  }

  function openMovementModal(processId: string) {
    setMovementProcessId(processId);
    setMovementForm({ title: "", description: "", occurred_at: localDateTimeValue() });
    setMovementModal(true);
  }

  async function saveProcessMovement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (demoMode || !supabase) { setNotice("O registro de movimentações exige uma conta conectada."); return; }
    if (!movementProcessId || !movementForm.title.trim()) return;
    setSaving(true);
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error("Sua sessão expirou. Entre novamente.");
      const { error } = await supabase.from("process_movements").insert({
        owner_id: user.id,
        process_id: movementProcessId,
        source: "manual",
        title: movementForm.title.trim(),
        description: movementForm.description.trim() || null,
        occurred_at: new Date(movementForm.occurred_at).toISOString()
      });
      if (error) throw error;
      setMovementModal(false);
      setNotice("Movimentação registrada no histórico do processo.");
      await loadData();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Não foi possível registrar a movimentação.");
    } finally { setSaving(false); }
  }

  async function togglePjePush(process: TrackedProcess) {
    if (demoMode || !supabase) { setNotice("Configure o Supabase para atualizar o acompanhamento."); return; }
    const nextValue = !process.pje_push_configured;
    const { data, error } = await supabase.from("tracked_processes")
      .update({
        pje_push_configured: nextValue,
        pje_push_configured_at: nextValue ? new Date().toISOString() : null
      })
      .eq("id", process.id)
      .select("id")
      .maybeSingle();
    if (error) { setNotice(error.message); return; }
    if (!data) { setNotice("Processo não encontrado ou sem permissão."); return; }
    setTrackedProcesses((current) => current.map((item) => item.id === process.id
      ? { ...item, pje_push_configured: nextValue, pje_push_configured_at: nextValue ? new Date().toISOString() : null }
      : item));
    setNotice(nextValue
      ? "Status atualizado. Confirme que o PJe Push foi ativado no portal oficial."
      : "O CLAVIS voltou a indicar que o PJe Push precisa ser configurado.");
  }

  async function markMovementRead(movement: ProcessMovement) {
    if (demoMode || !supabase || movement.read_at) return;
    const readAt = new Date().toISOString();
    const { error } = await supabase.from("process_movements").update({ read_at: readAt }).eq("id", movement.id);
    if (error) { setNotice("Não foi possível atualizar a notificação."); return; }
    setProcessMovements((current) => current.map((item) => item.id === movement.id ? { ...item, read_at: readAt } : item));
  }

  async function deleteTrackedProcess(process: TrackedProcess) {
    if (demoMode || !supabase) return;
    if (!window.confirm("Remover o processo " + process.case_number + " e seu histórico de movimentações deste CLAVIS?")) return;
    const { error } = await supabase.from("tracked_processes").delete().eq("id", process.id);
    if (error) { setNotice(error.message); return; }
    setTrackedProcesses((current) => current.filter((item) => item.id !== process.id));
    setProcessMovements((current) => current.filter((item) => item.process_id !== process.id));
    setNotice("Processo removido do seu acompanhamento.");
  }

  function openAgendaModal(item?: AgendaItem) {
    setEditingAgendaItem(item ?? null);
    setAgendaForm(item ? {
      title: item.title,
      description: item.description ?? "",
      category: item.category,
      priority: item.priority,
      scheduled_at: localDateTimeFromIso(item.scheduled_at),
      reminder_at: localDateTimeFromIso(item.reminder_at),
      client_id: item.client_id ?? "",
      process_id: item.process_id ?? ""
    } : {
      title: "", description: "", category: "task", priority: "normal",
      scheduled_at: localDateTimeValue(), reminder_at: "", client_id: "", process_id: ""
    });
    setAgendaModal(true);
  }

  async function saveAgendaItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (demoMode || !supabase) { setNotice("A agenda real exige uma conta conectada ao CLAVIS."); return; }
    const scheduledAt = new Date(agendaForm.scheduled_at);
    const reminderAt = agendaForm.reminder_at ? new Date(agendaForm.reminder_at) : null;
    if (Number.isNaN(scheduledAt.getTime())) { setNotice("Informe uma data e horário válidos."); return; }
    if (reminderAt && (Number.isNaN(reminderAt.getTime()) || reminderAt > scheduledAt)) {
      setNotice("O lembrete precisa ocorrer antes do compromisso ou prazo.");
      return;
    }
    setSaving(true);
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error("Sua sessão expirou. Entre novamente.");
      const payload = {
        client_id: agendaForm.client_id || null,
        process_id: agendaForm.process_id || null,
        title: agendaForm.title.trim(),
        description: agendaForm.description.trim() || null,
        category: agendaForm.category,
        priority: agendaForm.priority,
        scheduled_at: scheduledAt.toISOString(),
        reminder_at: reminderAt?.toISOString() ?? null
      };
      if (editingAgendaItem) {
        const { data, error } = await supabase.from("agenda_items")
          .update(payload).eq("id", editingAgendaItem.id).select("id").maybeSingle();
        if (error) throw error;
        if (!data) throw new Error("Compromisso não encontrado ou sem permissão.");
      } else {
        const { error } = await supabase.from("agenda_items").insert({ ...payload, owner_id: user.id, status: "pending" });
        if (error) throw error;
      }
      setAgendaModal(false);
      setEditingAgendaItem(null);
      setNotice(editingAgendaItem ? "Compromisso atualizado." : "Compromisso adicionado à agenda.");
      await loadData();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Não foi possível salvar o compromisso.");
    } finally { setSaving(false); }
  }

  async function updateAgendaStatus(item: AgendaItem, status: "pending" | "completed" | "cancelled") {
    if (demoMode || !supabase) return;
    const completedAt = status === "completed" ? new Date().toISOString() : null;
    const { data, error } = await supabase.from("agenda_items")
      .update({ status, completed_at: completedAt })
      .eq("id", item.id)
      .select("id")
      .maybeSingle();
    if (error) { setNotice(error.message); return; }
    if (!data) { setNotice("Compromisso não encontrado ou sem permissão."); return; }
    setAgendaItems((current) => current.map((entry) => entry.id === item.id
      ? { ...entry, status, completed_at: completedAt }
      : entry));
    setNotice(status === "completed" ? "Compromisso concluído." : status === "pending" ? "Compromisso reaberto." : "Compromisso cancelado.");
  }

  async function deleteAgendaItem(item: AgendaItem) {
    if (demoMode || !supabase) return;
    if (!window.confirm("Excluir \"" + item.title + "\" da agenda?")) return;
    const { error } = await supabase.from("agenda_items").delete().eq("id", item.id);
    if (error) { setNotice(error.message); return; }
    setAgendaItems((current) => current.filter((entry) => entry.id !== item.id));
    setNotice("Registro removido da agenda.");
  }

  async function prepareSignatureRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (demoMode || !supabase) { setNotice("A assinatura exige uma conta CLAVIS conectada."); return; }
    if (!driveConnected) { setNotice("Conecte o OneDrive antes de preparar uma assinatura."); return; }
    if (!selectedClient || !signatureFileId) { setNotice("Selecione o cliente e o PDF que será assinado."); return; }
    setSignaturePreparing(true);
    try {
      const response = await fetch("/api/signatures/prepare", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: selectedClient,
          sourceFileId: signatureFileId,
          method: signatureMethod,
          signerName: signatureSignerName
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível preparar a assinatura.");
      setSignatureFileId("");
      setNotice("Documento preparado. Baixe a versão original e conclua a assinatura no serviço escolhido.");
      await loadSignatureRequests();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Falha ao preparar assinatura.");
    } finally { setSignaturePreparing(false); }
  }

  async function uploadSignedDocument(event: FormEvent<HTMLFormElement>, requestId: string) {
    event.preventDefault();
    const form = event.currentTarget;
    const input = form.elements.namedItem("signedFile") as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (!file) { setNotice("Selecione o PDF assinado."); return; }
    const data = new FormData();
    data.append("requestId", requestId);
    data.append("signedFile", file);
    setSignatureUploadingId(requestId);
    try {
      const response = await fetch("/api/signatures/upload", { method: "POST", body: data });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível receber o PDF assinado.");
      form.reset();
      setNotice("PDF recebido e armazenado no OneDrive. Agora valide a assinatura no ITI.");
      await loadSignatureRequests();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Falha ao receber PDF assinado.");
    } finally { setSignatureUploadingId(""); }
  }

  function openValidationModal(item: SignatureRequest) {
    setValidationModal(item);
    setValidationResult("valid");
    setValidationNotes("");
  }

  async function saveSignatureValidation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validationModal) return;
    setValidationSaving(true);
    try {
      const response = await fetch("/api/signatures/validate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId: validationModal.id,
          result: validationResult,
          notes: validationNotes
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível registrar a validação.");
      setValidationModal(null);
      setNotice("Resultado da conferência registrado no histórico do CLAVIS.");
      await loadSignatureRequests();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Falha ao registrar validação.");
    } finally { setValidationSaving(false); }
  }

  function connectDrive() {
    if (demoMode) { setNotice("A conexão real do OneDrive será ativada após configurar Supabase e credenciais Microsoft."); return; }
    window.location.href = "/api/microsoft/auth";
  }

  async function uploadDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (demoMode) { setNotice("O upload fica disponível após conectar o OneDrive."); return; }
    const form = event.currentTarget;
    const input = form.elements.namedItem("file") as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (!file || !selectedClient) { setNotice("Selecione um cliente e um arquivo."); return; }
    const data = new FormData();
    data.append("clientId", selectedClient);
    data.append("file", file);
    setUploading(true);
    try {
      const response = await fetch("/api/microsoft/files", { method: "POST", body: data });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Falha no upload.");
      form.reset();
      setNotice("Arquivo enviado para o OneDrive.");
      await loadFiles();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Falha no upload.");
    } finally { setUploading(false); }
  }

  async function createOfficeFile(kind: "word" | "excel") {
    if (demoMode || !driveConnected) { setNotice("Conecte o OneDrive para criar arquivos Word e Excel."); return; }
    if (!selectedClient) { setNotice("Cadastre ou selecione um cliente primeiro."); return; }
    setOfficeBusy(true);
    try {
      const response = await fetch("/api/microsoft/office", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId: selectedClient, kind, title: officeTitle })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível criar o arquivo.");
      setOfficeTitle("");
      setNotice(kind === "word" ? "Documento Word criado no OneDrive." : "Planilha Excel criada no OneDrive.");
      await loadFiles();
      if (result.file?.webUrl) window.open(result.file.webUrl, "_blank", "noopener,noreferrer");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Não foi possível criar o arquivo.");
    } finally { setOfficeBusy(false); }
  }

  async function disconnectDrive() {
    if (demoMode) return;
    try {
      const response = await fetch("/api/microsoft/disconnect", { method: "POST" });
      if (!response.ok) throw new Error("Não foi possível desconectar.");
      setDriveConnected(false); setDriveEmail(""); setFiles([]);
      setNotice("OneDrive desconectado do CLAVIS.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Falha ao desconectar.");
    }
  }

  async function signOut() {
    if (supabase) await supabase.auth.signOut();
    window.location.href = "/login";
  }

  const activeTitle = titles[activeView];
  const filteredClients = clients.filter((client) =>
    [client.full_name, client.email, client.cpf, client.rg, client.phone, client.occupation]
      .filter(Boolean).join(" ").toLowerCase().includes(search.toLowerCase())
  );
  const inProgress = attendances.filter((item) => item.status === "em_andamento").length;
  const urgent = attendances.filter((item) => item.urgency === "urgente" || item.urgency === "alta").length;
  const openItems = attendances.filter((item) => !["concluido", "arquivado"].includes(item.status)).length;
  const clientName = (id: string) => clients.find((client) => client.id === id)?.full_name ?? "Cliente";
  const officeFiles = files.filter((file) => /\.(docx|xlsx|doc|xls)$/i.test(file.name));
  const signaturePdfFiles = files.filter((file) => /\.pdf$/i.test(file.name) && !file.folder);
  const filteredAttendances = attendances.filter((item) =>
    [item.title, item.area, item.case_type, clientName(item.client_id)].filter(Boolean).join(" ").toLowerCase().includes(search.toLowerCase())
  );
  const filteredProcesses = trackedProcesses.filter((item) =>
    [item.case_number, item.title, item.notes, clientName(item.client_id || "")].filter(Boolean).join(" ").toLowerCase().includes(search.toLowerCase())
  );
  const unreadMovementCount = processMovements.filter((item) => !item.read_at).length;
  const now = new Date();
  const todayStart = new Date(now); todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date(now); todayEnd.setHours(23, 59, 59, 999);
  const nextSevenDays = new Date(todayStart); nextSevenDays.setDate(nextSevenDays.getDate() + 7);
  const pendingAgendaItems = agendaItems.filter((item) => item.status === "pending");
  const overdueAgendaItems = pendingAgendaItems.filter((item) => new Date(item.scheduled_at) < now);
  const todayAgendaItems = pendingAgendaItems.filter((item) => {
    const time = new Date(item.scheduled_at);
    return time >= todayStart && time <= todayEnd;
  });
  const nextAgendaItems = pendingAgendaItems.filter((item) => {
    const time = new Date(item.scheduled_at);
    return time >= now && time <= nextSevenDays;
  });
  const dueReminderCount = pendingAgendaItems.filter((item) => item.reminder_at && new Date(item.reminder_at) <= now).length;
  const agendaAttentionCount = pendingAgendaItems.filter((item) =>
    new Date(item.scheduled_at) < now || Boolean(item.reminder_at && new Date(item.reminder_at) <= now)
  ).length;
  const dashboardAgendaItems = [...overdueAgendaItems, ...nextAgendaItems].slice(0, 4);
  const signatureWaitingCount = signatureRequests.filter((item) => item.status === "awaiting_signature").length;
  const signatureReceivedCount = signatureRequests.filter((item) => item.status === "received").length;
  const signatureValidatedCount = signatureRequests.filter((item) => item.status === "validated").length;
  const signatureRejectedCount = signatureRequests.filter((item) => item.status === "rejected").length;
  const filteredAgendaItems = agendaItems.filter((item) => {
    const query = search.toLowerCase();
    const processNumber = trackedProcesses.find((process) => process.id === item.process_id)?.case_number ?? "";
    const matchesSearch = [item.title, item.description, agendaCategoryLabel(item.category),
      clientName(item.client_id || ""), processNumber].filter(Boolean).join(" ").toLowerCase().includes(query);
    const scheduled = new Date(item.scheduled_at);
    const matchesFilter = agendaFilter === "all"
      || (agendaFilter === "pending" && item.status === "pending")
      || (agendaFilter === "completed" && item.status === "completed")
      || (agendaFilter === "today" && item.status === "pending" && scheduled >= todayStart && scheduled <= todayEnd)
      || (agendaFilter === "overdue" && item.status === "pending" && scheduled < now);
    return matchesSearch && matchesFilter;
  }).sort((a, b) => {
    if (a.status !== b.status) return a.status === "pending" ? -1 : 1;
    return new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime();
  });
  const movementsForProcess = (processId: string) => processMovements.filter((item) => item.process_id === processId);
  const attentionItems = attendances.filter((item) =>
    ["urgente", "alta"].includes(item.urgency) || ["aguardando", "novo"].includes(item.status)
  ).slice(0, 4);
  const areaPalette = ["#D4A019", "#8B5CF6", "#3B82F6", "#22C55E", "#D946EF", "#858B96"];
  const areaCounts = Object.entries(attendances.reduce<Record<string, number>>((counts, item) => {
    counts[item.area || "Outra"] = (counts[item.area || "Outra"] || 0) + 1;
    return counts;
  }, {})).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const areaTotal = areaCounts.reduce((sum, item) => sum + item[1], 0);
  let areaCursor = 0;
  const areaGradient = areaTotal
    ? "conic-gradient(" + areaCounts.map(([name, count], index) => {
        const start = areaCursor;
        areaCursor += (count / areaTotal) * 360;
        return areaPalette[index % areaPalette.length] + " " + start + "deg " + areaCursor + "deg";
      }).join(", ") + ")"
    : "conic-gradient(#292d34 0deg 360deg)";
  const trendMonths = Array.from({ length: 6 }, (_, index) => {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - (5 - index));
    const count = attendances.filter((item) => {
      const value = item.created_at || item.meeting_date;
      if (!value) return false;
      const created = new Date(value);
      return created.getFullYear() === date.getFullYear() && created.getMonth() === date.getMonth();
    }).length;
    return { label: date.toLocaleDateString("pt-BR", { month: "short" }).replace(".", ""), count };
  });
  const maxTrend = Math.max(1, ...trendMonths.map((item) => item.count));
  const trendPoints = trendMonths.map((item, index) => {
    const x = 34 + index * 86;
    const y = 146 - (item.count / maxTrend) * 106;
    return x + "," + y;
  }).join(" ");
  const displayName = suppliedDisplayName || (demoMode || userRole === "owner" ? "João" : (userEmail.split("@")[0]?.split(/[._-]/)[0] || "Advogado"));
  const initials = displayName.slice(0, 2).toUpperCase();

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <BrandMark />
        <div className="sidebar-section-label">ESCRITÓRIO</div>
        <nav className="side-nav">
          {navigation.map((item) => {
            const Icon = item.icon;
            return <button key={item.id} className={"nav-item " + (activeView === item.id ? "active" : "")} onClick={() => setActiveView(item.id)}>
              <Icon size={18} strokeWidth={1.8} /><span>{item.label}</span>
              {item.id === "attendances" && attendances.length > 0 && <small>{attendances.length}</small>}
              {item.id === "processes" && unreadMovementCount > 0 && <small>{unreadMovementCount}</small>}
              {item.id === "agenda" && agendaAttentionCount > 0 && <small>{agendaAttentionCount}</small>}
              {item.id === "signatures" && (signatureWaitingCount + signatureReceivedCount) > 0 && <small>{signatureWaitingCount + signatureReceivedCount}</small>}
            </button>;
          })}
        </nav>
        <div className="sidebar-bottom">
          <button className={"nav-item " + (activeView === "settings" ? "active" : "")} onClick={() => setActiveView("settings")}><Settings size={18} /><span>Configurações</span></button>
          <div className="profile-card"><div className="profile-avatar">{initials}</div><div className="profile-meta"><strong>{userRole === "owner" ? "Proprietário" : demoMode ? "Administrador" : "Advogado"}</strong><span>{demoMode ? "Modo demonstração" : userEmail || "Conta CLAVIS"}</span></div></div>
          {!demoMode && <button className="logout-button" onClick={signOut}><LogOut size={16} /> Sair da conta</button>}
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="topbar-heading">
            {activeView !== "overview" && <div className="eyebrow">CLAVIS · AMBIENTE JURÍDICO</div>}
            <h1>{activeView === "overview" ? "Olá, Dr. " + displayName : activeTitle}<span className="verified-mark"><ShieldCheck size={15} fill="currentColor" /></span></h1>
            <p>{activeView === "overview" ? "Aqui está o panorama do seu escritório." : "Gestão jurídica completa, segura e organizada."}</p>
          </div>
          <div className="topbar-actions">
            <label className="topbar-search"><Search size={16} /><input aria-label="Buscar cliente, processo ou agenda" value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { const q = search.toLowerCase().trim(); if (!q) return; const foundClient = clients.some((client) => [client.full_name, client.email, client.cpf, client.phone].filter(Boolean).join(" ").toLowerCase().includes(q)); const foundProcess = trackedProcesses.some((item) => [item.case_number, item.title, item.notes].filter(Boolean).join(" ").toLowerCase().includes(q)); const foundAgenda = agendaItems.some((item) => [item.title, item.description].filter(Boolean).join(" ").toLowerCase().includes(q)); const foundSignature = signatureRequests.some((item) => [item.source_file_name, item.signer_name].filter(Boolean).join(" ").toLowerCase().includes(q)); setActiveView(foundSignature ? "signatures" : foundAgenda ? "agenda" : foundProcess ? "processes" : foundClient ? "clients" : "attendances"); } }} placeholder="Buscar processo, cliente, prazo..." /></label>
            <button className="icon-button topbar-notification" onClick={() => setActiveView(agendaAttentionCount > 0 ? "agenda" : "processes")} aria-label="Notificações"><Bell size={18} />{(unreadMovementCount > 0 || agendaAttentionCount > 0) && <i />}</button>
            <div className="topbar-avatar-wrap"><div className="topbar-avatar">{initials}</div><ChevronDown size={16} className="topbar-chevron" /></div>
          </div>
        </header>
        {demoMode && <div className="demo-banner"><AlertCircle size={17} /><span><strong>Prévia demonstrativa.</strong> Os registros exibidos são fictícios. Configure o Supabase para salvar dados reais e habilitar o login.</span></div>}
        {notice && <div className="notice-bar"><span>{notice}</span><button onClick={() => setNotice("")} aria-label="Fechar aviso"><X size={16} /></button></div>}

        <div className="page-content">
          {activeView === "overview" && <>
            <div className="metrics-grid">
              <article className="metric-card"><div className="metric-top"><div className="metric-label"><Folder size={24} /><span>Atendimentos ativos</span></div></div><strong>{inProgress}</strong><small>Em acompanhamento pelo escritório</small></article>
              <article className="metric-card"><div className="metric-top"><div className="metric-label"><CalendarDays size={24} /><span>Fichas em aberto</span></div></div><strong>{openItems}</strong><small>Novos, aguardando ou em andamento</small></article>
              <article className="metric-card"><div className="metric-top"><div className="metric-label"><AlertTriangle size={24} /><span>Prioridade alta</span></div></div><strong>{urgent}</strong><small>Precisam de atenção</small></article>
              <article className="metric-card"><div className="metric-top"><div className="metric-label"><Users size={24} /><span>Clientes cadastrados</span></div></div><strong>{clients.length}</strong><small>Base de clientes do escritório</small></article>
            </div>

            <div className="dashboard-charts-grid">
              <section className="panel chart-panel">
                <div className="panel-heading"><div className="panel-title-with-icon"><Scale size={27} /><div><span className="eyebrow">VISÃO POR ESPECIALIDADE</span><h3>Atendimentos por área</h3></div></div><span className="chart-caption">{attendances.length} fichas</span></div>
                <div className="donut-layout">
                  <div className="donut-chart" style={{ background: areaGradient }}><div className="donut-center"><strong>{attendances.length}</strong><span>Fichas</span></div></div>
                  <div className="chart-legend">
                    {areaCounts.length ? areaCounts.map(([name, count], index) => <div className="legend-row" key={name}><span className="legend-dot" style={{ background: areaPalette[index % areaPalette.length] }} /><span>{name}</span><strong>{Math.round((count / areaTotal) * 100)}%</strong></div>) : <div className="chart-empty">As áreas aparecerão após os primeiros atendimentos.</div>}
                  </div>
                </div>
              </section>

              <section className="panel chart-panel">
                <div className="panel-heading"><div className="panel-title-with-icon"><div><span className="eyebrow">MOVIMENTAÇÃO</span><h3>Evolução dos atendimentos</h3></div></div><span className="chart-caption">Últimos 6 meses</span></div>
                <div className="trend-chart">
                  <div className="trend-axis"><span>{maxTrend}</span><span>{Math.ceil(maxTrend / 2)}</span><span>0</span></div>
                  <svg viewBox="0 0 480 170" role="img" aria-label="Evolução mensal dos atendimentos">
                    <defs><linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#D4A019" stopOpacity=".34" /><stop offset="100%" stopColor="#D4A019" stopOpacity="0" /></linearGradient></defs>
                    {[40, 93, 146].map((y) => <line key={y} x1="30" y1={y} x2="460" y2={y} stroke="rgba(255,255,255,.08)" strokeDasharray="4 6" />)}
                    <polygon points={"34,146 " + trendPoints + " 464,146"} fill="url(#trendFill)" />
                    <polyline points={trendPoints} fill="none" stroke="#E8B33D" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                    {trendMonths.map((item, index) => <circle key={item.label + index} cx={34 + index * 86} cy={146 - (item.count / maxTrend) * 106} r="4" fill="#F6D98D" stroke="#B87912" strokeWidth="2" />)}
                  </svg>
                </div>
                <div className="trend-months">{trendMonths.map((item, index) => <span key={item.label + index}>{item.label}</span>)}</div>
              </section>
            </div>

            <div className="dashboard-bottom-grid">
              <section className="panel">
                <div className="panel-heading"><div className="panel-title-with-icon"><CalendarDays size={25} className="urgent-heading-icon" /><div><span className="eyebrow">ACOMPANHAMENTO</span><h3>Atendimentos que exigem atenção</h3></div></div><button className="subtle-link" onClick={() => setActiveView("attendances")}>Ver todos <ArrowUpRight size={15} /></button></div>
                {attentionItems.length ? <div className="attention-list">{attentionItems.map((item) =>
                  <div className="attention-row" key={item.id}>
                    <div className="attention-icon"><CalendarDays size={19} /></div>
                    <div className="attention-main"><strong>{item.title}</strong><span>{clientName(item.client_id)} · {item.area}</span></div>
                    <div className="attention-meta"><span className={"priority-pill " + item.urgency}>{urgencyLabel(item.urgency)}</span><small>{dateLabel(item.meeting_date || item.created_at)}</small></div>
                  </div>
                )}</div> : <div className="empty-state">Nenhum atendimento prioritário no momento.</div>}
              </section>

              <section className="panel">
                <div className="panel-heading"><div className="panel-title-with-icon"><FileText size={25} /><div><span className="eyebrow">ARQUIVOS DO ESCRITÓRIO</span><h3>Documentos recentes</h3></div></div><button className="subtle-link" onClick={() => setActiveView("documents")}>Ver todos <ArrowUpRight size={15} /></button></div>
                {!driveConnected ? <div className="documents-connect"><div className="documents-connect-icon"><Cloud size={21} /></div><div><strong>Conecte o OneDrive</strong><span>Organize os documentos de cada cliente em um só lugar.</span></div><button className="button button-outline button-small" onClick={connectDrive}>Conectar sua conta</button></div> : files.length ? <div className="recent-list">{files.slice(0, 4).map((file) =>
                  <div className="recent-item" key={file.id}><div className="recent-file-icon"><FileText size={18} /></div><div className="recent-main"><strong>{file.name}</strong><span>{fileSize(file.size)} · {dateLabel(file.lastModifiedDateTime)}</span></div>{file.webUrl && <a className="icon-button" href={file.webUrl} target="_blank" rel="noreferrer" aria-label="Abrir documento"><ArrowUpRight size={16} /></a>}</div>
                )}</div> : <div className="empty-state">Nenhum documento encontrado para o cliente selecionado.</div>}
              </section>
            </div>

            <section className="panel agenda-dashboard-panel">
              <div className="panel-heading"><div className="panel-title-with-icon"><CalendarClock size={25} /><div><span className="eyebrow">PLANEJAMENTO</span><h3>Agenda e prazos próximos</h3></div></div><button className="subtle-link" onClick={() => setActiveView("agenda")}>Abrir agenda <ArrowUpRight size={15} /></button></div>
              {dashboardAgendaItems.length ? <div className="agenda-preview-list">{dashboardAgendaItems.map((item) => <div className={"agenda-preview-row " + (new Date(item.scheduled_at) < now ? "overdue" : "")} key={item.id}><div className="agenda-preview-date"><strong>{new Date(item.scheduled_at).toLocaleDateString("pt-BR",{day:"2-digit"})}</strong><small>{new Date(item.scheduled_at).toLocaleDateString("pt-BR",{month:"short"}).replace(".","")}</small></div><div className="agenda-preview-info"><strong>{item.title}</strong><span>{agendaCategoryLabel(item.category)} · {dateTimeLabel(item.scheduled_at)}{item.client_id ? " · " + clientName(item.client_id) : ""}</span></div>{new Date(item.scheduled_at) < now && <span className="agenda-overdue-tag">Vencido</span>}</div>)}</div> : <div className="empty-state">Nenhum prazo ou compromisso próximo cadastrado.</div>}
            </section>

            <section className="integration-strip"><div className="integration-symbol"><ShieldCheck size={22} /></div><div><strong>Segurança em primeiro lugar.</strong><span>Registros isolados por usuário, trilha de auditoria e armazenamento conectado ao OneDrive.</span></div><button className="subtle-link" onClick={() => setActiveView("settings")}>Ver segurança <ArrowUpRight size={15} /></button></section>
          </>}

          {activeView === "agenda" && <section className="agenda-page">
            <div className="agenda-summary-grid">
              <article className="metric-card"><div className="metric-top"><div className="metric-label"><AlertTriangle size={20} /><span>Pendências vencidas</span></div></div><strong>{overdueAgendaItems.length}</strong><small>Exigem atenção imediata</small></article>
              <article className="metric-card"><div className="metric-top"><div className="metric-label"><CalendarDays size={20} /><span>Para hoje</span></div></div><strong>{todayAgendaItems.length}</strong><small>Compromissos e tarefas</small></article>
              <article className="metric-card"><div className="metric-top"><div className="metric-label"><CalendarClock size={20} /><span>Próximos 7 dias</span></div></div><strong>{nextAgendaItems.length}</strong><small>Itens programados</small></article>
              <article className="metric-card"><div className="metric-top"><div className="metric-label"><Bell size={20} /><span>Lembretes pendentes</span></div></div><strong>{dueReminderCount}</strong><small>Horário de lembrete atingido</small></article>
            </div>
            <section className="panel page-panel agenda-panel">
              <div className="list-toolbar">
                <div><span className="eyebrow">ORGANIZAÇÃO DO ESCRITÓRIO</span><h3>Agenda e prazos <span className="count-pill">{pendingAgendaItems.length} pendentes</span></h3><p>Controle audiências, prazos, reuniões e tarefas em um só lugar.</p></div>
                <div className="toolbar-actions">
                  <select className="select-control agenda-filter" value={agendaFilter} onChange={(event) => setAgendaFilter(event.target.value as typeof agendaFilter)} aria-label="Filtrar agenda">
                    <option value="all">Todos</option><option value="pending">Pendentes</option><option value="today">Hoje</option><option value="overdue">Vencidos</option><option value="completed">Concluídos</option>
                  </select>
                  <button className="button button-primary" onClick={() => openAgendaModal()}><Plus size={17} /> Novo compromisso</button>
                </div>
              </div>
              {loading ? <div className="empty-state">Carregando agenda...</div> : filteredAgendaItems.length === 0 ? <div className="empty-state">{search ? "Nenhum registro corresponde à busca." : "Sua agenda está vazia. Cadastre um prazo, audiência, reunião ou tarefa."}<button className="button button-primary" onClick={() => openAgendaModal()}><Plus size={16} /> Adicionar à agenda</button></div> : <div className="agenda-list">
                {filteredAgendaItems.map((item) => {
                  const overdue = item.status === "pending" && new Date(item.scheduled_at) < now;
                  const processNumber = trackedProcesses.find((process) => process.id === item.process_id)?.case_number;
                  return <article className={"agenda-item-card " + (overdue ? "overdue" : "") + (item.status === "completed" ? " completed" : "")} key={item.id}>
                    <div className="agenda-item-main">
                      <div className={"agenda-item-icon " + item.category}>{item.category === "deadline" ? <Clock3 size={19} /> : item.category === "hearing" ? <Scale size={19} /> : item.category === "meeting" ? <Users size={19} /> : item.category === "task" ? <CheckCircle2 size={19} /> : <CalendarDays size={19} />}</div>
                      <div className="agenda-item-content">
                        <div className="agenda-item-tags"><span className={"agenda-category-tag " + item.category}>{agendaCategoryLabel(item.category)}</span><span className={"agenda-priority-tag " + item.priority}>{agendaPriorityLabel(item.priority)}</span>{item.status === "pending" && !overdue && <span className="agenda-pending-tag">{agendaStatusLabel(item.status)}</span>}{overdue && <span className="agenda-overdue-tag">Vencido</span>}{item.status === "completed" && <span className="agenda-completed-tag">Concluído</span>}{item.status === "cancelled" && <span className="agenda-cancelled-tag">Cancelado</span>}</div>
                        <h4>{item.title}</h4>
                        <div className="agenda-item-meta"><span><CalendarClock size={13} /> {dateTimeLabel(item.scheduled_at)}</span>{item.client_id && <span><Users size={13} /> {clientName(item.client_id)}</span>}{processNumber && <span><Scale size={13} /> {processNumber}</span>}</div>
                        {item.description && <p>{item.description}</p>}
                        {item.reminder_at && <small className="agenda-reminder"><Bell size={12} /> Lembrete: {dateTimeLabel(item.reminder_at)}</small>}
                      </div>
                    </div>
                    <div className="agenda-item-actions">
                      <button className="button button-ghost button-small" onClick={() => openAgendaModal(item)}><Pencil size={13} /> Editar</button>
                      {item.status === "pending" && <button className="button button-outline button-small" onClick={() => void updateAgendaStatus(item, "completed")}><CheckCircle2 size={14} /> Concluir</button>}
                      {item.status === "completed" && <button className="button button-ghost button-small" onClick={() => void updateAgendaStatus(item, "pending")}>Reabrir</button>}
                      {item.status === "pending" && <button className="button button-ghost button-small" onClick={() => void updateAgendaStatus(item, "cancelled")}>Cancelar</button>}
                      <button className="icon-button danger-action" title="Excluir registro" aria-label="Excluir registro" onClick={() => void deleteAgendaItem(item)}><Trash2 size={15} /></button>
                    </div>
                  </article>;
                })}
              </div>}
            </section>
          </section>}

          {activeView === "signatures" && <section className="signatures-page">
            <div className="signature-method-grid">
              <article className="signature-method-card govbr">
                <div className="signature-method-top"><div className="signature-method-icon"><ShieldCheck size={22} /></div><span className="signature-kind">ASSINATURA AVANÇADA</span></div>
                <h3>Gov.br</h3>
                <p>Assine pelo portal oficial com sua conta Gov.br nível prata ou ouro. O CLAVIS prepara o PDF e recebe a versão assinada.</p>
                <a className="button button-outline" href="https://assinador.iti.br/" target="_blank" rel="noreferrer">Abrir assinador Gov.br <ExternalLink size={14} /></a>
                <small>O login, código de autorização e assinatura são feitos exclusivamente no ambiente oficial Gov.br.</small>
              </article>
              <article className="signature-method-card token">
                <div className="signature-method-top"><div className="signature-method-icon"><Fingerprint size={22} /></div><span className="signature-kind">ASSINATURA QUALIFICADA</span></div>
                <h3>Token A3 · ICP-Brasil</h3>
                <p>Use seu token USB ou cartão inteligente com o driver e o assinador compatível instalado no computador.</p>
                <div className="signature-token-note"><LockKeyhole size={15} /><span>O PIN e a chave privada permanecem no dispositivo e no software do titular. Nunca os informe ao CLAVIS.</span></div>
                <small>Gere um PDF assinado no padrão PAdES e depois envie a versão final para o CLAVIS.</small>
              </article>
            </div>

            <section className="panel page-panel signature-prepare-panel">
              <div className="list-toolbar">
                <div><span className="eyebrow">NOVO FLUXO DE ASSINATURA</span><h3>Preparar documento</h3><p>Selecione um PDF já salvo na pasta do cliente no OneDrive.</p></div>
                <select className="select-control" value={selectedClient} onChange={(event) => setSelectedClient(event.target.value)} aria-label="Cliente da assinatura">
                  <option value="">Selecione um cliente</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.full_name}</option>)}
                </select>
              </div>
              {!driveConnected ? <div className="connection-empty compact"><div className="connection-icon"><Cloud size={26} /></div><h4>OneDrive necessário</h4><p>Conecte seu OneDrive para selecionar o PDF original e guardar a versão assinada com segurança.</p><button className="button button-primary" onClick={connectDrive}>Conectar OneDrive</button></div> : !selectedClient ? <div className="empty-state">Selecione um cliente para carregar os PDFs disponíveis.</div> : <form className="signature-prepare-form" onSubmit={prepareSignatureRequest}>
                <label>Documento PDF *
                  <select required value={signatureFileId} onChange={(event) => setSignatureFileId(event.target.value)}>
                    <option value="">Selecione um PDF do cliente</option>
                    {signaturePdfFiles.map((file) => <option key={file.id} value={file.id}>{file.name} · {fileSize(file.size)}</option>)}
                  </select>
                  <small>Somente arquivos PDF podem ser preparados para assinatura.</small>
                </label>
                <label>Modalidade de assinatura *
                  <select value={signatureMethod} onChange={(event) => setSignatureMethod(event.target.value as SignatureRequest["method"])}>
                    <option value="govbr">Gov.br · assinatura avançada</option>
                    <option value="icp_brasil_a3">Token A3 · ICP-Brasil qualificada</option>
                  </select>
                </label>
                <label>Nome do signatário (controle interno)
                  <input maxLength={180} value={signatureSignerName} onChange={(event) => setSignatureSignerName(event.target.value)} placeholder="Nome de quem realizará a assinatura" />
                </label>
                <button className="button button-primary" disabled={signaturePreparing || !signatureFileId}>
                  <PenLine size={16} /> {signaturePreparing ? "Preparando..." : "Preparar assinatura"}
                </button>
              </form>}
              {driveConnected && selectedClient && signaturePdfFiles.length === 0 && !driveLoading && <div className="signature-empty-tip">Nenhum PDF encontrado para este cliente. Envie o documento na área <button className="text-button" onClick={() => setActiveView("documents")}>Documentos</button> ou exporte o arquivo do Word como PDF.</div>}
            </section>

            <div className="signature-summary-grid">
              <article className="metric-card"><div className="metric-label"><Clock3 size={18} /><span>Aguardando assinatura</span></div><strong>{signatureWaitingCount}</strong><small>PDFs preparados</small></article>
              <article className="metric-card"><div className="metric-label"><FileCheck2 size={18} /><span>Recebidos</span></div><strong>{signatureReceivedCount}</strong><small>Aguardando conferência</small></article>
              <article className="metric-card"><div className="metric-label"><BadgeCheck size={18} /><span>Validação registrada</span></div><strong>{signatureValidatedCount}</strong><small>Resultado válido informado</small></article>
              <article className="metric-card"><div className="metric-label"><AlertTriangle size={18} /><span>Resultado inválido</span></div><strong>{signatureRejectedCount}</strong><small>Exigem nova conferência</small></article>
            </div>

            <section className="panel page-panel signature-history-panel">
              <div className="list-toolbar"><div><span className="eyebrow">RASTREABILIDADE</span><h3>Histórico de assinaturas <span className="count-pill">{signatureRequests.length}</span></h3><p>Originais, versões assinadas, hashes e resultados registrados.</p></div><button className="button button-outline button-small" onClick={() => void loadSignatureRequests()}><Activity size={14} /> Atualizar</button></div>
              {loading ? <div className="empty-state">Carregando registros...</div> : signatureRequests.length === 0 ? <div className="empty-state">Nenhuma solicitação de assinatura para este cliente ainda.</div> : <div className="signature-request-list">
                {signatureRequests.map((item) => <article className="signature-request-card" key={item.id}>
                  <div className="signature-request-heading">
                    <div className="signature-document-icon"><FileText size={20} /></div>
                    <div className="signature-request-title"><strong>{item.source_file_name}</strong><span>{signatureMethodLabel(item.method)} · Criado em {dateLabel(item.created_at)}{item.signer_name ? " · " + item.signer_name : ""}</span></div>
                    <span className={"signature-status " + item.status}>{signatureStatusLabel(item.status)}</span>
                  </div>
                  <div className="signature-hash-grid">
                    <div><small>HASH SHA-256 · ORIGINAL</small><code>{item.source_file_sha256}</code></div>
                    {item.signed_file_sha256 && <div><small>HASH SHA-256 · ASSINADO</small><code>{item.signed_file_sha256}</code></div>}
                  </div>
                  <div className="signature-request-actions">
                    <a className="button button-outline button-small" href={"/api/signatures/download?requestId=" + encodeURIComponent(item.id) + "&version=original"}><Download size={14} /> Baixar original</a>
                    {item.status === "awaiting_signature" && <>
                      {item.method === "govbr" ? <a className="button button-primary button-small" href="https://assinador.iti.br/" target="_blank" rel="noreferrer">Assinar no Gov.br <ExternalLink size={13} /></a> : <span className="signature-local-hint"><LockKeyhole size={13} /> Assine no aplicativo do token A3 instalado no computador</span>}
                    </>}
                    {item.status !== "validated" && item.status !== "cancelled" && <form className="signature-upload-form" onSubmit={(event) => void uploadSignedDocument(event, item.id)}>
                      <label className="signature-file-pick">{item.signed_file_id ? "Substituir PDF assinado" : "Selecionar PDF assinado"}<input type="file" name="signedFile" accept="application/pdf,.pdf" required /></label>
                      <button className="button button-outline button-small" disabled={signatureUploadingId === item.id}><Upload size={14} /> {signatureUploadingId === item.id ? "Enviando..." : item.signed_file_id ? "Substituir arquivo" : "Enviar assinado"}</button>
                    </form>}
                    {item.signed_file_id && <a className="button button-outline button-small" href={"/api/signatures/download?requestId=" + encodeURIComponent(item.id) + "&version=signed"}><Download size={14} /> Baixar assinado</a>}
                    {item.signed_file_id && <a className="button button-ghost button-small" href="https://validar.iti.gov.br/" target="_blank" rel="noreferrer">Validar no ITI <ExternalLink size={13} /></a>}
                    {item.signed_file_id && item.status !== "validated" && <button className="button button-outline button-small" onClick={() => openValidationModal(item)}>Registrar resultado</button>}
                  </div>
                  {item.validation_result && <div className={"signature-validation-note " + item.validation_result}><strong>{item.validation_result === "valid" ? "Resultado válido informado" : item.validation_result === "invalid" ? "Resultado inválido informado" : "Resultado indeterminado informado"}</strong><span>Conferência registrada em {dateTimeLabel(item.validation_checked_at)}. {item.validation_notes || "Sem observações adicionais."}</span><small>Registro manual do operador após consulta ao VALIDAR; o CLAVIS não consulta nem certifica o resultado automaticamente.</small></div>}
                  <details className="signature-evidence-details"><summary>Detalhes e integridade do documento</summary><div><span>Arquivo original: {fileSize(item.source_file_size)}</span><span>Arquivo assinado: {item.signed_file_size ? fileSize(item.signed_file_size) : "Ainda não recebido"}</span><span>ID da solicitação: {item.id}</span></div></details>
                </article>)}
              </div>}
            </section>
            <div className="signature-legal-note"><ShieldCheck size={17} /><span>O CLAVIS registra os arquivos e o histórico, mas não substitui o validador oficial. A validade criptográfica deve ser conferida no <a href="https://validar.iti.gov.br/" target="_blank" rel="noreferrer">VALIDAR do ITI</a>. Não envie senha Gov.br, PIN do token ou chave privada.</span></div>
          </section>}

          {activeView === "processes" && <section className="processes-page">
            <div className="processes-summary-grid">
              <article className="metric-card"><div className="metric-top"><div className="metric-label"><Scale size={21} /><span>Processos acompanhados</span></div></div><strong>{trackedProcesses.length}</strong><small>Vinculados ao seu login</small></article>
              <article className="metric-card"><div className="metric-top"><div className="metric-label"><Bell size={21} /><span>PJe Push configurado</span></div></div><strong>{trackedProcesses.filter((item) => item.pje_push_configured).length}</strong><small>Marcados como ativos no portal</small></article>
              <article className="metric-card"><div className="metric-top"><div className="metric-label"><Activity size={21} /><span>Movimentações não lidas</span></div></div><strong>{unreadMovementCount}</strong><small>No histórico deste usuário</small></article>
            </div>

            <section className="panel pje-guide-panel">
              <div className="pje-guide-heading">
                <div className="pje-guide-icon"><ShieldCheck size={22} /></div>
                <div><span className="eyebrow">INTEGRAÇÃO OFICIAL · TJPI</span><h3>PJe Push — alertas por e-mail</h3><p>O PJe permite que o advogado assine o acompanhamento de um processo e receba informativos no e-mail cadastrado no próprio tribunal.</p></div>
              </div>
              <div className="pje-guide-steps">
                <div><strong>01</strong><span>Abra o portal oficial do TJPI e entre no PJe com seu próprio acesso.</span></div>
                <div><strong>02</strong><span>No processo, acesse Processo → Outras ações → Incluir no push.</span></div>
                <div><strong>03</strong><span>Confirme o número e a observação. O PJe enviará os informativos ao e-mail cadastrado no tribunal.</span></div>
              </div>
              <div className="pje-guide-footer">
                <a className="button button-primary" href="https://www.tjpi.jus.br/portaltjpi/pje/" target="_blank" rel="noreferrer">Abrir PJe TJPI <ArrowUpRight size={15} /></a>
                <span><CheckCircle2 size={15} /> O CLAVIS não solicita nem armazena sua senha do PJe.</span>
              </div>
              <div className="pje-integration-notice"><AlertCircle size={16} /><span><strong>Transparência:</strong> nesta etapa, o CLAVIS organiza os processos e o histórico registrado pelo advogado. A leitura automática dos e-mails do PJe Push ainda depende de uma integração de recebimento autorizada; não exibimos movimentações como automáticas antes dessa conexão.</span></div>
            </section>

            <section className="panel page-panel process-list-panel">
              <div className="list-toolbar">
                <div><span className="eyebrow">ACERVO PROCESSUAL</span><h3>Meus processos <span className="count-pill">{trackedProcesses.length}</span></h3><p>Os processos cadastrados aqui são privados e vinculados somente à sua conta.</p></div>
                <div className="toolbar-actions"><div className="search-field"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar número ou cliente..." /></div><button className="button button-primary" onClick={() => { setProcessForm({ client_id: "", case_number: "", title: "", notes: "" }); setProcessModal(true); }}><Plus size={17} /> Adicionar processo</button></div>
              </div>
              {loading ? <div className="empty-state">Carregando processos...</div> : filteredProcesses.length === 0 ? <div className="empty-state">{search ? "Nenhum processo corresponde à busca." : "Você ainda não cadastrou processos. Adicione o primeiro para organizar o acompanhamento."}<button className="button button-primary" onClick={() => setProcessModal(true)}><Plus size={16} /> Cadastrar processo</button></div> : <div className="process-list">
                {filteredProcesses.map((process) => {
                  const movements = movementsForProcess(process.id);
                  return <article className="process-card" key={process.id}>
                    <div className="process-card-header">
                      <div><span className="eyebrow">TJPI · PJe</span><h4>{process.title || "Processo judicial"}</h4><strong className="process-number">{process.case_number}</strong><small>{process.client_id ? clientName(process.client_id) : "Sem cliente vinculado"} · Cadastrado em {dateLabel(process.created_at)}</small></div>
                      <span className={"process-push-status " + (process.pje_push_configured ? "configured" : "pending")}>{process.pje_push_configured ? "PJe Push marcado como ativo" : "PJe Push pendente"}</span>
                    </div>
                    {process.notes && <p className="process-notes">{process.notes}</p>}
                    <div className="process-card-actions">
                      <button className="button button-outline button-small" onClick={() => openMovementModal(process.id)}><Plus size={14} /> Registrar movimentação</button>
                      <button className="button button-ghost button-small" onClick={() => void togglePjePush(process)}>{process.pje_push_configured ? "Rever status do Push" : "Confirmar Push ativado no PJe"}</button>
                      <a className="button button-ghost button-small" href="https://www.tjpi.jus.br/portaltjpi/pje/" target="_blank" rel="noreferrer">Consultar no TJPI <ArrowUpRight size={13} /></a>
                      <button className="icon-button danger-action" title="Remover processo" aria-label="Remover processo" onClick={() => void deleteTrackedProcess(process)}><Trash2 size={15} /></button>
                    </div>
                    <div className="process-movements">
                      <div className="process-movements-heading"><strong>Histórico de movimentações</strong><span>{movements.length} registro(s)</span></div>
                      {movements.length === 0 ? <p className="empty-state">Nenhuma movimentação registrada no CLAVIS ainda.</p> : movements.slice(0, 5).map((movement) => <div className={"process-movement-row " + (!movement.read_at ? "unread" : "")} key={movement.id}>
                        <div className="process-movement-dot"><Activity size={14} /></div>
                        <div className="process-movement-content"><strong>{movement.title}</strong>{movement.description && <p>{movement.description}</p>}<small>{new Date(movement.occurred_at).toLocaleString("pt-BR")} · {movement.source === "manual" ? "Registro manual" : "Fonte integrada"}</small></div>
                        {!movement.read_at && <button className="text-button" onClick={() => void markMovementRead(movement)}>Marcar como lida</button>}
                      </div>)}
                    </div>
                  </article>;
                })}
              </div>}
            </section>
          </section>}

          {activeView === "clients" && <section className="panel page-panel">
            <div className="list-toolbar">
              <div>
                <span className="eyebrow">CADASTRO E RELACIONAMENTO</span>
                <h3>Base de clientes <span className="count-pill">{clients.length}</span></h3>
                <p>Consulte, organize e mantenha os dados dos clientes do escritório.</p>
              </div>
              <div className="toolbar-actions">
                <div className="search-field"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por nome, CPF, e-mail..." /></div>
                <button className="button button-primary" onClick={openNewClient}><Plus size={17} /> Novo cliente</button>
              </div>
            </div>
            {loading ? <div className="empty-state">Carregando clientes...</div> :
              filteredClients.length === 0 ? <div className="empty-state">
                {search ? "Nenhum cliente corresponde à sua pesquisa." : "Nenhum cliente cadastrado. Comece adicionando o primeiro."}
                {!search && <button className="button button-primary" onClick={openNewClient}><Plus size={16} /> Cadastrar primeiro cliente</button>}
              </div> :
              <div className="table-wrap"><table className="clients-table">
                <thead><tr><th>CLIENTE</th><th>CONTATO</th><th>DOCUMENTO</th><th>CADASTRO</th><th className="actions-heading">AÇÕES</th></tr></thead>
                <tbody>{filteredClients.map((client) =>
                  <tr key={client.id}>
                    <td><div className="table-person"><div className="person-avatar">{client.full_name.slice(0, 1).toUpperCase()}</div><div><strong>{client.full_name}</strong><small>{client.occupation || "Cliente"}</small></div></div></td>
                    <td><strong>{client.phone || "—"}</strong><small>{client.email || "Sem e-mail"}</small></td>
                    <td>{client.cpf || "—"}{client.rg && <small>RG: {client.rg}</small>}</td>
                    <td>{dateLabel(client.created_at)}</td>
                    <td><div className="table-actions">
                      <button className="icon-button" title="Visualizar cadastro" aria-label={"Visualizar " + client.full_name} onClick={() => setViewClient(client)}><Eye size={16} /></button>
                      <button className="icon-button" title="Editar cadastro" aria-label={"Editar " + client.full_name} onClick={() => openEditClient(client)}><Pencil size={16} /></button>
                      <button className="icon-button danger-action" title="Excluir cadastro" aria-label={"Excluir " + client.full_name} disabled={saving} onClick={() => void deleteClient(client)}><Trash2 size={16} /></button>
                    </div></td>
                  </tr>
                )}</tbody>
              </table></div>}
          </section>}

          {activeView === "attendances" && <section className="panel page-panel">
            <div className="list-toolbar"><div><span className="eyebrow">REGISTROS DO ESCRITÓRIO</span><h3>Fichas de atendimento <span className="count-pill">{attendances.length}</span></h3></div><button className="button button-primary" onClick={() => setAttendanceModal(true)}><Plus size={17} /> Nova ficha</button></div>
            {attendances.length === 0 ? <div className="empty-state">As fichas de atendimento aparecerão aqui após o primeiro registro.</div> : <div className="table-wrap"><table><thead><tr><th>ATENDIMENTO</th><th>CLIENTE</th><th>ÁREA</th><th>PRIORIDADE</th><th>STATUS</th><th>DATA</th><th></th></tr></thead><tbody>{filteredAttendances.map((item) =>
              <tr key={item.id}><td><div className="table-person"><div className="recent-file-icon"><FileText size={17} /></div><div><strong>{item.title}</strong><small>{item.case_type || "Atendimento jurídico"}</small></div></div></td><td>{clientName(item.client_id)}</td><td>{item.area}</td><td><span className={"priority-text " + item.urgency}>{urgencyLabel(item.urgency)}</span></td><td><span className={"status-badge " + item.status}>{statusLabel(item.status)}</span></td><td>{dateLabel(item.created_at)}</td><td><button className="button button-small button-outline" onClick={() => setViewAttendance(item)}>Abrir ficha</button></td></tr>
            )}</tbody></table></div>}
          </section>}

          {activeView === "documents" && <section className="panel page-panel">
            <div className="list-toolbar"><div><span className="eyebrow">ARQUIVOS DO ESCRITÓRIO</span><h3>Documentos por cliente</h3><p>Arquivos organizados em pastas no OneDrive.</p></div><div className="toolbar-actions"><select className="select-control" value={selectedClient} onChange={(event) => setSelectedClient(event.target.value)}><option value="">Selecione um cliente</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.full_name}</option>)}</select>{!driveConnected && <button className="button button-primary" onClick={connectDrive}><Cloud size={17} /> Conectar minha conta Microsoft</button>}</div></div>
            {!driveConnected ? <div className="connection-empty"><div className="connection-icon"><Cloud size={28} /></div><h4>Conecte seu OneDrive</h4><p>Depois da autorização, o CLAVIS criará uma pasta para cada cliente e salvará os documentos diretamente na sua conta Microsoft.</p><button className="button button-primary" onClick={connectDrive}><Cloud size={17} /> Conectar minha conta Microsoft</button>{demoMode && <small>A conexão estará disponível após configurar as credenciais do projeto.</small>}</div> : <>
              <div className="drive-connected"><span className="connected-dot" /><div><strong>Seu OneDrive conectado</strong><small>{driveEmail}</small></div><button className="text-button" onClick={disconnectDrive}>Desconectar</button></div>
              {!selectedClient ? <div className="empty-state">Cadastre e selecione um cliente para visualizar os arquivos.</div> : <>
                <form className="upload-zone" onSubmit={uploadDocument}><div className="upload-symbol"><Upload size={21} /></div><div><strong>Adicionar documento ao cliente</strong><small>PDF, DOCX, XLSX, imagens e outros arquivos · até 100 MB</small></div><input type="file" name="file" required /><button className="button button-primary" disabled={uploading}>{uploading ? "Enviando..." : "Enviar arquivo"}</button></form>
                <div className="files-heading"><strong>Arquivos de {clientName(selectedClient)}</strong><span>{files.length} arquivo(s)</span></div>
                {driveLoading ? <div className="empty-state">Carregando arquivos...</div> : files.length === 0 ? <div className="empty-state">Esta pasta ainda não possui documentos.</div> : <div className="file-list">{files.map((file) =>
                  <div className="file-row" key={file.id}><div className="file-type-icon"><File size={19} /></div><div className="file-info"><strong>{file.name}</strong><small>{fileSize(file.size)} · Atualizado em {dateLabel(file.lastModifiedDateTime)}</small></div>{file.webUrl && <a className="icon-button" href={file.webUrl} target="_blank" rel="noreferrer" aria-label="Abrir arquivo"><ArrowUpRight size={17} /></a>}</div>
                )}</div>}
              </>}
            </>}
          </section>}

          {activeView === "office" && <section className="panel page-panel">
            <div className="list-toolbar"><div><span className="eyebrow">MICROSOFT 365</span><h3>Central de documentos</h3><p>Crie arquivos para os clientes e continue a edição no Office para a Web.</p></div><select className="select-control" value={selectedClient} onChange={(event) => setSelectedClient(event.target.value)}><option value="">Selecione um cliente</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.full_name}</option>)}</select></div>
            {!driveConnected ? <div className="connection-empty compact"><div className="connection-icon"><Cloud size={26} /></div><h4>OneDrive necessário</h4><p>Conecte sua conta Microsoft para criar e salvar arquivos Word e Excel.</p><button className="button button-primary" onClick={connectDrive}>Conectar minha conta Microsoft</button></div> : <>
              <div className="office-cards">
                <article className="office-card"><div className="office-app-icon word"><FileText size={25} /></div><span className="eyebrow">DOCUMENTO DE TEXTO</span><h4>Word</h4><p>Crie documentos jurídicos, minutas, declarações e relatórios vinculados ao cliente.</p><button className="button button-outline" disabled={officeBusy || !selectedClient} onClick={() => void createOfficeFile("word")}><FilePlus2 size={16} /> Criar documento Word</button></article>
                <article className="office-card"><div className="office-app-icon excel"><FileSpreadsheet size={25} /></div><span className="eyebrow">PLANILHA</span><h4>Excel</h4><p>Crie planilhas de controle financeiro, prazos, despesas e acompanhamento de casos.</p><button className="button button-outline" disabled={officeBusy || !selectedClient} onClick={() => void createOfficeFile("excel")}><FilePlus2 size={16} /> Criar planilha Excel</button></article>
              </div>
              <div className="office-name-field"><label htmlFor="office-title">Nome do arquivo (opcional)</label><input id="office-title" value={officeTitle} onChange={(event) => setOfficeTitle(event.target.value)} placeholder="Ex.: Contrato de prestação de serviços" /></div>
              <div className="office-note"><AlertCircle size={17} /><span>A edição completa abre no Word ou Excel para a Web, em uma nova guia. As alterações são salvas no OneDrive.</span></div>
              <div className="files-heading"><strong>Arquivos recentes do cliente</strong><span>{officeFiles.length} arquivo(s)</span></div>
              <div className="file-list">{officeFiles.map((file) =>
                <div className="file-row" key={file.id}><div className="file-type-icon">{/\.xlsx?$/i.test(file.name) ? <FileSpreadsheet size={19} /> : <FileText size={19} />}</div><div className="file-info"><strong>{file.name}</strong><small>{fileSize(file.size)} · {dateLabel(file.lastModifiedDateTime)}</small></div>{file.webUrl && <a className="button button-small button-outline" href={file.webUrl} target="_blank" rel="noreferrer">Abrir no Office <ArrowUpRight size={14} /></a>}</div>
              )}{officeFiles.length === 0 && <div className="empty-state">Nenhum documento Word ou Excel para este cliente ainda.</div>}</div>
            </>}
          </section>}

          {activeView === "settings" && <section className="settings-grid">
            <article className="panel settings-card"><div className="settings-card-icon"><ShieldCheck size={21} /></div><span className="eyebrow">CONTA E SEGURANÇA</span><h3>Ambiente CLAVIS</h3><p>Os dados de cada usuário são isolados pelas políticas de segurança do banco. A autenticação é gerenciada pelo Supabase.</p><div className="settings-detail"><span>Conta conectada</span><strong>{demoMode ? "Demonstração" : userEmail}</strong></div><div className="settings-detail"><span>Banco de dados</span><strong>{demoMode ? "Aguardando configuração" : "Supabase"}</strong></div></article>
            <article className="panel settings-card"><div className="settings-card-icon"><Cloud size={21} /></div><span className="eyebrow">ARMAZENAMENTO</span><h3>Microsoft OneDrive</h3><p>Conecte sua conta Microsoft pessoal ou corporativa. Cada usuário mantém seus próprios arquivos e permissões.</p><div className="settings-detail"><span>Status</span><strong>{driveConnected ? "Conectado" : "Não conectado"}</strong></div>{driveConnected && <div className="settings-detail"><span>Conta</span><strong>{driveEmail}</strong></div>}<div className="settings-actions">{driveConnected ? <button className="button button-outline" onClick={disconnectDrive}>Desconectar OneDrive</button> : <button className="button button-primary" onClick={connectDrive}>Conectar minha conta Microsoft</button>}</div></article>
            <article className="panel settings-card wide"><div className="settings-card-icon"><FileSpreadsheet size={21} /></div><span className="eyebrow">PRODUTIVIDADE</span><h3>Word e Excel</h3><p>O CLAVIS cria arquivos DOCX e XLSX no OneDrive. Para edição Microsoft completa, os arquivos são abertos no Office para a Web. A incorporação editável em iframe depende de aprovação e integração WOPI.</p><button className="subtle-link" onClick={() => setActiveView("office")}>Abrir central Word & Excel <ArrowUpRight size={15} /></button></article>
          </section>}
        </div>
      </section>

      {validationModal && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setValidationModal(null); }}>
        <section className="modal-card modal-large">
          <div className="modal-heading"><div><span className="eyebrow">CONFERÊNCIA EXTERNA</span><h3>Registrar resultado do ITI</h3><p>{validationModal.source_file_name}</p></div><button className="icon-button" onClick={() => setValidationModal(null)} aria-label="Fechar"><X size={18} /></button></div>
          <form onSubmit={saveSignatureValidation}>
            <div className="signature-validation-explainer"><ShieldCheck size={18} /><span>Abra o VALIDAR do ITI, envie o PDF assinado e confira o relatório de conformidade. Depois registre aqui o resultado que você verificou.</span></div>
            <label>Resultado conferido *
              <select value={validationResult} onChange={(event) => setValidationResult(event.target.value as typeof validationResult)}>
                <option value="valid">Assinatura válida</option>
                <option value="invalid">Assinatura inválida</option>
                <option value="indeterminate">Assinatura indeterminada</option>
              </select>
            </label>
            <label>Observações do relatório (opcional)
              <textarea rows={3} maxLength={2000} value={validationNotes} onChange={(event) => setValidationNotes(event.target.value)} placeholder="Ex.: titular, certificado, cadeia de confiança ou motivo indicado no relatório..." />
            </label>
            <div className="modal-actions"><a className="button button-outline" href="https://validar.iti.gov.br/" target="_blank" rel="noreferrer">Abrir VALIDAR <ExternalLink size={14} /></a><button type="button" className="button button-ghost" onClick={() => setValidationModal(null)}>Cancelar</button><button className="button button-primary" disabled={validationSaving}>{validationSaving ? "Registrando..." : "Salvar resultado"}</button></div>
          </form>
        </section>
      </div>}

      {agendaModal && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) { setAgendaModal(false); setEditingAgendaItem(null); } }}>
        <section className="modal-card modal-large">
          <div className="modal-heading"><div><span className="eyebrow">AGENDA DO ESCRITÓRIO</span><h3>{editingAgendaItem ? "Editar compromisso" : "Novo compromisso"}</h3><p>Cadastre prazos, audiências, reuniões e tarefas.</p></div><button className="icon-button" onClick={() => { setAgendaModal(false); setEditingAgendaItem(null); }} aria-label="Fechar"><X size={18} /></button></div>
          <form onSubmit={saveAgendaItem}><div className="form-grid">
            <label className="field-full">Título *<input required minLength={2} maxLength={180} value={agendaForm.title} onChange={(event) => setAgendaForm({ ...agendaForm, title: event.target.value })} placeholder="Ex.: Prazo para apresentar contestação" /></label>
            <label>Tipo<select value={agendaForm.category} onChange={(event) => setAgendaForm({ ...agendaForm, category: event.target.value as AgendaItem["category"] })}><option value="deadline">Prazo</option><option value="hearing">Audiência</option><option value="meeting">Reunião</option><option value="task">Tarefa</option><option value="other">Outro</option></select></label>
            <label>Prioridade<select value={agendaForm.priority} onChange={(event) => setAgendaForm({ ...agendaForm, priority: event.target.value as AgendaItem["priority"] })}><option value="low">Baixa</option><option value="normal">Normal</option><option value="high">Alta</option><option value="urgent">Urgente</option></select></label>
            <label className="field-full">Data e horário *<input required type="datetime-local" value={agendaForm.scheduled_at} onChange={(event) => setAgendaForm({ ...agendaForm, scheduled_at: event.target.value })} /></label>
            <label className="field-full">Lembrete (opcional)<input type="datetime-local" value={agendaForm.reminder_at} max={agendaForm.scheduled_at} onChange={(event) => setAgendaForm({ ...agendaForm, reminder_at: event.target.value })} /><small className="field-hint">O lembrete fica registrado no CLAVIS. Avisos por e-mail ou push serão uma etapa posterior.</small></label>
            <label>Cliente (opcional)<select value={agendaForm.client_id} onChange={(event) => setAgendaForm({ ...agendaForm, client_id: event.target.value })}><option value="">Sem cliente vinculado</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.full_name}</option>)}</select></label>
            <label>Processo (opcional)<select value={agendaForm.process_id} onChange={(event) => setAgendaForm({ ...agendaForm, process_id: event.target.value })}><option value="">Sem processo vinculado</option>{trackedProcesses.map((process) => <option key={process.id} value={process.id}>{process.case_number}</option>)}</select></label>
            <label className="field-full">Detalhes / observações<textarea rows={3} value={agendaForm.description} onChange={(event) => setAgendaForm({ ...agendaForm, description: event.target.value })} placeholder="Descreva o que precisa ser feito ou informações do compromisso..." /></label>
          </div><div className="pje-modal-note"><ShieldCheck size={16} /><span>O registro ficará vinculado à sua conta e poderá ser associado a um cliente e a um processo do seu próprio cadastro.</span></div>
          <div className="modal-actions"><button type="button" className="button button-ghost" onClick={() => { setAgendaModal(false); setEditingAgendaItem(null); }}>Cancelar</button><button className="button button-primary" disabled={saving}>{saving ? "Salvando..." : editingAgendaItem ? "Salvar alterações" : "Salvar na agenda"}</button></div></form>
        </section>
      </div>}

      {processModal && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setProcessModal(false); }}>
        <section className="modal-card modal-large">
          <div className="modal-heading"><div><span className="eyebrow">TJPI · PJe</span><h3>Adicionar processo</h3><p>Cadastre o número CNJ para organizar o acompanhamento na sua conta.</p></div><button className="icon-button" onClick={() => setProcessModal(false)} aria-label="Fechar"><X size={18} /></button></div>
          <form onSubmit={saveTrackedProcess}><div className="form-grid">
            <label className="field-full">Número do processo (CNJ) *<input required value={processForm.case_number} onChange={(event) => setProcessForm({ ...processForm, case_number: event.target.value })} placeholder="0000000-00.0000.8.18.0000" autoComplete="off" /></label>
            <label className="field-full">Vincular a um cliente (opcional)<select value={processForm.client_id} onChange={(event) => setProcessForm({ ...processForm, client_id: event.target.value })}><option value="">Sem cliente vinculado</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.full_name}</option>)}</select></label>
            <label className="field-full">Identificação interna<input value={processForm.title} onChange={(event) => setProcessForm({ ...processForm, title: event.target.value })} placeholder="Ex.: Ação de cobrança — Empresa X" /></label>
            <label className="field-full">Observações internas<textarea rows={3} value={processForm.notes} onChange={(event) => setProcessForm({ ...processForm, notes: event.target.value })} placeholder="Anotações privadas do advogado..." /></label>
          </div><div className="pje-modal-note"><ShieldCheck size={16} /><span>O processo será salvo somente na sua conta. O cadastro no CLAVIS não substitui a inclusão no PJe Push do tribunal.</span></div>
          <div className="modal-actions"><button type="button" className="button button-ghost" onClick={() => setProcessModal(false)}>Cancelar</button><button className="button button-primary" disabled={saving}>{saving ? "Salvando..." : "Salvar processo"}</button></div></form>
        </section>
      </div>}

      {movementModal && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setMovementModal(false); }}>
        <section className="modal-card modal-large">
          <div className="modal-heading"><div><span className="eyebrow">HISTÓRICO PROCESSUAL</span><h3>Registrar movimentação</h3><p>Registre uma atualização consultada pelo advogado no PJe.</p></div><button className="icon-button" onClick={() => setMovementModal(false)} aria-label="Fechar"><X size={18} /></button></div>
          <form onSubmit={saveProcessMovement}><div className="form-grid">
            <label className="field-full">Movimentação *<input required value={movementForm.title} onChange={(event) => setMovementForm({ ...movementForm, title: event.target.value })} placeholder="Ex.: Juntada de petição" /></label>
            <label className="field-full">Data e hora da movimentação *<input required type="datetime-local" value={movementForm.occurred_at} onChange={(event) => setMovementForm({ ...movementForm, occurred_at: event.target.value })} /></label>
            <label className="field-full">Detalhes<textarea rows={3} value={movementForm.description} onChange={(event) => setMovementForm({ ...movementForm, description: event.target.value })} placeholder="Resumo da movimentação conforme consta no PJe..." /></label>
          </div><div className="pje-modal-note"><AlertCircle size={16} /><span>Este registro será identificado como manual. Ele não será apresentado como uma atualização automática do tribunal.</span></div>
          <div className="modal-actions"><button type="button" className="button button-ghost" onClick={() => setMovementModal(false)}>Cancelar</button><button className="button button-primary" disabled={saving}>{saving ? "Salvando..." : "Registrar movimentação"}</button></div></form>
        </section>
      </div>}

      {clientModal && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) { setClientModal(false); setEditingClient(null); } }}>
        <section className="modal-card modal-large">
          <div className="modal-heading">
            <div><span className="eyebrow">{editingClient ? "ATUALIZAÇÃO CADASTRAL" : "NOVO REGISTRO"}</span><h3>{editingClient ? "Editar cliente" : "Cadastrar cliente"}</h3><p>Preencha os dados para manter o cadastro organizado.</p></div>
            <button className="icon-button" onClick={() => { setClientModal(false); setEditingClient(null); }} aria-label="Fechar"><X size={18} /></button>
          </div>
          <form onSubmit={saveClient}>
            <div className="form-grid">
              <label className="field-full">Nome completo *<input required value={clientForm.full_name} onChange={(event) => setClientForm({ ...clientForm, full_name: event.target.value })} placeholder="Nome completo do cliente" autoFocus /></label>
              <label>CPF<input value={clientForm.cpf} onChange={(event) => setClientForm({ ...clientForm, cpf: event.target.value })} placeholder="000.000.000-00" /></label>
              <label>RG<input value={clientForm.rg} onChange={(event) => setClientForm({ ...clientForm, rg: event.target.value })} placeholder="Número do RG" /></label>
              <label>Data de nascimento<input type="date" value={clientForm.birth_date} onChange={(event) => setClientForm({ ...clientForm, birth_date: event.target.value })} /></label>
              <label>Profissão<input value={clientForm.occupation} onChange={(event) => setClientForm({ ...clientForm, occupation: event.target.value })} placeholder="Profissão do cliente" /></label>
              <label>E-mail<input type="email" value={clientForm.email} onChange={(event) => setClientForm({ ...clientForm, email: event.target.value })} placeholder="cliente@email.com" /></label>
              <label>Telefone / WhatsApp<input type="tel" value={clientForm.phone} onChange={(event) => setClientForm({ ...clientForm, phone: event.target.value })} placeholder="(00) 00000-0000" /></label>

              <div className="form-section-label">ENDEREÇO</div>
              <label>Logradouro<input value={clientForm.street} onChange={(event) => setClientForm({ ...clientForm, street: event.target.value })} placeholder="Rua, avenida..." /></label>
              <label>Número<input value={clientForm.number} onChange={(event) => setClientForm({ ...clientForm, number: event.target.value })} placeholder="Número" /></label>
              <label>Complemento<input value={clientForm.complement} onChange={(event) => setClientForm({ ...clientForm, complement: event.target.value })} placeholder="Apartamento, bloco..." /></label>
              <label>Bairro<input value={clientForm.neighborhood} onChange={(event) => setClientForm({ ...clientForm, neighborhood: event.target.value })} placeholder="Bairro" /></label>
              <label>Cidade<input value={clientForm.city} onChange={(event) => setClientForm({ ...clientForm, city: event.target.value })} placeholder="Cidade" /></label>
              <label>UF<input maxLength={2} value={clientForm.state} onChange={(event) => setClientForm({ ...clientForm, state: event.target.value.toUpperCase() })} placeholder="PI" /></label>
              <label>CEP<input value={clientForm.zip_code} onChange={(event) => setClientForm({ ...clientForm, zip_code: event.target.value })} placeholder="00000-000" /></label>
              <label className="field-full">Observações internas<textarea rows={3} value={clientForm.notes} onChange={(event) => setClientForm({ ...clientForm, notes: event.target.value })} placeholder="Informações relevantes para o escritório..." /></label>
            </div>
            <div className="modal-actions">
              <button type="button" className="button button-ghost" onClick={() => { setClientModal(false); setEditingClient(null); }}>Cancelar</button>
              <button className="button button-primary" disabled={saving}>{saving ? "Salvando..." : editingClient ? "Salvar alterações" : "Salvar cliente"}</button>
            </div>
          </form>
        </section>
      </div>}

      {viewClient && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setViewClient(null); }}>
        <section className="modal-card modal-large">
          <div className="modal-heading">
            <div><span className="eyebrow">CADASTRO DO CLIENTE</span><h3>{viewClient.full_name}</h3><p>Cliente desde {dateLabel(viewClient.created_at)}</p></div>
            <button className="icon-button" onClick={() => setViewClient(null)} aria-label="Fechar"><X size={18} /></button>
          </div>
          <div className="detail-grid">
            <div className="detail-block"><span>CPF</span><strong>{viewClient.cpf || "—"}</strong></div>
            <div className="detail-block"><span>RG</span><strong>{viewClient.rg || "—"}</strong></div>
            <div className="detail-block"><span>Data de nascimento</span><strong>{dateLabel(viewClient.birth_date)}</strong></div>
            <div className="detail-block"><span>Profissão</span><strong>{viewClient.occupation || "—"}</strong></div>
            <div className="detail-block"><span>Telefone / WhatsApp</span><strong>{viewClient.phone || "—"}</strong></div>
            <div className="detail-block"><span>E-mail</span><strong>{viewClient.email || "—"}</strong></div>
            <div className="detail-block detail-wide"><span>Endereço</span><p>{clientAddressLabel(viewClient.address)}</p></div>
            <div className="detail-block detail-wide"><span>Observações internas</span><p>{viewClient.notes || "Nenhuma observação registrada."}</p></div>
          </div>
          <div className="modal-actions">
            <button className="button button-ghost" onClick={() => setViewClient(null)}>Fechar</button>
            <button className="button button-primary" onClick={() => openEditClient(viewClient)}><Pencil size={15} /> Editar cadastro</button>
          </div>
        </section>
      </div>}

      {attendanceModal && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setAttendanceModal(false); }}>
        <section className="modal-card modal-large"><div className="modal-heading"><div><span className="eyebrow">FICHA JURÍDICA</span><h3>Novo atendimento</h3><p>Registre o primeiro contato e organize as próximas providências.</p></div><button className="icon-button" onClick={() => setAttendanceModal(false)} aria-label="Fechar"><X size={18} /></button></div>
          {clients.length === 0 ? <div className="empty-state">Cadastre um cliente antes de abrir uma ficha de atendimento.<button className="button button-primary" onClick={() => { setAttendanceModal(false); setClientModal(true); }}>Cadastrar cliente</button></div> : <form onSubmit={createAttendance}><div className="form-grid">
            <label>Cliente *<select required value={attendanceForm.client_id} onChange={(event) => setAttendanceForm({ ...attendanceForm, client_id: event.target.value })}>{clients.map((client) => <option key={client.id} value={client.id}>{client.full_name}</option>)}</select></label>
            <label>Título do atendimento *<input required value={attendanceForm.title} onChange={(event) => setAttendanceForm({ ...attendanceForm, title: event.target.value })} placeholder="Ex.: Consulta inicial" /></label>
            <label>Área jurídica<select value={attendanceForm.area} onChange={(event) => setAttendanceForm({ ...attendanceForm, area: event.target.value })}><option>Cível</option><option>Trabalhista</option><option>Família</option><option>Consumidor</option><option>Previdenciário</option><option>Criminal</option><option>Tributário</option><option>Empresarial</option><option>Outra</option></select></label>
            <label>Tipo de demanda<input value={attendanceForm.case_type} onChange={(event) => setAttendanceForm({ ...attendanceForm, case_type: event.target.value })} placeholder="Consulta, processo, contrato..." /></label>
            <label>Prioridade<select value={attendanceForm.urgency} onChange={(event) => setAttendanceForm({ ...attendanceForm, urgency: event.target.value })}><option value="baixa">Baixa</option><option value="normal">Normal</option><option value="alta">Alta</option><option value="urgente">Urgente</option></select></label>
            <label>Status<select value={attendanceForm.status} onChange={(event) => setAttendanceForm({ ...attendanceForm, status: event.target.value })}><option value="novo">Novo</option><option value="em_andamento">Em andamento</option><option value="aguardando">Aguardando</option><option value="concluido">Concluído</option><option value="arquivado">Arquivado</option></select></label>
            <label className="field-full">Data do atendimento<input type="datetime-local" value={attendanceForm.meeting_date} onChange={(event) => setAttendanceForm({ ...attendanceForm, meeting_date: event.target.value })} /></label>
            <label className="field-full">Relato do cliente<textarea rows={3} value={attendanceForm.client_statement} onChange={(event) => setAttendanceForm({ ...attendanceForm, client_statement: event.target.value })} placeholder="Registre o que o cliente relatou, com as informações relevantes..." /></label>
            <label className="field-full">Resumo e análise inicial<textarea rows={3} value={attendanceForm.case_summary} onChange={(event) => setAttendanceForm({ ...attendanceForm, case_summary: event.target.value })} placeholder="Resumo objetivo do caso..." /></label>
            <label className="field-full">Objetivo / resultado pretendido<textarea rows={2} value={attendanceForm.desired_outcome} onChange={(event) => setAttendanceForm({ ...attendanceForm, desired_outcome: event.target.value })} placeholder="O que o cliente espera alcançar?" /></label>
            <label className="field-full">Próximos passos<textarea rows={2} value={attendanceForm.next_step} onChange={(event) => setAttendanceForm({ ...attendanceForm, next_step: event.target.value })} placeholder="Documentos a solicitar, análise, retorno, prazo..." /></label>
            <label className="field-full">Observações internas<textarea rows={2} value={attendanceForm.notes} onChange={(event) => setAttendanceForm({ ...attendanceForm, notes: event.target.value })} placeholder="Anotações internas do escritório..." /></label>
          </div><div className="modal-actions"><button type="button" className="button button-ghost" onClick={() => setAttendanceModal(false)}>Cancelar</button><button className="button button-primary" disabled={saving}>{saving ? "Salvando..." : "Salvar ficha de atendimento"}</button></div></form>}
        </section>
      </div>}

      {viewAttendance && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setViewAttendance(null); }}>
        <section className="modal-card modal-large">
          <div className="modal-heading">
            <div><span className="eyebrow">FICHA DE ATENDIMENTO</span><h3>{viewAttendance.title}</h3><p>{clientName(viewAttendance.client_id)} · Registrado em {dateLabel(viewAttendance.created_at)}</p></div>
            <button className="icon-button" onClick={() => setViewAttendance(null)} aria-label="Fechar"><X size={18} /></button>
          </div>
          <div className="detail-grid">
            <div className="detail-block"><span>Cliente</span><strong>{clientName(viewAttendance.client_id)}</strong></div>
            <div className="detail-block"><span>Área jurídica</span><strong>{viewAttendance.area}</strong></div>
            <div className="detail-block"><span>Prioridade</span><strong className={"priority-text " + viewAttendance.urgency}>{urgencyLabel(viewAttendance.urgency)}</strong></div>
            <div className="detail-block"><span>Status</span><strong><span className={"status-badge " + viewAttendance.status}>{statusLabel(viewAttendance.status)}</span></strong></div>
            <div className="detail-block"><span>Tipo de demanda</span><strong>{viewAttendance.case_type || "—"}</strong></div>
            <div className="detail-block"><span>Data do atendimento</span><strong>{dateLabel(viewAttendance.meeting_date)}</strong></div>
            <div className="detail-block detail-wide"><span>Relato do cliente</span><p>{viewAttendance.client_statement || "Não informado."}</p></div>
            <div className="detail-block detail-wide"><span>Resumo e análise inicial</span><p>{viewAttendance.case_summary || "Não informado."}</p></div>
            <div className="detail-block detail-wide"><span>Objetivo / resultado pretendido</span><p>{viewAttendance.desired_outcome || "Não informado."}</p></div>
            <div className="detail-block detail-wide"><span>Próximos passos</span><p>{viewAttendance.next_step || "Não informado."}</p></div>
            <div className="detail-block detail-wide"><span>Observações internas</span><p>{viewAttendance.notes || "Não informado."}</p></div>
          </div>
          <div className="modal-actions"><button className="button button-primary" onClick={() => setViewAttendance(null)}>Fechar ficha</button></div>
        </section>
      </div>}
    </main>
  );
}