import React, { useState, useEffect } from "react";

import Sidebar from "./components/Sidebar";
import Dashboard from "./pages/Dashboard";
import CardioPage from "./pages/CardioPage";
import NeuralPage from "./pages/NeuralPage";
import AuthPage from "./pages/AuthPage";
import Configuracoes from "./pages/Configuracoes";

import {
  ClientesPage,
  RiscoPage,
  HistoricoPage,
  DispositivosPage,
  PacientePage,
  ChatAccessPage,
  PacienteChatPage,
  AdminChatPage,
  IAsuportePage,
  AuthorizedPatientOverviewPage,
  DigitalDiaryPage,
} from "./pages/OtherPages";

import { supabase } from "./lib/supabase";
import {
  canAccessPageByPermissions,
  normalizePermissions,
} from "./lib/accessControl";

// ============================================================
// CONFIGURAÇÕES
// ============================================================

const THEME_STORAGE_KEY = "neurovest-theme-mode";
const HUMAN_CHAT_STORAGE_KEY = "neurovest-human-chat-threads";
const HUMAN_CHAT_UNREAD_STORAGE_KEY = "neurovest-human-chat-unread";
const PUBLIC_APP_URL = "https://neuro-vest-jlys.vercel.app";

const VIEWER_ROLES = [
  "doctor",
  "caregiver",
  "family",
  "admin",
];

const CLINICAL_ROLES = ["doctor", "admin"];

const PAGES_WITH_PATIENT_PERMISSION = [
  "dashboard",
  "cardio",
  "neural",
  "risco",
  "historico",
  "dispositivos",
  "paciente",
  "diario",
  "contatos",
  "chatPaciente",
  "chatAdmin",
];

// ============================================================
// FUNÇÕES AUXILIARES
// ============================================================

function calculateAge(birthDate) {
  if (!birthDate) return "-";

  const birth = new Date(`${birthDate}T00:00:00`);

  if (Number.isNaN(birth.getTime())) return "-";

  const today = new Date();

  let age = today.getFullYear() - birth.getFullYear();

  const monthDifference = today.getMonth() - birth.getMonth();

  if (
    monthDifference < 0 ||
    (monthDifference === 0 &&
      today.getDate() < birth.getDate())
  ) {
    age--;
  }

  return age >= 0 ? age : "-";
}

function mapPatientFromDatabase(data) {
  if (!data) return null;

  return {
    id: data.id,
    userId: data.user_id,
    nome: data.name || "Paciente",
    idade: calculateAge(data.birth_date),
    birthDate: data.birth_date || "",
    sexo: data.sex || "Não informado",
    peso: data.weight ?? "-",
    altura: data.height ?? "-",
    condicoes: Array.isArray(data.conditions)
      ? data.conditions
      : [],
    medico: "Equipe Clínica",
    ultimaSessao: data.updated_at || null,
  };
}

// Verifica se o paciente já preencheu os dados obrigatórios.
function isPatientProfileComplete(patient) {
  if (!patient) return false;

  const hasName = Boolean(
    String(patient.nome || "").trim() &&
    patient.nome !== "Paciente"
  );

  const hasBirthDate = Boolean(patient.birthDate);

  const hasSex = Boolean(
    patient.sexo &&
    patient.sexo !== "Não informado"
  );

  const weight = Number(patient.peso);
  const height = Number(patient.altura);

  const hasWeight =
    Number.isFinite(weight) && weight > 0;

  const hasHeight =
    Number.isFinite(height) && height > 0;

  return (
    hasName &&
    hasBirthDate &&
    hasSex &&
    hasWeight &&
    hasHeight
  );
}

// ============================================================
// PERFIL SUPABASE
// ============================================================

async function getAuthenticatedProfile(authUser) {
  if (!authUser?.id) {
    throw new Error("Usuário não autenticado.");
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", authUser.id)
    .single();

  if (error) {
    throw error;
  }

  return {
    id: authUser.id,
    name:
      data.name ||
      data.full_name ||
      authUser.user_metadata?.name ||
      authUser.email?.split("@")[0] ||
      "Usuário",
    email: data.email || authUser.email,
    role:
      data.role ||
      authUser.user_metadata?.role ||
      "patient",
  };
}

// ============================================================
// CARREGAMENTO E CRIAÇÃO DO CADASTRO DO PACIENTE
// ============================================================

async function getOrCreatePatientRecord(authUser) {
  if (!authUser?.id) {
    throw new Error("Usuário não autenticado.");
  }

  // Primeiro verifica se o cadastro já existe.
  const {
    data: existingPatient,
    error: selectError,
  } = await supabase
    .from("patients")
    .select("*")
    .eq("user_id", authUser.id)
    .maybeSingle();

  if (selectError) {
    throw selectError;
  }

  if (existingPatient) {
    return mapPatientFromDatabase(existingPatient);
  }

  // Se não existir, recupera os dados dos metadados
  // enviados durante o cadastro da conta.
  const metadata = authUser.user_metadata || {};

  const conditions = Array.isArray(metadata.conditions)
    ? metadata.conditions
    : [];

  const patientData = {
    user_id: authUser.id,
    name:
      metadata.name ||
      authUser.email?.split("@")[0] ||
      "Paciente",
    birth_date: metadata.birth_date || null,
    sex: metadata.sex || "Não informado",
    weight:
      metadata.weight !== undefined &&
      metadata.weight !== null &&
      metadata.weight !== ""
        ? Number(metadata.weight)
        : null,
    height:
      metadata.height !== undefined &&
      metadata.height !== null &&
      metadata.height !== ""
        ? Number(metadata.height)
        : null,
    conditions,
  };

  const {
    data: insertedPatient,
    error: insertError,
  } = await supabase
    .from("patients")
    .insert(patientData)
    .select("*")
    .single();

  if (insertError) {
    // Se o registro já existir, recupera o cadastro existente.
    if (insertError.code === "23505") {
      const {
        data: recoveredPatient,
        error: fetchError,
      } = await supabase
        .from("patients")
        .select("*")
        .eq("user_id", authUser.id)
        .maybeSingle();

      if (fetchError) {
        throw fetchError;
      }

      if (recoveredPatient) {
        return mapPatientFromDatabase(recoveredPatient);
      }
    }

    console.error("ERRO AO INSERIR PACIENTE:", insertError);
    throw insertError;
  }

  return mapPatientFromDatabase(insertedPatient);
}

// ============================================================
// FORMULÁRIO DE DADOS PESSOAIS DO PACIENTE
// ============================================================


function PatientProfileSetup({ patient, onSave }) {
  const [formData, setFormData] = useState({
    name: patient?.nome || "",
    birthDate: patient?.birthDate || "",
    sex:
      patient?.sexo && patient.sexo !== "Não informado"
        ? patient.sexo
        : "",
    weight:
      patient?.peso !== undefined &&
      patient?.peso !== null &&
      patient.peso !== "-"
        ? String(patient.peso)
        : "",
    height:
      patient?.altura !== undefined &&
      patient?.altura !== null &&
      patient.altura !== "-"
        ? String(patient.altura)
        : "",
    conditions: Array.isArray(patient?.condicoes)
      ? patient.condicoes.join(", ")
      : "",
  });

  const [feedback, setFeedback] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFeedback("");

    const name = formData.name.trim();
    const weight = Number(formData.weight);
    const height = Number(formData.height);

    if (
      !name ||
      !formData.birthDate ||
      !formData.sex ||
      !formData.weight ||
      !formData.height
    ) {
      setFeedback("Preencha todos os campos obrigatórios.");
      return;
    }

    if (
      !Number.isFinite(weight) ||
      weight <= 0 ||
      weight > 500
    ) {
      setFeedback("Informe um peso válido.");
      return;
    }

    if (
      !Number.isFinite(height) ||
      height <= 0 ||
      height > 300
    ) {
      setFeedback("Informe uma altura válida.");
      return;
    }

    const conditions = formData.conditions
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    setLoading(true);

    try {
      const result = await onSave({
        name,
        birthDate: formData.birthDate,
        sex: formData.sex,
        weight,
        height,
        conditions,
      });

      if (!result?.ok) {
        setFeedback(
          result?.message ||
            "Não foi possível salvar seus dados."
        );
      }
    } catch (error) {
      console.error("ERRO AO SALVAR PERFIL:", error);

      setFeedback(
        error?.message ||
          "Ocorreu um erro ao salvar seus dados."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main
      className="main-content patient-setup-page"
      aria-label="Cadastro dos dados pessoais"
    >
      <style>{`
        .patient-setup-page {
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 100vh;
          background:
            radial-gradient(
              ellipse 60% 50% at 50% 0%,
              #8dc1df18,
              transparent 70%
            );
        }

        .patient-setup-container {
          width: 100%;
          max-width: 900px;
          margin: 0 auto;
        }

        .patient-setup-card {
          background: linear-gradient(
            180deg,
            var(--bg-card) 0%,
            var(--bg-panel) 130%
          );
          border: 1px solid var(--border);
          border-radius: 16px;
          padding: 32px;
          box-shadow: 0 18px 50px #00000020;
        }

        .patient-setup-header {
          margin-bottom: 28px;
        }

        .patient-setup-icon {
          width: 48px;
          height: 48px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 12px;
          margin-bottom: 18px;
          background: linear-gradient(
            135deg,
            #8dc1df35,
            #6645ac45
          );
          border: 1px solid var(--border-glow);
          color: var(--accent-cyan);
          font-size: 22px;
        }

        .patient-setup-description {
          color: var(--text-muted);
          font-size: 13px;
          line-height: 1.7;
          margin-top: 8px;
          max-width: 650px;
        }

        .patient-setup-section {
          font-family: var(--font-mono);
          font-size: 11px;
          color: var(--text-secondary);
          text-transform: uppercase;
          letter-spacing: 1.5px;
          margin: 8px 0 18px;
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .patient-setup-section::after {
          content: "";
          flex: 1;
          height: 1px;
          background: var(--border);
        }

        .patient-setup-page .form-label {
          display: block;
          color: var(--text-secondary);
          font-family: var(--font-mono);
          font-size: 11px;
          letter-spacing: 0.5px;
          margin-bottom: 8px;
        }

        .patient-setup-page .form-control,
        .patient-setup-page .form-select {
          min-height: 44px;
          background-color: var(--bg-panel);
          border: 1px solid var(--border);
          border-radius: 9px;
          color: var(--text-primary);
          font-family: var(--font-main);
          font-size: 13px;
          padding: 10px 13px;
          box-shadow: none;
          transition: border-color 0.2s, box-shadow 0.2s;
        }

        .patient-setup-page .form-control::placeholder {
          color: var(--text-muted);
          opacity: 0.7;
        }

        .patient-setup-page .form-control:focus,
        .patient-setup-page .form-select:focus {
          background-color: var(--bg-panel);
          color: var(--text-primary);
          border-color: var(--accent-cyan);
          box-shadow: 0 0 0 3px #8dc1df25;
          outline: none;
        }

        .patient-setup-page .form-select option {
          background: var(--bg-card);
          color: var(--text-primary);
        }

        .patient-setup-page input[type="date"] {
          color-scheme: inherit;
        }

        .patient-setup-hint {
          display: block;
          margin-top: 8px;
          color: var(--text-muted);
          font-size: 11px;
          line-height: 1.5;
        }

        .patient-setup-feedback {
          background: #6645ac18;
          border: 1px solid #6645ac66;
          color: var(--text-primary);
          border-radius: 9px;
          padding: 12px 14px;
          font-size: 13px;
          margin-bottom: 22px;
        }

        .patient-setup-actions {
          display: flex;
          justify-content: flex-end;
          align-items: center;
          gap: 12px;
          border-top: 1px solid var(--border);
          padding-top: 22px;
          margin-top: 10px;
        }

        .patient-setup-submit {
          min-height: 44px;
          padding: 10px 22px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
        }

        .patient-setup-submit:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        @media (max-width: 767px) {
          .patient-setup-page {
            padding: 16px !important;
          }

          .patient-setup-card {
            padding: 22px 18px;
          }

          .patient-setup-header {
            margin-bottom: 22px;
          }

          .patient-setup-actions {
            justify-content: stretch;
          }

          .patient-setup-submit {
            width: 100%;
          }
        }
      `}</style>

      <div className="container-fluid py-4 patient-setup-container">
        <div className="row justify-content-center">
          <div className="col-12">
            <div className="patient-setup-card">
              <div className="patient-setup-header">
                <div className="patient-setup-icon">
                  <i className="fas fa-user-edit" />
                </div>

                <div className="page-title">
                  Complete seus dados pessoais
                </div>

                <div className="patient-setup-description">
                  Antes de continuar, precisamos que você
                  complete suas informações para configurar
                  seu perfil no NeuroVest.
                </div>
              </div>

              {feedback && (
                <div
                  className="patient-setup-feedback"
                  role="alert"
                >
                  <i className="fas fa-exclamation-circle me-2" />
                  {feedback}
                </div>
              )}

              <form onSubmit={handleSubmit}>
                <div className="patient-setup-section">
                  Informações pessoais
                </div>

                <div className="row">
                  <div className="col-12 mb-3">
                    <label
                      className="form-label"
                      htmlFor="patient-setup-name"
                    >
                      Nome completo *
                    </label>

                    <input
                      id="patient-setup-name"
                      type="text"
                      name="name"
                      className="form-control"
                      value={formData.name}
                      onChange={handleChange}
                      placeholder="Digite seu nome completo"
                      required
                    />
                  </div>

                  <div className="col-md-6 mb-3">
                    <label
                      className="form-label"
                      htmlFor="patient-setup-birthdate"
                    >
                      Data de nascimento *
                    </label>

                    <input
                      id="patient-setup-birthdate"
                      type="date"
                      name="birthDate"
                      className="form-control"
                      value={formData.birthDate}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  <div className="col-md-6 mb-3">
                    <label
                      className="form-label"
                      htmlFor="patient-setup-sex"
                    >
                      Sexo *
                    </label>

                    <select
                      id="patient-setup-sex"
                      name="sex"
                      className="form-select"
                      value={formData.sex}
                      onChange={handleChange}
                      required
                    >
                      <option value="">Selecione</option>
                      <option value="Masculino">Masculino</option>
                      <option value="Feminino">Feminino</option>
                      <option value="Outro">Outro</option>
                      <option value="Prefiro não informar">
                        Prefiro não informar
                      </option>
                    </select>
                  </div>
                </div>

                <div className="patient-setup-section mt-3">
                  Dados físicos
                </div>

                <div className="row">
                  <div className="col-md-6 mb-3">
                    <label
                      className="form-label"
                      htmlFor="patient-setup-weight"
                    >
                      Peso (kg) *
                    </label>

                    <input
                      id="patient-setup-weight"
                      type="number"
                      name="weight"
                      className="form-control"
                      value={formData.weight}
                      onChange={handleChange}
                      placeholder="Ex.: 70"
                      min="1"
                      max="500"
                      step="0.1"
                      required
                    />
                  </div>

                  <div className="col-md-6 mb-3">
                    <label
                      className="form-label"
                      htmlFor="patient-setup-height"
                    >
                      Altura (cm) *
                    </label>

                    <input
                      id="patient-setup-height"
                      type="number"
                      name="height"
                      className="form-control"
                      value={formData.height}
                      onChange={handleChange}
                      placeholder="Ex.: 170"
                      min="1"
                      max="300"
                      step="0.1"
                      required
                    />
                  </div>
                </div>

                <div className="patient-setup-section mt-3">
                  Informações adicionais
                </div>

                <div className="row">
                  <div className="col-12 mb-4">
                    <label
                      className="form-label"
                      htmlFor="patient-setup-conditions"
                    >
                      Condições de saúde
                    </label>

                    <input
                      id="patient-setup-conditions"
                      type="text"
                      name="conditions"
                      className="form-control"
                      value={formData.conditions}
                      onChange={handleChange}
                      placeholder="Ex.: hipertensão, diabetes"
                    />

                    <small className="patient-setup-hint">
                      Separe as condições por vírgula.
                      Se não houver, deixe em branco.
                    </small>
                  </div>
                </div>

                <div className="patient-setup-actions">
                  <button
                    type="submit"
                    className="btn-neuro patient-setup-submit"
                    disabled={loading}
                  >
                    {loading ? (
                      <>
                        <i className="fas fa-spinner fa-spin" />
                        Salvando...
                      </>
                    ) : (
                      <>
                        <i className="fas fa-save" />
                        Salvar dados e continuar
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}


// ============================================================
// PERMISSÕES
// ============================================================

const ALLOWED_PAGES_BY_ROLE = {
  patient: [
    "dashboard",
    "configuracoes",
    "cardio",
    "neural",
    "risco",
    "historico",
    "dispositivos",
    "paciente",
    "diario",
    "contatos",
    "chatPaciente",
    "suporte",
  ],

  doctor: [
    "clientes",
    "dashboard",
    "configuracoes",
    "cardio",
    "neural",
    "risco",
    "historico",
    "dispositivos",
    "paciente",
    "diario",
    "contatos",
    "chatAdmin",
    "suporte",
  ],

  caregiver: [
    "clientes",
    "dashboard",
    "configuracoes",
    "cardio",
    "neural",
    "historico",
    "dispositivos",
    "paciente",
    "diario",
    "contatos",
    "chatPaciente",
    "suporte",
  ],

  family: [
    "clientes",
    "dashboard",
    "configuracoes",
    "historico",
    "dispositivos",
    "paciente",
    "diario",
    "contatos",
    "chatPaciente",
    "suporte",
  ],

  admin: [
    "clientes",
    "dashboard",
    "configuracoes",
    "cardio",
    "neural",
    "risco",
    "historico",
    "dispositivos",
    "paciente",
    "diario",
    "contatos",
    "chatAdmin",
    "suporte",
  ],
};

const isClinicalRole = (role) =>
  CLINICAL_ROLES.includes(role);

const isViewerRole = (role) =>
  VIEWER_ROLES.includes(role);

function isPageAllowed(role, targetPage) {
  if (!role) return false;

  const allowed = ALLOWED_PAGES_BY_ROLE[role] || [];

  return allowed.includes(targetPage);
}

function getFallbackPageForRole(role) {
  return isViewerRole(role) ? "clientes" : "dashboard";
}

function requiresPatientPermission(pageName) {
  return PAGES_WITH_PATIENT_PERMISSION.includes(pageName);
}

// ============================================================
// ARMAZENAMENTO LOCAL
// ============================================================

function readLocalStorage(key, fallback) {
  if (typeof window === "undefined") return fallback;

  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
}

function getInitialHumanChatThreads() {
  return readLocalStorage(HUMAN_CHAT_STORAGE_KEY, {});
}

function getInitialHumanChatUnread() {
  return readLocalStorage(HUMAN_CHAT_UNREAD_STORAGE_KEY, {});
}

function getSystemTheme() {
  if (
    typeof window === "undefined" ||
    !window.matchMedia
  ) {
    return "light";
  }

  return window.matchMedia(
    "(prefers-color-scheme: dark)"
  ).matches
    ? "dark"
    : "light";
}

function resolveTheme(mode) {
  return mode === "auto" ? getSystemTheme() : mode;
}

function getInitialThemeMode() {
  // Sem preferência salva, acompanha o tema do sistema operacional.
  const saved = readLocalStorage(
    THEME_STORAGE_KEY,
    "auto"
  );

  return ["light", "dark", "auto"].includes(saved)
    ? saved
    : "light";
}

// ============================================================
// TÍTULOS DAS PÁGINAS
// ============================================================

const PAGE_TITLES = {
  clientes: {
    title: "Meus Pacientes",
    subtitle: "Lista de pacientes autorizados",
  },

  dashboard: {
    title: "Dashboard",
    subtitle: "Visão geral do monitoramento",
  },

  cardio: {
    title: "Monitoramento Cardíaco",
    subtitle: "Colete Biomédico — ECG · PA · SpO₂",
  },

  neural: {
    title: "Monitoramento Neural",
    subtitle: "Faixa Cerebral — EEG · fNIRS",
  },

  risco: {
    title: "Índice de Risco Vascular",
    subtitle: "Análise e acompanhamento de indicadores",
  },

  historico: {
    title: "Histórico de Sessões",
    subtitle: "Registros e exportação",
  },

  dispositivos: {
    title: "Gerenciar Dispositivos",
    subtitle: "Status e controle de dispositivos",
  },

  paciente: {
    title: "Dados do Paciente",
    subtitle: "Ficha clínica e condições",
  },

  diario: {
    title: "Diário Digital",
    subtitle: "Registros disponibilizados para acompanhamento",
  },

  contatos: {
    title: "Chat Humano",
    subtitle: "Comunicação entre paciente e equipe",
  },

  chatPaciente: {
    title: "Chat do Paciente",
    subtitle: "Comunicação com a equipe médica",
  },

  chatAdmin: {
    title: "Chat Clínico",
    subtitle: "Comunicação com pacientes",
  },

  suporte: {
    title: "IA de Suporte",
    subtitle: "Apoio e orientação inicial",
  },

  configuracoes: {
    title: "Configurações",
    subtitle: "Ajustes e preferências do sistema",
  },
};

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================

export default function App() {
  const [page, setPage] = useState(getInitialPageFromPath);

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [patients, setPatients] = useState([]);

  const [patientsLoading, setPatientsLoading] = useState(false);

  const [selectedPatientId, setSelectedPatientId] =
    useState(null);

  const [clock, setClock] = useState(new Date());

  const [currentUser, setCurrentUser] = useState(null);

  const [patientRecord, setPatientRecord] = useState(null);

  const [authReady, setAuthReady] = useState(false);

  // Controla a exibição do formulário de dados pessoais.
  const [showPatientSetup, setShowPatientSetup] =
    useState(false);

  const [themeMode, setThemeMode] = useState(
    getInitialThemeMode
  );

  const [humanChatThreads, setHumanChatThreads] =
    useState(getInitialHumanChatThreads);

  const [humanChatUnread, setHumanChatUnread] =
    useState(getInitialHumanChatUnread);

  const [resolvedTheme, setResolvedTheme] = useState(
    () => resolveTheme(getInitialThemeMode())
  );

  const authRole = currentUser?.role || null;

  const hasSelectedPatient = Boolean(selectedPatientId);

  const isViewer = isViewerRole(authRole);

  // Pacientes visualizam os próprios dados do Supabase.
  // Médicos e administradores visualizam o paciente selecionado.
  const patient =
    authRole === "patient"
      ? patientRecord
      : patients.find(
          (entry) => entry.id === selectedPatientId
        ) ||
        (isViewer ? patients[0] : null);

  const selectedPatientPermissions = normalizePermissions(
    patient?.permissions
  );

  const selectedPatientPermissionCount =
    Object.values(selectedPatientPermissions).filter(
      (value) => value === true
    ).length;

  const hasPagePermission =
    authRole === "patient"
      ? true
      : canAccessPageByPermissions(
          page,
          selectedPatientPermissions
        );

  
const loadAuthorizedPatients = async (userId, role, signal) => {
  if (!userId || !isViewerRole(role)) {
    return [];
  }

  setPatientsLoading(true);

  try {
    let accessQuery = supabase
      .from("patient_access")
      .select("patient_id, permissions, access_type")
      .eq("professional_id", userId)
      .eq("is_active", true);

    // Médicos, cuidadores e familiares só recebem
    // os vínculos correspondentes ao seu perfil.
    // Administradores continuam dependendo de um vínculo ativo.
    if (role !== "admin") {
      accessQuery = accessQuery.eq("access_type", role);
    }

    const { data: accessRows, error: accessError } =
      await accessQuery;

    if (accessError) {
      throw accessError;
    }

    const patientIds = [
      ...new Set(
        (accessRows || [])
          .map((row) => row.patient_id)
          .filter(Boolean)
      ),
    ];

    if (patientIds.length === 0) {
      return [];
    }

    const { data: patientRows, error: patientsError } =
      await supabase
        .from("patients")
        .select("*")
        .in("id", patientIds);

    if (patientsError) {
      throw patientsError;
    }

    const permissionsByPatient = (accessRows || []).reduce(
      (accumulator, row) => {
        accumulator[row.patient_id] = normalizePermissions(
          row.permissions
        );
        return accumulator;
      },
      {}
    );

    const mappedPatients = (patientRows || []).map((entry) => ({
      ...mapPatientFromDatabase(entry),
      permissions: permissionsByPatient[entry.id] || {},
    }));

    if (signal?.aborted) {
      return [];
    }

    return mappedPatients;
  } catch (error) {
    console.error(
      "Erro ao carregar pacientes autorizados:",
      error
    );
    throw error;
  } finally {
    if (!signal?.aborted) {
      setPatientsLoading(false);
    }
  }
};


  // ==========================================================
  // NAVEGAÇÃO SEGURA
  // ==========================================================

  const navigateSafe = (targetPage) => {
    if (!authRole) {
      setPage("dashboard");
      return;
    }

    if (isPageAllowed(authRole, targetPage)) {
      setPage(targetPage);
    } else {
      setPage(getFallbackPageForRole(authRole));
    }

    setSidebarOpen(false);
  };

  // ==========================================================
  // EFEITOS INICIAIS
  // ==========================================================

  useEffect(() => {
    const timer = setInterval(() => {
      setClock(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!currentUser?.id || !authRole) {
      setPatients([]);
      setPatientsLoading(false);
      return;
    }

    if (authRole === "patient") {
      setPatients([]);
      setPatientsLoading(false);
      return;
    }

    const abortController = new AbortController();

    loadAuthorizedPatients(
      currentUser.id,
      authRole,
      abortController.signal
    )
      .then((authorizedPatients) => {
        if (abortController.signal.aborted) return;

        setPatients(authorizedPatients);

        setSelectedPatientId((previousSelectedId) => {
          if (
            previousSelectedId &&
            authorizedPatients.some(
              (entry) => entry.id === previousSelectedId
            )
          ) {
            return previousSelectedId;
          }

          return authorizedPatients[0]?.id || null;
        });
      })
      .catch((error) => {
        if (abortController.signal.aborted) return;

        console.error(
          "Erro ao carregar pacientes autorizados:",
          error
        );

        setPatients([]);
      });

    return () => {
      abortController.abort();
    };
  }, [currentUser?.id, authRole]);

  // ==========================================================
  // RESTAURAÇÃO E MONITORAMENTO DA SESSÃO SUPABASE
  // ==========================================================

  useEffect(() => {
    let mounted = true;

    const loadSession = async () => {
      const { data, error } =
        await supabase.auth.getSession();

      if (error) {
        console.error("Erro ao verificar sessão:", error);
      }

      if (!mounted) return;

      if (data?.session?.user) {
        try {
          const profile = await getAuthenticatedProfile(
            data.session.user
          );

          let loadedPatient = null;

          if (profile.role === "patient") {
            loadedPatient = await getOrCreatePatientRecord(
              data.session.user
            );
          }

          if (mounted) {
            setCurrentUser(profile);
            setPatientRecord(loadedPatient);

            setShowPatientSetup(
              profile.role === "patient" &&
                !isPatientProfileComplete(loadedPatient)
            );

            setPage(getFallbackPageForRole(profile.role));
          }
        } catch (profileError) {
          console.error(
            "Erro ao carregar perfil ou cadastro do paciente:",
            profileError
          );

          await supabase.auth.signOut();

          if (mounted) {
            setCurrentUser(null);
            setPatientRecord(null);
            setShowPatientSetup(false);
          }
        }
      } else {
        setCurrentUser(null);
        setPatientRecord(null);
        setShowPatientSetup(false);
      }

      if (mounted) {
        setAuthReady(true);
      }
    };

    loadSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (event === "SIGNED_OUT" || !session?.user) {
          if (mounted) {
            setCurrentUser(null);
            setPatientRecord(null);
            setShowPatientSetup(false);
            setSelectedPatientId(null);
            setPage("dashboard");
          }

          return;
        }

        if (
          event === "SIGNED_IN" ||
          event === "TOKEN_REFRESHED"
        ) {
          getAuthenticatedProfile(session.user)
            .then(async (profile) => {
              let loadedPatient = null;

              if (profile.role === "patient") {
                loadedPatient = await getOrCreatePatientRecord(
                  session.user
                );
              }

              if (!mounted) return;

              setCurrentUser(profile);
              setPatientRecord(loadedPatient);

              setShowPatientSetup(
                profile.role === "patient" &&
                  !isPatientProfileComplete(loadedPatient)
              );

              setPage(getFallbackPageForRole(profile.role));
            })
            .catch((error) => {
              console.error(
                "Erro ao carregar perfil ou paciente:",
                error
              );
            });
        }
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // ==========================================================
  // SELEÇÃO AUTOMÁTICA DO PACIENTE
  // ==========================================================

  useEffect(() => {
    if (
      isViewerRole(authRole) &&
      !selectedPatientId &&
      patients.length > 0
    ) {
      setSelectedPatientId(patients[0].id);
    }
  }, [authRole, selectedPatientId, patients]);

  // ==========================================================
  // VERIFICAÇÃO DE PERMISSÕES
  // ==========================================================

  useEffect(() => {
    if (!authRole) return;

    if (!isPageAllowed(authRole, page)) {
      setPage(getFallbackPageForRole(authRole));
      return;
    }

    if (
      isViewerRole(authRole) &&
      requiresPatientPermission(page) &&
      hasSelectedPatient &&
      !hasPagePermission
    ) {
      setPage("clientes");
    }
  }, [
    authRole,
    hasPagePermission,
    hasSelectedPatient,
    page,
  ]);

  const effectivePage =
    authRole && isPageAllowed(authRole, page)
      ? page
      : getFallbackPageForRole(authRole);

  const { title, subtitle } =
    PAGE_TITLES[effectivePage] ||
    PAGE_TITLES.dashboard;

  // ==========================================================
  // TEMA
  // ==========================================================

  useEffect(() => {
    localStorage.setItem(
      THEME_STORAGE_KEY,
      JSON.stringify(themeMode)
    );

    setResolvedTheme(resolveTheme(themeMode));
  }, [themeMode]);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !window.matchMedia
    ) {
      return;
    }

    const media = window.matchMedia(
      "(prefers-color-scheme: dark)"
    );

    const handleChange = () => {
      if (themeMode === "auto") {
        setResolvedTheme(
          media.matches ? "dark" : "light"
        );
      }
    };

    if (media.addEventListener) {
      media.addEventListener("change", handleChange);
    } else {
      media.addListener(handleChange);
    }

    return () => {
      if (media.removeEventListener) {
        media.removeEventListener(
          "change",
          handleChange
        );
      } else {
        media.removeListener(handleChange);
      }
    };
  }, [themeMode]);

  useEffect(() => {
    document.documentElement.setAttribute(
      "data-theme",
      resolvedTheme
    );

    document.documentElement.style.colorScheme =
      resolvedTheme;
  }, [resolvedTheme]);

  // ==========================================================
  // PERSISTÊNCIA DOS PACIENTES E CHATS
  // ==========================================================

  useEffect(() => {
    localStorage.setItem(
      HUMAN_CHAT_STORAGE_KEY,
      JSON.stringify(humanChatThreads)
    );
  }, [humanChatThreads]);

  useEffect(() => {
    localStorage.setItem(
      HUMAN_CHAT_UNREAD_STORAGE_KEY,
      JSON.stringify(humanChatUnread)
    );
  }, [humanChatUnread]);

  // ==========================================================
  // SALVAMENTO DOS DADOS PESSOAIS DO PACIENTE
  // ==========================================================

  const handleSavePatientProfile = async (formData) => {
    if (!currentUser?.id || !patientRecord?.id) {
      return {
        ok: false,
        message:
          "Não foi possível identificar o cadastro do paciente. Faça login novamente.",
      };
    }

    const patientUpdate = {
      name: formData.name.trim(),
      birth_date: formData.birthDate,
      sex: formData.sex,
      weight: Number(formData.weight),
      height: Number(formData.height),
      conditions: formData.conditions,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("patients")
      .update(patientUpdate)
      .eq("id", patientRecord.id)
      .eq("user_id", currentUser.id)
      .select("*")
      .single();

    if (error) {
      console.error(
        "ERRO AO ATUALIZAR DADOS DO PACIENTE:",
        error
      );

      return {
        ok: false,
        message:
          error.message ||
          "Não foi possível atualizar seus dados no banco.",
      };
    }

    const updatedPatient = mapPatientFromDatabase(data);

    setPatientRecord(updatedPatient);

    setCurrentUser((prev) => ({
      ...prev,
      name: formData.name.trim(),
    }));

    setShowPatientSetup(false);
    setPage("dashboard");

    return {
      ok: true,
      message: "Dados pessoais salvos com sucesso.",
    };
  };

  // ==========================================================
  // AUTENTICAÇÃO SUPABASE
  // ==========================================================

  const handleSiteLogin = async ({ email, password }) => {
    const normalizedEmail = String(email || "")
      .trim()
      .toLowerCase();

    if (!normalizedEmail || !password) {
      return {
        ok: false,
        message: "Informe seu e-mail e sua senha.",
      };
    }

    const { data, error } =
      await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

    if (error) {
      return {
        ok: false,
        message:
          error.message === "Invalid login credentials"
            ? "E-mail ou senha incorretos."
            : error.message,
      };
    }

    try {
      const profile = await getAuthenticatedProfile(
        data.user
      );

      let loadedPatient = null;

      if (profile.role === "patient") {
        loadedPatient = await getOrCreatePatientRecord(
          data.user
        );
      }

      setCurrentUser(profile);
      setPatientRecord(loadedPatient);
      setSelectedPatientId(null);

      setShowPatientSetup(
        profile.role === "patient" &&
          !isPatientProfileComplete(loadedPatient)
      );

      setPage(getFallbackPageForRole(profile.role));

      return {
        ok: true,
        user: profile,
      };
    } catch (profileError) {
      console.error(
        "Erro ao carregar dados do usuário:",
        profileError
      );

      await supabase.auth.signOut();

      return {
        ok: false,
        message:
          profileError?.message ||
          "Não foi possível carregar seu perfil ou seus dados de paciente.",
      };
    }
  };

  // ==========================================================
  // CADASTRO DE CONTA E DADOS DO PACIENTE
  // ==========================================================

  const handleSiteRegister = async (payload) => {
    const name = String(payload?.name || "").trim();

    const email = String(payload?.email || "")
      .trim()
      .toLowerCase();

    const password = payload?.password;

    const role = String(payload?.role || "patient");

    const birthDate = payload?.birthDate || "";
    const sex = payload?.sex || "";

    const weight = Number(payload?.weight);
    const height = Number(payload?.height);

    const conditions = String(
      payload?.conditions || ""
    )
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    if (!name || !email || !password) {
      return {
        ok: false,
        message: "Preencha todos os campos.",
      };
    }

    if (
      !["patient", "doctor", "caregiver", "family"].includes(
        role
      )
    ) {
      return {
        ok: false,
        message: "Tipo de conta inválido.",
      };
    }

    if (role === "patient" && (!birthDate || !sex)) {
      return {
        ok: false,
        message:
          "Informe a data de nascimento e o sexo.",
      };
    }

    if (
      role === "patient" &&
      (!Number.isFinite(weight) ||
        weight <= 0 ||
        weight > 500)
    ) {
      return {
        ok: false,
        message: "Informe um peso válido.",
      };
    }

    if (
      role === "patient" &&
      (!Number.isFinite(height) ||
        height <= 0 ||
        height > 300)
    ) {
      return {
        ok: false,
        message: "Informe uma altura válida.",
      };
    }

    if (password.length < 6) {
      return {
        ok: false,
        message: "A senha precisa ter pelo menos 6 caracteres.",
      };
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: PUBLIC_APP_URL,
        data: {
          name,
          role,
          ...(role === "patient"
            ? {
                birth_date: birthDate,
                sex,
                weight,
                height,
                conditions,
              }
            : {}),
        },
      },
    });

    if (error) {
      return {
        ok: false,
        message: error.message,
      };
    }

    // Quando a confirmação de e-mail está ativa,
    // o Supabase normalmente não retorna uma sessão.
    // O formulário será exibido após o primeiro login
    // confirmado, caso o perfil esteja incompleto.
    if (!data.session) {
      return {
        ok: true,
        requiresConfirmation: true,
        message:
          "Cadastro realizado! Verifique seu e-mail para confirmar sua conta. Seus dados serão vinculados ao perfil no primeiro acesso.",
      };
    }

    try {
      const profile = await getAuthenticatedProfile(
        data.user
      );

      let loadedPatient = null;

      if (profile.role === "patient") {
        loadedPatient = await getOrCreatePatientRecord(
          data.user
        );
      }

      setCurrentUser(profile);
      setPatientRecord(loadedPatient);
      setSelectedPatientId(null);

      setShowPatientSetup(
        profile.role === "patient" &&
          !isPatientProfileComplete(loadedPatient)
      );

      setPage(getFallbackPageForRole(profile.role));

      return {
        ok: true,
        user: profile,
      };
    } catch (profileError) {
      console.error(
        "Erro ao finalizar cadastro:",
        profileError
      );

      return {
        ok: false,
        message:
          profileError?.message ||
          "Sua conta foi criada, mas não foi possível salvar ou carregar os dados do paciente.",
      };
    }
  };

  // ==========================================================
  // REENVIO DE CONFIRMAÇÃO
  // ==========================================================

  const handleResendConfirmation = async (email) => {
    const normalizedEmail = String(email || "")
      .trim()
      .toLowerCase();

    if (!normalizedEmail) {
      return {
        ok: false,
        message: "Informe seu e-mail.",
      };
    }

    const { error } = await supabase.auth.resend({
      type: "signup",
      email: normalizedEmail,
      options: {
        emailRedirectTo: PUBLIC_APP_URL,
      },
    });

    if (error) {
      return {
        ok: false,
        message: error.message,
      };
    }

    return {
      ok: true,
      message:
        "Solicitação enviada! Verifique sua caixa de entrada e a pasta de spam.",
    };
  };

  // ==========================================================
  // LOGOUT
  // ==========================================================

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Erro ao sair:", error);
      return;
    }

    setCurrentUser(null);
    setPatientRecord(null);
    setShowPatientSetup(false);
    setSelectedPatientId(null);
    setPage("dashboard");
    setSidebarOpen(false);
  };

  // ==========================================================
  // SELEÇÃO DE PACIENTES
  // ==========================================================

  const handleSelectPatient = (patientId) => {
    if (!isViewerRole(authRole)) return;

    setSelectedPatientId(patientId);
    navigateSafe("dashboard");
  };

  const handleSelectPatientForChat = (patientId) => {
    if (!isViewerRole(authRole)) return;

    setSelectedPatientId(patientId);
  };

  // ==========================================================
  // REMOÇÃO DE PACIENTE E CHAT
  // ==========================================================

  const handleDeletePatientChat = (patientId) => {
    if (!isClinicalRole(authRole) || !patientId) {
      return;
    }

    setPatients((prev) =>
      prev.filter((entry) => entry.id !== patientId)
    );

    setHumanChatThreads((prev) => {
      const next = { ...prev };
      delete next[patientId];
      return next;
    });

    setHumanChatUnread((prev) => {
      const next = { ...prev };
      delete next[patientId];
      return next;
    });

    setSelectedPatientId((previous) =>
      previous === patientId ? null : previous
    );
  };

  // ==========================================================
  // CHAT HUMANO
  // ==========================================================

  const handleSendHumanMessage = (text, senderRole) => {
    const content = String(text || "").trim();
    const activePatientId = patient?.id;

    if (!content || !activePatientId) return;

    const sender =
      senderRole === "doctor" ||
      senderRole === "admin"
        ? "admin"
        : "patient";

    const senderName = String(
      currentUser?.name || ""
    ).trim();

    const message = {
      id: `${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`,
      sender,
      senderName:
        senderName ||
        (sender === "admin"
          ? "Equipe Médica"
          : "Paciente"),
      text: content,
      createdAt: new Date().toISOString(),
    };

    setHumanChatThreads((prev) => ({
      ...prev,
      [activePatientId]: [
        ...(prev[activePatientId] || []),
        message,
      ],
    }));

    setHumanChatUnread((prev) => {
      const currentThreadUnread =
        prev[activePatientId] || {
          patient: 0,
          admin: 0,
        };

      const targetRole =
        sender === "admin" ? "patient" : "admin";

      return {
        ...prev,
        [activePatientId]: {
          ...currentThreadUnread,
          [targetRole]:
            (currentThreadUnread[targetRole] || 0) + 1,
        },
      };
    });
  };

  const activeHumanChat = patient?.id
    ? humanChatThreads[patient.id] || []
    : [];

  const unreadRoleKey = isClinicalRole(authRole)
    ? "admin"
    : "patient";

  const activeHumanChatUnread = patient?.id
    ? humanChatUnread[patient.id]?.[unreadRoleKey] || 0
    : 0;

  // Zera notificações quando o chat correspondente é aberto.
  useEffect(() => {
    const activePatientId = patient?.id;

    const chatOpenForCurrentRole =
      (["patient", "caregiver", "family"].includes(
        authRole
      ) &&
        ["chatPaciente", "contatos"].includes(
          effectivePage
        )) ||
      (isClinicalRole(authRole) &&
        ["chatAdmin", "contatos"].includes(
          effectivePage
        ));

    if (!activePatientId || !chatOpenForCurrentRole) {
      return;
    }

    setHumanChatUnread((prev) => {
      const current = prev[activePatientId];

      if (!current || !current[unreadRoleKey]) {
        return prev;
      }

      return {
        ...prev,
        [activePatientId]: {
          ...current,
          [unreadRoleKey]: 0,
        },
      };
    });
  }, [
    authRole,
    effectivePage,
    patient?.id,
    unreadRoleKey,
  ]);

  // ==========================================================
  // RENDERIZAÇÃO DAS PÁGINAS
  // ==========================================================

  const renderPage = () => {
    if (!isPageAllowed(authRole, effectivePage)) {
      return null;
    }

    // Perfis que monitoram pacientes precisam selecionar
    // o paciente antes de abrir dados vinculados.
    if (
      isViewerRole(authRole) &&
      !hasSelectedPatient &&
      !["clientes", "contatos", "chatAdmin", "chatPaciente"].includes(
        effectivePage
      )
    ) {
      return (
        <ClientesPage
          patients={patients}
          selectedPatientId={selectedPatientId}
          onSelectPatient={handleSelectPatient}
          title={
            authRole === "family"
              ? "Pacientes autorizados"
              : "Meus Pacientes"
          }
          description="Selecione um paciente para visualizar apenas os dados liberados para sua conta."
          listTitle="Lista de pacientes"
          isLoading={patientsLoading}
          emptyMessage="Nenhum paciente autorizado até o momento."
        />
      );
    }

    const canRenderWithoutPatient =
      isViewerRole(authRole) &&
      [
        "clientes",
        "contatos",
        "chatAdmin",
        "chatPaciente",
      ].includes(
        effectivePage
      );

    if (!patient && !canRenderWithoutPatient) {
      return (
        <div className="card-dark" role="status">
          Nenhum paciente autorizado para monitoramento.
        </div>
      );
    }

    if (
      isViewerRole(authRole) &&
      hasSelectedPatient &&
      requiresPatientPermission(effectivePage) &&
      !hasPagePermission
    ) {
      return (
        <div className="card-dark" role="status">
          <div className="section-header mb-2">
            Acesso não autorizado para este paciente
          </div>

          <div style={{ fontSize: 14, color: "var(--text-secondary)" }}>
            Sua conta não possui permissão para visualizar esta área no
            paciente selecionado.
          </div>

          <button
            type="button"
            className="btn-neuro mt-3"
            onClick={() => navigateSafe("clientes")}
          >
            Voltar para Meus Pacientes
          </button>
        </div>
      );
    }

    const isNonClinicalViewer =
      authRole === "caregiver" || authRole === "family";

    switch (effectivePage) {
      case "clientes":
        if (!isViewerRole(authRole)) {
          return null;
        }

        return (
          <>
            <ClientesPage
              patients={patients}
              selectedPatientId={selectedPatientId}
              onSelectPatient={handleSelectPatient}
              title={
                authRole === "family"
                  ? "Pacientes autorizados"
                  : "Meus Pacientes"
              }
              description={
                authRole === "doctor" || authRole === "admin"
                  ? "Selecione um paciente para abrir o painel autorizado."
                  : "Selecione um paciente para acompanhar os dados liberados para sua conta."
              }
              listTitle="Lista de pacientes"
              isLoading={patientsLoading}
              emptyMessage="Nenhum paciente autorizado no momento."
            />

            {hasSelectedPatient &&
              selectedPatientPermissionCount === 0 && (
                <div
                  className="card-dark mt-4"
                  role="status"
                >
                  <div className="section-header mb-2">
                    Sem permissões liberadas
                  </div>

                  <div
                    style={{
                      fontSize: 14,
                      color: "var(--text-secondary)",
                    }}
                  >
                    Este paciente ainda não liberou visualização de informações
                    para sua conta.
                  </div>
                </div>
              )}
          </>
        );

      case "dashboard":
        if (isNonClinicalViewer) {
          return (
            <AuthorizedPatientOverviewPage
              patient={patient}
              permissions={selectedPatientPermissions}
              authRole={authRole}
              onNavigate={navigateSafe}
            />
          );
        }

        return (
          <Dashboard
            patient={patient}
            setPage={navigateSafe}
            authRole={authRole}
          />
        );

      case "cardio":
        return <CardioPage />;

      case "neural":
        return <NeuralPage />;

      case "risco":
        return <RiscoPage />;

      case "historico":
        return <HistoricoPage />;

      case "dispositivos":
        return <DispositivosPage />;

      case "paciente":
        return <PacientePage patient={patient} />;

      case "diario":
        return <DigitalDiaryPage patient={patient} />;

      // ------------------------------------------------------
      // CHAT
      // ------------------------------------------------------

      case "contatos":
        if (authRole === "patient") {
          return (
            <PacienteChatPage
              patient={patient}
              setPage={navigateSafe}
              onLogout={handleLogout}
              chat={activeHumanChat}
              onSendMessage={(text) =>
                handleSendHumanMessage(text, "patient")
              }
              currentUserName={currentUser?.name}
              directMode
            />
          );
        }

        if (isClinicalRole(authRole)) {
          return (
            <AdminChatPage
              patient={patient}
              patients={patients}
              selectedPatientId={selectedPatientId}
              onSelectPatient={handleSelectPatientForChat}
              setPage={navigateSafe}
              onLogout={handleLogout}
              chat={activeHumanChat}
              threads={humanChatThreads}
              unreadByPatient={humanChatUnread}
              onDeletePatientChat={handleDeletePatientChat}
              onSendMessage={(text) =>
                handleSendHumanMessage(text, authRole)
              }
              currentUserName={currentUser?.name}
              directMode
            />
          );
        }

        return hasSelectedPatient ? (
          <PacienteChatPage
            patient={patient}
            setPage={navigateSafe}
            onLogout={handleLogout}
            chat={activeHumanChat}
            onSendMessage={(text) =>
              handleSendHumanMessage(text, authRole)
            }
            currentUserName={currentUser?.name}
            directMode
          />
        ) : (
          <ChatAccessPage
            patient={patient}
            setPage={navigateSafe}
            authRole={authRole}
            unreadCount={activeHumanChatUnread}
          />
        );

      case "chatPaciente":
        if (
          authRole !== "patient" &&
          authRole !== "caregiver" &&
          authRole !== "family"
        ) {
          return (
            <ChatAccessPage
              patient={patient}
              setPage={navigateSafe}
              authRole={authRole}
              unreadCount={activeHumanChatUnread}
              accessError="Esta área está disponível para paciente, cuidador e familiar."
            />
          );
        }

        return (
          <PacienteChatPage
            patient={patient}
            setPage={navigateSafe}
            onLogout={handleLogout}
            chat={activeHumanChat}
            onSendMessage={(text) =>
              handleSendHumanMessage(text, "patient")
            }
            currentUserName={currentUser?.name}
          />
        );

      case "chatAdmin":
        if (!isClinicalRole(authRole)) {
          return (
            <ChatAccessPage
              patient={patient}
              setPage={navigateSafe}
              authRole={authRole}
              unreadCount={activeHumanChatUnread}
              accessError="Apenas a equipe clínica pode acessar esta área."
            />
          );
        }

        return (
          <AdminChatPage
            patient={patient}
            patients={patients}
            selectedPatientId={selectedPatientId}
            onSelectPatient={handleSelectPatientForChat}
            setPage={navigateSafe}
            onLogout={handleLogout}
            chat={activeHumanChat}
            threads={humanChatThreads}
            unreadByPatient={humanChatUnread}
            onDeletePatientChat={handleDeletePatientChat}
            onSendMessage={(text) =>
              handleSendHumanMessage(text, authRole)
            }
            currentUserName={currentUser?.name}
          />
        );

      case "suporte":
        return <IAsuportePage />;

      case "configuracoes":
        return (
          <Configuracoes
            currentUser={currentUser}
            themeMode={themeMode}
            resolvedTheme={resolvedTheme}
            onChangeTheme={setThemeMode}
          />
        );

      default:
        return (
          <Dashboard
            patient={patient}
            setPage={navigateSafe}
            authRole={authRole}
          />
        );
    }
  };

  // ==========================================================
  // VERIFICAÇÃO DA SESSÃO
  // ==========================================================
    // SINCRONIZAÇÃO DA NAVEGAÇÃO COM A URL

  useEffect(() => {
    const handlePopState = () => {
      setPage(getInitialPageFromPath());
    };

    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  useEffect(() => {
    const targetPath =
      page === "dashboard" ? "/dashboard" : `/${page}`;

    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, "", targetPath);
    }
  }, [page]);
  if (!authReady) {
    return null;
  }

  // ==========================================================
  // TELA DE LOGIN
  // ==========================================================

  if (!currentUser) {
    return (
      <AuthPage
        onLogin={handleSiteLogin}
        onRegister={handleSiteRegister}
        onResendConfirmation={handleResendConfirmation}
      />
    );
  }

  // ==========================================================
  // FORMULÁRIO OBRIGATÓRIO DO PRIMEIRO ACESSO
  // ==========================================================

  if (
    authRole === "patient" &&
    showPatientSetup
  ) {
    return (
      <PatientProfileSetup
        patient={patientRecord}
        onSave={handleSavePatientProfile}
      />
    );
  }

  // ==========================================================
  // INTERFACE PRINCIPAL
  // ==========================================================

  const roleLabel =
    authRole === "doctor"
      ? "Médico"
      : authRole === "caregiver"
        ? "Cuidador"
        : authRole === "family"
          ? "Familiar"
      : authRole === "admin"
        ? "Administrador"
        : "Paciente";

  return (
    <>
      <Sidebar
        currentPage={effectivePage}
        setPage={navigateSafe}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        authRole={authRole}
      />

      <main
        className="main-content"
        aria-label="Conteúdo principal do sistema"
      >
        {/* TOPBAR */}

        <div className="topbar">
          <div className="d-flex align-items-center gap-3">
            <button
              type="button"
              className="sidebar-toggle"
              aria-label="Abrir menu lateral"
              onClick={() => setSidebarOpen(true)}
            >
              <i
                className="bi bi-list"
                aria-hidden="true"
              />
              Menu
            </button>

            <div>
              <div className="page-title">
                {title}
              </div>

              <div className="page-subtitle">
                {subtitle}
              </div>
            </div>
          </div>

          <div className="d-flex align-items-center gap-3 flex-wrap">
            <div
              className="tag tag-purple"
              style={{ fontSize: 10 }}
            >
              {roleLabel}: {currentUser?.name}
            </div>

            <button
              type="button"
              className="btn-neuro"
              aria-label="Sair da conta"
              onClick={handleLogout}
            >
              Sair
            </button>

            {/* RELÓGIO */}

            <div
              aria-label="Hora atual"
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: 14,
                color: "var(--accent-cyan)",
                letterSpacing: 2,
              }}
            >
              {clock.toLocaleTimeString("pt-BR")}
            </div>

            {/* STATUS DA API */}

            <div
              aria-live="polite"
              style={{
                background: "var(--bg-card)",
                border: "1px solid #ff910033",
                borderRadius: 8,
                padding: "6px 12px",
                fontSize: 11,
                fontFamily: "var(--font-mono)",
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <span
                style={{ color: "var(--accent-orange)" }}
                aria-hidden="true"
              >
                ●
              </span>

              <span style={{ color: "var(--text-muted)" }}>
                MODO SIMULAÇÃO
              </span>
            </div>
          </div>
        </div>

        {/* CONTEÚDO */}

        {renderPage()}
      </main>

      {/* ATALHO FLUTUANTE DO CHAT */}

      <button
        type="button"
        className={`chat-human-fab ${
          ["contatos", "chatPaciente", "chatAdmin"].includes(
            effectivePage
          )
            ? "active"
            : ""
        }`}
        onClick={() => navigateSafe("contatos")}
        aria-label="Abrir chat humano"
        title="Chat Humano"
      >
        <i
          className="bi bi-chat-dots-fill"
          aria-hidden="true"
        />

        {activeHumanChatUnread > 0 && (
          <span className="chat-human-fab-badge">
            {activeHumanChatUnread > 99
              ? "99+"
              : activeHumanChatUnread}
          </span>
        )}
      </button>
    </>
  );
}

function getInitialPageFromPath() {
  if (typeof window === "undefined") return "dashboard";

  const pathname = window.location.pathname.replace(/\/$/, "") || "/dashboard";
  const page = pathname.slice(1);

  return [
    "clientes", "dashboard", "cardio", "neural", "risco",
    "historico", "dispositivos", "paciente", "diario", "contatos",
    "chatPaciente", "chatAdmin", "suporte", "configuracoes",
  ].includes(page)
    ? page
    : "dashboard";
}

