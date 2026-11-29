"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import {
  AlertCircle, AlertTriangle, ArrowUpRight, Bell, CalendarDays, ChevronDown, Copy,
  Cloud, File, FilePlus2, FileSpreadsheet, FileText, Folder, House, LogOut,
  Eye, Pencil, Plus, Scale, Search, Settings, ShieldCheck, Trash2, Upload, UserPlus, Users, X
} from "lucide-react";
import BrandMark from "@/components/brand";

type View = "overview" | "clients" | "attendances" | "documents" | "office" | "settings";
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
  lastModifiedDateTime?: string; file?: Record<string, unknown>;
};

const navigation = [
  { id: "overview" as View, label: "Dashboard", icon: House },
  { id: "clients" as View, label: "Clientes", icon: Users },
  { id: "attendances" as View, label: "Atendimentos", icon: CalendarDays },
  { id: "documents" as View, label: "Documentos", icon: FileText },
  { id: "office" as View, label: "Word & Excel", icon: FileSpreadsheet }
];
const titles: Record<View, string> = {
  overview: "Visão geral", clients: "Clientes", attendances: "Fichas de atendimento",
  documents: "Documentos", office: "Word & Excel", settings: "Configurações"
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

export default function Dashboard({ demoMode = false, userEmail = "", userRole = "member", displayName: suppliedDisplayName = "" }: { demoMode?: boolean; userEmail?: string; userRole?: string; displayName?: string }) {
  const supabase = useMemo(() => {
    if (demoMode || !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return null;
    return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  }, [demoMode]);

  const [activeView, setActiveView] = useState<View>("overview");
  const [clients, setClients] = useState<Client[]>([]);
  const [attendances, setAttendances] = useState<Attendance[]>([]);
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
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteUrl, setInviteUrl] = useState("");
  const [inviteBusy, setInviteBusy] = useState(false);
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
      setLoading(false);
      return;
    }
    if (!supabase) { setLoading(false); return; }
    setLoading(true);
    try {
      const [clientResult, attendanceResult] = await Promise.all([
        supabase.from("clients").select("*").order("created_at", { ascending: false }),
        supabase.from("attendances").select("*").order("created_at", { ascending: false })
      ]);
      if (clientResult.error) throw clientResult.error;
      if (attendanceResult.error) throw attendanceResult.error;
      setClients((clientResult.data ?? []) as Client[]);
      setAttendances((attendanceResult.data ?? []) as Attendance[]);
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
    if (activeView === "documents" || activeView === "office" || activeView === "overview") void loadFiles();
  }, [activeView, loadFiles]);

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

  async function createTeamInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (demoMode || userRole !== "owner") return;
    const email = inviteEmail.trim().toLowerCase();
    if (!email) return;

    setInviteBusy(true);
    setInviteUrl("");
    try {
      const response = await fetch("/api/team/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível liberar o acesso.");
      setInviteUrl(result.signupUrl || window.location.origin + "/login?mode=signup");
      setInviteEmail("");
      setNotice("Acesso liberado para " + email + ". Copie e envie o link de cadastro ao usuário.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Não foi possível criar o convite.");
    } finally {
      setInviteBusy(false);
    }
  }

  async function copyInviteUrl() {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setNotice("Link de cadastro copiado.");
    } catch {
      setNotice("Não foi possível copiar automaticamente. Selecione o link para copiá-lo.");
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
  const filteredAttendances = attendances.filter((item) =>
    [item.title, item.area, item.case_type, clientName(item.client_id)].filter(Boolean).join(" ").toLowerCase().includes(search.toLowerCase())
  );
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
            </button>;
          })}
        </nav>
        <div className="sidebar-bottom">
          <button className={"nav-item " + (activeView === "settings" ? "active" : "")} onClick={() => setActiveView("settings")}><Settings size={18} /><span>Configurações</span></button>
          <div className="profile-card"><div className="profile-avatar">{initials}</div><div className="profile-meta"><strong>{userRole === "owner" ? "Proprietário" : demoMode ? "Administrador" : "Membro do escritório"}</strong><span>{demoMode ? "Modo demonstração" : userEmail || "Conta CLAVIS"}</span></div></div>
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
            <label className="topbar-search"><Search size={16} /><input aria-label="Buscar cliente ou atendimento" value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { const q = search.toLowerCase(); const foundClient = clients.some((client) => [client.full_name, client.email, client.cpf, client.phone].filter(Boolean).join(" ").toLowerCase().includes(q)); setActiveView(foundClient ? "clients" : "attendances"); } }} placeholder="Buscar processo, cliente ou documento..." /></label>
            <button className="icon-button topbar-notification" onClick={() => setNotice("Você está em dia. Não há notificações novas.")} aria-label="Notificações"><Bell size={18} /><i /></button>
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

            <section className="integration-strip"><div className="integration-symbol"><ShieldCheck size={22} /></div><div><strong>Segurança em primeiro lugar.</strong><span>Registros isolados por usuário, trilha de auditoria e armazenamento conectado ao OneDrive.</span></div><button className="subtle-link" onClick={() => setActiveView("settings")}>Ver segurança <ArrowUpRight size={15} /></button></section>
          </>}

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
            {userRole === "owner" && <article className="panel settings-card wide">
              <div className="settings-card-icon"><UserPlus size={21} /></div>
              <span className="eyebrow">EQUIPE E ACESSOS</span>
              <h3>Convidar usuário</h3>
              <p>Libere um login individual para um membro da equipe. Cada pessoa terá seus próprios clientes, atendimentos, documentos e conexão OneDrive.</p>
              <form className="team-invite-form" onSubmit={createTeamInvite}>
                <label htmlFor="team-invite-email">E-mail do usuário
                  <input id="team-invite-email" type="email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} placeholder="nome@escritorio.com.br" autoComplete="email" required />
                </label>
                <button className="button button-primary" type="submit" disabled={inviteBusy}>
                  <UserPlus size={16} /> {inviteBusy ? "Liberando acesso..." : "Liberar acesso"}
                </button>
              </form>
              {inviteUrl && <div className="team-invite-link">
                <span>Convite liberado. Envie este link ao usuário; ele deverá criar a conta usando o mesmo e-mail autorizado.</span>
                <div><input aria-label="Link de cadastro do CLAVIS" value={inviteUrl} readOnly /><button className="button button-outline button-small" type="button" onClick={() => void copyInviteUrl()}><Copy size={15} /> Copiar link</button></div>
              </div>}
            </article>}
            <article className="panel settings-card wide"><div className="settings-card-icon"><FileSpreadsheet size={21} /></div><span className="eyebrow">PRODUTIVIDADE</span><h3>Word e Excel</h3><p>O CLAVIS cria arquivos DOCX e XLSX no OneDrive. Para edição Microsoft completa, os arquivos são abertos no Office para a Web. A incorporação editável em iframe depende de aprovação e integração WOPI.</p><button className="subtle-link" onClick={() => setActiveView("office")}>Abrir central Word & Excel <ArrowUpRight size={15} /></button></article>
          </section>}
        </div>
      </section>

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