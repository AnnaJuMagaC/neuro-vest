
import React, { useEffect, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
} from "recharts";
import {
  getVitals,
  getAlerts,
  fakeChartFC,
  fakeChartPA,
} from "../api";

function MetricCard({ label, value, unit, status, color, icon, trend }) {
  const statusColors = {
    normal: "badge-normal",
    warning: "badge-warning",
    danger: "badge-danger",
  };

  const statusLabels = {
    normal: "Normal",
    warning: "Atenção",
    danger: "Crítico",
  };

  const statusText = `${label}: ${value} ${unit}, status ${statusLabels[status] || "Normal"}${trend ? `, ${trend}` : ""}`;

  return (
    <div
      className={`metric-card ${color} h-100`}
      role="group"
      aria-label={statusText}
    >
      <div className="metric-label">
        <i className={`bi ${icon} me-1`} aria-hidden="true"></i>
        {label}
      </div>

      <div>
        <span className="metric-value">{value}</span>
        <span className="metric-unit">{unit}</span>
      </div>

      {trend && (
        <div
          style={{
            fontSize: 11,
            color: "var(--text-muted)",
            fontFamily: "var(--font-mono)",
            marginTop: 4,
          }}
        >
          {trend}
        </div>
      )}

      <div className={`metric-status ${statusColors[status]}`}>
        <i
          className={`bi ${
            status === "normal"
              ? "bi-check-circle"
              : status === "warning"
                ? "bi-exclamation-triangle"
                : "bi-x-circle"
          }`}
          aria-hidden="true"
        ></i>
        {statusLabels[status]}
      </div>
    </div>
  );
}

function RiskGauge({ label, value }) {
  const riskColor =
    value < 30
      ? "var(--accent-green)"
      : value < 55
        ? "var(--accent-orange)"
        : "var(--accent-red)";

  const levelLabel =
    value < 30 ? "BAIXO" : value < 55 ? "MODERADO" : "ALTO";

  return (
    <div
      className="text-center"
      role="group"
      aria-label={`${label}: ${value}% (${levelLabel})`}
    >
      <div className="metric-label mb-2">{label}</div>

      <div
        style={{
          fontSize: 36,
          fontFamily: "var(--font-mono)",
          fontWeight: 700,
          color: riskColor,
        }}
      >
        {value}
        <span style={{ fontSize: 16 }}>%</span>
      </div>

      <div className="risk-bar mt-2">
        <div
          className="risk-fill"
          style={{
            width: `${Math.min(100, Math.max(0, value))}%`,
            background: riskColor,
          }}
        />
      </div>

      <div
        style={{
          fontSize: 11,
          color: "var(--text-muted)",
          marginTop: 6,
          fontFamily: "var(--font-mono)",
        }}
      >
        {levelLabel}
      </div>
    </div>
  );
}

const CustomTooltip = ({ active, payload }) => {
  if (active && payload?.length) {
    return (
      <div
        style={{
          background: "var(--bg-panel)",
          border: "1px solid var(--border)",
          borderRadius: 8,
          padding: "8px 12px",
          fontSize: 12,
          fontFamily: "var(--font-mono)",
        }}
      >
        {payload.map((p, i) => (
          <div key={i} style={{ color: p.color }}>
            {p.name}: {p.value}
          </div>
        ))}
      </div>
    );
  }

  return null;
};

export default function Dashboard({
  patient,
  setPage = () => {},
  authRole = "patient",
}) {
  const [vitals, setVitals] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [chartFC, setChartFC] = useState(fakeChartFC);
  const [breathingActive, setBreathingActive] = useState(false);
  const [escalationMessage, setEscalationMessage] = useState("");

  // Dados demonstrativos: ainda não são carregados do Supabase.
  useEffect(() => {
    let mounted = true;

    Promise.all([getVitals(), getAlerts()])
      .then(([vitalsData, alertsData]) => {
        if (!mounted) return;

        setVitals(vitalsData);
        setAlerts(alertsData || []);
      })
      .catch((error) => {
        console.error("Erro ao carregar dados demonstrativos:", error);
      });

    return () => {
      mounted = false;
    };
  }, []);

  // Atualização simulada da frequência cardíaca.
  useEffect(() => {
    if (!vitals) return;

    const timer = setInterval(() => {
      const nextFC = 70 + Math.round(Math.random() * 22);

      getVitals()
        .then((v) => {
          setVitals({
            ...v,
            freqCardiaca: nextFC,
            ultimaAtualizacao: new Date().toISOString(),
          });
        })
        .catch((error) => {
          console.error("Erro ao atualizar dados simulados:", error);
        });

      setChartFC((prev) => {
        if (!prev?.length) return prev;

        return [
          ...prev.slice(1),
          {
            t: prev[prev.length - 1].t + 1,
            valor:
              70 +
              Math.round(
                Math.sin(Date.now() / 1000) * 8 +
                  Math.random() * 6
              ),
          },
        ];
      });
    }, 2000);

    return () => clearInterval(timer);
  }, [Boolean(vitals)]);

  const activePatient = patient || {
    nome: "Paciente não identificado",
    id: "P-SEM-SELECAO",
    idade: "-",
    peso: "-",
    altura: "-",
    condicoes: [],
  };

  const imc =
    Number(activePatient.peso) > 0 &&
    Number(activePatient.altura) > 0
      ? (
          Number(activePatient.peso) /
          (Number(activePatient.altura) / 100) ** 2
        ).toFixed(1)
      : "—";

  if (!vitals) {
    return (
      <div
        role="status"
        aria-live="polite"
        style={{
          color: "var(--text-muted)",
          padding: 40,
          fontFamily: "var(--font-mono)",
        }}
      >
        Carregando dados demonstrativos...
      </div>
    );
  }

  const highHeartRate = vitals.freqCardiaca > 90;

  const criticalEmergency =
    vitals.freqCardiaca >= 135 ||
    vitals.indiceRiscoGeral >= 80;

  const warnings = alerts.filter(
    (a) => a.tipo === "warning" || a.tipo === "danger"
  );

  const handleEscalateSupport = () => {
    setEscalationMessage(
      "Este recurso ainda está em modo de demonstração. Nenhum alerta foi enviado ao médico ou à rede de apoio. Em uma emergência real, ligue para o SAMU (192)."
    );
  };

  return (
    <div>
      {/* Navbar rápida da Home */}
      <nav
        aria-label="Atalhos rápidos da página inicial"
        className="card-dark mb-4 d-flex align-items-center justify-content-between flex-wrap gap-2"
      >
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <button
            type="button"
            className="btn-neuro"
            onClick={() => setPage("contatos")}
          >
            <i
              className="bi bi-chat-dots-fill me-1"
              aria-hidden="true"
            ></i>
            Chat
          </button>

          <button
            type="button"
            className="btn-neuro"
            onClick={() => setPage("diario")}
          >
            <i
              className="bi bi-journal-heart me-1"
              aria-hidden="true"
            ></i>
            Diário
          </button>

          <button
            type="button"
            className="btn-neuro"
            onClick={() => setPage("cardio")}
          >
            <i
              className="bi bi-heart-pulse-fill me-1"
              aria-hidden="true"
            ></i>
            Monitoramento
          </button>

          <button
            type="button"
            className="btn-neuro"
            onClick={() => setPage("cardapio")}
          >
            <i
              className="bi bi-egg-fried me-1"
              aria-hidden="true"
            ></i>
            Cardápio
          </button>

          <button
            type="button"
            className="btn-neuro"
            onClick={() => setPage("suporte")}
          >
            <i
              className="bi bi-robot me-1"
              aria-hidden="true"
            ></i>
            Suporte IA
          </button>
        </div>

        <button
          type="button"
          className="btn-neuro"
          onClick={() => setPage("institucional")}
        >
          <i
            className="bi bi-building me-1"
            aria-hidden="true"
          ></i>
          Sobre a equipe/empresa
        </button>
      </nav>

      {/* Aviso de dados demonstrativos */}
      <div
        className="alert-strip mb-4 d-flex align-items-start gap-3"
        role="status"
        aria-live="polite"
      >
        <i
          className="bi bi-info-circle-fill"
          style={{
            color: "var(--accent-orange)",
            fontSize: 18,
          }}
          aria-hidden="true"
        ></i>

        <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
          <strong style={{ color: "var(--accent-orange)" }}>
            MODO DE SIMULAÇÃO
          </strong>
          <div>
            Os indicadores, gráficos e alertas desta tela são demonstrativos.
            Eles ainda não representam medições reais nem estão vinculados
            aos sensores ou ao histórico individual deste paciente.
          </div>
        </div>
      </div>

      {/* Alerta inteligente da IA em estresse / frequência cardíaca elevada */}
      {highHeartRate && (
        <div
          role="alert"
          aria-live="assertive"
          className="alert-strip mb-4 d-flex flex-column flex-lg-row align-items-start align-items-lg-center gap-3"
        >
          <i
            className="bi bi-exclamation-triangle-fill"
            style={{
              color: "var(--accent-orange)",
              fontSize: 20,
            }}
            aria-hidden="true"
          ></i>

          <div>
            <div
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: "var(--accent-orange)",
              }}
            >
              ALERTA DEMONSTRATIVO — FREQUÊNCIA ELEVADA
            </div>

            <div
              style={{
                fontSize: 13,
                color: "var(--text-secondary)",
              }}
            >
              O valor simulado de frequência cardíaca está em{" "}
              <strong>{vitals.freqCardiaca} bpm</strong>. Este indicador
              não é uma medição real. Deseja acompanhar um exercício
              de respiração?
            </div>

            {breathingActive && (
              <div
                style={{
                  fontSize: 12,
                  color: "var(--accent-cyan)",
                  marginTop: 6,
                }}
              >
                Inspire lentamente por 4 segundos · Segure por 4 segundos ·
                Expire suavemente por 6 segundos.
              </div>
            )}

            {escalationMessage && (
              <div
                style={{
                  fontSize: 12,
                  color: "var(--accent-red)",
                  marginTop: 6,
                }}
              >
                {escalationMessage}
              </div>
            )}
          </div>

          <div className="d-flex gap-2 flex-wrap ms-lg-auto">
            <button
              type="button"
              className="btn-neuro"
              onClick={() => setBreathingActive((prev) => !prev)}
            >
              {breathingActive
                ? "Pausar respiração"
                : "Exercício de respiração"}
            </button>

            <button
              type="button"
              className="btn-neuro"
              onClick={() => setPage("terapias")}
            >
              Iniciar musicoterapia
            </button>

            <button
              type="button"
              className="btn-neuro"
              onClick={handleEscalateSupport}
            >
              Alertar rede e médico
            </button>

            {criticalEmergency && (
              <a href="tel:192" className="btn-neuro">
                Ligar ambulância (192)
              </a>
            )}
          </div>
        </div>
      )}

      {/* Alerta ativo padrão */}
      {!highHeartRate && warnings.length > 0 && (
        <div
          role="status"
          aria-live="polite"
          className="alert-strip mb-4"
        >
          <i
            className="bi bi-exclamation-triangle-fill"
            style={{
              color: "var(--accent-orange)",
              fontSize: 18,
            }}
            aria-hidden="true"
          ></i>

          <div>
            <div
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: "var(--accent-orange)",
              }}
            >
              ALERTA DEMONSTRATIVO
            </div>

            <div
              style={{
                fontSize: 13,
                color: "var(--text-secondary)",
              }}
            >
              {warnings[0].mensagem}
            </div>
          </div>

          <div
            style={{
              marginLeft: "auto",
              fontSize: 11,
              color: "var(--text-muted)",
              fontFamily: "var(--font-mono)",
            }}
          >
            {warnings[0].hora}
          </div>
        </div>
      )}

      {/* Paciente */}
      <div className="card-dark mb-4 d-flex align-items-center gap-3 flex-wrap">
        <div
          aria-hidden="true"
          style={{
            width: 48,
            height: 48,
            borderRadius: "50%",
            background: "linear-gradient(135deg, #7b35c1, #4a7fa0)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 22,
          }}
        >
          👤
        </div>

        <div>
          <div style={{ fontSize: 16, fontWeight: 700 }}>
            {activePatient.nome}
          </div>

          <div
            style={{
              fontSize: 12,
              color: "var(--text-muted)",
              fontFamily: "var(--font-mono)",
            }}
          >
            {activePatient.id} · {activePatient.idade} anos ·{" "}
            {activePatient.peso}kg · IMC {imc}
          </div>
        </div>

        <div className="ms-auto d-flex gap-2 flex-wrap">
          {(activePatient.condicoes || []).map((c) => (
            <span key={c} className="tag tag-orange">
              {c}
            </span>
          ))}
        </div>

        <div
          style={{
            fontSize: 11,
            color: "var(--text-muted)",
            fontFamily: "var(--font-mono)",
            textAlign: "right",
          }}
        >
          <i className="bi bi-info-circle me-1" aria-hidden="true"></i>
          <div style={{ color: "var(--accent-orange)" }}>
            DADOS SIMULADOS
          </div>
        </div>
      </div>

      {/* Métricas principais */}
      <div className="section-header">
        Sensores — Colete Biomédico
      </div>

      <div className="row g-3 mb-4">
        <div className="col-6 col-md-4 col-lg-2">
          <MetricCard
            label="Freq. Cardíaca"
            value={vitals.freqCardiaca}
            unit="bpm"
            status={highHeartRate ? "warning" : "normal"}
            color={highHeartRate ? "orange" : "green"}
            icon="bi-heart-pulse-fill"
            trend={highHeartRate ? "↑ valor simulado" : "↔ valor simulado"}
          />
        </div>

        <div className="col-6 col-md-4 col-lg-2">
          <MetricCard
            label="PA Sistólica"
            value={vitals.pressaoSistolica}
            unit="mmHg"
            status="warning"
            color="orange"
            icon="bi-activity"
            trend="Valor demonstrativo"
          />
        </div>

        <div className="col-6 col-md-4 col-lg-2">
          <MetricCard
            label="PA Diastólica"
            value={vitals.pressaoDiastolica}
            unit="mmHg"
            status="warning"
            color="orange"
            icon="bi-activity"
            trend="Valor demonstrativo"
          />
        </div>

        <div className="col-6 col-md-4 col-lg-2">
          <MetricCard
            label="SpO₂"
            value={vitals.spo2}
            unit="%"
            status="normal"
            color="blue"
            icon="bi-lungs-fill"
            trend="Valor demonstrativo"
          />
        </div>

        <div className="col-6 col-md-4 col-lg-2">
          <MetricCard
            label="Temperatura"
            value={vitals.tempCorporal}
            unit="°C"
            status="normal"
            color="purple"
            icon="bi-thermometer-half"
            trend="Valor demonstrativo"
          />
        </div>

        <div className="col-6 col-md-4 col-lg-2">
          <MetricCard
            label="Freq. Resp."
            value={vitals.freqRespiratoria}
            unit="rpm"
            status="normal"
            color="blue"
            icon="bi-wind"
            trend="Valor demonstrativo"
          />
        </div>
      </div>

      <div className="section-header">
        Sensores — Faixa Cerebral
      </div>

      <div className="row g-3 mb-4">
        <div className="col-6 col-md-3">
          <MetricCard
            label="Fluxo Cerebral"
            value={vitals.fluxoCerebral}
            unit="%"
            status="normal"
            color="purple"
            icon="bi-diagram-3-fill"
            trend="Valor demonstrativo"
          />
        </div>

        <div className="col-6 col-md-3">
          <MetricCard
            label="Oxig. Cerebral"
            value={vitals.oxigenacaoCerebral}
            unit="%"
            status="normal"
            color="blue"
            icon="bi-broadcast"
            trend="Valor demonstrativo"
          />
        </div>

        <div className="col-6 col-md-3">
          <MetricCard
            label="EEG Alpha"
            value={vitals.eegAlpha}
            unit="%"
            status="normal"
            color="green"
            icon="bi-soundwave"
            trend="Valor demonstrativo"
          />
        </div>

        <div className="col-6 col-md-3">
          <MetricCard
            label="EEG Beta"
            value={vitals.eegBeta}
            unit="%"
            status="normal"
            color="blue"
            icon="bi-soundwave"
            trend="Valor demonstrativo"
          />
        </div>
      </div>

      {/* Gráficos + Risco */}
      <div className="row g-3 mb-4">
        <div className="col-12 col-lg-5">
          <div className="card-dark h-100">
            <div className="section-header">
              Frequência Cardíaca — Gráfico Demonstrativo
            </div>

            <div
              role="img"
              aria-label={`Gráfico demonstrativo de frequência cardíaca. Valor simulado atual: ${vitals.freqCardiaca} batimentos por minuto.`}
            >
              <ResponsiveContainer width="100%" height={180}>
                <AreaChart data={chartFC}>
                  <defs>
                    <linearGradient
                      id="fcGrad"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor="#4caf82"
                        stopOpacity={0.3}
                      />
                      <stop
                        offset="95%"
                        stopColor="#4caf82"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>

                  <XAxis dataKey="t" hide />
                  <YAxis domain={[50, 130]} hide />
                  <Tooltip content={<CustomTooltip />} />

                  <Area
                    type="monotone"
                    dataKey="valor"
                    stroke="#4caf82"
                    fill="url(#fcGrad)"
                    strokeWidth={2}
                    name="FC (bpm)"
                    dot={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-4">
          <div className="card-dark h-100">
            <div className="section-header">
              Pressão Arterial — Gráfico Demonstrativo
            </div>

            <div
              role="img"
              aria-label={`Gráfico demonstrativo de pressão arterial. Valores simulados: ${vitals.pressaoSistolica} por ${vitals.pressaoDiastolica} milímetros de mercúrio.`}
            >
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={fakeChartPA}>
                  <XAxis dataKey="t" hide />
                  <YAxis domain={[60, 170]} hide />
                  <Tooltip content={<CustomTooltip />} />

                  <Line
                    type="monotone"
                    dataKey="sistolica"
                    stroke="#d4875a"
                    strokeWidth={2}
                    dot={false}
                    name="Sistólica"
                  />

                  <Line
                    type="monotone"
                    dataKey="diastolica"
                    stroke="#91b6cb"
                    strokeWidth={2}
                    dot={false}
                    name="Diastólica"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-3">
          <div className="card-dark h-100">
            <div className="section-header">
              Índices de Risco Demonstrativos
            </div>

            <div className="d-flex flex-column gap-4 pt-2">
              <RiskGauge
                label="Risco Vascular"
                value={vitals.indiceRiscoVascular}
              />

              <RiskGauge
                label="Risco Cerebral"
                value={vitals.indiceRiscoCerebral}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Prévia de levantamentos, musicoterapia e alertas */}
      <div className="row g-3 mb-4">
        <div className="col-12 col-lg-6">
          <div className="card-dark h-100">
            <div className="section-header">
              Prévia dos Levantamentos
            </div>

            <p
              style={{
                fontSize: 13,
                color: "var(--text-secondary)",
              }}
            >
              Resumo demonstrativo para acompanhamento do paciente
              {authRole === "admin" ? " médico" : ""}.
            </p>

            <div
              style={{
                fontSize: 12,
                color: "var(--text-muted)",
                fontFamily: "var(--font-mono)",
              }}
              className="d-flex flex-column gap-2"
            >
              <div>
                • Risco Geral IA: {vitals.indiceRiscoGeral}%
              </div>

              <div>
                • Pressão demonstrativa: {vitals.pressaoSistolica}/
                {vitals.pressaoDiastolica} mmHg · SpO₂: {vitals.spo2}%
              </div>

              <div>
                • Diário e Agenda:{" "}
                {authRole === "patient"
                  ? "Relato emocional privado + dados do dia"
                  : "Dados biométricos do dia disponíveis"}
              </div>
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-6">
          <div className="card-dark h-100">
            <div className="section-header">
              Musicoterapia & Controle / Pós-Rompimento
            </div>

            <p
              style={{
                fontSize: 13,
                color: "var(--text-secondary)",
              }}
            >
              Sessões sonoras guiadas para redução de estresse,
              controle vascular e apoio no pós-rompimento.
            </p>

            <div className="d-flex gap-2 flex-wrap mt-3">
              <button
                type="button"
                className="btn-neuro"
                onClick={() => setPage("terapias")}
              >
                <i
                  className="bi bi-music-note-beamed me-1"
                  aria-hidden="true"
                ></i>
                Abrir Musicoterapia e Profissionais
              </button>

              <button
                type="button"
                className="btn-neuro"
                onClick={() => setPage("cardapio")}
              >
                <i
                  className="bi bi-egg-fried me-1"
                  aria-hidden="true"
                ></i>
                Ver Cardápio Adaptado
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Alertas */}
      <div className="section-header">
        Últimos Alertas Demonstrativos do Sistema
      </div>

      <div className="card-dark mb-4">
        {alerts.length === 0 ? (
          <div
            style={{
              fontSize: 13,
              color: "var(--text-muted)",
              padding: 12,
            }}
          >
            Nenhum alerta demonstrativo disponível.
          </div>
        ) : (
          alerts.map((a) => (
            <div
              key={a.id}
              className="d-flex align-items-start gap-3 py-2 border-bottom"
              style={{
                borderColor: "var(--border) !important",
              }}
            >
              <i
                className={`bi ${
                  a.tipo === "warning" || a.tipo === "danger"
                    ? "bi-exclamation-triangle-fill"
                    : "bi-info-circle-fill"
                }`}
                style={{
                  color:
                    a.tipo === "warning" || a.tipo === "danger"
                      ? "var(--accent-orange)"
                      : "var(--accent-cyan)",
                  fontSize: 16,
                  marginTop: 2,
                }}
                aria-hidden="true"
              ></i>

              <div>
                <div style={{ fontSize: 13 }}>
                  {a.mensagem}
                </div>

                <div
                  style={{
                    fontSize: 11,
                    color: "var(--text-muted)",
                    fontFamily: "var(--font-mono)",
                  }}
                >
                  {a.sensor} · {a.hora}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer institucional */}
      <footer
        aria-label="Rodapé institucional"
        className="card-dark d-flex align-items-center justify-content-between flex-wrap gap-2"
        style={{
          fontSize: 12,
          color: "var(--text-muted)",
        }}
      >
        <div>
          NeuroVest · Monitoramento Biomédico e Suporte Inteligente
        </div>

        <div className="d-flex gap-3 flex-wrap">
          <button
            type="button"
            className="btn-neuro"
            onClick={() => setPage("institucional")}
          >
            Sobre a equipe/empresa
          </button>

          <a
            href="https://neurovest.com.br"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-neuro"
          >
            Site institucional
          </a>
        </div>
      </footer>
    </div>
  );
}
