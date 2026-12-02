import React from "react";

const Sidebar = ({
  currentPage,
  setPage,
  isOpen,
  onClose,
  authRole,
}) => {
  const isClinical =
    authRole === "doctor" || authRole === "admin";

  const isViewerRole = [
    "doctor",
    "caregiver",
    "family",
    "admin",
  ].includes(authRole);

  const isFamilyRole = authRole === "family";

  const monitoringItems = [
    {
      id: "dashboard",
      icon: "bi-grid-1x2-fill",
      label: "Dashboard",
      roles: [
        "patient",
        "doctor",
        "caregiver",
        "family",
        "admin",
      ],
    },
    {
      id: "cardio",
      icon: "bi-heart-pulse-fill",
      label: "Monit. Cardíaco",
      roles: ["patient", "doctor", "caregiver", "admin"],
    },
    {
      id: "neural",
      icon: "bi-activity",
      label: "Monit. Neural",
      roles: ["patient", "doctor", "caregiver", "admin"],
    },
    {
      id: "risco",
      icon: "bi-shield-exclamation",
      label: "Risco Vascular",
      roles: ["patient", "doctor", "admin"],
    },
  ];

  const systemItems = [
    {
      id: "historico",
      icon: "bi-clock-history",
      label: "Histórico",
      roles: [
        "patient",
        "doctor",
        "caregiver",
        "family",
        "admin",
      ],
    },
    {
      id: "dispositivos",
      icon: "bi-cpu",
      label: "Dispositivos",
      roles: [
        "patient",
        "doctor",
        "caregiver",
        "family",
        "admin",
      ],
    },
    {
      id: "paciente",
      icon: "bi-person-lines-fill",
      label: "Paciente",
      roles: [
        "patient",
        "doctor",
        "caregiver",
        "family",
        "admin",
      ],
    },
    {
      id: "diario",
      icon: "bi-journal-text",
      label: "Diário Digital",
      roles: [
        "patient",
        "doctor",
        "caregiver",
        "family",
        "admin",
      ],
    },
    {
      id: "configuracoes",
      icon: "bi-gear-fill",
      label: "Configurações",
      roles: [
        "patient",
        "doctor",
        "caregiver",
        "family",
        "admin",
      ],
    },
  ];

  const communicationItems = [
    {
      id: "suporte",
      icon: "bi-chat-dots-fill",
      label: "IA de Suporte",
      roles: [
        "patient",
        "doctor",
        "caregiver",
        "family",
        "admin",
      ],
    },
    {
      id: isClinical ? "chatAdmin" : "chatPaciente",
      icon: "bi-telephone",
      label: isClinical
        ? "Chat com pacientes"
        : "Chat com equipe",
      roles: [
        "patient",
        "doctor",
        "caregiver",
        "family",
        "admin",
      ],
    },
  ];

  const handleNavigation = (page) => {
    setPage(page);
    if (onClose) onClose();
  };

  const roleAllowsItem = (item) => {
    if (!item.roles) return true;
    return item.roles.includes(authRole);
  };

  const renderItems = (items) =>
    items.map((item) => (
      <button
        key={item.id}
        type="button"
        className={`nav-item ${
          currentPage === item.id ? "active" : ""
        }`}
        onClick={() => handleNavigation(item.id)}
      >
        <i
          className={`bi ${item.icon}`}
          aria-hidden="true"
        />
        <span>{item.label}</span>
      </button>
    ));

  return (
    <>
      <div
        className={`sidebar-overlay ${
          isOpen ? "open" : ""
        }`}
        onClick={onClose}
      />

      <aside
        className={`sidebar ${isOpen ? "open" : ""}`}
        aria-label="Menu principal"
      >
        {/* LOGO */}

        <div className="sidebar-logo">
          <div className="logo-icon">
            <i className="bi bi-brain" aria-hidden="true">
            </i>
          </div>

          <div className="logo-title">
            NeuroVest
          </div>

          <div className="logo-sub">
            SISTEMA BIOMÉDICO V1.0
          </div>
        </div>

        {/* NAVEGAÇÃO */}

        <nav className="sidebar-navigation">
          {isViewerRole && (
            <>
              <div className="nav-section-label">
                {isFamilyRole ? "Familiar" : "Acompanhamento"}
              </div>

              {renderItems([
                {
                  id: "clientes",
                  icon: "bi-people-fill",
                  label: isFamilyRole
                    ? "Pacientes autorizados"
                    : "Meus Pacientes",
                },
              ])}
            </>
          )}

          <div className="nav-section-label">
            Monitoramento
          </div>

          {renderItems(
            monitoringItems.filter(roleAllowsItem)
          )}

          <div className="nav-section-label">
            Sistema
          </div>

          {renderItems(systemItems.filter(roleAllowsItem))}

          <div className="nav-section-label">
            Comunicação e suporte
          </div>

          <div className="support-nav-item">
            {renderItems(
              communicationItems.filter(roleAllowsItem)
            )}
          </div>
        </nav>

        {/* RODAPÉ */}

        <div className="sidebar-footer">
          <div
            style={{
              fontSize: 11,
              color: "var(--text-muted)",
              marginTop: 12,
              fontFamily: "var(--font-mono)",
            }}
          >
            <span className="status-dot" />
            Dispositivos conectados
          </div>

          <div
            style={{
              fontSize: 10,
              color: "var(--text-muted)",
              marginTop: 8,
              fontFamily: "var(--font-mono)",
            }}
          >
            API: <span style={{ color: "var(--accent-purple)" }}>
              SIMULAÇÃO
            </span>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
