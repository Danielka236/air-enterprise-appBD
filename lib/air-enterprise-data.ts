import type { IdentityData, IdentityProfile, IdentityRole, IdentityScope } from "@/lib/air-enterprise";
import type { AirEnterpriseSupabaseClient } from "@/lib/supabase/browser";
import { explainUserFacingError } from "@/lib/user-facing-errors";

type CountKey = "employees" | "products" | "tests" | "sections";

export type OverviewData = {
  counts: Record<CountKey, number>;
  currentProducts: Array<{
    product_id: number;
    serial_number: string;
    product_name: string;
    category_name: string;
    workshop_name: string;
    status: string;
    current_section_name: string | null;
    current_brigade_name: string | null;
    operation_started_at: string | null;
    snapshot_created_at: string | null;
  }>;
  monthlyKpi: Array<{
    month_bucket: string;
    workshop_id: number;
    product_type_id: number;
    built_count: number;
    avg_build_hours: number | null;
    passed_tests_products: number;
  }>;
  warnings: string[];
};

export type PersonnelData = {
  employees: Array<{
    employee_id: number;
    personnel_no: string;
    last_name: string;
    first_name: string;
    middle_name: string | null;
    birth_date: string;
    sex: string;
    personnel_group_code: string;
    specialization_id: number;
    education: string | null;
    email: string | null;
    phone: string | null;
    hire_date: string;
    dismissal_date: string | null;
    note: string | null;
  }>;
  unitAssignments: Array<{
    employee_unit_assignment_id: number;
    employee_id: number;
    workshop_id: number | null;
    section_id: number | null;
    laboratory_id: number | null;
    position_title: string;
    start_date: string;
    end_date: string | null;
    is_primary: boolean;
  }>;
  qualifications: Array<{
    employee_qualification_id: number;
    employee_id: number;
    qualification_type_id: number;
    qualification_level: number | null;
    issued_on: string | null;
    expires_on: string | null;
    is_current: boolean;
  }>;
  certifications: Array<{
    employee_certification_id: number;
    employee_id: number;
    certification_type_id: number;
    certificate_no: string | null;
    issued_on: string | null;
    expires_on: string | null;
    is_current: boolean;
  }>;
  grades: Array<{
    employee_grade_history_id: number;
    employee_id: number;
    tariff_grade: number | null;
    engineering_category: string | null;
    valid_from: string;
    valid_to: string | null;
  }>;
  qualificationTypes: Array<{
    qualification_type_id: number;
    qualification_name: string;
    qualification_group: string;
    description: string | null;
  }>;
  certificationTypes: Array<{
    certification_type_id: number;
    certification_name: string;
    certification_scope: string;
    description: string | null;
  }>;
  specializations: Array<{
    specialization_id: number;
    personnel_group_code: string;
    specialization_name: string;
  }>;
  warnings: string[];
};

export type StructureData = {
  workshops: Array<{
    workshop_id: number;
    workshop_code: string;
    workshop_name: string;
    is_active: boolean;
  }>;
  sections: Array<{
    section_id: number;
    workshop_id: number;
    section_code: string;
    section_name: string;
    is_active: boolean;
  }>;
  brigades: Array<{
    brigade_id: number;
    section_id: number;
    brigade_code: string;
    brigade_name: string;
    start_date: string;
    end_date: string | null;
  }>;
  brigadeMemberships: Array<{
    brigade_id: number;
    employee_id: number;
    start_date: string;
    end_date: string | null;
    role_name: string;
  }>;
  laboratories: Array<{
    laboratory_id: number;
    laboratory_code: string;
    laboratory_name: string;
    laboratory_type: string;
    is_active: boolean;
  }>;
  workshopLinks: Array<{
    workshop_id: number;
    laboratory_id: number;
    since_date: string;
  }>;
  warnings: string[];
};

export type ProductionData = {
  workshops: Array<{
    workshop_id: number;
    workshop_code: string;
    workshop_name: string;
  }>;
  productTypes: Array<{
    product_type_id: number;
    type_code: string;
    product_name: string;
  }>;
  products: Array<{
    product_id: number;
    serial_number: string;
    product_type_id: number;
    workshop_id: number;
    manufacturing_started_at: string;
    manufacturing_finished_at: string | null;
    status: string;
    factory_acceptance_no: string | null;
    note: string | null;
  }>;
  operations: Array<{
    product_section_operation_id: number;
    product_id: number;
    section_id: number;
    brigade_id: number;
    operation_started_at: string;
    operation_finished_at: string | null;
    status: string;
  }>;
  operationWorks: Array<{
    operation_work_id: number;
    product_section_operation_id: number;
    work_type_id: number;
    work_order: number;
    work_started_at: string;
    work_finished_at: string | null;
    note: string | null;
  }>;
  plans: Array<{
    product_operation_plan_id: number;
    product_id: number;
    route_step_id: number;
    section_id: number;
    planned_brigade_id: number | null;
    planned_start_at: string | null;
    planned_finish_at: string | null;
    planned_workers_count: number | null;
    plan_status: string;
  }>;
  components: Array<{
    component_id: number;
    component_code: string;
    component_name: string;
    component_group: string;
    unit_of_measure: string;
    serial_tracking: boolean;
    is_active: boolean;
  }>;
  bom: Array<{
    product_type_bom_id: number;
    product_type_id: number;
    component_id: number;
    quantity_per_unit: number;
    is_mandatory: boolean;
    valid_from: string;
    valid_to: string | null;
  }>;
  installations: Array<{
    product_component_installation_id: number;
    product_id: number;
    component_id: number;
    component_serial_no: string | null;
    quantity_installed: number;
    installed_at: string;
    removed_at: string | null;
    section_id: number | null;
  }>;
  statusTransitions: Array<{
    from_status: string;
    to_status: string;
  }>;
  warnings: string[];
};

export type TestingData = {
  products: Array<{
    product_id: number;
    serial_number: string;
  }>;
  laboratories: Array<{
    laboratory_id: number;
    laboratory_code: string;
    laboratory_name: string;
    laboratory_type: string;
  }>;
  tests: Array<{
    test_id: number;
    product_id: number;
    laboratory_id: number;
    test_name: string;
    started_at: string;
    ended_at: string | null;
    result: string;
    protocol_no: string | null;
    test_type_id: number | null;
    test_program_id: number | null;
    overall_conclusion: string | null;
    note: string | null;
  }>;
  measurements: Array<{
    measurement_id: number;
    test_id: number;
    parameter_name: string;
    measured_value_numeric: number | null;
    measured_value_text: string | null;
    measurement_unit: string | null;
    measured_at: string;
  }>;
  failures: Array<{
    test_failure_id: number;
    test_id: number;
    failure_reason_id: number;
    detected_at: string;
    description: string | null;
  }>;
  programs: Array<{
    test_program_id: number;
    program_code: string;
    program_name: string;
    version_no: number;
    is_active: boolean;
    valid_from: string;
    valid_to: string | null;
  }>;
  steps: Array<{
    test_program_step_id: number;
    test_program_id: number;
    step_no: number;
    test_type_id: number;
    planned_duration_hours: number | null;
    is_required: boolean;
  }>;
  equipment: Array<{
    equipment_id: number;
    laboratory_id: number;
    inventory_no: string;
    equipment_name: string;
    is_active: boolean;
  }>;
  testTesters: Array<{
    test_id: number;
    employee_id: number;
    role_in_test: string;
  }>;
  testEquipment: Array<{
    test_id: number;
    equipment_id: number;
    usage_note: string | null;
  }>;
  failureReasons: Array<{
    failure_reason_id: number;
    failure_reason_name: string;
    severity_code: string;
    description: string | null;
  }>;
  warnings: string[];
};

export type SecurityData = {
  roleCatalog: Array<{
    role_code: string;
    role_name: string;
    description: string | null;
  }>;
  auditLog: Array<{
    audit_id: number;
    changed_at: string;
    changed_by: string;
    table_name: string;
    operation: string;
    entity_key: string | null;
  }>;
  auditFindings: Array<{
    audit_finding_id: number;
    auditor_user_id: string;
    target_table: string;
    entity_key: string;
    finding_status: string;
    severity_code: string;
    note: string;
    resolution_note: string | null;
    updated_at: string;
    resolved_at: string | null;
  }>;
  profiles: IdentityProfile[];
  employees: Array<{
    employee_id: number;
    personnel_no: string;
    last_name: string;
    first_name: string;
    middle_name: string | null;
  }>;
  warnings: string[];
};

export type ReportsData = {
  workshops: Array<{
    workshop_id: number;
    workshop_code: string;
    workshop_name: string;
  }>;
  sections: Array<{
    section_id: number;
    workshop_id: number;
    section_code: string;
    section_name: string;
  }>;
  laboratories: Array<{
    laboratory_id: number;
    laboratory_code: string;
    laboratory_name: string;
    laboratory_type: string;
  }>;
  productCategories: Array<{
    category_id: number;
    category_code: string;
    category_name: string;
  }>;
  productSubcategories: Array<{
    subcategory_id: number;
    category_id: number;
    subcategory_name: string;
  }>;
  productTypes: Array<{
    product_type_id: number;
    type_code: string;
    product_name: string;
    category_id: number;
    subcategory_id: number | null;
    default_workshop_id: number;
    designation: string | null;
    introduced_at: string | null;
    retired_at: string | null;
    is_active: boolean;
    detail_summary: string | null;
  }>;
  products: Array<{
    product_id: number;
    serial_number: string;
    product_type_id: number;
    workshop_id: number;
    manufacturing_started_at: string;
    manufacturing_finished_at: string | null;
    status: string;
  }>;
  operations: Array<{
    product_section_operation_id: number;
    product_id: number;
    route_step_id: number | null;
    section_id: number;
    brigade_id: number;
    planned_sequence_no: number | null;
    operation_started_at: string;
    operation_finished_at: string | null;
    status: string;
  }>;
  operationWorks: Array<{
    operation_work_id: number;
    product_section_operation_id: number;
    work_type_id: number;
    work_order: number;
    work_started_at: string;
    work_finished_at: string | null;
  }>;
  workTypes: Array<{
    work_type_id: number;
    work_name: string;
    planned_norm_hours: number | null;
  }>;
  brigades: Array<{
    brigade_id: number;
    section_id: number;
    brigade_code: string;
    brigade_name: string;
    start_date: string;
    end_date: string | null;
  }>;
  brigadeMemberships: Array<{
    brigade_id: number;
    employee_id: number;
    start_date: string;
    end_date: string | null;
    role_name: string;
  }>;
  brigadeLeaderAssignments: Array<{
    brigade_id: number;
    employee_id: number;
    start_date: string;
    end_date: string | null;
  }>;
  masterAssignments: Array<{
    section_id: number;
    employee_id: number;
    start_date: string;
    end_date: string | null;
  }>;
  sectionHeadAssignments: Array<{
    section_id: number;
    employee_id: number;
    start_date: string;
    end_date: string | null;
  }>;
  workshopHeadAssignments: Array<{
    workshop_id: number;
    employee_id: number;
    start_date: string;
    end_date: string | null;
  }>;
  employees: Array<{
    employee_id: number;
    personnel_no: string;
    last_name: string;
    first_name: string;
    middle_name: string | null;
    birth_date: string;
    sex: string;
    personnel_group_code: string;
    specialization_id: number;
    hire_date: string;
    dismissal_date: string | null;
  }>;
  specializations: Array<{
    specialization_id: number;
    personnel_group_code: string;
    specialization_name: string;
  }>;
  unitAssignments: Array<{
    employee_unit_assignment_id: number;
    employee_id: number;
    workshop_id: number | null;
    section_id: number | null;
    laboratory_id: number | null;
    position_title: string;
    start_date: string;
    end_date: string | null;
    is_primary: boolean;
  }>;
  movements: Array<{
    movement_id: number;
    employee_id: number;
    movement_type: string;
    movement_date: string;
    from_workshop_id: number | null;
    from_section_id: number | null;
    from_laboratory_id: number | null;
    to_workshop_id: number | null;
    to_section_id: number | null;
    to_laboratory_id: number | null;
    old_position_title: string | null;
    new_position_title: string | null;
    note: string | null;
  }>;
  tests: Array<{
    test_id: number;
    product_id: number;
    laboratory_id: number;
    test_name: string;
    started_at: string;
    ended_at: string | null;
    result: string;
    protocol_no: string | null;
  }>;
  testTesters: Array<{
    test_id: number;
    employee_id: number;
    role_in_test: string;
  }>;
  testEquipment: Array<{
    test_id: number;
    equipment_id: number;
    usage_note: string | null;
  }>;
  equipment: Array<{
    equipment_id: number;
    laboratory_id: number;
    equipment_type_id: number;
    inventory_no: string;
    equipment_name: string;
    is_active: boolean;
  }>;
  warnings: string[];
};

export type UpdateMyProfileInput = {
  displayName: string | null;
};

export type LinkUserProfileInput = {
  userId: string;
  employeeId: number;
  displayName: string | null;
  isActive: boolean;
};

export type CreateAuditFindingInput = {
  targetTable: string;
  entityKey: string;
  severityCode: string;
  note: string;
  contextPayload?: Record<string, unknown> | null;
};

export type UpdateAuditFindingInput = {
  auditFindingId: number;
  findingStatus?: string | null;
  severityCode?: string | null;
  note?: string | null;
  resolutionNote?: string | null;
};

export type UpsertEmployeeQualificationInput = {
  employeeId: number;
  qualificationTypeId: number;
  qualificationLevel: number | null;
  issuedOn: string | null;
  expiresOn: string | null;
  isCurrent: boolean;
  note?: string | null;
};

export type UpsertEmployeeCertificationInput = {
  employeeId: number;
  certificationTypeId: number;
  certificateNo: string | null;
  issuedOn: string | null;
  expiresOn: string | null;
  isCurrent: boolean;
  note?: string | null;
};

export type AddTestMeasurementInput = {
  testId: number;
  equipmentId: number;
  parameterName: string;
  measuredValueNumeric: number | null;
  measuredValueText: string | null;
  measurementUnit: string | null;
  lowerTolerance: number | null;
  upperTolerance: number | null;
  measuredAt: string;
  note?: string | null;
};

export type AddTestFailureInput = {
  testId: number;
  failureReasonId: number;
  detectedAt: string;
  description: string;
};

export type UpdateProductStatusInput = {
  productId: number;
  newStatus: string;
  reason?: string | null;
};

export type UpsertProductOperationPlanInput = {
  productId: number;
  routeStepId: number;
  sectionId: number;
  plannedBrigadeId: number | null;
  plannedStartAt: string | null;
  plannedFinishAt: string | null;
  plannedLaborHours: number | null;
  plannedWorkersCount: number | null;
  planStatus: string;
  planNote?: string | null;
};

export type AddProductComponentInstallationInput = {
  productId: number;
  componentId: number;
  componentSerialNo: string | null;
  quantityInstalled: number;
  installedAt: string;
  sectionId: number;
  note?: string | null;
};

export type CreateEmployeeInput = {
  personnelNo: string;
  lastName: string;
  firstName: string;
  middleName: string | null;
  birthDate: string;
  sex: "М" | "Ж";
  hireDate: string;
  dismissalDate: string | null;
  personnelGroupCode: "ENGINEERING" | "WORKER" | "TESTER";
  specializationId: number;
  education: string | null;
  phone: string | null;
  email: string | null;
  note: string | null;
};

export type CreateProductInput = {
  serialNumber: string;
  productTypeId: number;
  workshopId: number;
  manufacturingStartedAt: string;
  manufacturingFinishedAt: string | null;
  status: string;
  factoryAcceptanceNo: string | null;
  note: string | null;
};

export type CreateTestInput = {
  productId: number;
  laboratoryId: number;
  testName: string;
  startedAt: string;
  endedAt: string | null;
  result: "IN_PROGRESS" | "PASSED" | "FAILED" | "PARTIAL" | "CANCELLED";
  protocolNo: string | null;
  note: string | null;
};

type IdentityRoleFallbackRow = Omit<IdentityRole, "role_name">;

const INVALID_SCHEMA_WARNING =
  "Supabase REST API не видит схему `air_enterprise`. Добавьте ее в Dashboard -> Settings -> API -> Exposed schemas, убедитесь что SQL применен к этому же проекту, затем перезагрузите приложение.";

function pushWarning(warnings: string[], warning: string | null) {
  if (!warning || warnings.includes(warning)) {
    return;
  }

  warnings.push(warning);
}

function collectError(label: string, error: { message: string } | null) {
  if (!error) {
    return null;
  }

  const message = error.message.trim();

  if (message.includes("Invalid schema: air_enterprise")) {
    return INVALID_SCHEMA_WARNING;
  }

  if (message.includes("Could not find the function air_enterprise.rpc_")) {
    return `${label}: в этой базе нет нужной серверной процедуры. Примените актуальный SQL patch для текущего проекта Supabase.`;
  }

  if (message.includes("there is no unique or exclusion constraint matching the ON CONFLICT specification")) {
    return `${label}: серверная процедура записи не совпадает с текущими ограничениями таблицы. Примените patch для upsert квалификаций и сертификатов в Supabase SQL Editor.`;
  }

  return `${label}: ${message || "Запрос завершился ошибкой без подробного текста."}`;
}

async function executeRpc<Result>(
  label: string,
  query: PromiseLike<{ data: unknown; error: { message: string } | null }>,
) {
  const { data, error } = await query;
  const warning = collectError(label, error);

  if (warning) {
    throw new Error(explainUserFacingError(warning));
  }

  return data as Result | null;
}

async function executeWrite<Row>(
  label: string,
  query: PromiseLike<{ data: Row | Row[] | null; error: { message: string } | null }>,
) {
  const { data, error } = await query;
  const warning = collectError(label, error);

  if (warning) {
    throw new Error(explainUserFacingError(warning));
  }

  if (Array.isArray(data)) {
    return data[0] ?? null;
  }

  return data ?? null;
}

async function executeDelete(
  label: string,
  query: PromiseLike<{ error: { message: string } | null }>,
) {
  const { error } = await query;
  const warning = collectError(label, error);

  if (warning) {
    throw new Error(explainUserFacingError(warning));
  }
}

type WriteResult<Row> = PromiseLike<{
  data: Row | Row[] | null;
  error: { message: string } | null;
}>;

type WritableQuery<Row> = {
  single(): WriteResult<Row>;
};

type WritableTable<Row> = {
  insert(values: Record<string, unknown>): {
    select(columns: string): WritableQuery<Row>;
  };
};

type DeleteResult = PromiseLike<{
  error: { message: string } | null;
}>;

type DeletableTable = {
  delete(): {
    eq(column: string, value: unknown): DeleteResult;
  };
};

function unwrapRpcRow<Row>(label: string, data: Row | Row[] | null | undefined) {
  if (Array.isArray(data)) {
    if (data[0]) {
      return data[0];
    }
  } else if (data) {
    return data;
  }

  throw new Error(`${label}: RPC returned no data.`);
}

async function safeMany<Row>(
  label: string,
  query: PromiseLike<{ data: Row[] | null; error: { message: string } | null }>,
  warnings: string[],
) {
  const { data, error } = await query;
  const warning = collectError(label, error);

  if (warning) {
    pushWarning(warnings, explainUserFacingError(warning));
    return [] as Row[];
  }

  return data ?? [];
}

async function safeCount(
  label: CountKey,
  query: PromiseLike<{ count: number | null; error: { message: string } | null }>,
  warnings: string[],
) {
  const { count, error } = await query;
  const warning = collectError(label, error);

  if (warning) {
    pushWarning(warnings, explainUserFacingError(warning));
    return 0;
  }

  return count ?? 0;
}

function startOfMonthIsoDate(value?: string | Date | null) {
  const now = value ? new Date(value) : new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  return start.toISOString().slice(0, 10);
}

function nextMonthIsoDate(monthStartIsoDate: string) {
  const start = new Date(`${monthStartIsoDate}T00:00:00.000Z`);
  const next = new Date(
    Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1),
  );

  return next.toISOString().slice(0, 10);
}

export async function fetchIdentityData(
  supabase: AirEnterpriseSupabaseClient,
  userId: string,
): Promise<IdentityData> {
  let profile: IdentityProfile | null = null;
  let roles: IdentityRole[] = [];
  const warnings: string[] = [];

  const profileRpc = await supabase.rpc("rpc_my_profile");
  if (!profileRpc.error && Array.isArray(profileRpc.data) && profileRpc.data[0]) {
    profile = profileRpc.data[0] as IdentityProfile;
  } else {
    const profileFallback = await supabase
      .from("user_profiles")
      .select("user_id, employee_id, email, display_name, is_active, created_at, updated_at")
      .eq("user_id", userId)
      .maybeSingle();

    if (profileFallback.error) {
      const warning = collectError("user_profiles", profileFallback.error);
      pushWarning(warnings, warning);
    } else {
      profile = profileFallback.data as IdentityProfile | null;
    }
  }

  const rolesRpc = await supabase.rpc("rpc_my_roles");
  if (!rolesRpc.error && Array.isArray(rolesRpc.data)) {
    roles = rolesRpc.data as IdentityRole[];
  } else {
    const roleRows = await safeMany<IdentityRoleFallbackRow>(
      "user_role_assignments",
      supabase
        .from("user_role_assignments")
        .select("role_code, valid_from, valid_to, is_active")
        .eq("user_id", userId)
        .eq("is_active", true)
        .order("valid_from", { ascending: false }),
      warnings,
    );

    roles = roleRows.map((role) => ({
      ...role,
      role_name: null,
    }));
  }

  const scopes = await safeMany<IdentityScope>(
    "user_scope_assignments",
    supabase
      .from("user_scope_assignments")
      .select(
        "scope_assignment_id, role_code, workshop_id, section_id, laboratory_id, brigade_id, employee_id, valid_from, valid_to, is_active",
      )
      .eq("user_id", userId)
      .eq("is_active", true)
      .order("created_at", { ascending: false }),
    warnings,
  );

  return { profile, roles, scopes };
}

async function fetchOverviewSnapshotFallback(
  supabase: AirEnterpriseSupabaseClient,
  warnings: string[],
) {
  const products = await safeMany<{
    product_id: number;
    serial_number: string;
    product_type_id: number;
    workshop_id: number;
    status: string;
    manufacturing_started_at: string;
  }>(
    "products_fallback",
    supabase
      .from("products")
      .select(
        "product_id, serial_number, product_type_id, workshop_id, status, manufacturing_started_at",
      )
      .order("manufacturing_started_at", { ascending: false })
      .limit(8),
    warnings,
  );

  const productTypes = await safeMany<{
    product_type_id: number;
    product_name: string;
    category_id: number;
  }>(
    "product_types",
    supabase.from("product_types").select("product_type_id, product_name, category_id"),
    warnings,
  );

  const categories = await safeMany<{
    category_id: number;
    category_name: string;
  }>(
    "product_categories",
    supabase.from("product_categories").select("category_id, category_name"),
    warnings,
  );

  const workshops = await safeMany<{
    workshop_id: number;
    workshop_name: string;
  }>(
    "workshops",
    supabase.from("workshops").select("workshop_id, workshop_name"),
    warnings,
  );

  const typeMap = new Map(productTypes.map((item) => [item.product_type_id, item]));
  const categoryMap = new Map(categories.map((item) => [item.category_id, item.category_name]));
  const workshopMap = new Map(
    workshops.map((item) => [item.workshop_id, item.workshop_name]),
  );

  return products.map((product) => {
    const type = typeMap.get(product.product_type_id);

    return {
      product_id: product.product_id,
      serial_number: product.serial_number,
      product_name: type?.product_name ?? `Тип ${product.product_type_id}`,
      category_name: categoryMap.get(type?.category_id ?? -1) ?? "—",
      workshop_name: workshopMap.get(product.workshop_id) ?? `Цех ${product.workshop_id}`,
      status: product.status,
      current_section_name: null,
      current_brigade_name: null,
      operation_started_at: product.manufacturing_started_at,
      snapshot_created_at: new Date().toISOString(),
    };
  });
}

async function fetchOverviewKpiFallback(
  supabase: AirEnterpriseSupabaseClient,
  warnings: string[],
) {
  const latestFinishedProducts = await safeMany<{
    manufacturing_finished_at: string | null;
  }>(
    "overview_kpi_latest_month",
    supabase
      .from("products")
      .select("manufacturing_finished_at")
      .not("manufacturing_finished_at", "is", null)
      .order("manufacturing_finished_at", { ascending: false })
      .limit(1),
    warnings,
  );

  const monthStart = startOfMonthIsoDate(
    latestFinishedProducts[0]?.manufacturing_finished_at,
  );
  const nextMonthStart = nextMonthIsoDate(monthStart);
  const products = await safeMany<{
    product_id: number;
    workshop_id: number;
    product_type_id: number;
    manufacturing_started_at: string | null;
    manufacturing_finished_at: string | null;
    status: string;
  }>(
    "monthly_products_fallback",
      supabase
      .from("products")
      .select(
        "product_id, workshop_id, product_type_id, manufacturing_started_at, manufacturing_finished_at, status",
      )
      .gte("manufacturing_finished_at", `${monthStart}T00:00:00.000Z`)
      .lt("manufacturing_finished_at", `${nextMonthStart}T00:00:00.000Z`)
      .limit(150),
    warnings,
  );

  const productIds = products.map((product) => product.product_id);
  const passedTests =
    productIds.length > 0
      ? await safeMany<{ product_id: number }>(
          "tests_fallback",
          supabase
            .from("tests")
            .select("product_id")
            .in("product_id", productIds)
            .eq("result", "PASSED"),
          warnings,
        )
      : [];

  const passedSet = new Set(passedTests.map((test) => test.product_id));
  const groups = new Map<string, OverviewData["monthlyKpi"][number]>();

  products.forEach((product) => {
    const key = `${product.workshop_id}-${product.product_type_id}`;
    const existing = groups.get(key) ?? {
      month_bucket: monthStart,
      workshop_id: product.workshop_id,
      product_type_id: product.product_type_id,
      built_count: 0,
      avg_build_hours: 0,
      passed_tests_products: 0,
    };

    if (product.status === "COMPLETED" || product.status === "SHIPPED") {
      existing.built_count += 1;
    }

    if (product.manufacturing_started_at && product.manufacturing_finished_at) {
      const started = new Date(product.manufacturing_started_at).getTime();
      const finished = new Date(product.manufacturing_finished_at).getTime();
      existing.avg_build_hours =
        (existing.avg_build_hours ?? 0) + (finished - started) / 3_600_000;
    }

    if (passedSet.has(product.product_id)) {
      existing.passed_tests_products += 1;
    }

    groups.set(key, existing);
  });

  return [...groups.values()].map((row) => ({
    ...row,
    avg_build_hours: row.built_count
      ? Number(((row.avg_build_hours ?? 0) / row.built_count).toFixed(2))
      : null,
  }));
}

export async function fetchOverviewData(
  supabase: AirEnterpriseSupabaseClient,
): Promise<OverviewData> {
  const warnings: string[] = [];

  const [employees, products, tests, sections] = await Promise.all([
    safeCount(
      "employees",
      supabase.from("employees").select("*", { count: "exact", head: true }),
      warnings,
    ),
    safeCount(
      "products",
      supabase.from("products").select("*", { count: "exact", head: true }),
      warnings,
    ),
    safeCount(
      "tests",
      supabase.from("tests").select("*", { count: "exact", head: true }),
      warnings,
    ),
    safeCount(
      "sections",
      supabase.from("sections").select("*", { count: "exact", head: true }),
      warnings,
    ),
  ]);

  let currentProducts: OverviewData["currentProducts"] = [];
  const snapshotRpc = await supabase.rpc("rpc_current_products_snapshot");
  if (
    !snapshotRpc.error &&
    Array.isArray(snapshotRpc.data) &&
    snapshotRpc.data.length > 0
  ) {
    currentProducts = snapshotRpc.data as OverviewData["currentProducts"];
  } else {
    if (snapshotRpc.error) {
      const warning = collectError(
        "rpc_current_products_snapshot",
        snapshotRpc.error,
      );
      pushWarning(warnings, warning);
    }
    currentProducts = await fetchOverviewSnapshotFallback(supabase, warnings);
  }

  let monthlyKpi: OverviewData["monthlyKpi"] = [];
  const kpiRpc = await supabase.rpc("rpc_monthly_production_kpi", {
    p_month: startOfMonthIsoDate(),
  });
  if (!kpiRpc.error && Array.isArray(kpiRpc.data) && kpiRpc.data.length > 0) {
    monthlyKpi = kpiRpc.data as OverviewData["monthlyKpi"];
  } else {
    if (kpiRpc.error) {
      const warning = collectError("rpc_monthly_production_kpi", kpiRpc.error);
      pushWarning(warnings, warning);
    }
    monthlyKpi = await fetchOverviewKpiFallback(supabase, warnings);
  }

  return {
    counts: {
      employees,
      products,
      tests,
      sections,
    },
    currentProducts,
    monthlyKpi,
    warnings,
  };
}

export async function fetchPersonnelData(
  supabase: AirEnterpriseSupabaseClient,
): Promise<PersonnelData> {
  const warnings: string[] = [];

  const [
    employees,
    unitAssignments,
    qualifications,
    certifications,
    grades,
    qualificationTypes,
    certificationTypes,
    specializations,
  ] = await Promise.all([
    safeMany<PersonnelData["employees"][number]>(
      "employees",
      supabase
        .from("employees")
        .select(
          "employee_id, personnel_no, last_name, first_name, middle_name, birth_date, sex, personnel_group_code, specialization_id, education, email, phone, hire_date, dismissal_date, note",
        )
        .order("hire_date", { ascending: false })
        .limit(20),
      warnings,
    ),
    safeMany<PersonnelData["unitAssignments"][number]>(
      "employee_unit_assignments",
      supabase
        .from("employee_unit_assignments")
        .select(
          "employee_unit_assignment_id, employee_id, workshop_id, section_id, laboratory_id, position_title, start_date, end_date, is_primary",
        )
        .order("start_date", { ascending: false })
        .limit(20),
      warnings,
    ),
    safeMany<PersonnelData["qualifications"][number]>(
      "employee_qualifications",
      supabase
        .from("employee_qualifications")
        .select(
          "employee_qualification_id, employee_id, qualification_type_id, qualification_level, issued_on, expires_on, is_current",
        )
        .order("issued_on", { ascending: false })
        .limit(20),
      warnings,
    ),
    safeMany<PersonnelData["certifications"][number]>(
      "employee_certifications",
      supabase
        .from("employee_certifications")
        .select(
          "employee_certification_id, employee_id, certification_type_id, certificate_no, issued_on, expires_on, is_current",
        )
        .order("issued_on", { ascending: false })
        .limit(20),
      warnings,
    ),
    safeMany<PersonnelData["grades"][number]>(
      "employee_grade_history",
      supabase
        .from("employee_grade_history")
        .select(
          "employee_grade_history_id, employee_id, tariff_grade, engineering_category, valid_from, valid_to",
        )
        .order("valid_from", { ascending: false })
        .limit(20),
      warnings,
    ),
    safeMany<PersonnelData["qualificationTypes"][number]>(
      "qualification_types",
      supabase
        .from("qualification_types")
        .select(
          "qualification_type_id, qualification_name, qualification_group, description",
        )
        .order("qualification_name", { ascending: true }),
      warnings,
    ),
    safeMany<PersonnelData["certificationTypes"][number]>(
      "certification_types",
      supabase
        .from("certification_types")
        .select(
          "certification_type_id, certification_name, certification_scope, description",
        )
        .order("certification_name", { ascending: true }),
      warnings,
    ),
    safeMany<PersonnelData["specializations"][number]>(
      "employee_specializations",
      supabase
        .from("employee_specializations")
        .select("specialization_id, personnel_group_code, specialization_name")
        .order("personnel_group_code", { ascending: true })
        .order("specialization_name", { ascending: true }),
      warnings,
    ),
  ]);

  return {
    employees,
    unitAssignments,
    qualifications,
    certifications,
    grades,
    qualificationTypes,
    certificationTypes,
    specializations,
    warnings,
  };
}

export async function fetchStructureData(
  supabase: AirEnterpriseSupabaseClient,
): Promise<StructureData> {
  const warnings: string[] = [];

  const [
    workshops,
    sections,
    brigades,
    brigadeMemberships,
    laboratories,
    workshopLinks,
  ] =
    await Promise.all([
      safeMany<StructureData["workshops"][number]>(
        "workshops",
        supabase
          .from("workshops")
          .select("workshop_id, workshop_code, workshop_name, is_active")
          .order("workshop_code", { ascending: true })
          .limit(20),
        warnings,
      ),
      safeMany<StructureData["sections"][number]>(
        "sections",
        supabase
          .from("sections")
          .select("section_id, workshop_id, section_code, section_name, is_active")
          .order("section_code", { ascending: true })
          .limit(24),
        warnings,
      ),
      safeMany<StructureData["brigades"][number]>(
        "brigades",
        supabase
          .from("brigades")
          .select("brigade_id, section_id, brigade_code, brigade_name, start_date, end_date")
          .order("start_date", { ascending: false })
        .limit(24),
      warnings,
    ),
      safeMany<StructureData["brigadeMemberships"][number]>(
        "brigade_memberships",
        supabase
          .from("brigade_memberships")
          .select("brigade_id, employee_id, start_date, end_date, role_name")
          .order("start_date", { ascending: false })
          .limit(24),
        warnings,
      ),
      safeMany<StructureData["laboratories"][number]>(
        "laboratories",
        supabase
          .from("laboratories")
          .select(
            "laboratory_id, laboratory_code, laboratory_name, laboratory_type, is_active",
          )
          .order("laboratory_code", { ascending: true })
          .limit(20),
        warnings,
      ),
      safeMany<StructureData["workshopLinks"][number]>(
        "workshop_laboratories",
        supabase
          .from("workshop_laboratories")
          .select("workshop_id, laboratory_id, since_date")
          .order("since_date", { ascending: false })
          .limit(24),
        warnings,
      ),
    ]);

  return {
    workshops,
    sections,
    brigades,
    brigadeMemberships,
    laboratories,
    workshopLinks,
    warnings,
  };
}

export async function fetchProductionData(
  supabase: AirEnterpriseSupabaseClient,
): Promise<ProductionData> {
  const warnings: string[] = [];

  const [
    workshops,
    productTypes,
    products,
    operations,
    operationWorks,
    plans,
    components,
    bom,
    installations,
    statusTransitions,
  ] = await Promise.all([
      safeMany<ProductionData["workshops"][number]>(
        "production_workshops",
        supabase
          .from("workshops")
          .select("workshop_id, workshop_code, workshop_name")
          .order("workshop_code", { ascending: true }),
        warnings,
      ),
      safeMany<ProductionData["productTypes"][number]>(
        "production_product_types",
        supabase
          .from("product_types")
          .select("product_type_id, type_code, product_name")
          .order("product_name", { ascending: true }),
        warnings,
      ),
      safeMany<ProductionData["products"][number]>(
        "products",
        supabase
          .from("products")
          .select(
            "product_id, serial_number, product_type_id, workshop_id, manufacturing_started_at, manufacturing_finished_at, status, factory_acceptance_no, note",
          )
          .order("manufacturing_started_at", { ascending: false })
          .limit(24),
        warnings,
      ),
      safeMany<ProductionData["operations"][number]>(
        "product_section_operations",
        supabase
          .from("product_section_operations")
          .select(
            "product_section_operation_id, product_id, section_id, brigade_id, operation_started_at, operation_finished_at, status",
          )
          .order("operation_started_at", { ascending: false })
          .limit(24),
        warnings,
      ),
      safeMany<ProductionData["operationWorks"][number]>(
        "product_section_operation_works",
        supabase
          .from("product_section_operation_works")
          .select(
            "operation_work_id, product_section_operation_id, work_type_id, work_order, work_started_at, work_finished_at, note",
          )
          .order("work_started_at", { ascending: false })
          .limit(36),
        warnings,
      ),
      safeMany<ProductionData["plans"][number]>(
        "product_operation_plans",
        supabase
          .from("product_operation_plans")
          .select(
            "product_operation_plan_id, product_id, route_step_id, section_id, planned_brigade_id, planned_start_at, planned_finish_at, planned_workers_count, plan_status",
          )
          .order("planned_start_at", { ascending: false })
          .limit(24),
        warnings,
      ),
      safeMany<ProductionData["components"][number]>(
        "components",
        supabase
          .from("components")
          .select(
            "component_id, component_code, component_name, component_group, unit_of_measure, serial_tracking, is_active",
          )
          .order("component_code", { ascending: true })
          .limit(24),
        warnings,
      ),
      safeMany<ProductionData["bom"][number]>(
        "product_type_bom",
        supabase
          .from("product_type_bom")
          .select(
            "product_type_bom_id, product_type_id, component_id, quantity_per_unit, is_mandatory, valid_from, valid_to",
          )
          .order("valid_from", { ascending: false })
          .limit(24),
        warnings,
      ),
      safeMany<ProductionData["installations"][number]>(
        "product_component_installations",
        supabase
          .from("product_component_installations")
          .select(
            "product_component_installation_id, product_id, component_id, component_serial_no, quantity_installed, installed_at, removed_at, section_id",
          )
          .order("installed_at", { ascending: false })
          .limit(24),
        warnings,
      ),
      safeMany<ProductionData["statusTransitions"][number]>(
        "product_status_transitions",
        supabase
          .from("product_status_transitions")
          .select("from_status, to_status")
          .order("from_status", { ascending: true }),
        warnings,
      ),
  ]);

  return {
    workshops,
    productTypes,
    products,
    operations,
    operationWorks,
    plans,
    components,
    bom,
    installations,
    statusTransitions,
    warnings,
  };
}

export async function fetchTestingData(
  supabase: AirEnterpriseSupabaseClient,
): Promise<TestingData> {
  const warnings: string[] = [];

  const [
    products,
    laboratories,
    tests,
    measurements,
    failures,
    programs,
    steps,
    equipment,
    testTesters,
    testEquipment,
    failureReasons,
  ] = await Promise.all([
    safeMany<TestingData["products"][number]>(
      "testing_products",
      supabase
        .from("products")
        .select("product_id, serial_number")
        .order("serial_number", { ascending: true })
        .limit(60),
      warnings,
    ),
    safeMany<TestingData["laboratories"][number]>(
      "testing_laboratories",
      supabase
        .from("laboratories")
        .select("laboratory_id, laboratory_code, laboratory_name, laboratory_type")
        .order("laboratory_code", { ascending: true }),
      warnings,
    ),
    safeMany<TestingData["tests"][number]>(
      "tests",
      supabase
        .from("tests")
        .select(
          "test_id, product_id, laboratory_id, test_name, started_at, ended_at, result, protocol_no, test_type_id, test_program_id, overall_conclusion, note",
        )
        .order("started_at", { ascending: false })
        .limit(24),
      warnings,
    ),
    safeMany<TestingData["measurements"][number]>(
      "test_measurements",
      supabase
        .from("test_measurements")
        .select(
          "measurement_id, test_id, parameter_name, measured_value_numeric, measured_value_text, measurement_unit, measured_at",
        )
        .order("measured_at", { ascending: false })
        .limit(24),
      warnings,
    ),
    safeMany<TestingData["failures"][number]>(
      "test_failures",
      supabase
        .from("test_failures")
        .select("test_failure_id, test_id, failure_reason_id, detected_at, description")
        .order("detected_at", { ascending: false })
        .limit(24),
      warnings,
    ),
    safeMany<TestingData["programs"][number]>(
      "test_programs",
      supabase
        .from("test_programs")
        .select(
          "test_program_id, program_code, program_name, version_no, is_active, valid_from, valid_to",
        )
        .order("valid_from", { ascending: false })
        .limit(24),
      warnings,
    ),
    safeMany<TestingData["steps"][number]>(
      "test_program_steps",
      supabase
        .from("test_program_steps")
        .select(
          "test_program_step_id, test_program_id, step_no, test_type_id, planned_duration_hours, is_required",
        )
        .order("step_no", { ascending: true })
        .limit(24),
      warnings,
    ),
    safeMany<TestingData["equipment"][number]>(
      "equipment",
      supabase
        .from("equipment")
        .select(
          "equipment_id, laboratory_id, inventory_no, equipment_name, is_active",
        )
        .order("equipment_name", { ascending: true })
        .limit(40),
      warnings,
    ),
    safeMany<TestingData["testTesters"][number]>(
      "test_testers",
      supabase
        .from("test_testers")
        .select("test_id, employee_id, role_in_test")
        .order("test_id", { ascending: false })
        .limit(40),
      warnings,
    ),
    safeMany<TestingData["testEquipment"][number]>(
      "test_equipment",
      supabase
        .from("test_equipment")
        .select("test_id, equipment_id, usage_note")
        .order("test_id", { ascending: false })
        .limit(40),
      warnings,
    ),
    safeMany<TestingData["failureReasons"][number]>(
      "test_failure_reasons",
      supabase
        .from("test_failure_reasons")
        .select(
          "failure_reason_id, failure_reason_name, severity_code, description",
        )
        .order("failure_reason_name", { ascending: true }),
      warnings,
    ),
  ]);

  return {
    products,
    laboratories,
    tests,
    measurements,
    failures,
    programs,
    steps,
    equipment,
    testTesters,
    testEquipment,
    failureReasons,
    warnings,
  };
}

export async function fetchReportsData(
  supabase: AirEnterpriseSupabaseClient,
): Promise<ReportsData> {
  const warnings: string[] = [];

  const [
    workshops,
    sections,
    laboratories,
    productCategories,
    productSubcategories,
    productTypesRaw,
    products,
    operations,
    operationWorks,
    workTypes,
    brigades,
    brigadeMemberships,
    brigadeLeaderAssignments,
    masterAssignments,
    sectionHeadAssignments,
    workshopHeadAssignments,
    employees,
    specializations,
    unitAssignments,
    movements,
    tests,
    testTesters,
    testEquipment,
    equipment,
    airplaneDetails,
    gliderDetails,
    helicopterDetails,
    hangGliderDetails,
    missileDetails,
    otherDetails,
  ] = await Promise.all([
    safeMany<ReportsData["workshops"][number]>(
      "reports_workshops",
      supabase
        .from("workshops")
        .select("workshop_id, workshop_code, workshop_name")
        .order("workshop_code", { ascending: true }),
      warnings,
    ),
    safeMany<ReportsData["sections"][number]>(
      "reports_sections",
      supabase
        .from("sections")
        .select("section_id, workshop_id, section_code, section_name")
        .order("section_code", { ascending: true }),
      warnings,
    ),
    safeMany<ReportsData["laboratories"][number]>(
      "reports_laboratories",
      supabase
        .from("laboratories")
        .select("laboratory_id, laboratory_code, laboratory_name, laboratory_type")
        .order("laboratory_code", { ascending: true }),
      warnings,
    ),
    safeMany<ReportsData["productCategories"][number]>(
      "reports_product_categories",
      supabase
        .from("product_categories")
        .select("category_id, category_code, category_name")
        .order("category_name", { ascending: true }),
      warnings,
    ),
    safeMany<ReportsData["productSubcategories"][number]>(
      "reports_product_subcategories",
      supabase
        .from("product_subcategories")
        .select("subcategory_id, category_id, subcategory_name")
        .order("subcategory_name", { ascending: true }),
      warnings,
    ),
    safeMany<
      Omit<ReportsData["productTypes"][number], "detail_summary">
    >(
      "reports_product_types",
      supabase
        .from("product_types")
        .select(
          "product_type_id, type_code, product_name, category_id, subcategory_id, default_workshop_id, designation, introduced_at, retired_at, is_active",
        )
        .order("product_name", { ascending: true }),
      warnings,
    ),
    safeMany<ReportsData["products"][number]>(
      "reports_products",
      supabase
        .from("products")
        .select(
          "product_id, serial_number, product_type_id, workshop_id, manufacturing_started_at, manufacturing_finished_at, status",
        )
        .order("manufacturing_started_at", { ascending: false }),
      warnings,
    ),
    safeMany<ReportsData["operations"][number]>(
      "reports_product_section_operations",
      supabase
        .from("product_section_operations")
        .select(
          "product_section_operation_id, product_id, route_step_id, section_id, brigade_id, planned_sequence_no, operation_started_at, operation_finished_at, status",
        )
        .order("operation_started_at", { ascending: false }),
      warnings,
    ),
    safeMany<ReportsData["operationWorks"][number]>(
      "reports_product_section_operation_works",
      supabase
        .from("product_section_operation_works")
        .select(
          "operation_work_id, product_section_operation_id, work_type_id, work_order, work_started_at, work_finished_at",
        )
        .order("work_started_at", { ascending: false }),
      warnings,
    ),
    safeMany<ReportsData["workTypes"][number]>(
      "reports_work_types",
      supabase
        .from("work_types")
        .select("work_type_id, work_name, planned_norm_hours")
        .order("work_name", { ascending: true }),
      warnings,
    ),
    safeMany<ReportsData["brigades"][number]>(
      "reports_brigades",
      supabase
        .from("brigades")
        .select("brigade_id, section_id, brigade_code, brigade_name, start_date, end_date")
        .order("brigade_code", { ascending: true }),
      warnings,
    ),
    safeMany<ReportsData["brigadeMemberships"][number]>(
      "reports_brigade_memberships",
      supabase
        .from("brigade_memberships")
        .select("brigade_id, employee_id, start_date, end_date, role_name")
        .order("start_date", { ascending: false }),
      warnings,
    ),
    safeMany<ReportsData["brigadeLeaderAssignments"][number]>(
      "reports_brigade_leader_assignments",
      supabase
        .from("brigade_leader_assignments")
        .select("brigade_id, employee_id, start_date, end_date")
        .order("start_date", { ascending: false }),
      warnings,
    ),
    safeMany<ReportsData["masterAssignments"][number]>(
      "reports_master_assignments",
      supabase
        .from("master_assignments")
        .select("section_id, employee_id, start_date, end_date")
        .order("start_date", { ascending: false }),
      warnings,
    ),
    safeMany<ReportsData["sectionHeadAssignments"][number]>(
      "reports_section_head_assignments",
      supabase
        .from("section_head_assignments")
        .select("section_id, employee_id, start_date, end_date")
        .order("start_date", { ascending: false }),
      warnings,
    ),
    safeMany<ReportsData["workshopHeadAssignments"][number]>(
      "reports_workshop_head_assignments",
      supabase
        .from("workshop_head_assignments")
        .select("workshop_id, employee_id, start_date, end_date")
        .order("start_date", { ascending: false }),
      warnings,
    ),
    safeMany<ReportsData["employees"][number]>(
      "reports_employees",
      supabase
        .from("employees")
        .select(
          "employee_id, personnel_no, last_name, first_name, middle_name, birth_date, sex, personnel_group_code, specialization_id, hire_date, dismissal_date",
        )
        .order("last_name", { ascending: true }),
      warnings,
    ),
    safeMany<ReportsData["specializations"][number]>(
      "reports_employee_specializations",
      supabase
        .from("employee_specializations")
        .select("specialization_id, personnel_group_code, specialization_name")
        .order("specialization_name", { ascending: true }),
      warnings,
    ),
    safeMany<ReportsData["unitAssignments"][number]>(
      "reports_employee_unit_assignments",
      supabase
        .from("employee_unit_assignments")
        .select(
          "employee_unit_assignment_id, employee_id, workshop_id, section_id, laboratory_id, position_title, start_date, end_date, is_primary",
        )
        .order("start_date", { ascending: false }),
      warnings,
    ),
    safeMany<ReportsData["movements"][number]>(
      "reports_employee_movements",
      supabase
        .from("employee_movements")
        .select(
          "movement_id, employee_id, movement_type, movement_date, from_workshop_id, from_section_id, from_laboratory_id, to_workshop_id, to_section_id, to_laboratory_id, old_position_title, new_position_title, note",
        )
        .order("movement_date", { ascending: false }),
      warnings,
    ),
    safeMany<ReportsData["tests"][number]>(
      "reports_tests",
      supabase
        .from("tests")
        .select(
          "test_id, product_id, laboratory_id, test_name, started_at, ended_at, result, protocol_no",
        )
        .order("started_at", { ascending: false }),
      warnings,
    ),
    safeMany<ReportsData["testTesters"][number]>(
      "reports_test_testers",
      supabase
        .from("test_testers")
        .select("test_id, employee_id, role_in_test"),
      warnings,
    ),
    safeMany<ReportsData["testEquipment"][number]>(
      "reports_test_equipment",
      supabase
        .from("test_equipment")
        .select("test_id, equipment_id, usage_note"),
      warnings,
    ),
    safeMany<ReportsData["equipment"][number]>(
      "reports_equipment",
      supabase
        .from("equipment")
        .select(
          "equipment_id, laboratory_id, equipment_type_id, inventory_no, equipment_name, is_active",
        )
        .order("equipment_name", { ascending: true }),
      warnings,
    ),
    safeMany<{
      product_type_id: number;
      engine_count: number;
      aircraft_role: string;
    }>(
      "reports_airplane_type_details",
      supabase
        .from("airplane_type_details")
        .select("product_type_id, engine_count, aircraft_role"),
      warnings,
    ),
    safeMany<{
      product_type_id: number;
      wingspan_m: number;
      seats_count: number;
      glider_class: string | null;
    }>(
      "reports_glider_type_details",
      supabase
        .from("glider_type_details")
        .select("product_type_id, wingspan_m, seats_count, glider_class"),
      warnings,
    ),
    safeMany<{
      product_type_id: number;
      rotor_count: number;
      engine_count: number;
      payload_kg: number | null;
    }>(
      "reports_helicopter_type_details",
      supabase
        .from("helicopter_type_details")
        .select("product_type_id, rotor_count, engine_count, payload_kg"),
      warnings,
    ),
    safeMany<{
      product_type_id: number;
      wingspan_m: number;
      wing_type: string;
      max_pilot_weight_kg: number | null;
    }>(
      "reports_hang_glider_type_details",
      supabase
        .from("hang_glider_type_details")
        .select("product_type_id, wingspan_m, wing_type, max_pilot_weight_kg"),
      warnings,
    ),
    safeMany<{
      product_type_id: number;
      missile_role: string;
      charge_power: number;
      range_km: number | null;
    }>(
      "reports_missile_type_details",
      supabase
        .from("missile_type_details")
        .select("product_type_id, missile_role, charge_power, range_km"),
      warnings,
    ),
    safeMany<{
      product_type_id: number;
      main_parameter_name: string;
      main_parameter_value: string;
    }>(
      "reports_other_product_type_details",
      supabase
        .from("other_product_type_details")
        .select("product_type_id, main_parameter_name, main_parameter_value"),
      warnings,
    ),
  ]);

  const detailSummaryMap = new Map<number, string>();

  airplaneDetails.forEach((detail) => {
    detailSummaryMap.set(
      detail.product_type_id,
      `${detail.engine_count} двиг. • ${detail.aircraft_role}`,
    );
  });
  gliderDetails.forEach((detail) => {
    detailSummaryMap.set(
      detail.product_type_id,
      `${detail.wingspan_m} м • ${detail.seats_count} мест`,
    );
  });
  helicopterDetails.forEach((detail) => {
    detailSummaryMap.set(
      detail.product_type_id,
      `${detail.rotor_count} винт. • ${detail.engine_count} двиг.`,
    );
  });
  hangGliderDetails.forEach((detail) => {
    detailSummaryMap.set(
      detail.product_type_id,
      `${detail.wing_type} • ${detail.wingspan_m} м`,
    );
  });
  missileDetails.forEach((detail) => {
    const rangePart = detail.range_km != null ? ` • ${detail.range_km} км` : "";
    detailSummaryMap.set(
      detail.product_type_id,
      `${detail.missile_role} • заряд ${detail.charge_power}${rangePart}`,
    );
  });
  otherDetails.forEach((detail) => {
    detailSummaryMap.set(
      detail.product_type_id,
      `${detail.main_parameter_name}: ${detail.main_parameter_value}`,
    );
  });

  const productTypes = productTypesRaw.map((productType) => ({
    ...productType,
    detail_summary: detailSummaryMap.get(productType.product_type_id) ?? null,
  }));

  return {
    workshops,
    sections,
    laboratories,
    productCategories,
    productSubcategories,
    productTypes,
    products,
    operations,
    operationWorks,
    workTypes,
    brigades,
    brigadeMemberships,
    brigadeLeaderAssignments,
    masterAssignments,
    sectionHeadAssignments,
    workshopHeadAssignments,
    employees,
    specializations,
    unitAssignments,
    movements,
    tests,
    testTesters,
    testEquipment,
    equipment,
    warnings,
  };
}

export async function fetchSecurityData(
  supabase: AirEnterpriseSupabaseClient,
  options?: { includeManagementData?: boolean; includeAuditLog?: boolean },
): Promise<SecurityData> {
  const warnings: string[] = [];

  const includeManagementData = options?.includeManagementData ?? false;
  const includeAuditLog = options?.includeAuditLog ?? false;

  const [roleCatalog, auditLog, auditFindings, profiles, employees] =
    await Promise.all([
    safeMany<SecurityData["roleCatalog"][number]>(
      "app_roles",
      supabase
        .from("app_roles")
        .select("role_code, role_name, description")
        .order("role_name", { ascending: true }),
      warnings,
    ),
    includeAuditLog
      ? safeMany<SecurityData["auditLog"][number]>(
          "audit_log",
          supabase
            .from("audit_log")
            .select(
              "audit_id, changed_at, changed_by, table_name, operation, entity_key",
            )
            .order("changed_at", { ascending: false })
            .limit(50),
          warnings,
        )
      : Promise.resolve([] as SecurityData["auditLog"]),
    includeAuditLog
      ? safeMany<SecurityData["auditFindings"][number]>(
          "audit_findings",
          supabase
            .from("audit_findings")
            .select(
              "audit_finding_id, auditor_user_id, target_table, entity_key, finding_status, severity_code, note, resolution_note, updated_at, resolved_at",
            )
            .order("updated_at", { ascending: false })
            .limit(50),
          warnings,
        )
      : Promise.resolve([] as SecurityData["auditFindings"]),
    includeManagementData
      ? safeMany<SecurityData["profiles"][number]>(
          "user_profiles",
          supabase
            .from("user_profiles")
            .select(
              "user_id, employee_id, email, display_name, is_active, created_at, updated_at",
            )
            .order("updated_at", { ascending: false })
            .limit(50),
          warnings,
        )
      : Promise.resolve([] as SecurityData["profiles"]),
    includeManagementData
      ? safeMany<SecurityData["employees"][number]>(
          "employees_security",
          supabase
            .from("employees")
            .select(
              "employee_id, personnel_no, last_name, first_name, middle_name",
            )
            .order("hire_date", { ascending: false })
            .limit(100),
          warnings,
        )
      : Promise.resolve([] as SecurityData["employees"]),
    ]);

  return { roleCatalog, auditLog, auditFindings, profiles, employees, warnings };
}

export async function updateMyProfile(
  supabase: AirEnterpriseSupabaseClient,
  input: UpdateMyProfileInput,
) {
  const result = await executeRpc<IdentityProfile | IdentityProfile[]>(
    "rpc_update_my_profile",
    supabase.rpc("rpc_update_my_profile", {
      p_display_name: input.displayName,
    }),
  );

  return unwrapRpcRow<IdentityProfile>("rpc_update_my_profile", result);
}

export async function linkUserProfile(
  supabase: AirEnterpriseSupabaseClient,
  input: LinkUserProfileInput,
) {
  const result = await executeRpc<IdentityProfile | IdentityProfile[]>(
    "rpc_admin_link_user_profile",
    supabase.rpc("rpc_admin_link_user_profile", {
      p_user_id: input.userId,
      p_employee_id: input.employeeId,
      p_display_name: input.displayName,
      p_is_active: input.isActive,
    }),
  );

  return unwrapRpcRow<IdentityProfile>("rpc_admin_link_user_profile", result);
}

export async function createAuditFinding(
  supabase: AirEnterpriseSupabaseClient,
  input: CreateAuditFindingInput,
) {
  const result = await executeRpc<
    SecurityData["auditFindings"][number] | SecurityData["auditFindings"][number][]
  >(
    "rpc_create_audit_finding",
    supabase.rpc("rpc_create_audit_finding", {
      p_target_table: input.targetTable,
      p_entity_key: input.entityKey,
      p_severity_code: input.severityCode,
      p_note: input.note,
      p_context_payload: input.contextPayload ?? {},
    }),
  );

  return unwrapRpcRow<SecurityData["auditFindings"][number]>(
    "rpc_create_audit_finding",
    result,
  );
}

export async function updateAuditFinding(
  supabase: AirEnterpriseSupabaseClient,
  input: UpdateAuditFindingInput,
) {
  const result = await executeRpc<
    SecurityData["auditFindings"][number] | SecurityData["auditFindings"][number][]
  >(
    "rpc_update_audit_finding",
    supabase.rpc("rpc_update_audit_finding", {
      p_audit_finding_id: input.auditFindingId,
      p_finding_status: input.findingStatus ?? null,
      p_severity_code: input.severityCode ?? null,
      p_note: input.note ?? null,
      p_resolution_note: input.resolutionNote ?? null,
    }),
  );

  return unwrapRpcRow<SecurityData["auditFindings"][number]>(
    "rpc_update_audit_finding",
    result,
  );
}

export async function deleteAuditFinding(
  supabase: AirEnterpriseSupabaseClient,
  auditFindingId: number,
) {
  await executeDelete(
    "audit_findings_delete",
    (supabase.from("audit_findings") as unknown as DeletableTable)
      .delete()
      .eq("audit_finding_id", auditFindingId),
  );
}

export async function deleteEmployee(
  supabase: AirEnterpriseSupabaseClient,
  employeeId: number,
) {
  await executeDelete(
    "employees_delete",
    (supabase.from("employees") as unknown as DeletableTable)
      .delete()
      .eq("employee_id", employeeId),
  );
}

export async function upsertEmployeeQualification(
  supabase: AirEnterpriseSupabaseClient,
  input: UpsertEmployeeQualificationInput,
) {
  await executeRpc(
    "rpc_upsert_employee_qualification",
    supabase.rpc("rpc_upsert_employee_qualification", {
      p_employee_id: input.employeeId,
      p_qualification_type_id: input.qualificationTypeId,
      p_qualification_level: input.qualificationLevel,
      p_issued_on: input.issuedOn,
      p_expires_on: input.expiresOn,
      p_is_current: input.isCurrent,
      p_note: input.note ?? null,
    }),
  );
}

export async function deleteEmployeeQualification(
  supabase: AirEnterpriseSupabaseClient,
  employeeQualificationId: number,
) {
  await executeDelete(
    "employee_qualifications_delete",
    (supabase.from("employee_qualifications") as unknown as DeletableTable)
      .delete()
      .eq("employee_qualification_id", employeeQualificationId),
  );
}

export async function upsertEmployeeCertification(
  supabase: AirEnterpriseSupabaseClient,
  input: UpsertEmployeeCertificationInput,
) {
  await executeRpc(
    "rpc_upsert_employee_certification",
    supabase.rpc("rpc_upsert_employee_certification", {
      p_employee_id: input.employeeId,
      p_certification_type_id: input.certificationTypeId,
      p_certificate_no: input.certificateNo,
      p_issued_on: input.issuedOn,
      p_expires_on: input.expiresOn,
      p_is_current: input.isCurrent,
      p_note: input.note ?? null,
    }),
  );
}

export async function deleteEmployeeCertification(
  supabase: AirEnterpriseSupabaseClient,
  employeeCertificationId: number,
) {
  await executeDelete(
    "employee_certifications_delete",
    (supabase.from("employee_certifications") as unknown as DeletableTable)
      .delete()
      .eq("employee_certification_id", employeeCertificationId),
  );
}

export async function deleteProduct(
  supabase: AirEnterpriseSupabaseClient,
  productId: number,
) {
  await executeDelete(
    "products_delete",
    (supabase.from("products") as unknown as DeletableTable)
      .delete()
      .eq("product_id", productId),
  );
}

export async function deleteProductOperationPlan(
  supabase: AirEnterpriseSupabaseClient,
  productOperationPlanId: number,
) {
  await executeDelete(
    "product_operation_plans_delete",
    (supabase.from("product_operation_plans") as unknown as DeletableTable)
      .delete()
      .eq("product_operation_plan_id", productOperationPlanId),
  );
}

export async function deleteProductComponentInstallation(
  supabase: AirEnterpriseSupabaseClient,
  productComponentInstallationId: number,
) {
  await executeDelete(
    "product_component_installations_delete",
    (supabase.from(
      "product_component_installations",
    ) as unknown as DeletableTable)
      .delete()
      .eq("product_component_installation_id", productComponentInstallationId),
  );
}

export async function addTestMeasurement(
  supabase: AirEnterpriseSupabaseClient,
  input: AddTestMeasurementInput,
) {
  await executeRpc(
    "rpc_add_test_measurement",
    supabase.rpc("rpc_add_test_measurement", {
      p_test_id: input.testId,
      p_equipment_id: input.equipmentId,
      p_parameter_name: input.parameterName,
      p_measured_value_numeric: input.measuredValueNumeric,
      p_measured_value_text: input.measuredValueText,
      p_measurement_unit: input.measurementUnit,
      p_lower_tolerance: input.lowerTolerance,
      p_upper_tolerance: input.upperTolerance,
      p_measured_at: input.measuredAt,
      p_note: input.note ?? null,
    }),
  );
}

export async function deleteTestMeasurement(
  supabase: AirEnterpriseSupabaseClient,
  measurementId: number,
) {
  await executeDelete(
    "test_measurements_delete",
    (supabase.from("test_measurements") as unknown as DeletableTable)
      .delete()
      .eq("measurement_id", measurementId),
  );
}

export async function addTestFailure(
  supabase: AirEnterpriseSupabaseClient,
  input: AddTestFailureInput,
) {
  await executeRpc(
    "rpc_add_test_failure",
    supabase.rpc("rpc_add_test_failure", {
      p_test_id: input.testId,
      p_failure_reason_id: input.failureReasonId,
      p_detected_at: input.detectedAt,
      p_description: input.description,
    }),
  );
}

export async function deleteTestFailure(
  supabase: AirEnterpriseSupabaseClient,
  testFailureId: number,
) {
  await executeDelete(
    "test_failures_delete",
    (supabase.from("test_failures") as unknown as DeletableTable)
      .delete()
      .eq("test_failure_id", testFailureId),
  );
}

export async function updateProductStatus(
  supabase: AirEnterpriseSupabaseClient,
  input: UpdateProductStatusInput,
) {
  await executeRpc(
    "rpc_update_product_status",
    supabase.rpc("rpc_update_product_status", {
      p_product_id: input.productId,
      p_new_status: input.newStatus,
      p_reason: input.reason ?? null,
    }),
  );
}

export async function upsertProductOperationPlan(
  supabase: AirEnterpriseSupabaseClient,
  input: UpsertProductOperationPlanInput,
) {
  await executeRpc(
    "rpc_upsert_product_operation_plan",
    supabase.rpc("rpc_upsert_product_operation_plan", {
      p_product_id: input.productId,
      p_route_step_id: input.routeStepId,
      p_section_id: input.sectionId,
      p_planned_brigade_id: input.plannedBrigadeId,
      p_planned_start_at: input.plannedStartAt,
      p_planned_finish_at: input.plannedFinishAt,
      p_planned_labor_hours: input.plannedLaborHours,
      p_planned_workers_count: input.plannedWorkersCount,
      p_plan_status: input.planStatus,
      p_plan_note: input.planNote ?? null,
    }),
  );
}

export async function addProductComponentInstallation(
  supabase: AirEnterpriseSupabaseClient,
  input: AddProductComponentInstallationInput,
) {
  await executeRpc(
    "rpc_add_product_component_installation",
    supabase.rpc("rpc_add_product_component_installation", {
      p_product_id: input.productId,
      p_component_id: input.componentId,
      p_component_serial_no: input.componentSerialNo,
      p_quantity_installed: input.quantityInstalled,
      p_installed_at: input.installedAt,
      p_section_id: input.sectionId,
      p_note: input.note ?? null,
    }),
  );
}

export async function createEmployee(
  supabase: AirEnterpriseSupabaseClient,
  input: CreateEmployeeInput,
) {
  const result = await executeWrite<
    PersonnelData["employees"][number] | PersonnelData["employees"][number][]
  >(
    "employees_insert",
    (supabase.from("employees") as unknown as WritableTable<
      PersonnelData["employees"][number]
    >)
      .insert({
        personnel_no: input.personnelNo,
        last_name: input.lastName,
        first_name: input.firstName,
        middle_name: input.middleName,
        birth_date: input.birthDate,
        sex: input.sex,
        hire_date: input.hireDate,
        dismissal_date: input.dismissalDate,
        personnel_group_code: input.personnelGroupCode,
        specialization_id: input.specializationId,
        education: input.education,
        phone: input.phone,
        email: input.email,
        note: input.note,
      })
      .select(
        "employee_id, personnel_no, last_name, first_name, middle_name, birth_date, sex, personnel_group_code, specialization_id, education, email, phone, hire_date, dismissal_date, note",
      )
      .single(),
  );

  return result;
}

export async function createProduct(
  supabase: AirEnterpriseSupabaseClient,
  input: CreateProductInput,
) {
  const result = await executeWrite<ProductionData["products"][number] | ProductionData["products"][number][]>(
    "products_insert",
    (supabase.from("products") as unknown as WritableTable<
      ProductionData["products"][number]
    >)
      .insert({
        serial_number: input.serialNumber,
        product_type_id: input.productTypeId,
        workshop_id: input.workshopId,
        manufacturing_started_at: input.manufacturingStartedAt,
        manufacturing_finished_at: input.manufacturingFinishedAt,
        status: input.status,
        factory_acceptance_no: input.factoryAcceptanceNo,
        note: input.note,
      })
      .select(
        "product_id, serial_number, product_type_id, workshop_id, manufacturing_started_at, manufacturing_finished_at, status, factory_acceptance_no, note",
      )
      .single(),
  );

  return result;
}

export async function createTest(
  supabase: AirEnterpriseSupabaseClient,
  input: CreateTestInput,
) {
  const result = await executeWrite<TestingData["tests"][number] | TestingData["tests"][number][]>(
    "tests_insert",
    (supabase.from("tests") as unknown as WritableTable<TestingData["tests"][number]>)
      .insert({
        product_id: input.productId,
        laboratory_id: input.laboratoryId,
        test_name: input.testName,
        started_at: input.startedAt,
        ended_at: input.endedAt,
        result: input.result,
        protocol_no: input.protocolNo,
        note: input.note,
      })
      .select(
        "test_id, product_id, laboratory_id, test_name, started_at, ended_at, result, protocol_no, test_type_id, test_program_id, overall_conclusion, note",
      )
      .single(),
  );

  return result;
}

export async function deleteTest(
  supabase: AirEnterpriseSupabaseClient,
  testId: number,
) {
  await executeDelete(
    "tests_delete",
    (supabase.from("tests") as unknown as DeletableTable)
      .delete()
      .eq("test_id", testId),
  );
}
