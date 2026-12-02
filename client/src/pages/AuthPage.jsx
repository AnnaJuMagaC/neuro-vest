
import React, { useState } from "react";

export default function AuthPage({
  onLogin,
  onRegister,
  onResendConfirmation,
}) {
  const [step, setStep] = useState("login");
  const [feedback, setFeedback] = useState("");
  const [feedbackType, setFeedbackType] = useState("error");
  const [loading, setLoading] = useState(false);

  const [loginData, setLoginData] = useState({
    email: "",
    password: "",
  });

  const [patientRegisterData, setPatientRegisterData] = useState({
    name: "",
    email: "",
    password: "",
    birthDate: "",
    sex: "",
    weight: "",
    height: "",
    conditions: "",
  });

  const showFeedback = (message, type = "error") => {
    setFeedback(message);
    setFeedbackType(type);
  };

  const clearFeedback = () => {
    setFeedback("");
  };

  // =====================================================
  // LOGIN
  // =====================================================

  const submitLogin = async (e) => {
    e.preventDefault();

    if (!loginData.email.trim() || !loginData.password) {
      showFeedback("Preencha o e-mail e a senha.");
      return;
    }

    setLoading(true);
    clearFeedback();

    try {
      const result = await onLogin({
        email: loginData.email.trim(),
        password: loginData.password,
      });

      if (!result?.ok) {
        showFeedback(
          result?.message || "Não foi possível realizar o login."
        );
        return;
      }

      showFeedback(
        result.message || "Login realizado com sucesso!",
        "success"
      );
    } catch (error) {
      showFeedback(
        "Erro ao realizar login. Tente novamente."
      );
    } finally {
      setLoading(false);
    }
  };

  // =====================================================
  // REENVIO DO E-MAIL DE CONFIRMAÇÃO
  // =====================================================

  const submitResendConfirmation = async () => {
  const email = (
    step === "login"
      ? loginData.email
      : patientRegisterData.email
  ).trim().toLowerCase();

  if (!email) {
    showFeedback("Informe seu e-mail antes de solicitar o reenvio.");
    return;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showFeedback("Informe um endereço de e-mail válido.");
    return;
  }

  if (!onResendConfirmation) {
    showFeedback("A opção de reenvio não está disponível.");
    return;
  }

  setLoading(true);
  clearFeedback();

  try {
    const result = await onResendConfirmation(email);

    if (!result?.ok) {
      showFeedback(
        result?.message ||
          "Não foi possível reenviar o e-mail de confirmação."
      );
      return;
    }

    showFeedback(
      result.message ||
        "Solicitação realizada. Verifique sua caixa de entrada e a pasta de spam.",
      "success"
    );
  } catch (error) {
    showFeedback(
      error?.message ||
        "Erro ao solicitar novo e-mail. Tente novamente."
    );
  } finally {
    setLoading(false);
  }
};

  // =====================================================
  // CADASTRO DE PACIENTE
  // =====================================================

  const submitPatientRegister = async (e) => {
    e.preventDefault();

    const name = patientRegisterData.name.trim();
    const email = patientRegisterData.email.trim().toLowerCase();
    const password = patientRegisterData.password;
    const birthDate = patientRegisterData.birthDate;
    const sex = patientRegisterData.sex;
    const weight = patientRegisterData.weight;
    const height = patientRegisterData.height;
    const conditions = patientRegisterData.conditions;

    if (
      !name ||
      !email ||
      !password ||
      !birthDate ||
      !sex ||
      !weight ||
      !height
    ) {
      showFeedback("Preencha todos os campos obrigatórios.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showFeedback("Informe um endereço de e-mail válido.");
      return;
    }

    if (password.length < 6) {
      showFeedback(
        "A senha deve possuir pelo menos 6 caracteres."
      );
      return;
    }

    const numericWeight = Number(weight);
    const numericHeight = Number(height);

    if (
      !Number.isFinite(numericWeight) ||
      numericWeight <= 0 ||
      numericWeight > 500
    ) {
      showFeedback("Informe um peso válido em quilogramas.");
      return;
    }

    if (
      !Number.isFinite(numericHeight) ||
      numericHeight <= 0 ||
      numericHeight > 300
    ) {
      showFeedback("Informe uma altura válida em centímetros.");
      return;
    }

    const selectedBirthDate = new Date(`${birthDate}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (
      Number.isNaN(selectedBirthDate.getTime()) ||
      selectedBirthDate > today
    ) {
      showFeedback("Informe uma data de nascimento válida.");
      return;
    }

    setLoading(true);
    clearFeedback();

    try {
      const result = await onRegister({
        name,
        email,
        password,
        role: "patient",
        birthDate,
        sex,
        weight: numericWeight,
        height: numericHeight,
        conditions,
      });

      if (!result?.ok) {
        showFeedback(
          result?.message ||
            "Não foi possível cadastrar o paciente."
        );
        return;
      }

      showFeedback(
        result.message || "Paciente cadastrado com sucesso!",
        "success"
      );

      if (result.requiresConfirmation) {
        setLoginData((prev) => ({
          ...prev,
          email,
          password: "",
        }));

        setPatientRegisterData({
          name: "",
          email,
          password: "",
          birthDate: "",
          sex: "",
          weight: "",
          height: "",
          conditions: "",
        });
      }
    } catch (error) {
      showFeedback(
        error?.message || "Erro ao cadastrar paciente."
      );
    } finally {
      setLoading(false);
    }
  };

  // =====================================================
  // NAVEGAÇÃO ENTRE TELAS
  // =====================================================

  const changeStep = (newStep) => {
    setStep(newStep);
    clearFeedback();
  };

  // =====================================================
  // INTERFACE
  // =====================================================

  return (
    <main className="auth-shell">
      <section className="auth-card" aria-label="Autenticação NeuroVest">

        <div className="auth-header">
          <div className="logo-title">NeuroVest</div>
          <div className="page-subtitle">
            Acesso do sistema clínico
          </div>
        </div>

        {/* LOGIN */}

        {step === "login" && (
          <form
            className="d-flex flex-column gap-2 auth-login-actions"
            onSubmit={submitLogin}
          >
            <div className="auth-label">Entrar na plataforma</div>

            <label htmlFor="login-email">E-mail</label>
            <input
              id="login-email"
              type="email"
              className="support-input"
              placeholder="Seu e-mail"
              autoComplete="email"
              value={loginData.email}
              onChange={(e) => {
                setLoginData((prev) => ({
                  ...prev,
                  email: e.target.value,
                }));
                clearFeedback();
              }}
              required
            />

            <label htmlFor="login-password">Senha</label>
            <input
              id="login-password"
              type="password"
              className="support-input"
              placeholder="Sua senha"
              autoComplete="current-password"
              value={loginData.password}
              onChange={(e) => {
                setLoginData((prev) => ({
                  ...prev,
                  password: e.target.value,
                }));
                clearFeedback();
              }}
              required
            />

            <button
              type="submit"
              className="btn-neuro"
              disabled={loading}
            >
              {loading ? "Aguarde..." : "Acessar"}
            </button>

            <button
              type="button" className="btn-neuro"
              onClick={submitResendConfirmation}
              disabled={loading}
            >
              {loading ? "Aguarde..." : "Reenviar e-mail de confirmação"}
            </button>

            <button
              type="button"
              className="btn-neuro"
              onClick={() => changeStep("selectRole")}
              disabled={loading}
            >
              Criar uma conta
            </button>
          </form>
        )}

        {/* SELEÇÃO DE PERFIL */}

        {step === "selectRole" && (
          <div className="d-flex flex-column gap-2">

            <div className="auth-label">
              Escolha seu tipo de cadastro
            </div>

            <button
              type="button"
              className="btn-neuro"
              onClick={() => changeStep("registerPatient")}
            >
              Sou paciente
            </button>

            <button
              type="button"
              className="btn-neuro"
              onClick={() => changeStep("login")}
            >
              Voltar para login
            </button>

          </div>
        )}

        {/* CADASTRO DE PACIENTE */}

        {step === "registerPatient" && (
          <form
            className="d-flex flex-column gap-2"
            onSubmit={submitPatientRegister}
          >
            <div className="auth-label">
              Cadastro de paciente
            </div>

            <label htmlFor="patient-name">Nome completo</label>
            <input
              id="patient-name"
              type="text"
              className="support-input"
              placeholder="Nome completo"
              autoComplete="name"
              value={patientRegisterData.name}
              onChange={(e) => {
                setPatientRegisterData((prev) => ({
                  ...prev,
                  name: e.target.value,
                }));
                clearFeedback();
              }}
              required
            />

            <label htmlFor="patient-email">E-mail</label>
            <input
              id="patient-email"
              type="email"
              className="support-input"
              placeholder="E-mail"
              autoComplete="email"
              value={patientRegisterData.email}
              onChange={(e) => {
                setPatientRegisterData((prev) => ({
                  ...prev,
                  email: e.target.value,
                }));
                clearFeedback();
              }}
              required
            />

            <label htmlFor="patient-birth-date">
              Data de nascimento
            </label>
            <input
              id="patient-birth-date"
              type="date"
              className="support-input"
              autoComplete="bday"
              max={new Date().toISOString().slice(0, 10)}
              value={patientRegisterData.birthDate}
              onChange={(e) => {
                setPatientRegisterData((prev) => ({
                  ...prev,
                  birthDate: e.target.value,
                }));
                clearFeedback();
              }}
              required
            />

            <label htmlFor="patient-sex">Sexo</label>
            <select
              id="patient-sex"
              className="support-input"
              value={patientRegisterData.sex}
              onChange={(e) => {
                setPatientRegisterData((prev) => ({
                  ...prev,
                  sex: e.target.value,
                }));
                clearFeedback();
              }}
              required
            >
              <option value="">Selecione</option>
              <option value="Feminino">Feminino</option>
              <option value="Masculino">Masculino</option>
              <option value="Outro">Outro</option>
              <option value="Prefiro não informar">
                Prefiro não informar
              </option>
            </select>

            <label htmlFor="patient-weight">Peso (kg)</label>
            <input
              id="patient-weight"
              type="number"
              className="support-input"
              placeholder="Ex.: 70"
              min="1"
              max="500"
              step="0.1"
              value={patientRegisterData.weight}
              onChange={(e) => {
                setPatientRegisterData((prev) => ({
                  ...prev,
                  weight: e.target.value,
                }));
                clearFeedback();
              }}
              required
            />

            <label htmlFor="patient-height">Altura (cm)</label>
            <input
              id="patient-height"
              type="number"
              className="support-input"
              placeholder="Ex.: 170"
              min="1"
              max="300"
              step="0.1"
              value={patientRegisterData.height}
              onChange={(e) => {
                setPatientRegisterData((prev) => ({
                  ...prev,
                  height: e.target.value,
                }));
                clearFeedback();
              }}
              required
            />

            <label htmlFor="patient-conditions">
              Condições de saúde (opcional)
            </label>
            <input
              id="patient-conditions"
              type="text"
              className="support-input"
              placeholder="Ex.: hipertensão, diabetes"
              value={patientRegisterData.conditions}
              onChange={(e) => {
                setPatientRegisterData((prev) => ({
                  ...prev,
                  conditions: e.target.value,
                }));
                clearFeedback();
              }}
            />

            <label htmlFor="patient-password">Senha</label>
            <input
              id="patient-password"
              type="password"
              className="support-input"
              placeholder="Mínimo de 6 caracteres"
              autoComplete="new-password"
              minLength={6}
              value={patientRegisterData.password}
              onChange={(e) => {
                setPatientRegisterData((prev) => ({
                  ...prev,
                  password: e.target.value,
                }));
                clearFeedback();
              }}
              required
            />

            <button
              type="submit"
              className="btn-neuro mt-2"
              disabled={loading}
            >
              {loading ? "Cadastrando..." : "Cadastrar paciente"}
            </button>

            <button
              type="button"
              className="btn-neuro"
              onClick={submitResendConfirmation}
              disabled={loading}
            >
              {loading
                ? "Aguarde..."
                : "Reenviar e-mail de confirmação"}
            </button>

            <button
              type="button"
              className="btn-neuro"
              onClick={() => changeStep("selectRole")}
              disabled={loading}
            >
              Voltar
            </button>
          </form>
        )}

        {/* MENSAGENS */}

        {feedback && (
          <div
            className="auth-feedback"
            role="alert"
            aria-live="assertive"
            style={{
              borderColor:
                feedbackType === "success"
                  ? "var(--accent-green)"
                  : "var(--accent-red)",
            }}
          >
            {feedback}
          </div>
        )}

      </section>
    </main>
  );
}
