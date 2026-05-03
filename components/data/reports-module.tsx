"use client";

import { AlertTriangle, LoaderCircle, RefreshCcw, Search } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { DataTableCard } from "@/components/data/data-table-card";
import {
  fetchReportsData,
  type ReportsData,
} from "@/lib/air-enterprise-data";
import {
  formatCount,
  formatDate,
  formatDateTime,
  formatHours,
  formatPersonName,
} from "@/lib/air-enterprise";
import type { AirEnterpriseSupabaseClient } from "@/lib/supabase/browser";
import { explainUserFacingError } from "@/lib/user-facing-errors";

const controlClassName =
  "w-full rounded-xl border border-white/12 bg-[var(--field)] px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/35 hover:border-white/20 focus:border-[var(--accent)] focus:bg-[var(--field-strong)] focus:ring-4 focus:ring-[var(--accent)]/10 disabled:cursor-not-allowed disabled:opacity-55";

const REPORT_FILTERS_STORAGE_KEY = "air-enterprise:reports-filters:v1";

type ReportFiltersState = {
  workshopId: string;
  sectionId: string;
  laboratoryId: string;
  categoryId: string;
  productId: string;
  personnelGroup: string;
  dateFrom: string;
  dateTo: string;
  reportMonth: string;
};

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function currentMonthValue() {
  return new Date().toISOString().slice(0, 7);
}

function createDefaultReportFilters(): ReportFiltersState {
  const today = new Date();

  return {
    workshopId: "",
    sectionId: "",
    laboratoryId: "",
    categoryId: "",
    productId: "",
    personnelGroup: "",
    dateFrom: new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1))
      .toISOString()
      .slice(0, 10),
    dateTo: todayIsoDate(),
    reportMonth: currentMonthValue(),
  };
}

function parseStoredReportFilters(raw: string | null) {
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<ReportFiltersState>;

    if (
      typeof parsed.workshopId !== "string" ||
      typeof parsed.sectionId !== "string" ||
      typeof parsed.laboratoryId !== "string" ||
      typeof parsed.categoryId !== "string" ||
      typeof parsed.productId !== "string" ||
      typeof parsed.personnelGroup !== "string" ||
      typeof parsed.dateFrom !== "string" ||
      typeof parsed.dateTo !== "string" ||
      typeof parsed.reportMonth !== "string"
    ) {
      return null;
    }

    return parsed as ReportFiltersState;
  } catch {
    return null;
  }
}

function parseOptionalInt(value: string) {
  return value ? Number.parseInt(value, 10) : null;
}

function compareDesc(left: string | null | undefined, right: string | null | undefined) {
  return new Date(right ?? 0).getTime() - new Date(left ?? 0).getTime();
}

function isActiveOnDate(
  start: string | null | undefined,
  end: string | null | undefined,
  referenceDate: string,
) {
  if (start && start > referenceDate) {
    return false;
  }

  if (end && end < referenceDate) {
    return false;
  }

  return true;
}

function isTimestampInRange(
  value: string | null | undefined,
  dateFrom: string,
  dateTo: string,
) {
  if (!value) {
    return false;
  }

  const normalized = value.slice(0, 10);

  return normalized >= dateFrom && normalized <= dateTo;
}

function getMonthBounds(monthValue: string) {
  const normalized = monthValue || currentMonthValue();
  const [yearText, monthText] = normalized.split("-");
  const year = Number.parseInt(yearText, 10);
  const month = Number.parseInt(monthText, 10);
  const start = new Date(Date.UTC(year, month - 1, 1));
  const next = new Date(Date.UTC(year, month, 1));

  return {
    monthLabel: normalized,
    startIso: start.toISOString().slice(0, 10),
    nextIso: next.toISOString().slice(0, 10),
  };
}

function calculateHours(start: string | null | undefined, finish: string | null | undefined) {
  if (!start || !finish) {
    return null;
  }

  const duration = new Date(finish).getTime() - new Date(start).getTime();

  if (!Number.isFinite(duration) || duration < 0) {
    return null;
  }

  return Number((duration / 3_600_000).toFixed(2));
}

function normalizeSearchText(...parts: Array<string | number | null | undefined>) {
  return parts
    .filter((part) => part !== null && part !== undefined && part !== "")
    .join(" ");
}

function ReportMetricCard({
  title,
  value,
  subtitle,
}: {
  title: string;
  value: string;
  subtitle: string;
}) {
  return (
    <div className="rounded-[26px] border border-white/10 bg-white/[0.04] p-4">
      <p className="font-mono text-xs uppercase tracking-[0.24em] text-[var(--foreground-muted)]">
        {title}
      </p>
      <p className="mt-3 text-3xl font-semibold text-white">{value}</p>
      <p className="mt-2 text-sm text-[var(--foreground-muted)]">{subtitle}</p>
    </div>
  );
}

function WarningBanner({ warnings }: { warnings: string[] }) {
  if (!warnings.length) {
    return null;
  }

  return (
    <div className="space-y-2 rounded-[24px] border border-[var(--signal)]/25 bg-[linear-gradient(180deg,rgba(240,176,79,0.12),rgba(240,176,79,0.06))] p-4">
      {warnings.map((warning) => (
        <p key={warning} className="text-sm leading-7 text-white/90">
          {warning}
        </p>
      ))}
    </div>
  );
}

function ReportsError({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) {
  return (
    <div className="glass-panel rounded-[28px] px-6 py-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-[var(--danger)]/30 bg-[var(--danger)]/12">
          <AlertTriangle className="h-5 w-5 text-[var(--danger)]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-mono text-xs uppercase tracking-[0.24em] text-[var(--danger)]">
            Ошибка отчета
          </p>
          <h3 className="mt-2 text-xl font-semibold text-white">
            Не удалось загрузить отчетные данные
          </h3>
          <p className="mt-3 text-sm leading-7 text-[var(--foreground-muted)]">
            {explainUserFacingError(error)}
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-5 inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/[0.055] px-4 py-2.5 text-sm font-semibold text-white transition hover:border-[var(--accent)]/40 hover:bg-[var(--accent)]/12"
          >
            <RefreshCcw className="h-4 w-4" />
            Повторить загрузку
          </button>
        </div>
      </div>
    </div>
  );
}

function FiltersCard({
  workshopId,
  setWorkshopId,
  sectionId,
  setSectionId,
  laboratoryId,
  setLaboratoryId,
  categoryId,
  setCategoryId,
  productId,
  setProductId,
  personnelGroup,
  setPersonnelGroup,
  dateFrom,
  setDateFrom,
  dateTo,
  setDateTo,
  reportMonth,
  setReportMonth,
  workshops,
  sections,
  laboratories,
  categories,
  productOptions,
}: {
  workshopId: string;
  setWorkshopId: (value: string) => void;
  sectionId: string;
  setSectionId: (value: string) => void;
  laboratoryId: string;
  setLaboratoryId: (value: string) => void;
  categoryId: string;
  setCategoryId: (value: string) => void;
  productId: string;
  setProductId: (value: string) => void;
  personnelGroup: string;
  setPersonnelGroup: (value: string) => void;
  dateFrom: string;
  setDateFrom: (value: string) => void;
  dateTo: string;
  setDateTo: (value: string) => void;
  reportMonth: string;
  setReportMonth: (value: string) => void;
  workshops: ReportsData["workshops"];
  sections: ReportsData["sections"];
  laboratories: ReportsData["laboratories"];
  categories: ReportsData["productCategories"];
  productOptions: Array<{ product_id: number; label: string }>;
}) {
  const filteredSections = workshopId
    ? sections.filter((section) => section.workshop_id === Number.parseInt(workshopId, 10))
    : sections;

  return (
    <section className="glass-panel rounded-[24px] p-5">
      <div className="flex items-start gap-3 border-b border-white/8 pb-4">
        <span className="rounded-2xl border border-white/10 bg-white/[0.055] p-2">
          <Search className="h-5 w-5 text-[var(--accent)]" />
        </span>
        <div>
          <h3 className="text-lg font-semibold text-white">Параметры запросов</h3>
          <p className="mt-1 text-sm text-[var(--foreground-muted)]">
            Общие фильтры для выборок по цехам, участкам, лабораториям, категориям,
            изделиям и отчетному периоду.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <label className="space-y-2">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--foreground-muted)]">Цех</span>
          <select
            value={workshopId}
            onChange={(event) => setWorkshopId(event.target.value)}
            className={controlClassName}
          >
            <option value="">Все цеха</option>
            {workshops.map((workshop) => (
              <option key={workshop.workshop_id} value={workshop.workshop_id}>
                {workshop.workshop_code} - {workshop.workshop_name}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-2">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--foreground-muted)]">Участок</span>
          <select
            value={sectionId}
            onChange={(event) => setSectionId(event.target.value)}
            className={controlClassName}
          >
            <option value="">Все участки</option>
            {filteredSections.map((section) => (
              <option key={section.section_id} value={section.section_id}>
                {section.section_code} - {section.section_name}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-2">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--foreground-muted)]">Лаборатория</span>
          <select
            value={laboratoryId}
            onChange={(event) => setLaboratoryId(event.target.value)}
            className={controlClassName}
          >
            <option value="">Все лаборатории</option>
            {laboratories.map((laboratory) => (
              <option key={laboratory.laboratory_id} value={laboratory.laboratory_id}>
                {laboratory.laboratory_code} - {laboratory.laboratory_name}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-2">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--foreground-muted)]">Категория изделий</span>
          <select
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            className={controlClassName}
          >
            <option value="">Все категории</option>
            {categories.map((category) => (
              <option key={category.category_id} value={category.category_id}>
                {category.category_name}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-2">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--foreground-muted)]">Изделие</span>
          <select
            value={productId}
            onChange={(event) => setProductId(event.target.value)}
            className={controlClassName}
          >
            <option value="">Все изделия</option>
            {productOptions.map((product) => (
              <option key={product.product_id} value={product.product_id}>
                {product.label}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-2">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--foreground-muted)]">Группа персонала</span>
          <select
            value={personnelGroup}
            onChange={(event) => setPersonnelGroup(event.target.value)}
            className={controlClassName}
          >
            <option value="">Все группы</option>
            <option value="ENGINEERING">Инженерно-технический персонал</option>
            <option value="WORKER">Рабочие</option>
            <option value="TESTER">Испытатели</option>
          </select>
        </label>

        <label className="space-y-2">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--foreground-muted)]">Период: с</span>
          <input
            type="date"
            value={dateFrom}
            onChange={(event) => setDateFrom(event.target.value)}
            className={controlClassName}
          />
        </label>

        <label className="space-y-2">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--foreground-muted)]">Период: по</span>
          <input
            type="date"
            value={dateTo}
            onChange={(event) => setDateTo(event.target.value)}
            className={controlClassName}
          />
        </label>

        <label className="space-y-2">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--foreground-muted)]">Месячный отчет</span>
          <input
            type="month"
            value={reportMonth}
            onChange={(event) => setReportMonth(event.target.value)}
            className={controlClassName}
          />
        </label>
      </div>
    </section>
  );
}

export function ReportsModule({
  supabase,
}: {
  supabase: AirEnterpriseSupabaseClient;
}) {
  const [filters, setFilters] = useState<ReportFiltersState>(() => {
    const defaults = createDefaultReportFilters();

    if (typeof window === "undefined") {
      return defaults;
    }

    return (
      parseStoredReportFilters(
        window.localStorage.getItem(REPORT_FILTERS_STORAGE_KEY),
      ) ?? defaults
    );
  });

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(
      REPORT_FILTERS_STORAGE_KEY,
      JSON.stringify(filters),
    );
  }, [filters]);

  const {
    workshopId,
    sectionId,
    laboratoryId,
    categoryId,
    productId,
    personnelGroup,
    dateFrom,
    dateTo,
    reportMonth,
  } = filters;

  function setWorkshopId(value: string) {
    setFilters((current) => ({
      ...current,
      workshopId: value,
      sectionId: "",
      productId: "",
    }));
  }

  function setSectionId(value: string) {
    setFilters((current) => ({
      ...current,
      sectionId: value,
      productId: "",
    }));
  }

  function setLaboratoryId(value: string) {
    setFilters((current) => ({
      ...current,
      laboratoryId: value,
    }));
  }

  function setCategoryId(value: string) {
    setFilters((current) => ({
      ...current,
      categoryId: value,
      productId: "",
    }));
  }

  function setProductId(value: string) {
    setFilters((current) => ({
      ...current,
      productId: value,
    }));
  }

  function setPersonnelGroup(value: string) {
    setFilters((current) => ({
      ...current,
      personnelGroup: value,
    }));
  }

  function setDateFrom(value: string) {
    setFilters((current) => ({
      ...current,
      dateFrom: value,
    }));
  }

  function setDateTo(value: string) {
    setFilters((current) => ({
      ...current,
      dateTo: value,
    }));
  }

  function setReportMonth(value: string) {
    setFilters((current) => ({
      ...current,
      reportMonth: value,
    }));
  }

  const reportsQuery = useQuery({
    queryKey: ["reports"],
    queryFn: async () => fetchReportsData(supabase),
  });

  if (reportsQuery.isError) {
    return (
      <ReportsError
        error={reportsQuery.error}
        onRetry={() => void reportsQuery.refetch()}
      />
    );
  }

  if (reportsQuery.isLoading || !reportsQuery.data) {
    return (
      <div className="glass-panel rounded-[28px] px-6 py-12 text-center">
        <LoaderCircle className="mx-auto h-9 w-9 animate-spin text-[var(--accent)]" />
        <p className="mt-4 text-lg font-medium text-white">
          Собираем выборки и отчетные витрины...
        </p>
      </div>
    );
  }

  const data = reportsQuery.data;
  const referenceDate = todayIsoDate();
  const selectedWorkshopId = parseOptionalInt(workshopId);
  const selectedSectionId = parseOptionalInt(sectionId);
  const selectedLaboratoryId = parseOptionalInt(laboratoryId);
  const selectedCategoryId = parseOptionalInt(categoryId);
  const explicitSelectedProductId = parseOptionalInt(productId);
  const monthBounds = getMonthBounds(reportMonth);

  const workshopMap = new Map(data.workshops.map((row) => [row.workshop_id, row]));
  const sectionMap = new Map(data.sections.map((row) => [row.section_id, row]));
  const laboratoryMap = new Map(data.laboratories.map((row) => [row.laboratory_id, row]));
  const categoryMap = new Map(data.productCategories.map((row) => [row.category_id, row]));
  const subcategoryMap = new Map(
    data.productSubcategories.map((row) => [row.subcategory_id, row]),
  );
  const productTypeMap = new Map(data.productTypes.map((row) => [row.product_type_id, row]));
  const productMap = new Map(data.products.map((row) => [row.product_id, row]));
  const workTypeMap = new Map(data.workTypes.map((row) => [row.work_type_id, row]));
  const brigadeMap = new Map(data.brigades.map((row) => [row.brigade_id, row]));
  const equipmentMap = new Map(data.equipment.map((row) => [row.equipment_id, row]));
  const specializationMap = new Map(
    data.specializations.map((row) => [row.specialization_id, row]),
  );
  const employeeMap = new Map(data.employees.map((row) => [row.employee_id, row]));
  const employeeLabelMap = new Map(
    data.employees.map((employee) => [
      employee.employee_id,
      formatPersonName(employee) || employee.personnel_no,
    ]),
  );

  const operationsByProductId = new Map<number, ReportsData["operations"]>();
  const operationWorksByOperationId = new Map<number, ReportsData["operationWorks"]>();
  const testsByProductId = new Map<number, ReportsData["tests"]>();

  data.operations.forEach((operation) => {
    const list = operationsByProductId.get(operation.product_id) ?? [];
    list.push(operation);
    operationsByProductId.set(operation.product_id, list);
  });

  data.operationWorks.forEach((work) => {
    const list = operationWorksByOperationId.get(work.product_section_operation_id) ?? [];
    list.push(work);
    operationWorksByOperationId.set(work.product_section_operation_id, list);
  });

  data.tests.forEach((test) => {
    const list = testsByProductId.get(test.product_id) ?? [];
    list.push(test);
    testsByProductId.set(test.product_id, list);
  });

  const activeUnitAssignmentByEmployee = new Map<number, ReportsData["unitAssignments"][number]>();
  [...data.unitAssignments]
    .sort(
      (left, right) =>
        Number(right.is_primary) - Number(left.is_primary) ||
        compareDesc(left.start_date, right.start_date),
    )
    .forEach((assignment) => {
      if (
        !activeUnitAssignmentByEmployee.has(assignment.employee_id) &&
        isActiveOnDate(assignment.start_date, assignment.end_date, referenceDate)
      ) {
        activeUnitAssignmentByEmployee.set(assignment.employee_id, assignment);
      }
    });

  const currentBrigadeLeaderByBrigade = new Map<number, number>();
  [...data.brigadeLeaderAssignments]
    .sort((left, right) => compareDesc(left.start_date, right.start_date))
    .forEach((assignment) => {
      if (
        !currentBrigadeLeaderByBrigade.has(assignment.brigade_id) &&
        isActiveOnDate(assignment.start_date, assignment.end_date, referenceDate)
      ) {
        currentBrigadeLeaderByBrigade.set(assignment.brigade_id, assignment.employee_id);
      }
    });

  const currentSectionHeadBySection = new Map<number, number>();
  [...data.sectionHeadAssignments]
    .sort((left, right) => compareDesc(left.start_date, right.start_date))
    .forEach((assignment) => {
      if (
        !currentSectionHeadBySection.has(assignment.section_id) &&
        isActiveOnDate(assignment.start_date, assignment.end_date, referenceDate)
      ) {
        currentSectionHeadBySection.set(assignment.section_id, assignment.employee_id);
      }
    });

  const currentWorkshopHeadByWorkshop = new Map<number, number>();
  [...data.workshopHeadAssignments]
    .sort((left, right) => compareDesc(left.start_date, right.start_date))
    .forEach((assignment) => {
      if (
        !currentWorkshopHeadByWorkshop.has(assignment.workshop_id) &&
        isActiveOnDate(assignment.start_date, assignment.end_date, referenceDate)
      ) {
        currentWorkshopHeadByWorkshop.set(assignment.workshop_id, assignment.employee_id);
      }
    });

  function getWorkshopIdForAssignment(
    assignment: ReportsData["unitAssignments"][number] | undefined,
  ) {
    if (!assignment) {
      return null;
    }

    if (assignment.workshop_id != null) {
      return assignment.workshop_id;
    }

    if (assignment.section_id != null) {
      return sectionMap.get(assignment.section_id)?.workshop_id ?? null;
    }

    return null;
  }

  function matchesProductScope(
    product: ReportsData["products"][number],
    {
      includeExplicitProduct = true,
    }: {
      includeExplicitProduct?: boolean;
    } = {},
  ) {
    const productType = productTypeMap.get(product.product_type_id);

    if (selectedWorkshopId != null && product.workshop_id !== selectedWorkshopId) {
      return false;
    }

    if (selectedCategoryId != null && productType?.category_id !== selectedCategoryId) {
      return false;
    }

    if (
      includeExplicitProduct &&
      explicitSelectedProductId != null &&
      product.product_id !== explicitSelectedProductId
    ) {
      return false;
    }

    if (selectedSectionId != null) {
      const hasSection = (operationsByProductId.get(product.product_id) ?? []).some(
        (operation) => operation.section_id === selectedSectionId,
      );

      if (!hasSection) {
        return false;
      }
    }

    return true;
  }

  function matchesTestScope(test: ReportsData["tests"][number]) {
    const product = productMap.get(test.product_id);

    if (!product || !matchesProductScope(product)) {
      return false;
    }

    if (selectedLaboratoryId != null && test.laboratory_id !== selectedLaboratoryId) {
      return false;
    }

    return isTimestampInRange(test.started_at, dateFrom, dateTo);
  }

  function getProductRelatedDataScore(productId: number) {
    let score = 0;

    if ((operationsByProductId.get(productId)?.length ?? 0) > 0) {
      score += 2;
    }

    if ((testsByProductId.get(productId)?.length ?? 0) > 0) {
      score += 1;
    }

    return score;
  }

  const productCandidates = data.products.filter((product) =>
    matchesProductScope(product, { includeExplicitProduct: false }),
  );

  const productOptions = productCandidates
    .sort((left, right) => compareDesc(left.manufacturing_started_at, right.manufacturing_started_at))
    .map((product) => {
      const type = productTypeMap.get(product.product_type_id);
      return {
        product_id: product.product_id,
        label: `${product.serial_number} — ${type?.product_name ?? `Тип ${product.product_type_id}`}`,
      };
    });

  const detailSelectedProductId =
    explicitSelectedProductId != null &&
    productCandidates.some((product) => product.product_id === explicitSelectedProductId)
      ? explicitSelectedProductId
      : [...productCandidates].sort((left, right) => {
          const scoreGap =
            getProductRelatedDataScore(right.product_id) -
            getProductRelatedDataScore(left.product_id);
          return scoreGap !== 0
            ? scoreGap
            : compareDesc(left.manufacturing_started_at, right.manufacturing_started_at);
        })[0]?.product_id ?? null;

  const detailSelectedProductLabel =
    productOptions.find((product) => product.product_id === detailSelectedProductId)?.label ??
    (detailSelectedProductId != null ? `Изделие #${detailSelectedProductId}` : null);

  const worksEmptyMessage =
    detailSelectedProductId == null
      ? "Под текущий фильтр не найдено доступных изделий."
      : `Для ${detailSelectedProductLabel ?? "выбранного изделия"} работы пока не найдены.`;

  const brigadesEmptyMessage =
    detailSelectedProductId == null
      ? "Под текущий фильтр не найдено доступных изделий."
      : `Для ${detailSelectedProductLabel ?? "выбранного изделия"} бригады пока не найдены.`;

  const laboratoriesEmptyMessage =
    detailSelectedProductId == null
      ? "Под текущий фильтр не найдено доступных изделий."
      : `Для ${detailSelectedProductLabel ?? "выбранного изделия"} лаборатории пока не найдены.`;

  const filteredProductTypes = data.productTypes
    .filter((productType) => {
      if (
        selectedWorkshopId != null &&
        productType.default_workshop_id !== selectedWorkshopId
      ) {
        return false;
      }

      if (
        selectedCategoryId != null &&
        productType.category_id !== selectedCategoryId
      ) {
        return false;
      }

      return true;
    })
    .sort((left, right) => left.product_name.localeCompare(right.product_name, "ru"));

  const builtProductsRows = data.products
    .filter(
      (product) =>
        matchesProductScope(product) &&
        isTimestampInRange(product.manufacturing_finished_at, dateFrom, dateTo),
    )
    .map((product) => {
      const productType = productTypeMap.get(product.product_type_id);
      const category = categoryMap.get(productType?.category_id ?? -1);
      return {
        ...product,
        product_name: productType?.product_name ?? `Тип ${product.product_type_id}`,
        category_name: category?.category_name ?? "—",
        workshop_name:
          workshopMap.get(product.workshop_id)?.workshop_name ?? `Цех ${product.workshop_id}`,
        build_hours: calculateHours(
          product.manufacturing_started_at,
          product.manufacturing_finished_at,
        ),
      };
    })
    .sort((left, right) => compareDesc(left.manufacturing_finished_at, right.manufacturing_finished_at));

  const personnelRows = data.employees
    .filter((employee) => !employee.dismissal_date || employee.dismissal_date >= referenceDate)
    .filter((employee) =>
      personnelGroup ? employee.personnel_group_code === personnelGroup : true,
    )
    .map((employee) => {
      const assignment = activeUnitAssignmentByEmployee.get(employee.employee_id);
      const workshopIdForAssignment = getWorkshopIdForAssignment(assignment);

      if (selectedWorkshopId != null && workshopIdForAssignment !== selectedWorkshopId) {
        return null;
      }

      const specialization = specializationMap.get(employee.specialization_id);
      const section = assignment?.section_id ? sectionMap.get(assignment.section_id) : null;
      const laboratory = assignment?.laboratory_id
        ? laboratoryMap.get(assignment.laboratory_id)
        : null;

      return {
        employee_id: employee.employee_id,
        personnel_no: employee.personnel_no,
        full_name: formatPersonName(employee) || employee.personnel_no,
        personnel_group_code: employee.personnel_group_code,
        specialization_name: specialization?.specialization_name ?? "—",
        position_title: assignment?.position_title ?? "—",
        workshop_name: workshopIdForAssignment
          ? workshopMap.get(workshopIdForAssignment)?.workshop_name ?? `Цех ${workshopIdForAssignment}`
          : "—",
        section_name: section?.section_name ?? "—",
        laboratory_name: laboratory?.laboratory_name ?? "—",
      };
    })
    .filter(Boolean) as Array<{
    employee_id: number;
    personnel_no: string;
    full_name: string;
    personnel_group_code: string;
    specialization_name: string;
    position_title: string;
    workshop_name: string;
    section_name: string;
    laboratory_name: string;
  }>;

  const sectionsWithHeadsRows = data.sections
    .filter((section) =>
      selectedWorkshopId != null ? section.workshop_id === selectedWorkshopId : true,
    )
    .map((section) => ({
      ...section,
      workshop_name:
        workshopMap.get(section.workshop_id)?.workshop_name ?? `Цех ${section.workshop_id}`,
      workshop_head:
        employeeLabelMap.get(currentWorkshopHeadByWorkshop.get(section.workshop_id) ?? -1) ??
        "—",
      section_head:
        employeeLabelMap.get(currentSectionHeadBySection.get(section.section_id) ?? -1) ?? "—",
    }))
    .sort((left, right) => left.section_name.localeCompare(right.section_name, "ru"));

  const brigadeCompositionRows = data.brigadeMemberships
    .filter((membership) => isActiveOnDate(membership.start_date, membership.end_date, referenceDate))
    .map((membership) => {
      const brigade = brigadeMap.get(membership.brigade_id);
      if (!brigade) {
        return null;
      }

      const section = sectionMap.get(brigade.section_id);
      const workshop = section ? workshopMap.get(section.workshop_id) : null;

      if (selectedSectionId != null && brigade.section_id !== selectedSectionId) {
        return null;
      }

      if (selectedWorkshopId != null && section?.workshop_id !== selectedWorkshopId) {
        return null;
      }

      const employee = employeeMap.get(membership.employee_id);

      return {
        brigade_id: brigade.brigade_id,
        brigade_code: brigade.brigade_code,
        brigade_name: brigade.brigade_name,
        section_name: section?.section_name ?? "—",
        workshop_name: workshop?.workshop_name ?? "—",
        leader_name:
          employeeLabelMap.get(currentBrigadeLeaderByBrigade.get(brigade.brigade_id) ?? -1) ??
          "—",
        worker_name: employee ? formatPersonName(employee) || employee.personnel_no : "—",
        role_name: membership.role_name,
      };
    })
    .filter(Boolean) as Array<{
    brigade_id: number;
    brigade_code: string;
    brigade_name: string;
    section_name: string;
    workshop_name: string;
    leader_name: string;
    worker_name: string;
    role_name: string;
  }>;

  const mastersRows = data.masterAssignments
    .filter((assignment) => isActiveOnDate(assignment.start_date, assignment.end_date, referenceDate))
    .map((assignment) => {
      const section = sectionMap.get(assignment.section_id);
      const workshop = section ? workshopMap.get(section.workshop_id) : null;

      if (selectedSectionId != null && assignment.section_id !== selectedSectionId) {
        return null;
      }

      if (selectedWorkshopId != null && section?.workshop_id !== selectedWorkshopId) {
        return null;
      }

      return {
        section_name: section?.section_name ?? "—",
        workshop_name: workshop?.workshop_name ?? "—",
        master_name: employeeLabelMap.get(assignment.employee_id) ?? `Сотрудник ${assignment.employee_id}`,
        start_date: assignment.start_date,
        end_date: assignment.end_date,
      };
    })
    .filter(Boolean) as Array<{
    section_name: string;
    workshop_name: string;
    master_name: string;
    start_date: string;
    end_date: string | null;
  }>;

  const currentAssemblyRows = data.products
    .filter((product) => matchesProductScope(product))
    .filter((product) =>
      (operationsByProductId.get(product.product_id) ?? []).some(
        (operation) =>
          operation.operation_finished_at == null && operation.status !== "CANCELLED",
      ),
    )
    .map((product) => {
      const productType = productTypeMap.get(product.product_type_id);
      const category = categoryMap.get(productType?.category_id ?? -1);
      const activeOperation = (operationsByProductId.get(product.product_id) ?? [])
        .filter(
          (operation) =>
            operation.operation_finished_at == null && operation.status !== "CANCELLED",
        )
        .sort((left, right) => compareDesc(left.operation_started_at, right.operation_started_at))[0];
      const section = activeOperation ? sectionMap.get(activeOperation.section_id) : null;
      const brigade = activeOperation ? brigadeMap.get(activeOperation.brigade_id) : null;

      return {
        ...product,
        product_name: productType?.product_name ?? `Тип ${product.product_type_id}`,
        category_name: category?.category_name ?? "—",
        workshop_name:
          workshopMap.get(product.workshop_id)?.workshop_name ?? `Цех ${product.workshop_id}`,
        section_name: section?.section_name ?? "—",
        brigade_name: brigade?.brigade_name ?? "—",
      };
    })
    .sort((left, right) => compareDesc(left.manufacturing_started_at, right.manufacturing_started_at));

  const worksForSelectedProductRows: Array<{
    section_name: string;
    brigade_name: string;
    work_name: string;
    operation_started_at: string;
    operation_finished_at: string | null;
    work_started_at: string | null;
    work_finished_at: string | null;
  }> = detailSelectedProductId == null
    ? []
    : (operationsByProductId.get(detailSelectedProductId) ?? [])
        .sort((left, right) => {
          const sequenceGap = (left.planned_sequence_no ?? 9_999) - (right.planned_sequence_no ?? 9_999);
          return sequenceGap !== 0
            ? sequenceGap
            : new Date(left.operation_started_at).getTime() -
                new Date(right.operation_started_at).getTime();
        })
        .flatMap<{
          section_name: string;
          brigade_name: string;
          work_name: string;
          operation_started_at: string;
          operation_finished_at: string | null;
          work_started_at: string | null;
          work_finished_at: string | null;
        }>((operation) => {
          const section = sectionMap.get(operation.section_id);
          const brigade = brigadeMap.get(operation.brigade_id);
          const works = [...(operationWorksByOperationId.get(operation.product_section_operation_id) ?? [])].sort(
            (left, right) => left.work_order - right.work_order,
          );

          if (!works.length) {
            return [
              {
                section_name: section?.section_name ?? "—",
                brigade_name: brigade?.brigade_name ?? "—",
                work_name: "Операция без детализированных работ",
                operation_started_at: operation.operation_started_at,
                operation_finished_at: operation.operation_finished_at,
                work_started_at: null,
                work_finished_at: null,
              },
            ];
          }

          return works.map((work) => ({
            section_name: section?.section_name ?? "—",
            brigade_name: brigade?.brigade_name ?? "—",
            work_name: workTypeMap.get(work.work_type_id)?.work_name ?? `Работа ${work.work_type_id}`,
            operation_started_at: operation.operation_started_at,
            operation_finished_at: operation.operation_finished_at,
            work_started_at: work.work_started_at,
            work_finished_at: work.work_finished_at,
          }));
        });

  const brigadesForSelectedProductRows = detailSelectedProductId == null
    ? []
    : [...new Map(
        (operationsByProductId.get(detailSelectedProductId) ?? []).map((operation) => [
          operation.brigade_id,
          operation,
        ]),
      ).values()]
        .map((operation) => {
          const brigade = brigadeMap.get(operation.brigade_id);
          const section = brigade ? sectionMap.get(brigade.section_id) : null;

          return {
            brigade_name: brigade?.brigade_name ?? `Бригада ${operation.brigade_id}`,
            brigade_code: brigade?.brigade_code ?? "—",
            section_name: section?.section_name ?? "—",
            leader_name:
              employeeLabelMap.get(currentBrigadeLeaderByBrigade.get(operation.brigade_id) ?? -1) ??
              "—",
          };
        })
        .sort((left, right) => left.brigade_name.localeCompare(right.brigade_name, "ru"));

  const laboratoriesForSelectedProductRows = detailSelectedProductId == null
    ? []
    : [...new Map(
        (testsByProductId.get(detailSelectedProductId) ?? []).map((test) => [test.laboratory_id, test]),
      ).values()]
        .map((test) => {
          const laboratory = laboratoryMap.get(test.laboratory_id);
          return {
            laboratory_name: laboratory?.laboratory_name ?? `Лаборатория ${test.laboratory_id}`,
            laboratory_code: laboratory?.laboratory_code ?? "—",
            laboratory_type: laboratory?.laboratory_type ?? "—",
            last_test_name: test.test_name,
            last_started_at: test.started_at,
          };
        })
        .sort((left, right) => left.laboratory_name.localeCompare(right.laboratory_name, "ru"));

  const filteredTests = data.tests.filter((test) => matchesTestScope(test));

  const productsTestedInLabRows = [...new Map(
    filteredTests.map((test) => [test.product_id, test]),
  ).values()]
    .map((test) => {
      const product = productMap.get(test.product_id);
      const productType = product ? productTypeMap.get(product.product_type_id) : null;
      const category = categoryMap.get(productType?.category_id ?? -1);
      const laboratory = laboratoryMap.get(test.laboratory_id);

      return {
        serial_number: product?.serial_number ?? `Изделие ${test.product_id}`,
        product_name: productType?.product_name ?? "—",
        category_name: category?.category_name ?? "—",
        laboratory_name: laboratory?.laboratory_name ?? "—",
        test_name: test.test_name,
        started_at: test.started_at,
        result: test.result,
      };
    })
    .sort((left, right) => compareDesc(left.started_at, right.started_at));

  const testerRows = data.testTesters
    .filter((row) => filteredTests.some((test) => test.test_id === row.test_id))
    .map((row) => {
      const test = filteredTests.find((item) => item.test_id === row.test_id);
      const product = test ? productMap.get(test.product_id) : null;
      const productType = product ? productTypeMap.get(product.product_type_id) : null;

      return {
        tester_name: employeeLabelMap.get(row.employee_id) ?? `Сотрудник ${row.employee_id}`,
        role_in_test: row.role_in_test,
        test_name: test?.test_name ?? `Тест ${row.test_id}`,
        product_label: product
          ? `${product.serial_number} — ${productType?.product_name ?? `Тип ${product.product_type_id}`}`
          : "—",
        started_at: test?.started_at ?? null,
      };
    })
    .sort((left, right) => compareDesc(left.started_at, right.started_at));

  const equipmentRows = data.testEquipment
    .filter((row) => filteredTests.some((test) => test.test_id === row.test_id))
    .map((row) => {
      const test = filteredTests.find((item) => item.test_id === row.test_id);
      const product = test ? productMap.get(test.product_id) : null;
      const productType = product ? productTypeMap.get(product.product_type_id) : null;
      const equipment = equipmentMap.get(row.equipment_id);

      return {
        equipment_name: equipment?.equipment_name ?? `Оборудование ${row.equipment_id}`,
        inventory_no: equipment?.inventory_no ?? "—",
        test_name: test?.test_name ?? `Тест ${row.test_id}`,
        product_label: product
          ? `${product.serial_number} — ${productType?.product_name ?? `Тип ${product.product_type_id}`}`
          : "—",
        usage_note: row.usage_note ?? "—",
        started_at: test?.started_at ?? null,
      };
    })
    .sort((left, right) => compareDesc(left.started_at, right.started_at));

  const monthlyProductsRows = data.products
    .filter((product) => matchesProductScope(product))
    .filter(
      (product) =>
        product.manufacturing_finished_at != null &&
        product.manufacturing_finished_at.slice(0, 10) >= monthBounds.startIso &&
        product.manufacturing_finished_at.slice(0, 10) < monthBounds.nextIso &&
        (product.status === "COMPLETED" || product.status === "SHIPPED"),
    )
    .map((product) => {
      const productType = productTypeMap.get(product.product_type_id);
      const productOperations = operationsByProductId.get(product.product_id) ?? [];
      const productWorks = productOperations
        .flatMap((operation) => operationWorksByOperationId.get(operation.product_section_operation_id) ?? [])
        .sort((left, right) => {
          const leftOperation = data.operations.find(
            (operation) => operation.product_section_operation_id === left.product_section_operation_id,
          );
          const rightOperation = data.operations.find(
            (operation) => operation.product_section_operation_id === right.product_section_operation_id,
          );

          return (
            (leftOperation?.planned_sequence_no ?? 9_999) -
              (rightOperation?.planned_sequence_no ?? 9_999) ||
            left.work_order - right.work_order
          );
        });

      const hoursFromWorks = productWorks.reduce((sum, work) => {
        const hours = calculateHours(work.work_started_at, work.work_finished_at);
        return hours != null ? sum + hours : sum;
      }, 0);

      const manufacturingHours =
        hoursFromWorks > 0
          ? Number(hoursFromWorks.toFixed(2))
          : calculateHours(
              product.manufacturing_started_at,
              product.manufacturing_finished_at,
            );

      const worksSummary = [
        ...new Set(
          productWorks.map(
            (work) => workTypeMap.get(work.work_type_id)?.work_name ?? `Работа ${work.work_type_id}`,
          ),
        ),
      ].join(", ");

      const brigadesSummary = [
        ...new Set(
          productOperations.map(
            (operation) =>
              brigadeMap.get(operation.brigade_id)?.brigade_name ??
              `Бригада ${operation.brigade_id}`,
          ),
        ),
      ].join(", ");

      return {
        product_type_id: product.product_type_id,
        product_type_name: productType?.product_name ?? `Тип ${product.product_type_id}`,
        serial_number: product.serial_number,
        workshop_name:
          workshopMap.get(product.workshop_id)?.workshop_name ?? `Цех ${product.workshop_id}`,
        manufacturing_started_at: product.manufacturing_started_at,
        manufacturing_finished_at: product.manufacturing_finished_at,
        manufacturing_hours: manufacturingHours,
        works_summary: worksSummary || "—",
        brigades_summary: brigadesSummary || "—",
      };
    })
    .sort((left, right) => {
      const typeGap = left.product_type_name.localeCompare(right.product_type_name, "ru");
      return typeGap !== 0
        ? typeGap
        : left.serial_number.localeCompare(right.serial_number, "ru");
    });

  const monthlyTypeSummarySeed = new Map<number, string>(
    monthlyProductsRows.map((row) => [row.product_type_id, row.product_type_name]),
  );

  const monthlyTypeSummaryRows = [...monthlyTypeSummarySeed.entries()]
    .map(([productTypeId, productTypeName]) => {
      const rows = monthlyProductsRows.filter((row) => row.product_type_id === productTypeId);
      const avgHours =
        rows.reduce((sum, row) => sum + (row.manufacturing_hours ?? 0), 0) / (rows.length || 1);

      return {
        product_type_name: productTypeName,
        built_count: rows.length,
        avg_hours: Number(avgHours.toFixed(2)),
      };
    })
    .sort((left, right) => left.product_type_name.localeCompare(right.product_type_name, "ru"));

  return (
    <div className="space-y-5">
      <WarningBanner warnings={data.warnings} />

      <FiltersCard
        workshopId={workshopId}
        setWorkshopId={setWorkshopId}
        sectionId={sectionId}
        setSectionId={setSectionId}
        laboratoryId={laboratoryId}
        setLaboratoryId={setLaboratoryId}
        categoryId={categoryId}
        setCategoryId={setCategoryId}
        productId={productId}
        setProductId={setProductId}
        personnelGroup={personnelGroup}
        setPersonnelGroup={setPersonnelGroup}
        dateFrom={dateFrom}
        setDateFrom={setDateFrom}
        dateTo={dateTo}
        setDateTo={setDateTo}
        reportMonth={reportMonth}
        setReportMonth={setReportMonth}
        workshops={data.workshops}
        sections={data.sections}
        laboratories={data.laboratories}
        categories={data.productCategories}
        productOptions={productOptions}
      />

      <div className="grid gap-4 xl:grid-cols-4">
        <ReportMetricCard
          title="Типы изделий"
          value={formatCount(filteredProductTypes.length)}
          subtitle="Запрос 1: перечень видов изделий по категории, цеху и предприятию."
        />
        <ReportMetricCard
          title="Собрано за период"
          value={formatCount(builtProductsRows.length)}
          subtitle="Запрос 2: число изделий, изготовленных за указанный интервал."
        />
        <ReportMetricCard
          title="В сборке сейчас"
          value={formatCount(currentAssemblyRows.length)}
          subtitle="Запросы 8 и 14: текущая сборка по участку, цеху и предприятию."
        />
        <ReportMetricCard
          title="Месячный выпуск"
          value={formatCount(monthlyProductsRows.length)}
          subtitle={`Отчет за ${monthBounds.monthLabel}.`}
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <DataTableCard
          title="Виды изделий"
          description="Запрос 1: перечень видов изделий по категории и цеху."
          rows={filteredProductTypes}
          columns={[
            {
              header: "Тип изделия",
              render: (row) => (
                <div>
                  <p className="font-medium">{row.product_name}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">{row.type_code}</p>
                </div>
              ),
              searchValue: (row) =>
                normalizeSearchText(row.product_name, row.type_code, row.designation),
            },
            {
              header: "Категория",
              render: (row) => (
                <div>
                  <p>{categoryMap.get(row.category_id)?.category_name ?? "—"}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">
                    {row.subcategory_id
                      ? subcategoryMap.get(row.subcategory_id)?.subcategory_name ?? "—"
                      : "Без подкатегории"}
                  </p>
                </div>
              ),
              searchValue: (row) =>
                normalizeSearchText(
                  categoryMap.get(row.category_id)?.category_name,
                  row.subcategory_id
                    ? subcategoryMap.get(row.subcategory_id)?.subcategory_name
                    : "",
                ),
            },
            {
              header: "Цех",
              render: (row) =>
                workshopMap.get(row.default_workshop_id)?.workshop_name ??
                `Цех ${row.default_workshop_id}`,
            },
            {
              header: "Спец. атрибуты",
              render: (row) => row.detail_summary ?? "—",
              searchValue: (row) => row.detail_summary ?? "",
            },
          ]}
          emptyMessage="Нет типов изделий по выбранному фильтру."
          searchPlaceholder="Тип, код, категория, подкатегория..."
        />

        <DataTableCard
          title="Собранные изделия за период"
          description="Запрос 2: перечень и число изготовленных изделий."
          rows={builtProductsRows}
          columns={[
            {
              header: "Изделие",
              render: (row) => (
                <div>
                  <p className="font-medium">{row.serial_number}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">{row.product_name}</p>
                </div>
              ),
              searchValue: (row) =>
                normalizeSearchText(row.serial_number, row.product_name, row.category_name),
            },
            {
              header: "Категория / цех",
              render: (row) => (
                <div>
                  <p>{row.category_name}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">{row.workshop_name}</p>
                </div>
              ),
            },
            {
              header: "Завершено",
              render: (row) => formatDateTime(row.manufacturing_finished_at),
            },
            {
              header: "Время",
              render: (row) => formatHours(row.build_hours),
            },
          ]}
          emptyMessage="За выбранный период изделия не найдены."
          searchPlaceholder="Серийный номер, тип, категория, цех..."
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <DataTableCard
          title="Кадровый состав"
          description="Запрос 3: состав персонала предприятия или выбранного цеха."
          rows={personnelRows}
          columns={[
            {
              header: "Сотрудник",
              render: (row) => (
                <div>
                  <p className="font-medium">{row.full_name}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">{row.personnel_no}</p>
                </div>
              ),
              searchValue: (row) =>
                normalizeSearchText(
                  row.full_name,
                  row.personnel_no,
                  row.personnel_group_code,
                  row.specialization_name,
                ),
            },
            {
              header: "Группа / спец.",
              render: (row) => (
                <div>
                  <p>{row.personnel_group_code}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">
                    {row.specialization_name}
                  </p>
                </div>
              ),
            },
            {
              header: "Должность",
              render: (row) => row.position_title,
            },
            {
              header: "Локация",
              render: (row) =>
                [row.workshop_name, row.section_name !== "—" ? row.section_name : null, row.laboratory_name !== "—" ? row.laboratory_name : null]
                  .filter(Boolean)
                  .join(" / "),
            },
          ]}
          emptyMessage="Под выбранный фильтр кадровый состав не найден."
          searchPlaceholder="Сотрудник, номер, группа, специализация..."
        />

        <DataTableCard
          title="Участки и начальники"
          description="Запрос 4: перечень участков и их начальников."
          rows={sectionsWithHeadsRows}
          columns={[
            {
              header: "Участок",
              render: (row) => (
                <div>
                  <p className="font-medium">{row.section_name}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">{row.section_code}</p>
                </div>
              ),
              searchValue: (row) =>
                normalizeSearchText(row.section_name, row.section_code, row.workshop_name),
            },
            {
              header: "Цех",
              render: (row) => (
                <div>
                  <p>{row.workshop_name}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">
                    Руководитель: {row.workshop_head}
                  </p>
                </div>
              ),
            },
            {
              header: "Начальник участка",
              render: (row) => row.section_head,
            },
          ]}
          emptyMessage="Участки по выбранному фильтру не найдены."
          searchPlaceholder="Участок, код, цех, начальник..."
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <DataTableCard
          title="Состав бригад"
          description="Запрос 6: состав бригад указанного участка или цеха."
          rows={brigadeCompositionRows}
          columns={[
            {
              header: "Бригада",
              render: (row) => (
                <div>
                  <p className="font-medium">{row.brigade_name}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">{row.brigade_code}</p>
                </div>
              ),
              searchValue: (row) =>
                normalizeSearchText(
                  row.brigade_name,
                  row.brigade_code,
                  row.section_name,
                  row.workshop_name,
                ),
            },
            {
              header: "Локация",
              render: (row) => `${row.workshop_name} / ${row.section_name}`,
            },
            {
              header: "Бригадир",
              render: (row) => row.leader_name,
            },
            {
              header: "Участник",
              render: (row) => `${row.worker_name} (${row.role_name})`,
              searchValue: (row) => normalizeSearchText(row.worker_name, row.role_name),
            },
          ]}
          emptyMessage="Состав бригад по выбранному фильтру не найден."
          searchPlaceholder="Бригада, участок, цех, участник..."
        />

        <DataTableCard
          title="Мастера"
          description="Запрос 7: список мастеров участка или цеха."
          rows={mastersRows}
          columns={[
            {
              header: "Мастер",
              render: (row) => row.master_name,
              searchValue: (row) => normalizeSearchText(row.master_name, row.section_name),
            },
            {
              header: "Участок",
              render: (row) => row.section_name,
            },
            {
              header: "Цех",
              render: (row) => row.workshop_name,
            },
            {
              header: "Период",
              render: (row) => `${formatDate(row.start_date)} — ${formatDate(row.end_date)}`,
            },
          ]}
          emptyMessage="Мастера по выбранному фильтру не найдены."
          searchPlaceholder="Мастер, участок, цех..."
        />
      </div>

      <DataTableCard
        title="Текущая сборка"
        description="Запросы 8 и 14: изделия, которые собираются прямо сейчас."
        rows={currentAssemblyRows}
        columns={[
          {
            header: "Изделие",
            render: (row) => (
              <div>
                <p className="font-medium">{row.serial_number}</p>
                <p className="text-xs text-[var(--foreground-muted)]">{row.product_name}</p>
              </div>
            ),
            searchValue: (row) =>
              normalizeSearchText(row.serial_number, row.product_name, row.category_name),
          },
          {
            header: "Категория / цех",
            render: (row) => (
              <div>
                <p>{row.category_name}</p>
                <p className="text-xs text-[var(--foreground-muted)]">{row.workshop_name}</p>
              </div>
            ),
          },
          {
            header: "Участок",
            render: (row) => row.section_name,
          },
          {
            header: "Бригада",
            render: (row) => row.brigade_name,
          },
          {
            header: "Статус",
            render: (row) => row.status,
          },
        ]}
        emptyMessage="Сейчас в сборке нет доступных изделий."
        searchPlaceholder="Серийный номер, тип, категория, участок..."
      />

      <div className="grid gap-5 xl:grid-cols-2">
        <DataTableCard
          title="Работы по выбранному изделию"
          description="Запрос 5: перечень работ, которые проходит указанное изделие."
          rows={worksForSelectedProductRows}
          columns={[
            {
              header: "Участок / бригада",
              render: (row) => (
                <div>
                  <p>{row.section_name}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">{row.brigade_name}</p>
                </div>
              ),
              searchValue: (row) =>
                normalizeSearchText(row.section_name, row.brigade_name, row.work_name),
            },
            {
              header: "Работа",
              render: (row) => row.work_name,
            },
            {
              header: "Операция",
              render: (row) =>
                `${formatDateTime(row.operation_started_at)} — ${formatDateTime(row.operation_finished_at)}`,
            },
            {
              header: "Работа выполнена",
              render: (row) =>
                `${formatDateTime(row.work_started_at)} — ${formatDateTime(row.work_finished_at)}`,
            },
          ]}
          emptyMessage={worksEmptyMessage}
          searchPlaceholder="Участок, бригада, работа..."
        />

        <DataTableCard
          title="Бригады по изделию"
          description="Запрос 9: состав бригад, участвовавших в сборке изделия."
          rows={brigadesForSelectedProductRows}
          columns={[
            {
              header: "Бригада",
              render: (row) => (
                <div>
                  <p className="font-medium">{row.brigade_name}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">{row.brigade_code}</p>
                </div>
              ),
              searchValue: (row) =>
                normalizeSearchText(row.brigade_name, row.brigade_code, row.section_name),
            },
            {
              header: "Участок",
              render: (row) => row.section_name,
            },
            {
              header: "Бригадир",
              render: (row) => row.leader_name,
            },
          ]}
          emptyMessage={brigadesEmptyMessage}
          searchPlaceholder="Бригада, участок, бригадир..."
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <DataTableCard
          title="Лаборатории по изделию"
          description="Запрос 10: лаборатории, участвовавшие в испытаниях изделия."
          rows={laboratoriesForSelectedProductRows}
          columns={[
            {
              header: "Лаборатория",
              render: (row) => (
                <div>
                  <p className="font-medium">{row.laboratory_name}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">{row.laboratory_code}</p>
                </div>
              ),
              searchValue: (row) =>
                normalizeSearchText(
                  row.laboratory_name,
                  row.laboratory_code,
                  row.laboratory_type,
                ),
            },
            {
              header: "Тип",
              render: (row) => row.laboratory_type,
            },
            {
              header: "Последний тест",
              render: (row) => (
                <div>
                  <p>{row.last_test_name}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">
                    {formatDateTime(row.last_started_at)}
                  </p>
                </div>
              ),
            },
          ]}
          emptyMessage={laboratoriesEmptyMessage}
          searchPlaceholder="Лаборатория, код, тип..."
        />

        <DataTableCard
          title="Изделия, испытанные в лаборатории"
          description="Запрос 11: перечень изделий, проходивших испытания в лаборатории за период."
          rows={productsTestedInLabRows}
          columns={[
            {
              header: "Изделие",
              render: (row) => (
                <div>
                  <p className="font-medium">{row.serial_number}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">{row.product_name}</p>
                </div>
              ),
              searchValue: (row) =>
                normalizeSearchText(row.serial_number, row.product_name, row.category_name),
            },
            {
              header: "Категория / лаб.",
              render: (row) => (
                <div>
                  <p>{row.category_name}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">{row.laboratory_name}</p>
                </div>
              ),
            },
            {
              header: "Тест",
              render: (row) => row.test_name,
            },
            {
              header: "Результат",
              render: (row) => row.result,
            },
            {
              header: "Начало",
              render: (row) => formatDateTime(row.started_at),
            },
          ]}
          emptyMessage="По выбранной лаборатории и периоду испытанные изделия не найдены."
          searchPlaceholder="Изделие, тип, категория, лаборатория..."
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <DataTableCard
          title="Испытатели"
          description="Запрос 12: список испытателей по лаборатории, периоду, категории или изделию."
          rows={testerRows}
          columns={[
            {
              header: "Испытатель",
              render: (row) => (
                <div>
                  <p className="font-medium">{row.tester_name}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">{row.role_in_test}</p>
                </div>
              ),
              searchValue: (row) =>
                normalizeSearchText(row.tester_name, row.role_in_test, row.product_label),
            },
            {
              header: "Изделие",
              render: (row) => row.product_label,
            },
            {
              header: "Тест",
              render: (row) => row.test_name,
            },
            {
              header: "Дата",
              render: (row) => formatDateTime(row.started_at),
            },
          ]}
          emptyMessage="Испытатели по выбранному фильтру не найдены."
          searchPlaceholder="Испытатель, роль, изделие, тест..."
        />

        <DataTableCard
          title="Оборудование испытаний"
          description="Запрос 13: оборудование, использованное при испытаниях."
          rows={equipmentRows}
          columns={[
            {
              header: "Оборудование",
              render: (row) => (
                <div>
                  <p className="font-medium">{row.equipment_name}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">
                    {row.inventory_no}
                  </p>
                </div>
              ),
              searchValue: (row) =>
                normalizeSearchText(
                  row.equipment_name,
                  row.inventory_no,
                  row.product_label,
                  row.usage_note,
                ),
            },
            {
              header: "Изделие",
              render: (row) => row.product_label,
            },
            {
              header: "Тест",
              render: (row) => row.test_name,
            },
            {
              header: "Примечание",
              render: (row) => row.usage_note,
            },
          ]}
          emptyMessage="Оборудование по выбранному фильтру не найдено."
          searchPlaceholder="Оборудование, номер, изделие, тест..."
        />
      </div>

      <DataTableCard
        title="Движение кадров"
        description="Дополнительный учет кадровых перемещений предприятия."
        rows={data.movements}
        columns={[
          {
            header: "Сотрудник",
            render: (row) => employeeLabelMap.get(row.employee_id) ?? `Сотрудник ${row.employee_id}`,
            searchValue: (row) =>
              normalizeSearchText(
                employeeLabelMap.get(row.employee_id),
                row.movement_type,
                row.old_position_title,
                row.new_position_title,
              ),
          },
          {
            header: "Тип движения",
            render: (row) => row.movement_type,
          },
          {
            header: "Дата",
            render: (row) => formatDate(row.movement_date),
          },
          {
            header: "Должность",
            render: (row) => `${row.old_position_title ?? "—"} → ${row.new_position_title ?? "—"}`,
          },
        ]}
        emptyMessage="Кадровые перемещения пока не найдены."
        searchPlaceholder="Сотрудник, тип движения, должность..."
      />

      <div className="grid gap-5 xl:grid-cols-2">
        <DataTableCard
          title="Месячный отчет: свод по видам изделий"
          description="Количество изготовленных изделий каждого вида за выбранный месяц."
          rows={monthlyTypeSummaryRows}
          columns={[
            {
              header: "Вид изделия",
              render: (row) => row.product_type_name,
              searchValue: (row) => row.product_type_name,
            },
            {
              header: "Количество",
              render: (row) => formatCount(row.built_count),
            },
            {
              header: "Среднее время",
              render: (row) => formatHours(row.avg_hours),
            },
          ]}
          emptyMessage="За выбранный месяц выпуск по видам изделий не найден."
          searchPlaceholder="Вид изделия..."
        />

        <DataTableCard
          title="Месячный отчет: изделия"
          description="Время изготовления, выполненные работы и бригады по каждому изделию."
          rows={monthlyProductsRows}
          columns={[
            {
              header: "Изделие",
              render: (row) => (
                <div>
                  <p className="font-medium">{row.serial_number}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">{row.product_type_name}</p>
                </div>
              ),
              searchValue: (row) =>
                normalizeSearchText(
                  row.serial_number,
                  row.product_type_name,
                  row.works_summary,
                  row.brigades_summary,
                ),
            },
            {
              header: "Цех / часы",
              render: (row) => (
                <div>
                  <p>{row.workshop_name}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">
                    {formatHours(row.manufacturing_hours)}
                  </p>
                </div>
              ),
            },
            {
              header: "Работы",
              render: (row) => row.works_summary,
            },
            {
              header: "Бригады",
              render: (row) => row.brigades_summary,
            },
            {
              header: "Завершено",
              render: (row) => formatDateTime(row.manufacturing_finished_at),
            },
          ]}
          emptyMessage="За выбранный месяц подробный отчет по изделиям не найден."
          searchPlaceholder="Серийный номер, вид изделия, работа, бригада..."
        />
      </div>
    </div>
  );
}
