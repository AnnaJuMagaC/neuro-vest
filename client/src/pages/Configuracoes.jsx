
import React, { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";

const PROFILE_KEY = "neurovest-profile-settings";
const ACCESSIBILITY_KEY = "neurovest-accessibility";
const LANGUAGE_KEY = "neurovest-language";

const PERMISSIONS = [
["patient_info", "Informações do paciente"],
["diary", "Diário"],
["measurements", "Medições"],
["alerts", "Alertas"],
["devices", "Dispositivos"],
["monitoring", "Monitoramento"],
["risk_assessments", "Avaliações de risco"],
["chat", "Chat"],
];

const EMPTY_PERMISSIONS = {
chat: false,
diary: false,
alerts: false,
devices: false,
monitoring: false,
measurements: false,
patient_info: false,
risk_assessments: false,
};

const readJson = (key, fallback) => {
try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
} catch {
    return fallback;
}
};

export default function Configuracoes({
currentUser,
themeMode,
resolvedTheme,
onChangeTheme,
}) {
const [activeTab, setActiveTab] = useState("perfil");
const [feedback, setFeedback] = useState("");
const [saving, setSaving] = useState(false);

const [profile, setProfile] = useState(() =>
    readJson(PROFILE_KEY, {
    name: currentUser?.name || "",
    email: currentUser?.email || "",
    phone: "",
    photo: "",
    })
);

const [accesses, setAccesses] = useState([]);
const [accessLoading, setAccessLoading] = useState(false);
const [accessSaving, setAccessSaving] = useState(false);
const [accessError, setAccessError] = useState("");
const [isPatient, setIsPatient] = useState(null);

const [accessForm, setAccessForm] = useState({
    email: "",
    role: "family",
});

const [accessibility, setAccessibility] = useState(() =>
    readJson(ACCESSIBILITY_KEY, {
    fontSize: "normal",
    highContrast: false,
    })
);

const [language, setLanguage] = useState(
    () => localStorage.getItem(LANGUAGE_KEY) || "pt-BR"
);

const fileInputRef = useRef(null);

useEffect(() => {
    document.documentElement.dataset.fontSize = accessibility.fontSize;
    document.documentElement.classList.toggle(
    "high-contrast",
    accessibility.highContrast
    );

    localStorage.setItem(
    ACCESSIBILITY_KEY,
    JSON.stringify(accessibility)
    );
}, [accessibility]);

useEffect(() => {
    localStorage.setItem(LANGUAGE_KEY, language);
}, [language]);

  // Confirma se o usuário possui um cadastro de paciente.
const checkPatient = async () => {
    if (!currentUser?.id) {
    setIsPatient(false);
    return false;
    }

    const { data, error } = await supabase
    .from("patients")
    .select("id")
    .eq("user_id", currentUser.id)
    .maybeSingle();

    if (error) throw error;

    const result = Boolean(data?.id);
    setIsPatient(result);

    return result;
};

  // Todas as operações de gerenciamento de acessos passam
  // pela função SQL segura manage_patient_access.
const manageAccess = async (action, values = {}) => {
    const { data, error } = await supabase.rpc(
    "manage_patient_access",
    {
        p_action: action,
        p_email: values.email ?? null,
        p_access_id: values.accessId ?? null,
        p_access_type: values.accessType ?? null,
        p_permissions: values.permissions ?? null,
    }
    );

    if (error) throw error;

    return data;
};

const handleProfileChange = (event) => {
    const { name, value } = event.target;

    setProfile((previous) => ({
    ...previous,
    [name]: value,
    }));
};

const handlePhoto = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
    setFeedback("Selecione um arquivo de imagem válido.");
    return;
    }

    if (file.size > 3 * 1024 * 1024) {
    setFeedback("A imagem deve ter até 3 MB.");
    return;
    }

    const reader = new FileReader();

    reader.onload = () => {
    setProfile((previous) => ({
        ...previous,
        photo: String(reader.result),
    }));

    setFeedback("Foto pronta para salvar.");
    };

    reader.readAsDataURL(file);
};

const handleSaveProfile = async (event) => {
    event.preventDefault();
    setFeedback("");

    if (!profile.name.trim() || !profile.email.trim()) {
    setFeedback("Nome e e-mail são obrigatórios.");
    return;
    }

    setSaving(true);

    try {
    if (currentUser?.id) {
        const { error } = await supabase
        .from("profiles")
        // A tabela profiles possui somente a coluna name para este cadastro.
        // Telefone e foto permanecem salvos localmente neste momento.
        .update({
            name: profile.name.trim(),
        })
        .eq("id", currentUser.id);

        if (error) throw error;
    }

    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));

    setFeedback("Alterações salvas com sucesso.");
    } catch (error) {
    setFeedback(
        error?.message || "Não foi possível salvar as alterações."
    );
    } finally {
    setSaving(false);
    }
};

  // Carrega os vínculos diretamente do banco.
const loadAccesses = async () => {
    if (!currentUser?.id) return;

    setAccessLoading(true);
    setAccessError("");

    try {
    const patient = await checkPatient();

    if (!patient) {
        setAccesses([]);
        return;
    }

    const data = await manageAccess("list");

    const links = Array.isArray(data)
        ? data
        : data?.accesses || [];

    setAccesses(
        links.map((access) => ({
        id: access.id,
        professionalId: access.professional_id,
        name: access.name || "Usuário",
        email: access.email || "",
        role: access.access_type,
        permissions: {
            ...EMPTY_PERMISSIONS,
            ...(access.permissions || {}),
        },
        isActive: access.is_active,
        revocationStatus: access.revocation_status || null,
        revokedAt: access.revoked_at || null,
        }))
    );
    } catch (error) {
    setAccessError(
        error?.message || "Não foi possível carregar os acessos."
    );
    } finally {
    setAccessLoading(false);
    }
};

  // Adiciona somente contas já existentes no NeuroVest.
const addAccess = async (event) => {
    event.preventDefault();
    setAccessError("");

    const email = accessForm.email.trim().toLowerCase();

    if (!email) {
    setAccessError("Informe o e-mail.");
    return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    setAccessError("Informe um e-mail válido.");
    return;
    }

    if (
    email ===
    String(currentUser?.email || "").trim().toLowerCase()
    ) {
    setAccessError(
        "Você não pode conceder acesso à própria conta."
    );
    return;
    }

    setAccessSaving(true);

    try {
    const patient = await checkPatient();

    if (!patient) {
        throw new Error(
        "Somente pacientes podem conceder acessos."
        );
    }

    await manageAccess("grant", {
        email,
        accessType: accessForm.role,
        permissions: EMPTY_PERMISSIONS,
    });

    setAccessForm({
        email: "",
        role: "family",
    });

    await loadAccesses();
    } catch (error) {
    setAccessError(
        error?.message || "Não foi possível adicionar o acesso."
    );
    } finally {
    setAccessSaving(false);
    }
};

  // Altera o tipo de vínculo.
const updateAccessRole = async (id, role) => {
    setAccessError("");
    setAccessSaving(true);

    try {
    await manageAccess("update_type", {
        accessId: id,
        accessType: role,
    });

    await loadAccesses();
    } catch (error) {
    setAccessError(
        error?.message || "Não foi possível alterar o tipo de acesso."
    );
    } finally {
    setAccessSaving(false);
    }
};

  // Atualiza as permissões individuais.
const updatePermissions = async (id, permissions) => {
    setAccessError("");
    setAccessSaving(true);

    try {
    await manageAccess("update_permissions", {
        accessId: id,
        permissions,
    });

    await loadAccesses();
    } catch (error) {
    setAccessError(
        error?.message || "Não foi possível atualizar as permissões."
    );
    } finally {
    setAccessSaving(false);
    }
};

  // Médicos utilizam o fluxo de solicitação já existente.
  // Cuidadores e familiares têm o vínculo desativado diretamente.
const revokeAccess = async (id) => {
    setAccessError("");
    setAccessSaving(true);

    try {
    const access = accesses.find((item) => item.id === id);

    if (!access) {
        throw new Error("Acesso não encontrado.");
    }

    if (access.role === "doctor") {
        const { error } = await supabase.rpc(
        "request_medical_access_revocation",
        {
            p_patient_access_id: id,
            p_reason: null,
        }
        );

        if (error) throw error;
    } else {
        await manageAccess("revoke", {
        accessId: id,
        });
    }

    await loadAccesses();
    } catch (error) {
    setAccessError(
        error?.message || "Não foi possível revogar o acesso."
    );
    } finally {
    setAccessSaving(false);
    }
};

useEffect(() => {
    if (activeTab === "permissoes" && currentUser?.id) {
    loadAccesses();
    }
}, [activeTab, currentUser?.id]);

const tabs = [
    {
    id: "perfil",
    icon: "bi-person-circle",
    label: "Perfil",
    },
    {
    id: "permissoes",
    icon: "bi-shield-lock",
    label: "Permissões",
    },
    {
    id: "acessibilidade",
    icon: "bi-universal-access",
    label: "Acessibilidade",
    },
];

return (
    <div className="settings-page">
    <div className="settings-layout card-dark">
        <aside
        className="settings-tabs"
        aria-label="Seções de configurações"
        >
        {tabs.map((tab) => (
            <button
            key={tab.id}
            type="button"
            className={`settings-tab ${
                activeTab === tab.id ? "active" : ""
            }`}
            onClick={() => setActiveTab(tab.id)}
            >
            <i
                className={`bi ${tab.icon}`}
                aria-hidden="true"
            />
            {tab.label}
            </button>
        ))}
        </aside>

        <section className="settings-content">
        {activeTab === "perfil" && (
            <form onSubmit={handleSaveProfile}>
            <div className="settings-section-header">
                <h2>Perfil do usuário</h2>
                <p>
                Atualize seus dados pessoais e foto de perfil.
                </p>
            </div>

            <div className="settings-profile-grid">
                <div className="profile-photo-block">
                <div className="profile-photo">
                    {profile.photo ? (
                    <img
                        src={profile.photo}
                        alt="Foto de perfil"
                    />
                    ) : (
                    <i
                        className="bi bi-person-fill"
                        aria-hidden="true"
                    />
                    )}
                </div>

                <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhoto}
                    hidden
                />

                <button
                    type="button"
                    className="btn-neuro"
                    onClick={() =>
                    fileInputRef.current?.click()
                    }
                >
                    Alterar foto
                </button>

                {profile.photo && (
                    <button
                    type="button"
                    className="settings-link-button"
                    onClick={() =>
                        setProfile((previous) => ({
                        ...previous,
                        photo: "",
                        }))
                    }
                    >
                    Remover imagem
                    </button>
                )}
                </div>

                <div className="settings-fields">
                <label>
                    <span>Nome completo</span>
                    <input
                    name="name"
                    value={profile.name}
                    onChange={handleProfileChange}
                    className="form-control"
                    />
                </label>

                <label>
                    <span>E-mail</span>
                    <input
                    name="email"
                    type="email"
                    value={profile.email}
                    readOnly
                    className="form-control"
                    title="O e-mail da conta é gerenciado pelo cadastro de autenticação."
                    />
                </label>

                <label>
                    <span>Telefone</span>
                    <input
                    name="phone"
                    value={profile.phone}
                    onChange={handleProfileChange}
                    className="form-control"
                    placeholder="(00) 00000-0000"
                    />
                </label>

                <div className="settings-actions">
                    <button
                    type="submit"
                    className="btn-neuro"
                    disabled={saving}
                    >
                    {saving
                        ? "Salvando..."
                        : "Salvar alterações"}
                    </button>

                    {feedback && (
                    <div
                        className="settings-feedback"
                        role="status"
                    >
                        {feedback}
                    </div>
                    )}
                </div>
                </div>
            </div>
            </form>
        )}

        {activeTab === "permissoes" && (
            <div>
            <div className="settings-section-header">
                <h2>Permissões de acesso</h2>
                <p>
                Gerencie pessoas autorizadas a visualizar ou
                cuidar da conta.
                </p>
            </div>

            {isPatient === false && (
                <div className="settings-feedback">
                O gerenciamento de acessos está disponível
                somente para contas de pacientes.
                </div>
            )}

            {isPatient && (
                <>
                <div className="access-list">
                    {accesses.map((access) => (
                    <div
                        className="access-row"
                        key={access.id}
                    >
                        <div className="access-avatar">
                        <i className="bi bi-person-fill" />
                        </div>

                        <div className="access-info">
                        <strong>{access.name}</strong>
                        <span>{access.email}</span>
                        </div>

                        <span className="tag tag-purple">
                        {access.revocationStatus === "pending"
                            ? "Revogação pendente"
                            : access.isActive
                            ? "Ativo"
                            : "Inativo"}
                        </span>

                        <select
                        className="form-control access-role"
                        value={access.role}
                        disabled={
                            !access.isActive ||
                            access.revocationStatus === "pending" ||
                            accessSaving
                        }
                        onChange={(event) =>
                            updateAccessRole(
                            access.id,
                            event.target.value
                            )
                        }
                        aria-label={`Tipo de acesso de ${access.name}`}
                        >
                        <option value="doctor">Médico</option>
                        <option value="caregiver">Cuidador</option>
                        <option value="family">Familiar</option>
                        </select>

                        <button
                        type="button"
                        className="settings-danger"
                        disabled={
                            !access.isActive ||
                            access.revocationStatus === "pending" ||
                            accessSaving
                        }
                        onClick={() => revokeAccess(access.id)}
                        >
                        {access.revocationStatus === "pending"
                            ? "Suspenso"
                            : "Revogar"}
                        </button>

                        {access.isActive &&
                        access.revocationStatus !== "pending" && (
                            <div className="access-permissions">
                            {PERMISSIONS.map(
                                ([permission, label]) => (
                                <label key={permission}>
                                    <input
                                    type="checkbox"
                                    checked={Boolean(
                                        access.permissions?.[
                                        permission
                                        ]
                                    )}
                                    disabled={accessSaving}
                                    onChange={(event) =>
                                        updatePermissions(
                                        access.id,
                                        {
                                            ...access.permissions,
                                            [permission]:
                                            event.target.checked,
                                        }
                                        )
                                    }
                                    />
                                    <span>{label}</span>
                                </label>
                                )
                            )}
                            </div>
                        )}
                    </div>
                    ))}
                </div>

                {accessLoading && (
                    <div
                    className="settings-feedback"
                    role="status"
                    >
                    Carregando acessos...
                    </div>
                )}

                {!accessLoading && !accesses.length && (
                    <div className="settings-feedback">
                    Nenhum acesso cadastrado.
                    </div>
                )}

                <form
                    className="access-form"
                    onSubmit={addAccess}
                >
                    <h3>Adicionar acesso</h3>

                    <div className="access-form-grid">
                    <input
                        className="form-control"
                        type="email"
                        placeholder="E-mail da conta cadastrada"
                        value={accessForm.email}
                        onChange={(event) =>
                        setAccessForm((previous) => ({
                            ...previous,
                            email: event.target.value,
                        }))
                        }
                        required
                    />

                    <select
                        className="form-control"
                        value={accessForm.role}
                        onChange={(event) =>
                        setAccessForm((previous) => ({
                            ...previous,
                            role: event.target.value,
                        }))
                        }
                    >
                        <option value="doctor">Médico</option>
                        <option value="caregiver">Cuidador</option>
                        <option value="family">Familiar</option>
                    </select>

                    <button
                        type="submit"
                        className="btn-neuro"
                        disabled={accessSaving}
                    >
                        {accessSaving
                        ? "Processando..."
                        : "Adicionar"}
                    </button>
                    </div>

                    {accessError && (
                    <div
                        className="settings-feedback error"
                        role="alert"
                    >
                        {accessError}
                    </div>
                    )}
                </form>
                </>
            )}

            {accessError && !isPatient && (
                <div
                className="settings-feedback error"
                role="alert"
                >
                {accessError}
                </div>
            )}
            </div>
        )}

        {activeTab === "acessibilidade" && (
            <div>
            <div className="settings-section-header">
                <h2>Acessibilidade e idioma</h2>
                <p>
                Personalize tema, leitura e idioma da interface.
                </p>
            </div>

            <div className="preference-card">
                <div>
                <h3>Tema</h3>
                <p>
                    Tema atual:{" "}
                    {resolvedTheme === "dark" ? "Escuro" : "Claro"}
                </p>
                </div>

                <div className="theme-toggle settings-theme-toggle">
                {[
                    ["auto", "bi-circle-half", "Automático"],
                    ["light", "bi-sun-fill", "Claro"],
                    ["dark", "bi-moon-stars-fill", "Escuro"],
                ].map(([mode, icon, label]) => (
                    <button
                    key={mode}
                    type="button"
                    className={`theme-btn ${
                        themeMode === mode ? "active" : ""
                    }`}
                    onClick={() => onChangeTheme(mode)}
                    >
                    <i className={`bi ${icon}`} /> {label}
                    </button>
                ))}
                </div>
            </div>

            <div className="preference-card">
                <div>
                <h3>Tamanho da fonte</h3>
                <p>
                    Aumente ou reduza o tamanho dos textos.
                </p>
                </div>

                <select
                className="form-control preference-select"
                value={accessibility.fontSize}
                onChange={(event) =>
                    setAccessibility((previous) => ({
                    ...previous,
                    fontSize: event.target.value,
                    }))
                }
                >
                <option value="small">Pequeno</option>
                <option value="normal">Normal</option>
                <option value="large">Grande</option>
                <option value="extra-large">Muito grande</option>
                </select>
            </div>

            <label className="preference-card preference-toggle">
                <div>
                <h3>Alto contraste</h3>
                <p>
                    Reforce as cores e bordas da interface.
                </p>
                </div>

                <input
                type="checkbox"
                checked={accessibility.highContrast}
                onChange={(event) =>
                    setAccessibility((previous) => ({
                    ...previous,
                    highContrast: event.target.checked,
                    }))
                }
                />
            </label>

            <div className="preference-card">
                <div>
                <h3>Idioma da interface</h3>
                <p>Selecione o idioma preferido.</p>
                </div>

                <select
                className="form-control preference-select"
                value={language}
                onChange={(event) =>
                    setLanguage(event.target.value)
                }
                >
                <option value="pt-BR">Português</option>
                <option value="en-US">English</option>
                <option value="es-ES">Español</option>
                </select>
            </div>
            </div>
        )}
        </section>
    </div>
    </div>
);
}
