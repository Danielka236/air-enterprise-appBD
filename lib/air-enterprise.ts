export type ModuleKey =
  | "overview"
  | "reports"
  | "personnel"
  | "structure"
  | "production"
  | "testing"
  | "security";

export type IdentityProfile = {
  user_id: string;
  employee_id: number | null;
  email: string | null;
  display_name: string | null;
  is_active: boolean;
  created_at: string | null;
  updated_at: string | null;
};

export type IdentityRole = {
  role_code: string;
  role_name: string | null;
  valid_from: string | null;
  valid_to: string | null;
  is_active: boolean;
};

export type RoleCode =
  | "enterprise_admin"
  | "hr_manager"
  | "workshop_head_user"
  | "section_head_user"
  | "master_user"
  | "brigade_leader_user"
  | "worker_user"
  | "tester_user"
  | "lab_head_user"
  | "production_analyst"
  | "auditor";

export type IdentityScope = {
  scope_assignment_id: number;
  role_code: string;
  workshop_id: number | null;
  section_id: number | null;
  laboratory_id: number | null;
  brigade_id: number | null;
  employee_id: number | null;
  valid_from: string | null;
  valid_to: string | null;
  is_active: boolean;
};

export type IdentityData = {
  profile: IdentityProfile | null;
  roles: IdentityRole[];
  scopes: IdentityScope[];
};

export type RoleCapabilities = {
  modules: ModuleKey[];
  canUpdateOwnProfile: boolean;
  canManageIdentityLinks: boolean;
  canManagePersonnel: boolean;
  canManageTesting: boolean;
  canUpdateProductStatus: boolean;
  canManageProductionPlans: boolean;
  canManageComponentInstallations: boolean;
};

export const MODULES: Array<{
  key: ModuleKey;
  title: string;
  subtitle: string;
}> = [
  {
    key: "overview",
    title: "Пульт",
    subtitle: "Сводка по профилю, роли и аналитике",
  },
  {
    key: "reports",
    title: "Запросы и отчеты",
    subtitle: "Предметные выборки по варианту и месячный отчет предприятия",
  },
  {
    key: "personnel",
    title: "Персонал",
    subtitle: "Сотрудники, квалификации и сертификаты",
  },
  {
    key: "structure",
    title: "Структура",
    subtitle: "Цехи, участки, бригады и лаборатории",
  },
  {
    key: "production",
    title: "Производство",
    subtitle: "Изделия, операции, планы и BOM",
  },
  {
    key: "testing",
    title: "Испытания",
    subtitle: "Тесты, измерения, отказы и программы",
  },
  {
    key: "security",
    title: "Роли и доступ",
    subtitle: "Профиль, роли и области доступа",
  },
];

export const ROLE_LABELS: Record<string, string> = {
  enterprise_admin: "Администратор предприятия",
  hr_manager: "Кадровик",
  workshop_head_user: "Начальник цеха",
  section_head_user: "Начальник участка",
  master_user: "Мастер",
  brigade_leader_user: "Бригадир",
  worker_user: "Рабочий",
  tester_user: "Испытатель",
  lab_head_user: "Руководитель лаборатории",
  production_analyst: "Производственный аналитик",
  auditor: "Аудитор",
};

const STRUCTURE_MODULE_ROLES: RoleCode[] = [
  "enterprise_admin",
  "workshop_head_user",
  "section_head_user",
  "master_user",
  "brigade_leader_user",
  "worker_user",
];

const PERSONNEL_MODULE_ROLES: RoleCode[] = [
  "enterprise_admin",
  "hr_manager",
  "worker_user",
];

const PERSONNEL_WRITE_ROLES: RoleCode[] = ["enterprise_admin", "hr_manager"];
const TESTING_WRITE_ROLES: RoleCode[] = [
  "enterprise_admin",
  "tester_user",
  "lab_head_user",
];
const PRODUCTION_MODULE_ROLES: RoleCode[] = [
  "enterprise_admin",
  "workshop_head_user",
  "section_head_user",
  "master_user",
  "brigade_leader_user",
  "production_analyst",
];
const TESTING_MODULE_ROLES: RoleCode[] = [
  "enterprise_admin",
  "tester_user",
  "lab_head_user",
];
const PRODUCTION_STATUS_ROLES: RoleCode[] = [
  "enterprise_admin",
  "workshop_head_user",
  "section_head_user",
  "master_user",
  "brigade_leader_user",
];
const PRODUCTION_PLAN_ROLES: RoleCode[] = [...PRODUCTION_STATUS_ROLES];
const COMPONENT_INSTALLATION_ROLES: RoleCode[] = [
  "enterprise_admin",
  "workshop_head_user",
  "section_head_user",
  "master_user",
];

function isCurrentlyEffective(
  validFrom: string | null | undefined,
  validTo: string | null | undefined,
) {
  const now = Date.now();

  if (validFrom && new Date(validFrom).getTime() > now) {
    return false;
  }

  if (validTo && new Date(validTo).getTime() <= now) {
    return false;
  }

  return true;
}

function getEffectiveRoles(roles: IdentityRole[]) {
  return roles.filter(
    (role) => role.is_active && isCurrentlyEffective(role.valid_from, role.valid_to),
  );
}

function getEffectiveScopes(scopes: IdentityScope[]) {
  return scopes.filter(
    (scope) =>
      scope.is_active && isCurrentlyEffective(scope.valid_from, scope.valid_to),
  );
}

function hasAnyScope(
  scopes: IdentityScope[],
  predicate: (scope: IdentityScope) => boolean,
) {
  return getEffectiveScopes(scopes).some(predicate);
}

function hasRoleAccess(
  roles: IdentityRole[],
  scopes: IdentityScope[],
  roleCode: RoleCode,
) {
  if (!hasAnyRole(roles, [roleCode])) {
    return false;
  }

  switch (roleCode) {
    case "workshop_head_user":
      return hasAnyScope(scopes, (scope) => scope.workshop_id != null);
    case "section_head_user":
    case "master_user":
      return hasAnyScope(scopes, (scope) => scope.section_id != null);
    case "brigade_leader_user":
      return hasAnyScope(scopes, (scope) => scope.brigade_id != null);
    case "worker_user":
      return hasAnyScope(scopes, (scope) => scope.employee_id != null);
    case "tester_user":
    case "lab_head_user":
      return hasAnyScope(scopes, (scope) => scope.laboratory_id != null);
    default:
      return true;
  }
}

function hasAnyRoleAccess(
  roles: IdentityRole[],
  scopes: IdentityScope[],
  roleCodes: readonly RoleCode[],
) {
  return roleCodes.some((roleCode) => hasRoleAccess(roles, scopes, roleCode));
}

export function getRoleCodes(roles: IdentityRole[]) {
  return [...new Set(getEffectiveRoles(roles).map((role) => role.role_code as RoleCode))];
}

export function hasAnyRole(roles: IdentityRole[], allowed: readonly RoleCode[]) {
  const activeRoles = new Set(getRoleCodes(roles));

  return allowed.some((roleCode) => activeRoles.has(roleCode));
}

export function getAllowedModules(
  roles: IdentityRole[],
  scopes: IdentityScope[] = [],
): ModuleKey[] {
  const allowed = new Set<ModuleKey>(["overview", "reports", "security"]);

  if (hasAnyRoleAccess(roles, scopes, PERSONNEL_MODULE_ROLES)) {
    allowed.add("personnel");
  }

  if (hasAnyRoleAccess(roles, scopes, STRUCTURE_MODULE_ROLES)) {
    allowed.add("structure");
  }

  if (hasAnyRoleAccess(roles, scopes, PRODUCTION_MODULE_ROLES)) {
    allowed.add("production");
  }

  if (hasAnyRoleAccess(roles, scopes, TESTING_MODULE_ROLES)) {
    allowed.add("testing");
  }

  return MODULES.map((module) => module.key).filter((moduleKey) =>
    allowed.has(moduleKey),
  );
}

export function getRoleCapabilities(
  roles: IdentityRole[],
  scopes: IdentityScope[] = [],
): RoleCapabilities {
  const canWriteTesting = hasAnyRoleAccess(roles, scopes, TESTING_WRITE_ROLES);
  const canWriteProductStatus = hasAnyRoleAccess(
    roles,
    scopes,
    PRODUCTION_STATUS_ROLES,
  );
  const canWriteProductionPlans = hasAnyRoleAccess(
    roles,
    scopes,
    PRODUCTION_PLAN_ROLES,
  );
  const canWriteComponentInstallations = hasAnyRoleAccess(
    roles,
    scopes,
    COMPONENT_INSTALLATION_ROLES,
  );

  return {
    modules: getAllowedModules(roles, scopes),
    canUpdateOwnProfile: true,
    canManageIdentityLinks: hasAnyRole(roles, PERSONNEL_WRITE_ROLES),
    canManagePersonnel: hasAnyRole(roles, PERSONNEL_WRITE_ROLES),
    canManageTesting: canWriteTesting,
    canUpdateProductStatus: canWriteProductStatus,
    canManageProductionPlans: canWriteProductionPlans,
    canManageComponentInstallations: canWriteComponentInstallations,
  };
}

export function formatRoleLabel(roleCode: string) {
  return ROLE_LABELS[roleCode] ?? roleCode;
}

export function formatPersonName<
  Row extends {
    last_name?: string | null;
    first_name?: string | null;
    middle_name?: string | null;
  },
>(row: Row) {
  return [row.last_name, row.first_name, row.middle_name]
    .filter(Boolean)
    .join(" ");
}

export function formatDate(value: string | null | undefined) {
  if (!value) {
    return "—";
  }

  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) {
    return "—";
  }

  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function formatScope(scope: IdentityScope) {
  const parts = [
    scope.workshop_id ? `цех ${scope.workshop_id}` : null,
    scope.section_id ? `участок ${scope.section_id}` : null,
    scope.laboratory_id ? `лаб. ${scope.laboratory_id}` : null,
    scope.brigade_id ? `бригада ${scope.brigade_id}` : null,
    scope.employee_id ? `сотрудник ${scope.employee_id}` : null,
  ].filter(Boolean);

  return parts.length ? parts.join(" • ") : "Глобальный доступ по роли";
}

export function formatHours(value: number | null | undefined) {
  if (value == null || Number.isNaN(value)) {
    return "—";
  }

  return `${value.toFixed(1)} ч`;
}

export function formatCount(value: number | null | undefined) {
  if (value == null || Number.isNaN(value)) {
    return "—";
  }

  return new Intl.NumberFormat("ru-RU").format(value);
}

export function pickInitialModule(
  roles: IdentityRole[],
  scopes: IdentityScope[] = [],
): ModuleKey {
  const codes = new Set(getRoleCodes(roles));
  const allowedModules = getAllowedModules(roles, scopes);

  function selectPreferred(moduleKey: ModuleKey) {
    return allowedModules.includes(moduleKey) ? moduleKey : null;
  }

  if (codes.has("hr_manager")) {
    return selectPreferred("personnel") ?? "overview";
  }

  if (codes.has("worker_user")) {
    return selectPreferred("personnel") ?? selectPreferred("structure") ?? "overview";
  }

  if (codes.has("lab_head_user") || codes.has("tester_user")) {
    return selectPreferred("testing") ?? "overview";
  }

  if (codes.has("auditor")) {
    return selectPreferred("security") ?? selectPreferred("overview") ?? "overview";
  }

  if (codes.has("production_analyst")) {
    return selectPreferred("production") ?? selectPreferred("security") ?? "overview";
  }

  if (
    codes.has("workshop_head_user") ||
    codes.has("section_head_user") ||
    codes.has("master_user") ||
    codes.has("brigade_leader_user")
  ) {
    return selectPreferred("production") ?? "overview";
  }

  return allowedModules[0] ?? "overview";
}
