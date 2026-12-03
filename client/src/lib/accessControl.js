const FEATURE_KEYS_BY_PAGE = {
  dashboard: ["overview", "dashboard"],
  cardio: ["cardioMonitoring", "cardio"],
  neural: ["neuralMonitoring", "neural"],
  risco: ["vascularRisk", "risk"],
  historico: ["history", "historico"],
  dispositivos: ["devices", "deviceStatus"],
  paciente: ["clinicalInfo", "patientInfo"],
  diario: ["digitalDiary", "diary"],
  chatPaciente: ["chat", "messages"],
  chatAdmin: ["chat", "messages"],
  contatos: ["chat", "messages"],
};

function normalizePermissions(rawPermissions) {
  if (!rawPermissions) {
    return {};
  }

  if (Array.isArray(rawPermissions)) {
    return rawPermissions.reduce((accumulator, key) => {
      if (typeof key === "string" && key.trim()) {
        accumulator[key.trim()] = true;
      }

      return accumulator;
    }, {});
  }

  if (typeof rawPermissions === "object") {
    return { ...rawPermissions };
  }

  return {};
}

function hasAnyPermission(permissions, keys) {
  if (!Array.isArray(keys) || keys.length === 0) {
    return false;
  }

  return keys.some((key) => permissions[key] === true);
}

function canAccessPageByPermissions(page, rawPermissions) {
  const requiredKeys = FEATURE_KEYS_BY_PAGE[page];

  if (!requiredKeys) {
    return false;
  }

  const normalizedPermissions = normalizePermissions(rawPermissions);
  return hasAnyPermission(normalizedPermissions, requiredKeys);
}

export {
  FEATURE_KEYS_BY_PAGE,
  normalizePermissions,
  canAccessPageByPermissions,
};
