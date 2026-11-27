
import { supabase } from "./lib/supabase";

// ============================================================
// NEUROVEST — API E PERSISTÊNCIA
// Autenticação: SUPABASE
// Demais funcionalidades: SIMULAÇÃO TEMPORÁRIA
// ============================================================

const BASE_URL = "https://localhost:7001/api";

// ============================================================
// CHAVES DE ARMAZENAMENTO
// ============================================================

const STORAGE_KEYS = {
  DIARY: "neurovest_diary_v1",
  DIETARY: "neurovest_dietary_v1",
  EXPORT_LOGS: "neurovest_export_logs_v1",
};

// ============================================================
// DADOS SIMULADOS DE PACIENTE
// ============================================================

export const fakePatient = {
  id: "P-00142",
  nome: "João Carlos Medeiros",
  idade: 58,
  sexo: "Masculino",
  peso: 84,
  altura: 175,
  condicoes: [
    "Hipertensão",
    "Histórico familiar de AVC",
  ],
  medico: "Dra. Ana Paula Ferreira",
  ultimaSessao: "2025-03-18T14:30:00",
};

// ============================================================
// DADOS BIOMÉTRICOS SIMULADOS
// ============================================================

export const fakeVitals = {
  freqCardiaca: 78,
  pressaoSistolica: 138,
  pressaoDiastolica: 88,
  spo2: 97,
  tempCorporal: 36.8,
  freqRespiratoria: 16,
  ecgAmplitude: 1.2,

  eegDelta: 22,
  eegTheta: 18,
  eegAlpha: 35,
  eegBeta: 25,
  eegGamma: 8,
  fluxoCerebral: 62,
  oxigenacaoCerebral: 68,

  indiceRiscoVascular: 41,
  indiceRiscoCerebral: 38,
  indiceRiscoGeral: 39,

  ultimaAtualizacao: new Date().toISOString(),
};

// ============================================================
// ALERTAS SIMULADOS
// ============================================================

export const fakeAlerts = [
  {
    id: 1,
    tipo: "warning",
    mensagem: "Pressão arterial sistólica elevada (138 mmHg)",
    sensor: "Colete — Pressão",
    hora: "14:31",
  },
  {
    id: 2,
    tipo: "info",
    mensagem: "Oxigenação cerebral dentro da faixa normal",
    sensor: "Faixa — fNIRS",
    hora: "14:28",
  },
  {
    id: 3,
    tipo: "warning",
    mensagem: "Variabilidade da FC ligeiramente reduzida",
    sensor: "Colete — ECG",
    hora: "14:25",
  },
];

// ============================================================
// HISTÓRICO SIMULADO
// ============================================================

export const fakeHistorico = [
  {
    data: "18/03 14:31",
    fc: 78,
    paSis: 138,
    paDias: 88,
    spo2: 97,
    riscoGeral: 39,
    status: "warning",
  },
  {
    data: "18/03 14:00",
    fc: 75,
    paSis: 132,
    paDias: 85,
    spo2: 98,
    riscoGeral: 35,
    status: "normal",
  },
  {
    data: "18/03 13:30",
    fc: 80,
    paSis: 140,
    paDias: 90,
    spo2: 97,
    riscoGeral: 43,
    status: "warning",
  },
  {
    data: "18/03 13:00",
    fc: 72,
    paSis: 128,
    paDias: 82,
    spo2: 99,
    riscoGeral: 30,
    status: "normal",
  },
  {
    data: "18/03 12:30",
    fc: 77,
    paSis: 130,
    paDias: 84,
    spo2: 98,
    riscoGeral: 32,
    status: "normal",
  },
  {
    data: "18/03 12:00",
    fc: 82,
    paSis: 145,
    paDias: 92,
    spo2: 96,
    riscoGeral: 52,
    status: "danger",
  },
];

// ============================================================
// GRÁFICOS SIMULADOS
// ============================================================

export const fakeChartFC = Array.from(
  { length: 30 },
  (_, i) => ({
    t: i,
    valor:
      70 +
      Math.round(
        Math.sin(i * 0.5) * 8 +
        Math.random() * 6
      ),
  })
);

export const fakeChartPA = Array.from(
  { length: 20 },
  (_, i) => ({
    t: i * 3,
    sistolica:
      130 +
      Math.round(
        Math.sin(i * 0.4) * 10 +
        Math.random() * 5
      ),
    diastolica:
      82 +
      Math.round(
        Math.cos(i * 0.4) * 6 +
        Math.random() * 4
      ),
  })
);

export const fakeChartEEG = Array.from(
  { length: 30 },
  (_, i) => ({
    t: i,
    delta: 18 + Math.round(Math.random() * 8),
    alpha: 30 + Math.round(Math.random() * 10),
    beta: 20 + Math.round(Math.random() * 8),
  })
);

// ============================================================
// DISPOSITIVOS SIMULADOS
// ============================================================

export const fakeDevices = [
  {
    id: "D-01",
    nome: "Colete Biomédico",
    tipo: "Vascular",
    status: "ativo",
    bateria: 82,
    sinal: 95,
    sensores: ["ECG", "SpO₂", "PA", "Temp", "Resp"],
  },
  {
    id: "D-02",
    nome: "Faixa Cerebral",
    tipo: "Neural",
    status: "ativo",
    bateria: 71,
    sinal: 88,
    sensores: ["EEG", "fNIRS", "IMU"],
  },
];

// ============================================================
// PROFISSIONAIS SIMULADOS
// ============================================================

export const fakeProfessionals = [
  {
    id: "PR-01",
    nome: "Dra. Camila Rocha",
    especialidade: "Psicóloga",
    modalidade: "Domiciliar e Fixo",
    regiao: "Centro / Próximo",
    contato: "(14) 99999-0001",
  },
  {
    id: "PR-02",
    nome: "Dr. Rafael Mendes",
    especialidade: "Fisioterapeuta",
    modalidade: "Domiciliar",
    regiao: "Jardins / Próximo",
    contato: "(14) 99999-0002",
  },
  {
    id: "PR-03",
    nome: "Dra. Beatriz Silva",
    especialidade: "Nutricionista",
    modalidade: "Fixo",
    regiao: "Clínica Central",
    contato: "(14) 99999-0003",
  },
];

// ============================================================
// FUNÇÕES INTERNAS DE ARMAZENAMENTO
// ============================================================

function readStorage(key, fallback) {
  if (typeof window === "undefined") {
    return fallback;
  }

  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error("Erro ao salvar dados:", error);
  }
}

// ============================================================
// AUTENTICAÇÃO — SUPABASE
// ============================================================

// Compatibilidade temporária com o App.jsx antigo.
// A sessão real agora é gerenciada pelo Supabase.

export function getStoredUsers() {
  return [];
}

export function getSessionUser() {
  return null;
}

export function setSessionUser() {
  // Não salva sessões manualmente.
  // O Supabase gerencia a persistência da autenticação.
}

// ============================================================
// BUSCAR PERFIL DO USUÁRIO AUTENTICADO
// ============================================================

export async function getAuthenticatedProfile(authUser) {
  if (!authUser) {
    return null;
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", authUser.id)
    .single();

  if (error) {
    console.error("Erro ao buscar perfil:", error);

    throw new Error(
      "Não foi possível carregar seu perfil."
    );
  }

  return {
    id: authUser.id,
    name:
      profile.name ||
      profile.full_name ||
      authUser.user_metadata?.name ||
      authUser.email?.split("@")[0] ||
      "Usuário",
    email: authUser.email,
    role: profile.role || "patient",
  };
}

// ============================================================
// LOGIN
// ============================================================

export async function authLogin({ email, password } = {}) {
  const cleanEmail = String(email || "")
    .trim()
    .toLowerCase();

  const cleanPassword = String(password || "");

  if (!cleanEmail || !cleanPassword) {
    return {
      ok: false,
      message: "Preencha e-mail e senha.",
    };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password: cleanPassword,
  });

  if (error) {
    console.error("Erro no login:", error);

    return {
      ok: false,
      message: "E-mail ou senha inválidos.",
    };
  }

  try {
    const user = await getAuthenticatedProfile(data.user);

    return {
      ok: true,
      user,
      message: `Bem-vindo(a), ${user.name}!`,
    };
  } catch (error) {
    await supabase.auth.signOut();

    return {
      ok: false,
      message: error.message,
    };
  }
}

// ============================================================
// CADASTRO — SOMENTE PACIENTES
// ============================================================

export async function authRegister(payload = {}) {
  const name = String(payload.name || "").trim();

  const email = String(payload.email || "")
    .trim()
    .toLowerCase();

  const password = String(payload.password || "");

  if (!name || !email || !password) {
    return {
      ok: false,
      message: "Preencha nome, e-mail e senha.",
    };
  }

  if (password.length < 6) {
    return {
      ok: false,
      message: "A senha deve ter pelo menos 6 caracteres.",
    };
  }

  if (payload.role && payload.role !== "patient") {
    return {
      ok: false,
      message:
        "O cadastro público está disponível apenas para pacientes.",
    };
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        name,
      },
    },
  });

  if (error) {
    console.error("Erro no cadastro:", error);

    return {
      ok: false,
      message: error.message,
    };
  }

  if (!data.session) {
    return {
      ok: true,
      requiresConfirmation: true,
      message:
        "Cadastro realizado! Verifique seu e-mail para confirmar sua conta antes de entrar.",
    };
  }

  try {
    const user = await getAuthenticatedProfile(data.user);

    return {
      ok: true,
      user,
      message: "Cadastro realizado com sucesso!",
    };
  } catch (error) {
    return {
      ok: false,
      message: error.message,
    };
  }
}

// ============================================================
// LOGOUT
// ============================================================

export async function authLogout() {
  const { error } = await supabase.auth.signOut();

  if (error) {
    console.error("Erro ao sair:", error);

    throw new Error(
      "Não foi possível encerrar a sessão."
    );
  }

  return {
    ok: true,
  };
}

// ============================================================
// DIÁRIO DIGITAL
// ============================================================

export function getDiaryEntries() {
  return readStorage(STORAGE_KEYS.DIARY, {});
}

export function saveDiaryEntry(dateKey, entry) {
  const current = getDiaryEntries();

  const updated = {
    ...current,
    [dateKey]: {
      ...(current[dateKey] || {}),
      ...entry,
      updatedAt: new Date().toISOString(),
    },
  };

  writeStorage(STORAGE_KEYS.DIARY, updated);

  return updated[dateKey];
}

// ============================================================
// CARDÁPIO E RESTRIÇÕES
// ============================================================

export function getDietaryState() {
  return readStorage(STORAGE_KEYS.DIETARY, {
    restrictions: [
      "Baixo sódio",
      "Sem excesso de gordura saturada",
    ],
    questionnaire: {
      preferences:
        "Frutas, vegetais, peixes grelhados e aveia",
      clinicalNotes:
        "Controle de pressão arterial e prevenção vascular",
    },
    menu: [],
  });
}

export function saveDietaryState(dietaryData) {
  writeStorage(STORAGE_KEYS.DIETARY, dietaryData);

  return dietaryData;
}

// ============================================================
// AUDITORIA DE EXPORTAÇÕES
// ============================================================

export function registerExportLog(user, format = "CSV") {
  const logs = readStorage(
    STORAGE_KEYS.EXPORT_LOGS,
    []
  );

  const entry = {
    id: `EXP-${Date.now()}`,
    user: user?.name || "Usuário",
    userId: user?.id || null,
    role: user?.role || "desconhecido",
    format,
    timestamp: new Date().toISOString(),
  };

  writeStorage(
    STORAGE_KEYS.EXPORT_LOGS,
    [entry, ...logs]
  );

  return entry;
}

export function getExportLogs() {
  return readStorage(STORAGE_KEYS.EXPORT_LOGS, []);
}

// ============================================================
// FUNÇÕES DE CONSULTA
// MODO SIMULAÇÃO — NÃO SÃO DADOS BIOMÉTRICOS REAIS.
// ============================================================

export async function getPatient() {
  return Promise.resolve(fakePatient);
}

export async function getVitals() {
  return Promise.resolve({
    ...fakeVitals,
    ultimaAtualizacao: new Date().toISOString(),
  });
}

export async function getAlerts() {
  return Promise.resolve(fakeAlerts);
}

export async function getHistorico() {
  return Promise.resolve(fakeHistorico);
}

export async function getDevices() {
  return Promise.resolve(fakeDevices);
}

export async function getProfessionals() {
  return Promise.resolve(fakeProfessionals);
}

// ============================================================
// COMANDOS DE DISPOSITIVOS
// ============================================================

export async function postComando(deviceId, comando) {
  console.log(
    `[SIMULAÇÃO] Comando para ${deviceId}:`,
    comando
  );

  return Promise.resolve({
    ok: true,
    simulated: true,
    message:
      "Comando simulado. Nenhum dispositivo real foi acionado.",
  });
}

// ============================================================
// CONFIGURAÇÃO DA API FUTURA
// ============================================================

export { BASE_URL };
