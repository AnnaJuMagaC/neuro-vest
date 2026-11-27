import React from "react";

const Sidebar = ({
  currentPage,
  setPage,
  isOpen,
  onClose,
  authRole,
  hasSelectedPatient,
}) => {
  const isClinical =
    authRole === "doctor" || authRole === "admin";

  const monitoringItems = [
    {
      id: "dashboard",
      icon: "bi-grid-1x2-fill",
      label: "Dashboard",
    },
    {
      id: "cardio",
      icon: "bi-heart-pulse-fill",
      label: "Monit. Cardíaco",
    },
    {
      id: "neural",
      icon: "bi-activity",
      label: "Monit. Neural",
    },
    {
      id: "risco",
      icon: "bi-shield-exclamation",
      label: "Risco Vascular",
    },
  ];

  const systemItems = [
    {
      id: "historico",
      icon: "bi-clock-history",
      label: "Histórico",
    },
    {
      id: "dispositivos",
      icon: "bi-cpu",
      label: "Dispositivos",
    },
    {
      id: "paciente",
      icon: "bi-person-lines-fill",
      label: "Paciente",
    },
    {
      id: "configuracoes",
      icon: "bi-gear-fill",
      label: "Configurações",
    },
  ];

  const communicationItems = [
    {
      id: "suporte",
      icon: "bi-chat-dots-fill",
      label: "IA de Suporte",
    },
    {
      id: isClinical ? "chatAdmin" : "chatPaciente",
      icon: "bi-telephone",
      label: isClinical
        ? "Chat com pacientes"
        : "Chat com equipe",
    },
  ];

  const handleNavigation = (page) => {
    setPage(page);
    if (onClose) onClose();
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
          {isClinical && (
            <>
              <div className="nav-section-label">
                Médico
              </div>

              {renderItems([
                {
                  id: "clientes",
                  icon: "bi-people-fill",
                  label: "Meus Clientes",
                },
              ])}
            </>
          )}

          <div className="nav-section-label">
            Monitoramento
          </div>

          {renderItems(monitoringItems)}

          <div className="nav-section-label">
            Sistema
          </div>

          {renderItems(systemItems)}

          <div className="nav-section-label">
            Comunicação e suporte
          </div>

          <div className="support-nav-item">
            {renderItems(communicationItems)}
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
