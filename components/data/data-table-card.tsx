"use client";

import { Search, X } from "lucide-react";
import { useDeferredValue, useState } from "react";

export type DataTableColumn<Row> = {
  header: string;
  render: (row: Row) => React.ReactNode;
  searchValue?: (row: Row) => string;
  className?: string;
};

type DataTableCardProps<Row> = {
  title: string;
  description: string;
  rows: Row[];
  columns: DataTableColumn<Row>[];
  emptyMessage: string;
  searchPlaceholder?: string;
  note?: string;
  actions?: React.ReactNode;
};

function formatDetailValue(value: unknown): string {
  if (value == null || value === "") {
    return "—";
  }

  if (typeof value === "boolean") {
    return value ? "Да" : "Нет";
  }

  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }

  if (Array.isArray(value)) {
    return value.length ? value.map(formatDetailValue).join(", ") : "—";
  }

  if (value instanceof Date) {
    return value.toLocaleString("ru-RU");
  }

  return JSON.stringify(value, null, 2);
}

function formatDetailLabel(key: string): string {
  const labels: Record<string, string> = {
    audit_finding_id: "Номер замечания",
    changed_at: "Время изменения",
    changed_by: "Автор изменения",
    component_id: "Компонент",
    component_serial_no: "Серийный номер компонента",
    created_at: "Создано",
    employee_id: "Сотрудник",
    entity_key: "Ключ объекта",
    equipment_id: "Оборудование",
    failure_reason_id: "Причина отказа",
    finding_status: "Статус замечания",
    laboratory_id: "Лаборатория",
    measurement_id: "Измерение",
    operation_finished_at: "Операция завершена",
    operation_started_at: "Операция начата",
    planned_brigade_id: "Плановая бригада",
    planned_finish_at: "Плановый финиш",
    planned_start_at: "Плановый старт",
    product_id: "Изделие",
    product_operation_plan_id: "План операции",
    product_section_operation_id: "Операция участка",
    product_type_id: "Вид изделия",
    protocol_no: "Протокол",
    quantity_installed: "Установлено",
    role_code: "Роль",
    route_step_id: "Шаг маршрута",
    section_id: "Участок",
    serial_number: "Серийный номер",
    severity_code: "Критичность",
    table_name: "Таблица",
    target_table: "Проверяемая таблица",
    test_failure_id: "Отказ",
    test_id: "Испытание",
    updated_at: "Обновлено",
    user_id: "Пользователь",
    workshop_id: "Цех",
  };

  if (labels[key]) {
    return labels[key];
  }

  return key
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function DataTableCard<Row>({
  title,
  description,
  rows,
  columns,
  emptyMessage,
  searchPlaceholder = "Поиск по таблице",
  note,
  actions,
}: DataTableCardProps<Row>) {
  const [query, setQuery] = useState("");
  const [selectedRow, setSelectedRow] = useState<Row | null>(null);
  const deferredQuery = useDeferredValue(query);
  const normalizedQuery = deferredQuery.trim().toLowerCase();
  const filteredRows = normalizedQuery
    ? rows.filter((row) =>
        columns.some((column) =>
          (column.searchValue?.(row) ?? "")
            .toLowerCase()
            .includes(normalizedQuery),
        ),
      )
    : rows;
  const detailEntries =
    selectedRow && typeof selectedRow === "object"
      ? Object.entries(selectedRow as Record<string, unknown>)
      : [];

  return (
    <section className="glass-panel rounded-[24px] p-4 sm:p-5">
      <div className="flex flex-col gap-4 border-b border-white/8 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-base font-semibold tracking-[0.01em] text-white sm:text-lg">
              {title}
            </h3>
            <span className="rounded-full border border-white/10 bg-white/[0.055] px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.22em] text-[var(--foreground-muted)]">
              {filteredRows.length}/{rows.length}
            </span>
          </div>
          <p className="hidden max-w-3xl text-sm leading-7 text-[var(--foreground-muted)]">
            {description}
          </p>
        </div>

        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-1 sm:flex-row sm:items-center sm:justify-end">
          {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
          <label className="relative block sm:max-w-xs sm:flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--foreground-muted)]" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={searchPlaceholder}
              className="w-full rounded-xl border border-white/12 bg-[var(--field)] py-2.5 pl-10 pr-4 text-sm text-white outline-none transition placeholder:text-white/35 hover:border-white/20 focus:border-[var(--accent)] focus:bg-[var(--field-strong)] focus:ring-4 focus:ring-[var(--accent)]/10"
            />
          </label>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        {filteredRows.length ? (
          <table className="min-w-full border-separate border-spacing-y-2 text-left text-sm">
            <thead>
              <tr>
                {columns.map((column) => (
                  <th
                    key={column.header}
                    className="px-3 pb-2 font-mono text-[11px] uppercase tracking-[0.2em] text-[var(--foreground-muted)]"
                  >
                    {column.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row, rowIndex) => (
                <tr
                  key={rowIndex}
                  tabIndex={0}
                  onClick={() => setSelectedRow(row)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setSelectedRow(row);
                    }
                  }}
                  className="cursor-pointer rounded-xl bg-white/[0.04] transition hover:-translate-y-0.5 hover:bg-white/[0.075] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/70"
                >
                  {columns.map((column) => (
                    <td
                      key={`${column.header}-${rowIndex}`}
                      className={`px-3 py-3.5 align-top text-white/[0.92] ${column.className ?? ""}`}
                    >
                      {column.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="rounded-xl border border-dashed border-white/12 bg-white/[0.035] px-4 py-8 text-center text-sm text-[var(--foreground-muted)]">
            {emptyMessage}
          </div>
        )}
      </div>

      {note ? (
        <p className="hidden mt-4 text-xs leading-6 text-[var(--foreground-muted)]">
          {note}
        </p>
      ) : null}

      {selectedRow ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 py-6 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label={`Детали: ${title}`}
          onClick={() => setSelectedRow(null)}
        >
          <div
            className="w-full max-w-3xl overflow-hidden rounded-[24px] border border-white/14 bg-[var(--panel)] shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/8 px-5 py-4">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-[var(--accent)]">
                  {title}
                </p>
                <h4 className="mt-1 text-lg font-semibold text-white">
                  Детали записи
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRow(null)}
                className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/[0.045] text-white transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                aria-label="Закрыть"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[68vh] overflow-y-auto p-5">
              {detailEntries.length ? (
                <dl className="grid gap-3 sm:grid-cols-2">
                  {detailEntries.map(([key, value]) => (
                    <div
                      key={key}
                      className="rounded-xl border border-white/10 bg-white/[0.04] p-3"
                    >
                      <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--foreground-muted)]">
                        {formatDetailLabel(key)}
                      </dt>
                      <dd className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-white">
                        {formatDetailValue(value)}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <div className="rounded-xl border border-dashed border-white/12 bg-white/[0.035] px-4 py-8 text-center text-sm text-[var(--foreground-muted)]">
                  Нет данных для просмотра.
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
