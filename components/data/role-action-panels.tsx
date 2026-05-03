"use client";

import { AlertTriangle, BadgeCheck, LoaderCircle } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { cn } from "@/lib/cn";
import type { IdentityProfile, RoleCapabilities } from "@/lib/air-enterprise";
import { explainUserFacingError } from "@/lib/user-facing-errors";
import {
  validateDisplayName,
  validateTextField,
  validateTextarea,
  validateNumber,
  validateDate,
  validateDateRange,
  validateEntityKey,
  validateCertificateNumber,
  sanitizeString,
} from "@/lib/validation";
import {
  addProductComponentInstallation,
  addTestFailure,
  addTestMeasurement,
  createAuditFinding,
  createEmployee,
  createProduct,
  createTest,
  deleteAuditFinding,
  deleteEmployee,
  deleteEmployeeCertification,
  deleteEmployeeQualification,
  deleteProduct,
  deleteProductComponentInstallation,
  deleteProductOperationPlan,
  deleteTest,
  deleteTestFailure,
  deleteTestMeasurement,
  linkUserProfile,
  updateAuditFinding,
  type PersonnelData,
  type ProductionData,
  type SecurityData,
  type TestingData,
  updateMyProfile,
  updateProductStatus,
  upsertEmployeeCertification,
  upsertEmployeeQualification,
  upsertProductOperationPlan,
} from "@/lib/air-enterprise-data";
import type { AirEnterpriseSupabaseClient } from "@/lib/supabase/browser";

type MutationFeedback =
  | {
      kind: "success" | "error";
      message: string;
    }
  | null;

const controlClassName =
  "w-full rounded-xl border border-white/12 bg-[var(--field)] px-4 py-3 text-sm text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] outline-none transition placeholder:text-white/35 hover:border-white/20 focus:border-[var(--accent)] focus:bg-[var(--field-strong)] focus:ring-4 focus:ring-[var(--accent)]/10 disabled:cursor-not-allowed disabled:opacity-55";
const textareaClassName = `${controlClassName} min-h-[120px] resize-y`;

function getErrorMessage(error: unknown) {
  return explainUserFacingError(error);
}

function assertValid(validation: { isValid: boolean; error?: string }) {
  if (!validation.isValid) {
    throw new Error(validation.error ?? "Проверьте введенные данные.");
  }
}

function assertSelected(value: string, fieldName: string) {
  if (!value.trim()) {
    throw new Error(`Выберите ${fieldName}.`);
  }
}

function assertOptionalText(
  value: string,
  fieldName: string,
  maxLength: number,
) {
  if (value.trim()) {
    assertValid(validateTextField(value, fieldName, { maxLength }));
  }
}

function assertOptionalNumber(
  value: string,
  fieldName: string,
  options?: Parameters<typeof validateNumber>[2],
) {
  if (value.trim()) {
    assertValid(validateNumber(value, fieldName, options));
  }
}

function assertOptionalDateTime(value: string, fieldName: string) {
  if (value.trim()) {
    assertValid(validateDate(value, fieldName));
  }
}

function assertDateTimeOrder(
  startValue: string,
  endValue: string,
  startFieldName: string,
  endFieldName: string,
) {
  if (startValue.trim() && endValue.trim()) {
    assertValid(
      validateDateRange(startValue, endValue, startFieldName, endFieldName),
    );
  }
}

function assertOptionalEmail(value: string) {
  if (!value.trim()) {
    return;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
    throw new Error("Email должен быть в формате name@example.com.");
  }
}

function toDateInputValue(value: string | null | undefined) {
  return value?.slice(0, 10) ?? "";
}

function toDateTimeLocalValue(value: string | null | undefined) {
  if (!value) {
    return "";
  }

  const date = new Date(value);
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);

  return localDate.toISOString().slice(0, 16);
}

function currentDateTimeLocalValue() {
  return toDateTimeLocalValue(new Date().toISOString());
}

function numberOrNull(value: string) {
  if (!value.trim()) {
    return null;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : null;
}

function integerOrNull(value: string) {
  if (!value.trim()) {
    return null;
  }

  const parsed = Number.parseInt(value, 10);

  return Number.isNaN(parsed) ? null : parsed;
}

function dateOrNull(value: string) {
  return value.trim() ? value : null;
}

function dateTimeOrNull(value: string) {
  return value.trim() ? new Date(value).toISOString() : null;
}

function sortNumbers(values: number[]) {
  return [...new Set(values)].sort((left, right) => left - right);
}

function ActionSection({
  title,
  description,
  children,
  note,
  id,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  note?: string;
  id?: string;
}) {
  return (
    <section id={id} className="glass-panel rounded-[24px] p-5">
      <div className="border-b border-white/8 pb-4">
        <h3 className="text-base font-semibold tracking-[0.01em] text-white sm:text-lg">
          {title}
        </h3>
        <p className="hidden mt-2 text-sm leading-7 text-[var(--foreground-muted)]">
          {description}
        </p>
      </div>

      <div className="mt-5 space-y-4">{children}</div>

      {note ? (
        <p className="hidden mt-4 text-xs leading-6 text-[var(--foreground-muted)]">
          {note}
        </p>
      ) : null}
    </section>
  );
}

function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="block space-y-2">
      <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--foreground-muted)]">
        {label}
      </span>
      {children}
      {hint ? (
        <span className="block text-xs leading-6 text-[var(--foreground-muted)]">
          {hint}
        </span>
      ) : null}
    </label>
  );
}

function FeedbackMessage({ feedback }: { feedback: MutationFeedback }) {
  if (!feedback) {
    return null;
  }

  const isError = feedback.kind === "error";

  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.035)]",
        isError
          ? "border-[var(--danger)]/35 bg-[var(--danger)]/12 text-white"
          : "border-[var(--success)]/35 bg-[var(--success)]/12 text-white",
      )}
    >
      {isError ? (
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--danger)]" />
      ) : (
        <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success)]" />
      )}
      <p>{feedback.message}</p>
    </div>
  );
}

function SubmitButton({
  pending,
  children,
}: {
  pending: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="submit"
      disabled={pending}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition shadow-[0_12px_32px_rgba(244,184,79,0.18)]",
        pending
          ? "cursor-not-allowed bg-white/15 text-white/60"
          : "bg-[var(--signal)] text-[#071017] hover:-translate-y-0.5 hover:bg-[#ffd074]",
      )}
    >
      {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
      {children}
    </button>
  );
}

function DestructiveButton({
  pending,
  disabled = false,
  title,
  onClick,
  children,
}: {
  pending: boolean;
  disabled?: boolean;
  title?: string;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  const isDisabled = pending || disabled;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isDisabled}
      title={title}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl border px-5 py-3 text-sm font-semibold transition",
        isDisabled
          ? "cursor-not-allowed border-white/10 bg-white/10 text-white/45"
          : "border-[var(--danger)]/30 bg-[var(--danger)]/12 text-white hover:border-[var(--danger)]/60 hover:bg-[var(--danger)]/18",
      )}
    >
      {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
      {children}
    </button>
  );
}

export function ProfileMutationPanel({
  supabase,
  profile,
  canUpdate,
}: {
  supabase: AirEnterpriseSupabaseClient;
  profile: IdentityProfile | null;
  canUpdate: boolean;
}) {
  const queryClient = useQueryClient();
  const [displayNameDraft, setDisplayNameDraft] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<MutationFeedback>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const displayNameValue = displayNameDraft ?? (profile?.display_name ?? "");

  const mutation = useMutation({
    mutationFn: async () => {
      // Validate display name
      const validation = validateDisplayName(displayNameValue.trim() || null);
      if (!validation.isValid) {
        throw new Error(validation.error);
      }

      return updateMyProfile(supabase, {
        displayName: sanitizeString(displayNameValue.trim()) || null,
      });
    },
    onSuccess: async (nextProfile) => {
      setDisplayNameDraft(nextProfile.display_name ?? "");
      setValidationError(null);
      setFeedback({
        kind: "success",
        message: "Профиль обновлен. Новое имя уже доступно в identity-слое.",
      });

      await queryClient.invalidateQueries({ queryKey: ["identity"] });
    },
    onError: (error) => {
      setFeedback({
        kind: "error",
        message: getErrorMessage(error),
      });
    },
  });

  if (!canUpdate) {
    return null;
  }

  return (
    <ActionSection
      title="Мой профиль"
      description="Любой авторизованный пользователь может обновить свое отображаемое имя."
      note="Привязка employee_id в текущем варианте БД вручную из клиента не редактируется. Она должна выполняться только HR/admin-процедурой."
    >
      {profile ? (
        <form
          noValidate
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            setFeedback(null);
            setValidationError(null);
            
            // Client-side validation
            const validation = validateDisplayName(displayNameValue.trim() || null);
            if (!validation.isValid) {
              setValidationError(validation.error || "Некорректное имя");
              return;
            }
            
            void mutation.mutateAsync();
          }}
        >
          <div className="grid gap-4">
            <Field label="Email">
              <input
                type="text"
                value={profile.email ?? "—"}
                disabled
                className={cn(controlClassName, "cursor-not-allowed opacity-60")}
              />
            </Field>
          </div>

          <Field label="Отображаемое имя">
            <input
              type="text"
              value={displayNameValue}
              onChange={(event) => {
                setDisplayNameDraft(event.target.value);
                setValidationError(null);
              }}
              className={cn(
                controlClassName,
                validationError ? "border-[var(--danger)]" : ""
              )}
              placeholder="Как показывать вас в клиенте"
              disabled={mutation.isPending}
              maxLength={100}
            />
            {validationError ? (
              <span className="text-xs text-[var(--danger)]">{validationError}</span>
            ) : null}
          </Field>

          <FeedbackMessage feedback={feedback} />

          <SubmitButton pending={mutation.isPending}>Сохранить профиль</SubmitButton>
        </form>
      ) : (
        <FeedbackMessage
          feedback={{
            kind: "error",
            message:
              "Профиль пользователя не найден. Сначала проверьте связку auth.users -> user_profiles.",
          }}
        />
      )}
    </ActionSection>
  );
}

export function IdentityLinkMutationPanel({
  supabase,
  data,
  canManage,
}: {
  supabase: AirEnterpriseSupabaseClient;
  data: SecurityData;
  canManage: boolean;
}) {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<MutationFeedback>(null);
  const [form, setForm] = useState(() => ({
    selectedUserId: "",
    employeeId: "",
    displayName: "",
    isActive: true,
  }));

  const defaultProfile = data.profiles[0] ?? null;
  const selectedProfile =
    data.profiles.find((profile) => profile.user_id === form.selectedUserId) ??
    defaultProfile;
  const defaultEmployeeId = String(
    selectedProfile?.employee_id ?? data.employees[0]?.employee_id ?? "",
  );
  const resolvedForm = {
    ...form,
    selectedUserId: form.selectedUserId || (selectedProfile?.user_id ?? ""),
    employeeId: form.employeeId || defaultEmployeeId,
    displayName: form.displayName || (selectedProfile?.display_name ?? ""),
    isActive: form.selectedUserId ? form.isActive : (selectedProfile?.is_active ?? true),
  };

  const mutation = useMutation({
    mutationFn: async () => {
      if (!resolvedForm.selectedUserId || !resolvedForm.employeeId) {
        throw new Error(
          "Для привязки профиля нужны user_profile и employee_id.",
        );
      }

      return linkUserProfile(supabase, {
        userId: resolvedForm.selectedUserId,
        employeeId: Number(resolvedForm.employeeId),
        displayName: resolvedForm.displayName.trim() || null,
        isActive: resolvedForm.isActive,
      });
    },
    onSuccess: async (profile) => {
      setForm({
        selectedUserId: profile.user_id,
        employeeId: String(profile.employee_id ?? ""),
        displayName: profile.display_name ?? "",
        isActive: profile.is_active,
      });
      setFeedback({
        kind: "success",
        message:
          "Профиль пользователя обновлен.",
      });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["security"] }),
        queryClient.invalidateQueries({ queryKey: ["identity"] }),
      ]);
    },
    onError: (error) => {
      setFeedback({
        kind: "error",
        message: getErrorMessage(error),
      });
    },
  });

  if (!canManage) {
    return null;
  }

  return (
    <ActionSection
      title="Привязка профиля к сотруднику"
      description="Администратор или кадровик могут связать учетную запись с карточкой сотрудника."
      note="Удаление профиля из клиента закрыто: доступно только управляемое обновление."
    >
      {data.profiles.length && data.employees.length ? (
        <form
          noValidate
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            setFeedback(null);
            void mutation.mutateAsync();
          }}
        >
          <Field label="Профиль пользователя">
            <select
              value={resolvedForm.selectedUserId}
              onChange={(event) => {
                const nextProfile =
                  data.profiles.find(
                    (profile) => profile.user_id === event.target.value,
                  ) ?? null;

                setForm({
                  selectedUserId: event.target.value,
                  employeeId: String(
                    nextProfile?.employee_id ?? data.employees[0]?.employee_id ?? "",
                  ),
                  displayName: nextProfile?.display_name ?? "",
                  isActive: nextProfile?.is_active ?? true,
                });
              }}
              className={controlClassName}
              disabled={mutation.isPending}
              required
            >
              <option value="">Выберите профиль</option>
              {data.profiles.map((profile) => (
                <option key={profile.user_id} value={profile.user_id}>
                  {profile.email ?? profile.user_id}
                </option>
              ))}
            </select>
          </Field>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Сотрудник">
              <select
                value={resolvedForm.employeeId}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    employeeId: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={mutation.isPending}
                required
              >
                <option value="">Выберите сотрудника</option>
                {data.employees.map((employee) => (
                  <option key={employee.employee_id} value={employee.employee_id}>
                    #{employee.employee_id} • {employee.personnel_no} •{" "}
                    {[employee.last_name, employee.first_name, employee.middle_name]
                      .filter(Boolean)
                      .join(" ")}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Отображаемое имя">
              <input
                type="text"
                value={resolvedForm.displayName}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    displayName: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={mutation.isPending}
                placeholder="Имя в интерфейсе"
              />
            </Field>
          </div>

          <label className="flex items-center gap-3 text-sm text-[var(--foreground-muted)]">
            <input
              type="checkbox"
              checked={resolvedForm.isActive}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  isActive: event.target.checked,
                }))
              }
              className="h-4 w-4 rounded border-white/20 bg-white/5 text-[var(--accent)]"
              disabled={mutation.isPending}
            />
            Профиль активен
          </label>

          <FeedbackMessage feedback={feedback} />

          <SubmitButton pending={mutation.isPending}>
            Сохранить привязку
          </SubmitButton>
        </form>
      ) : (
        <FeedbackMessage
          feedback={{
            kind: "error",
            message:
              "Для привязки нужны доступные профили пользователей и сотрудники. Проверьте права доступа и наличие данных.",
          }}
        />
      )}
    </ActionSection>
  );
}

export function AuditFindingMutationPanel({
  supabase,
  data,
  canManage,
  canDelete,
}: {
  supabase: AirEnterpriseSupabaseClient;
  data: SecurityData;
  canManage: boolean;
  canDelete: boolean;
}) {
  const queryClient = useQueryClient();
  const [createFeedback, setCreateFeedback] = useState<MutationFeedback>(null);
  const [updateFeedback, setUpdateFeedback] = useState<MutationFeedback>(null);
  const [deleteFeedback, setDeleteFeedback] = useState<MutationFeedback>(null);
  const [createForm, setCreateForm] = useState(() => ({
    targetTable: "air_enterprise.products",
    entityKey: "",
    severityCode: "MEDIUM",
    note: "",
  }));
  const [updateForm, setUpdateForm] = useState(() => ({
    auditFindingId: "",
    findingStatus: "CONFIRMED",
    severityCode: "MEDIUM",
    note: "",
    resolutionNote: "",
  }));

  const createMutation = useMutation({
    mutationFn: async () => {
      // Validate entity key
      const entityKeyValidation = validateEntityKey(createForm.entityKey);
      if (!entityKeyValidation.isValid) {
        throw new Error(entityKeyValidation.error);
      }

      // Validate note
      const noteValidation = validateTextarea(createForm.note, "Комментарий", {
        required: true,
        minLength: 10,
        maxLength: 5000,
      });
      if (!noteValidation.isValid) {
        throw new Error(noteValidation.error);
      }

      // Validate target table
      const tableValidation = validateTextField(createForm.targetTable, "Таблица", {
        required: true,
        minLength: 5,
        maxLength: 200,
      });
      if (!tableValidation.isValid) {
        throw new Error(tableValidation.error);
      }

      return createAuditFinding(supabase, {
        targetTable: sanitizeString(createForm.targetTable.trim()),
        entityKey: sanitizeString(createForm.entityKey.trim()),
        severityCode: createForm.severityCode,
        note: sanitizeString(createForm.note.trim()),
      });
    },
    onSuccess: async (finding) => {
      setCreateFeedback({
        kind: "success",
        message: `Замечание #${finding.audit_finding_id} создано.`,
      });
      setCreateForm((current) => ({
        ...current,
        entityKey: "",
        note: "",
      }));

      await queryClient.invalidateQueries({ queryKey: ["security"] });
    },
    onError: (error) => {
      setCreateFeedback({
        kind: "error",
        message: getErrorMessage(error),
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!updateForm.auditFindingId) {
        throw new Error("Выберите замечание аудитора для обновления.");
      }

      // Validate optional note
      if (updateForm.note.trim()) {
        const noteValidation = validateTextarea(updateForm.note, "Комментарий", {
          required: false,
          maxLength: 5000,
        });
        if (!noteValidation.isValid) {
          throw new Error(noteValidation.error);
        }
      }

      // Validate optional resolution note
      if (updateForm.resolutionNote.trim()) {
        const resolutionValidation = validateTextarea(updateForm.resolutionNote, "Решение", {
          required: false,
          maxLength: 5000,
        });
        if (!resolutionValidation.isValid) {
          throw new Error(resolutionValidation.error);
        }
      }

      return updateAuditFinding(supabase, {
        auditFindingId: Number(updateForm.auditFindingId),
        findingStatus: updateForm.findingStatus,
        severityCode: updateForm.severityCode,
        note: updateForm.note.trim() ? sanitizeString(updateForm.note.trim()) : null,
        resolutionNote: updateForm.resolutionNote.trim() ? sanitizeString(updateForm.resolutionNote.trim()) : null,
      });
    },
    onSuccess: async (finding) => {
      setUpdateFeedback({
        kind: "success",
        message: `Замечание #${finding.audit_finding_id} обновлено.`,
      });

      await queryClient.invalidateQueries({ queryKey: ["security"] });
    },
    onError: (error) => {
      setUpdateFeedback({
        kind: "error",
        message: getErrorMessage(error),
      });
    },
  });

  const auditDeleteMutation = useMutation({
    mutationFn: async () => {
      if (!canDelete) {
        throw new Error("Удаление замечаний доступно только администратору.");
      }

      if (!updateForm.auditFindingId) {
        throw new Error("Выберите замечание для удаления.");
      }

      if (!window.confirm("Удалить выбранное замечание аудитора?")) {
        return;
      }

      await deleteAuditFinding(supabase, Number(updateForm.auditFindingId));
    },
    onSuccess: async () => {
      setDeleteFeedback({
        kind: "success",
        message: "Замечание удалено.",
      });
      setUpdateForm((current) => ({
        ...current,
        auditFindingId: "",
      }));
      await queryClient.invalidateQueries({ queryKey: ["security"] });
    },
    onError: (error) => {
      setDeleteFeedback({
        kind: "error",
        message: getErrorMessage(error),
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!canDelete) {
        throw new Error("У вас нет прав на удаление замечаний аудитора.");
      }

      if (!updateForm.auditFindingId) {
        throw new Error("Выберите замечание аудитора для удаления.");
      }

      if (!window.confirm("Удалить выбранное замечание аудитора?")) {
        return;
      }

      await deleteAuditFinding(supabase, Number(updateForm.auditFindingId));
    },
    onSuccess: async () => {
      setDeleteFeedback({
        kind: "success",
        message: "Замечание аудитора удалено.",
      });
      setUpdateForm((current) => ({
        ...current,
        auditFindingId: "",
      }));
      await queryClient.invalidateQueries({ queryKey: ["security"] });
    },
    onError: (error) => {
      setDeleteFeedback({
        kind: "error",
        message: getErrorMessage(error),
      });
    },
  });

  if (!canManage) {
    return null;
  }

  void deleteMutation;

  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <ActionSection
        title="Новое замечание"
        description="Создание аудиторского замечания."
      >
        <form
          noValidate
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            setCreateFeedback(null);
            void createMutation.mutateAsync();
          }}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Таблица">
              <input
                type="text"
                value={createForm.targetTable}
                onChange={(event) =>
                  setCreateForm((current) => ({
                    ...current,
                    targetTable: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={createMutation.isPending}
                required
                maxLength={200}
              />
            </Field>

            <Field label="Ключ объекта">
              <input
                type="text"
                value={createForm.entityKey}
                onChange={(event) =>
                  setCreateForm((current) => ({
                    ...current,
                    entityKey: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={createMutation.isPending}
                placeholder="Например, 1001"
                required
                maxLength={100}
              />
            </Field>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Критичность">
              <select
                value={createForm.severityCode}
                onChange={(event) =>
                  setCreateForm((current) => ({
                    ...current,
                    severityCode: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={createMutation.isPending}
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
              </select>
            </Field>
          </div>

          <Field label="Комментарий">
            <textarea
              value={createForm.note}
              onChange={(event) =>
                setCreateForm((current) => ({
                  ...current,
                  note: event.target.value,
                }))
              }
              className={textareaClassName}
              disabled={createMutation.isPending}
              placeholder="Что именно нужно проверить"
              required
              minLength={10}
              maxLength={5000}
            />
          </Field>

          <FeedbackMessage feedback={createFeedback} />

          <SubmitButton pending={createMutation.isPending}>
            Создать замечание
          </SubmitButton>
        </form>
      </ActionSection>

      <ActionSection
        title="Обновить замечание"
        description="Смена статуса, уровня риска и комментария."
      >
        <form
          noValidate
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            setUpdateFeedback(null);
            void updateMutation.mutateAsync();
          }}
        >
          <Field label="Замечание">
            <select
              value={updateForm.auditFindingId}
              onChange={(event) =>
                setUpdateForm((current) => ({
                  ...current,
                  auditFindingId: event.target.value,
                }))
              }
              className={controlClassName}
              disabled={updateMutation.isPending}
            >
              <option value="">Выберите замечание</option>
              {data.auditFindings.map((finding) => (
                <option
                  key={finding.audit_finding_id}
                  value={finding.audit_finding_id}
                >
                  #{finding.audit_finding_id} • {finding.finding_status} •{" "}
                  {finding.target_table} • {finding.entity_key}
                </option>
              ))}
            </select>
          </Field>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Статус">
              <select
                value={updateForm.findingStatus}
                onChange={(event) =>
                  setUpdateForm((current) => ({
                    ...current,
                    findingStatus: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={updateMutation.isPending}
              >
                <option value="OPEN">OPEN</option>
                <option value="CONFIRMED">CONFIRMED</option>
                <option value="RESOLVED">RESOLVED</option>
              </select>
            </Field>

            <Field label="Критичность">
              <select
                value={updateForm.severityCode}
                onChange={(event) =>
                  setUpdateForm((current) => ({
                    ...current,
                    severityCode: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={updateMutation.isPending}
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
              </select>
            </Field>
          </div>

          <Field label="Комментарий">
            <textarea
              value={updateForm.note}
              onChange={(event) =>
                setUpdateForm((current) => ({
                  ...current,
                  note: event.target.value,
                }))
              }
              className={textareaClassName}
              disabled={updateMutation.isPending}
              placeholder="Новый комментарий или уточнение"
              maxLength={5000}
            />
          </Field>

          <Field label="Решение">
            <textarea
              value={updateForm.resolutionNote}
              onChange={(event) =>
                setUpdateForm((current) => ({
                  ...current,
                  resolutionNote: event.target.value,
                }))
              }
              className={textareaClassName}
              disabled={updateMutation.isPending}
              placeholder="Как замечание было закрыто"
              maxLength={5000}
            />
          </Field>

          <FeedbackMessage feedback={updateFeedback} />

          {canDelete ? (
            <FeedbackMessage feedback={deleteFeedback} />
          ) : null}

          <div className="flex flex-wrap gap-3">
            <SubmitButton pending={updateMutation.isPending}>
              Обновить замечание
            </SubmitButton>
            {canDelete ? (
              <DestructiveButton
                pending={auditDeleteMutation.isPending}
                disabled={!updateForm.auditFindingId}
                title={
                  updateForm.auditFindingId
                    ? undefined
                    : "Выберите существующее замечание, чтобы удалить его."
                }
                onClick={() => void auditDeleteMutation.mutateAsync()}
              >
                Удалить замечание
              </DestructiveButton>
            ) : null}
          </div>
        </form>
      </ActionSection>
    </div>
  );
}

export function PersonnelMutationPanels({
  supabase,
  data,
  capabilities,
}: {
  supabase: AirEnterpriseSupabaseClient;
  data: PersonnelData;
  capabilities: RoleCapabilities;
}) {
  const queryClient = useQueryClient();
  const [qualificationFeedback, setQualificationFeedback] =
    useState<MutationFeedback>(null);
  const [qualificationDeleteFeedback, setQualificationDeleteFeedback] =
    useState<MutationFeedback>(null);
  const [certificationFeedback, setCertificationFeedback] =
    useState<MutationFeedback>(null);
  const [certificationDeleteFeedback, setCertificationDeleteFeedback] =
    useState<MutationFeedback>(null);
  const [employeeFeedback, setEmployeeFeedback] = useState<MutationFeedback>(null);
  const [employeeDeleteFeedback, setEmployeeDeleteFeedback] =
    useState<MutationFeedback>(null);
  const [employeeDeleteId, setEmployeeDeleteId] = useState("");
  const [qualificationForm, setQualificationForm] = useState(() => ({
    selectedRowId: "new",
    employeeId: "",
    qualificationTypeId: "",
    qualificationLevel: "",
    issuedOn: "",
    expiresOn: "",
    isCurrent: true,
    note: "",
  }));
  const [certificationForm, setCertificationForm] = useState(() => ({
    selectedRowId: "new",
    employeeId: "",
    certificationTypeId: "",
    certificateNo: "",
    issuedOn: "",
    expiresOn: "",
    isCurrent: true,
    note: "",
  }));
  const [employeeForm, setEmployeeForm] = useState(() => ({
    personnelNo: "",
    lastName: "",
    firstName: "",
    middleName: "",
    birthDate: "",
    sex: "М",
    hireDate: new Date().toISOString().slice(0, 10),
    dismissalDate: "",
    personnelGroupCode: "WORKER",
    specializationId: "",
    education: "",
    phone: "",
    email: "",
    note: "",
  }));
  const defaultEmployeeId = String(data.employees[0]?.employee_id ?? "");
  const defaultQualificationTypeId = String(
    data.qualificationTypes[0]?.qualification_type_id ?? "",
  );
  const defaultCertificationTypeId = String(
    data.certificationTypes[0]?.certification_type_id ?? "",
  );
  const specializationOptions = data.specializations.filter(
    (specialization) =>
      specialization.personnel_group_code === employeeForm.personnelGroupCode,
  );
  const defaultSpecializationId = String(
    specializationOptions[0]?.specialization_id ??
      data.specializations[0]?.specialization_id ??
      "",
  );
  const resolvedEmployeeForm = {
    ...employeeForm,
    specializationId: employeeForm.specializationId || defaultSpecializationId,
  };
  const resolvedQualificationForm = {
    ...qualificationForm,
    employeeId: qualificationForm.employeeId || defaultEmployeeId,
    qualificationTypeId:
      qualificationForm.qualificationTypeId || defaultQualificationTypeId,
  };
  const resolvedCertificationForm = {
    ...certificationForm,
    employeeId: certificationForm.employeeId || defaultEmployeeId,
    certificationTypeId:
      certificationForm.certificationTypeId || defaultCertificationTypeId,
  };

  const employeeMutation = useMutation({
    mutationFn: async () => {
      const personnelNoValidation = validateTextField(
        resolvedEmployeeForm.personnelNo,
        "Табельный номер",
        { required: true, maxLength: 30 },
      );
      if (!personnelNoValidation.isValid) {
        throw new Error(personnelNoValidation.error);
      }

      const lastNameValidation = validateTextField(
        resolvedEmployeeForm.lastName,
        "Фамилия",
        { required: true, maxLength: 50 },
      );
      if (!lastNameValidation.isValid) {
        throw new Error(lastNameValidation.error);
      }

      const firstNameValidation = validateTextField(
        resolvedEmployeeForm.firstName,
        "Имя",
        { required: true, maxLength: 50 },
      );
      if (!firstNameValidation.isValid) {
        throw new Error(firstNameValidation.error);
      }

      const birthDateValidation = validateDate(
        resolvedEmployeeForm.birthDate,
        "Дата рождения",
        { required: true, maxDate: new Date().toISOString().slice(0, 10) },
      );
      if (!birthDateValidation.isValid) {
        throw new Error(birthDateValidation.error);
      }

      const hireDateValidation = validateDate(
        resolvedEmployeeForm.hireDate,
        "Дата приема",
        { required: true, maxDate: new Date().toISOString().slice(0, 10) },
      );
      if (!hireDateValidation.isValid) {
        throw new Error(hireDateValidation.error);
      }

      if (resolvedEmployeeForm.dismissalDate.trim()) {
        const dismissalValidation = validateDate(
          resolvedEmployeeForm.dismissalDate,
          "Дата увольнения",
          { required: false, maxDate: new Date().toISOString().slice(0, 10) },
        );
        if (!dismissalValidation.isValid) {
          throw new Error(dismissalValidation.error);
        }

        const rangeValidation = validateDateRange(
          resolvedEmployeeForm.hireDate,
          resolvedEmployeeForm.dismissalDate,
          "Дата приема",
          "Дата увольнения",
        );
        if (!rangeValidation.isValid) {
          throw new Error(rangeValidation.error);
        }
      }

      if (!resolvedEmployeeForm.specializationId) {
        throw new Error("Выберите специализацию сотрудника.");
      }

      assertOptionalText(resolvedEmployeeForm.middleName, "Отчество", 50);
      assertOptionalText(resolvedEmployeeForm.education, "Образование", 200);
      assertOptionalText(resolvedEmployeeForm.phone, "Телефон", 30);
      assertOptionalText(resolvedEmployeeForm.email, "Email", 100);
      assertOptionalEmail(resolvedEmployeeForm.email);
      assertOptionalText(resolvedEmployeeForm.note, "Комментарий", 300);

      return createEmployee(supabase, {
        personnelNo: sanitizeString(resolvedEmployeeForm.personnelNo.trim()),
        lastName: sanitizeString(resolvedEmployeeForm.lastName.trim()),
        firstName: sanitizeString(resolvedEmployeeForm.firstName.trim()),
        middleName: resolvedEmployeeForm.middleName.trim()
          ? sanitizeString(resolvedEmployeeForm.middleName.trim())
          : null,
        birthDate: resolvedEmployeeForm.birthDate,
        sex: resolvedEmployeeForm.sex === "Ж" ? "Ж" : "М",
        hireDate: resolvedEmployeeForm.hireDate,
        dismissalDate: dateOrNull(resolvedEmployeeForm.dismissalDate),
        personnelGroupCode:
          resolvedEmployeeForm.personnelGroupCode === "ENGINEERING"
            ? "ENGINEERING"
            : resolvedEmployeeForm.personnelGroupCode === "TESTER"
              ? "TESTER"
              : "WORKER",
        specializationId: Number(resolvedEmployeeForm.specializationId),
        education: resolvedEmployeeForm.education.trim()
          ? sanitizeString(resolvedEmployeeForm.education.trim())
          : null,
        phone: resolvedEmployeeForm.phone.trim()
          ? sanitizeString(resolvedEmployeeForm.phone.trim())
          : null,
        email: resolvedEmployeeForm.email.trim()
          ? sanitizeString(resolvedEmployeeForm.email.trim())
          : null,
        note: resolvedEmployeeForm.note.trim()
          ? sanitizeString(resolvedEmployeeForm.note.trim())
          : null,
      });
    },
    onSuccess: async () => {
      setEmployeeFeedback({
        kind: "success",
        message: "Сотрудник добавлен в кадровый контур.",
      });

      setEmployeeForm((current) => ({
        ...current,
        personnelNo: "",
        lastName: "",
        firstName: "",
        middleName: "",
        birthDate: "",
        dismissalDate: "",
        education: "",
        phone: "",
        email: "",
        note: "",
      }));

      await queryClient.invalidateQueries({ queryKey: ["personnel"] });
    },
    onError: (error) => {
      setEmployeeFeedback({
        kind: "error",
        message: getErrorMessage(error),
      });
    },
  });

  const employeeDeleteMutation = useMutation({
    mutationFn: async () => {
      if (!employeeDeleteId) {
        throw new Error("Выберите сотрудника для удаления.");
      }

      if (
        !window.confirm(
          "Удалить выбранного сотрудника? Операция не пройдет, если на него есть связанные записи.",
        )
      ) {
        return;
      }

      await deleteEmployee(supabase, Number(employeeDeleteId));
    },
    onSuccess: async () => {
      setEmployeeDeleteFeedback({
        kind: "success",
        message: "Сотрудник удален.",
      });
      setEmployeeDeleteId("");
      await queryClient.invalidateQueries({ queryKey: ["personnel"] });
    },
    onError: (error) => {
      setEmployeeDeleteFeedback({
        kind: "error",
        message: getErrorMessage(error),
      });
    },
  });

  const qualificationMutation = useMutation({
    mutationFn: async () => {
      if (
        !resolvedQualificationForm.employeeId ||
        !resolvedQualificationForm.qualificationTypeId
      ) {
        throw new Error("Выберите сотрудника и тип квалификации.");
      }

      // Validate qualification level if provided
      if (resolvedQualificationForm.qualificationLevel) {
        const levelValidation = validateNumber(
          resolvedQualificationForm.qualificationLevel,
          "Уровень квалификации",
          { required: false, min: 1, max: 10, integer: true }
        );
        if (!levelValidation.isValid) {
          throw new Error(levelValidation.error);
        }
      }

      // Validate dates if provided
      if (resolvedQualificationForm.issuedOn) {
        const issuedValidation = validateDate(
          resolvedQualificationForm.issuedOn,
          "Дата выдачи",
          { required: false, maxDate: new Date().toISOString().slice(0, 10) }
        );
        if (!issuedValidation.isValid) {
          throw new Error(issuedValidation.error);
        }
      }

      if (resolvedQualificationForm.expiresOn) {
        const expiresValidation = validateDate(
          resolvedQualificationForm.expiresOn,
          "Дата истечения",
          { required: false }
        );
        if (!expiresValidation.isValid) {
          throw new Error(expiresValidation.error);
        }
      }

      // Validate date range
      if (resolvedQualificationForm.issuedOn && resolvedQualificationForm.expiresOn) {
        const rangeValidation = validateDateRange(
          resolvedQualificationForm.issuedOn,
          resolvedQualificationForm.expiresOn,
          "Дата выдачи",
          "Дата истечения"
        );
        if (!rangeValidation.isValid) {
          throw new Error(rangeValidation.error);
        }
      }

      // Validate note if provided
      if (resolvedQualificationForm.note.trim()) {
        const noteValidation = validateTextarea(
          resolvedQualificationForm.note,
          "Комментарий",
          { required: false, maxLength: 5000 }
        );
        if (!noteValidation.isValid) {
          throw new Error(noteValidation.error);
        }
      }

      await upsertEmployeeQualification(supabase, {
        employeeId: Number(resolvedQualificationForm.employeeId),
        qualificationTypeId: Number(resolvedQualificationForm.qualificationTypeId),
        qualificationLevel: integerOrNull(
          resolvedQualificationForm.qualificationLevel,
        ),
        issuedOn: dateOrNull(resolvedQualificationForm.issuedOn),
        expiresOn: dateOrNull(resolvedQualificationForm.expiresOn),
        isCurrent: resolvedQualificationForm.isCurrent,
        note: resolvedQualificationForm.note.trim() ? sanitizeString(resolvedQualificationForm.note.trim()) : null,
      });
    },
    onSuccess: async () => {
      setQualificationFeedback({
        kind: "success",
        message: "Квалификация сохранена в кадровом контуре.",
      });

      await queryClient.invalidateQueries({ queryKey: ["personnel"] });
    },
    onError: (error) => {
      setQualificationFeedback({
        kind: "error",
        message: getErrorMessage(error),
      });
    },
  });

  const qualificationDeleteMutation = useMutation({
    mutationFn: async () => {
      if (!resolvedQualificationForm.selectedRowId || resolvedQualificationForm.selectedRowId === "new") {
        throw new Error("Выберите существующую квалификацию для удаления.");
      }

      if (!window.confirm("Удалить выбранную квалификацию?")) {
        return;
      }

      await deleteEmployeeQualification(
        supabase,
        Number(resolvedQualificationForm.selectedRowId),
      );
    },
    onSuccess: async () => {
      setQualificationDeleteFeedback({
        kind: "success",
        message: "Квалификация удалена.",
      });
      setQualificationForm((current) => ({
        ...current,
        selectedRowId: "new",
      }));
      await queryClient.invalidateQueries({ queryKey: ["personnel"] });
    },
    onError: (error) => {
      setQualificationDeleteFeedback({
        kind: "error",
        message: getErrorMessage(error),
      });
    },
  });

  const certificationMutation = useMutation({
    mutationFn: async () => {
      if (
        !resolvedCertificationForm.employeeId ||
        !resolvedCertificationForm.certificationTypeId
      ) {
        throw new Error("Выберите сотрудника и тип сертификата.");
      }

      // Validate certificate number if provided
      if (resolvedCertificationForm.certificateNo.trim()) {
        const certNoValidation = validateCertificateNumber(
          resolvedCertificationForm.certificateNo,
          false
        );
        if (!certNoValidation.isValid) {
          throw new Error(certNoValidation.error);
        }
      }

      // Validate dates if provided
      if (resolvedCertificationForm.issuedOn) {
        const issuedValidation = validateDate(
          resolvedCertificationForm.issuedOn,
          "Дата выдачи",
          { required: false, maxDate: new Date().toISOString().slice(0, 10) }
        );
        if (!issuedValidation.isValid) {
          throw new Error(issuedValidation.error);
        }
      }

      if (resolvedCertificationForm.expiresOn) {
        const expiresValidation = validateDate(
          resolvedCertificationForm.expiresOn,
          "Дата истечения",
          { required: false }
        );
        if (!expiresValidation.isValid) {
          throw new Error(expiresValidation.error);
        }
      }

      // Validate date range
      if (resolvedCertificationForm.issuedOn && resolvedCertificationForm.expiresOn) {
        const rangeValidation = validateDateRange(
          resolvedCertificationForm.issuedOn,
          resolvedCertificationForm.expiresOn,
          "Дата выдачи",
          "Дата истечения"
        );
        if (!rangeValidation.isValid) {
          throw new Error(rangeValidation.error);
        }
      }

      // Validate note if provided
      if (resolvedCertificationForm.note.trim()) {
        const noteValidation = validateTextarea(
          resolvedCertificationForm.note,
          "Комментарий",
          { required: false, maxLength: 5000 }
        );
        if (!noteValidation.isValid) {
          throw new Error(noteValidation.error);
        }
      }

      await upsertEmployeeCertification(supabase, {
        employeeId: Number(resolvedCertificationForm.employeeId),
        certificationTypeId: Number(resolvedCertificationForm.certificationTypeId),
        certificateNo: resolvedCertificationForm.certificateNo.trim() ? sanitizeString(resolvedCertificationForm.certificateNo.trim()) : null,
        issuedOn: dateOrNull(resolvedCertificationForm.issuedOn),
        expiresOn: dateOrNull(resolvedCertificationForm.expiresOn),
        isCurrent: resolvedCertificationForm.isCurrent,
        note: resolvedCertificationForm.note.trim() ? sanitizeString(resolvedCertificationForm.note.trim()) : null,
      });
    },
    onSuccess: async () => {
      setCertificationFeedback({
        kind: "success",
        message: "Сертификат сохранен.",
      });

      await queryClient.invalidateQueries({ queryKey: ["personnel"] });
    },
    onError: (error) => {
      setCertificationFeedback({
        kind: "error",
        message: getErrorMessage(error),
      });
    },
  });

  const certificationDeleteMutation = useMutation({
    mutationFn: async () => {
      if (!resolvedCertificationForm.selectedRowId || resolvedCertificationForm.selectedRowId === "new") {
        throw new Error("Выберите существующий сертификат для удаления.");
      }

      if (!window.confirm("Удалить выбранный сертификат?")) {
        return;
      }

      await deleteEmployeeCertification(
        supabase,
        Number(resolvedCertificationForm.selectedRowId),
      );
    },
    onSuccess: async () => {
      setCertificationDeleteFeedback({
        kind: "success",
        message: "Сертификат удален.",
      });
      setCertificationForm((current) => ({
        ...current,
        selectedRowId: "new",
      }));
      await queryClient.invalidateQueries({ queryKey: ["personnel"] });
    },
    onError: (error) => {
      setCertificationDeleteFeedback({
        kind: "error",
        message: getErrorMessage(error),
      });
    },
  });

  if (!capabilities.canManagePersonnel) {
    return null;
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-5 xl:grid-cols-2">
      <div id="create-employee-form" className="glass-panel rounded-[24px] p-5">
        <div className="border-b border-white/8 pb-4">
          <h3 className="text-base font-semibold tracking-[0.01em] text-white sm:text-lg">
            Новый сотрудник
          </h3>
          <p className="hidden mt-2 text-sm leading-7 text-[var(--foreground-muted)]">
            HR и enterprise_admin могут создавать карточки сотрудников напрямую через таблицу `employees`.
          </p>
        </div>

        <form
          noValidate
          className="mt-5 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            setEmployeeFeedback(null);
            void employeeMutation.mutateAsync();
          }}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Табельный номер">
              <input
                type="text"
                value={resolvedEmployeeForm.personnelNo}
                onChange={(event) =>
                  setEmployeeForm((current) => ({
                    ...current,
                    personnelNo: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={employeeMutation.isPending}
                required
                maxLength={30}
              />
            </Field>

            <Field label="Группа персонала">
              <select
                value={resolvedEmployeeForm.personnelGroupCode}
                onChange={(event) =>
                  setEmployeeForm((current) => ({
                    ...current,
                    personnelGroupCode: event.target.value,
                    specializationId: "",
                  }))
                }
                className={controlClassName}
                disabled={employeeMutation.isPending}
                required
              >
                <option value="ENGINEERING">Инженерно-технический персонал</option>
                <option value="WORKER">Рабочий</option>
                <option value="TESTER">Испытатель</option>
              </select>
            </Field>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Фамилия">
              <input
                type="text"
                value={resolvedEmployeeForm.lastName}
                onChange={(event) =>
                  setEmployeeForm((current) => ({
                    ...current,
                    lastName: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={employeeMutation.isPending}
                required
                maxLength={50}
              />
            </Field>

            <Field label="Имя">
              <input
                type="text"
                value={resolvedEmployeeForm.firstName}
                onChange={(event) =>
                  setEmployeeForm((current) => ({
                    ...current,
                    firstName: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={employeeMutation.isPending}
                required
                maxLength={50}
              />
            </Field>

            <Field label="Отчество">
              <input
                type="text"
                value={resolvedEmployeeForm.middleName}
                onChange={(event) =>
                  setEmployeeForm((current) => ({
                    ...current,
                    middleName: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={employeeMutation.isPending}
                maxLength={50}
              />
            </Field>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Дата рождения">
              <input
                type="date"
                value={resolvedEmployeeForm.birthDate}
                onChange={(event) =>
                  setEmployeeForm((current) => ({
                    ...current,
                    birthDate: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={employeeMutation.isPending}
                required
              />
            </Field>

            <Field label="Пол">
              <select
                value={resolvedEmployeeForm.sex}
                onChange={(event) =>
                  setEmployeeForm((current) => ({
                    ...current,
                    sex: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={employeeMutation.isPending}
                required
              >
                <option value="М">М</option>
                <option value="Ж">Ж</option>
              </select>
            </Field>

            <Field label="Дата приема">
              <input
                type="date"
                value={resolvedEmployeeForm.hireDate}
                onChange={(event) =>
                  setEmployeeForm((current) => ({
                    ...current,
                    hireDate: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={employeeMutation.isPending}
                required
              />
            </Field>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Специализация">
              <select
                value={resolvedEmployeeForm.specializationId}
                onChange={(event) =>
                  setEmployeeForm((current) => ({
                    ...current,
                    specializationId: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={employeeMutation.isPending || !specializationOptions.length}
                required
              >
                <option value="">Выберите специализацию</option>
                {specializationOptions.map((specialization) => (
                  <option
                    key={specialization.specialization_id}
                    value={specialization.specialization_id}
                  >
                    {specialization.specialization_name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Дата увольнения">
              <input
                type="date"
                value={resolvedEmployeeForm.dismissalDate}
                onChange={(event) =>
                  setEmployeeForm((current) => ({
                    ...current,
                    dismissalDate: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={employeeMutation.isPending}
              />
            </Field>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Образование">
              <input
                type="text"
                value={resolvedEmployeeForm.education}
                onChange={(event) =>
                  setEmployeeForm((current) => ({
                    ...current,
                    education: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={employeeMutation.isPending}
                maxLength={200}
              />
            </Field>

            <Field label="Телефон">
              <input
                type="text"
                value={resolvedEmployeeForm.phone}
                onChange={(event) =>
                  setEmployeeForm((current) => ({
                    ...current,
                    phone: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={employeeMutation.isPending}
                maxLength={30}
              />
            </Field>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Email">
              <input
                type="email"
                value={resolvedEmployeeForm.email}
                onChange={(event) =>
                  setEmployeeForm((current) => ({
                    ...current,
                    email: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={employeeMutation.isPending}
                maxLength={100}
              />
            </Field>

            <Field label="Комментарий">
              <input
                type="text"
                value={resolvedEmployeeForm.note}
                onChange={(event) =>
                  setEmployeeForm((current) => ({
                    ...current,
                    note: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={employeeMutation.isPending}
                maxLength={300}
              />
            </Field>
          </div>

          <FeedbackMessage feedback={employeeFeedback} />

          <SubmitButton pending={employeeMutation.isPending}>
            Добавить сотрудника
          </SubmitButton>
        </form>
      </div>

      <ActionSection
        id="delete-employee-form"
        title="Удаление сотрудника"
        description="Удаление карточки сотрудника из таблицы employees."
        note="Если сотрудник уже участвует в назначениях, бригадах, испытаниях или других связанных сущностях, база отклонит удаление."
      >
        <Field label="Сотрудник">
          <select
            value={employeeDeleteId}
            onChange={(event) => setEmployeeDeleteId(event.target.value)}
            className={controlClassName}
            disabled={employeeDeleteMutation.isPending}
          >
            <option value="">Выберите сотрудника</option>
            {data.employees.map((employee) => (
              <option key={employee.employee_id} value={employee.employee_id}>
                #{employee.employee_id} • {employee.last_name} {employee.first_name} • {employee.personnel_no}
              </option>
            ))}
          </select>
        </Field>

        <FeedbackMessage feedback={employeeDeleteFeedback} />

        <DestructiveButton
          pending={employeeDeleteMutation.isPending}
          disabled={!employeeDeleteId}
          title={
            employeeDeleteId
              ? undefined
              : "Выберите сотрудника, чтобы удалить его."
          }
          onClick={() => void employeeDeleteMutation.mutateAsync()}
        >
          Удалить сотрудника
        </DestructiveButton>
      </ActionSection>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
      <ActionSection
        id="create-qualification-form"
        title="Квалификации сотрудников"
        description="Кадровик или администратор могут добавлять и обновлять квалификации сотрудников."
        note="Выберите существующую запись в списке выше, чтобы обновить или удалить ее. Для новой записи оставьте пункт 'Новая запись'."
      >
        <form
          noValidate
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            setQualificationFeedback(null);
            void qualificationMutation.mutateAsync();
          }}
        >
          <Field label="Загрузить существующую запись">
            <select
              value={qualificationForm.selectedRowId}
              onChange={(event) => {
                const selectedRowId = event.target.value;
                const row = data.qualifications.find(
                  (item) =>
                    String(item.employee_qualification_id) === selectedRowId,
                );

                if (!row) {
                  setQualificationForm((current) => ({
                    ...current,
                    selectedRowId,
                    employeeId:
                      current.employeeId ||
                      String(data.employees[0]?.employee_id ?? ""),
                    qualificationTypeId:
                      current.qualificationTypeId ||
                      String(data.qualificationTypes[0]?.qualification_type_id ?? ""),
                    qualificationLevel: "",
                    issuedOn: "",
                    expiresOn: "",
                    isCurrent: true,
                    note: "",
                  }));
                  return;
                }

                setQualificationForm({
                  selectedRowId,
                  employeeId: String(row.employee_id),
                  qualificationTypeId: String(row.qualification_type_id),
                  qualificationLevel:
                    row.qualification_level != null
                      ? String(row.qualification_level)
                      : "",
                  issuedOn: toDateInputValue(row.issued_on),
                  expiresOn: toDateInputValue(row.expires_on),
                  isCurrent: row.is_current,
                  note: "",
                });
              }}
              className={controlClassName}
              disabled={qualificationMutation.isPending}
            >
              <option value="new">Новая запись</option>
              {data.qualifications.map((row) => (
                <option
                  key={row.employee_qualification_id}
                  value={row.employee_qualification_id}
                >
                  #{row.employee_id} • тип {row.qualification_type_id} •{" "}
                  {row.issued_on ?? "без даты"}
                </option>
              ))}
            </select>
          </Field>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Сотрудник">
              <select
                value={resolvedQualificationForm.employeeId}
                onChange={(event) =>
                  setQualificationForm((current) => ({
                    ...current,
                    employeeId: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={qualificationMutation.isPending}
                required
              >
                <option value="">Выберите сотрудника</option>
                {data.employees.map((employee) => (
                  <option key={employee.employee_id} value={employee.employee_id}>
                    #{employee.employee_id} • {employee.last_name} {employee.first_name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Тип квалификации">
              <select
                value={resolvedQualificationForm.qualificationTypeId}
                onChange={(event) =>
                  setQualificationForm((current) => ({
                    ...current,
                    qualificationTypeId: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={qualificationMutation.isPending}
                required
              >
                <option value="">Выберите тип</option>
                {data.qualificationTypes.map((qualificationType) => (
                  <option
                    key={qualificationType.qualification_type_id}
                    value={qualificationType.qualification_type_id}
                  >
                    {qualificationType.qualification_name}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Уровень">
              <input
                type="number"
                min="1"
                max="10"
                value={resolvedQualificationForm.qualificationLevel}
                onChange={(event) =>
                  setQualificationForm((current) => ({
                    ...current,
                    qualificationLevel: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={qualificationMutation.isPending}
              />
            </Field>

            <Field label="Выдано">
              <input
                type="date"
                value={resolvedQualificationForm.issuedOn}
                onChange={(event) =>
                  setQualificationForm((current) => ({
                    ...current,
                    issuedOn: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={qualificationMutation.isPending}
              />
            </Field>

            <Field label="Истекает">
              <input
                type="date"
                value={resolvedQualificationForm.expiresOn}
                onChange={(event) =>
                  setQualificationForm((current) => ({
                    ...current,
                    expiresOn: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={qualificationMutation.isPending}
              />
            </Field>
          </div>

          <Field label="Комментарий">
            <textarea
              value={resolvedQualificationForm.note}
              onChange={(event) =>
                setQualificationForm((current) => ({
                  ...current,
                  note: event.target.value,
                }))
              }
              className={textareaClassName}
              disabled={qualificationMutation.isPending}
              placeholder="Необязательное описание или примечание"
            />
          </Field>

          <label className="inline-flex items-center gap-3 text-sm text-white">
            <input
              type="checkbox"
              checked={resolvedQualificationForm.isCurrent}
              onChange={(event) =>
                setQualificationForm((current) => ({
                  ...current,
                  isCurrent: event.target.checked,
                }))
              }
              className="h-4 w-4 rounded border-white/20 bg-white/5 text-[var(--accent)]"
              disabled={qualificationMutation.isPending}
            />
            Считать квалификацию текущей
          </label>

          <FeedbackMessage feedback={qualificationFeedback} />

          <FeedbackMessage feedback={qualificationDeleteFeedback} />

          <div className="flex flex-wrap gap-3">
            <SubmitButton pending={qualificationMutation.isPending}>
              Сохранить квалификацию
            </SubmitButton>
            <DestructiveButton
              pending={qualificationDeleteMutation.isPending}
              disabled={resolvedQualificationForm.selectedRowId === "new"}
              title={
                resolvedQualificationForm.selectedRowId === "new"
                  ? "Выберите существующую квалификацию, чтобы удалить ее."
                  : undefined
              }
              onClick={() => void qualificationDeleteMutation.mutateAsync()}
            >
              Удалить квалификацию
            </DestructiveButton>
          </div>
        </form>
      </ActionSection>

      <ActionSection
        id="create-certification-form"
        title="Сертификаты сотрудников"
        description="Кадровик или администратор могут добавлять и обновлять сертификаты сотрудников."
        note="Выберите существующую запись в списке выше, чтобы обновить или удалить ее. Для новой записи оставьте пункт 'Новая запись'."
      >
        <form
          noValidate
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            setCertificationFeedback(null);
            void certificationMutation.mutateAsync();
          }}
        >
          <Field label="Загрузить существующую запись">
            <select
              value={certificationForm.selectedRowId}
              onChange={(event) => {
                const selectedRowId = event.target.value;
                const row = data.certifications.find(
                  (item) =>
                    String(item.employee_certification_id) === selectedRowId,
                );

                if (!row) {
                  setCertificationForm((current) => ({
                    ...current,
                    selectedRowId,
                    employeeId:
                      current.employeeId ||
                      String(data.employees[0]?.employee_id ?? ""),
                    certificationTypeId:
                      current.certificationTypeId ||
                      String(data.certificationTypes[0]?.certification_type_id ?? ""),
                    certificateNo: "",
                    issuedOn: "",
                    expiresOn: "",
                    isCurrent: true,
                    note: "",
                  }));
                  return;
                }

                setCertificationForm({
                  selectedRowId,
                  employeeId: String(row.employee_id),
                  certificationTypeId: String(row.certification_type_id),
                  certificateNo: row.certificate_no ?? "",
                  issuedOn: toDateInputValue(row.issued_on),
                  expiresOn: toDateInputValue(row.expires_on),
                  isCurrent: row.is_current,
                  note: "",
                });
              }}
              className={controlClassName}
              disabled={certificationMutation.isPending}
            >
              <option value="new">Новая запись</option>
              {data.certifications.map((row) => (
                <option
                  key={row.employee_certification_id}
                  value={row.employee_certification_id}
                >
                  #{row.employee_id} • тип {row.certification_type_id} •{" "}
                  {row.certificate_no ?? "без номера"}
                </option>
              ))}
            </select>
          </Field>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Сотрудник">
              <select
                value={resolvedCertificationForm.employeeId}
                onChange={(event) =>
                  setCertificationForm((current) => ({
                    ...current,
                    employeeId: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={certificationMutation.isPending}
                required
              >
                <option value="">Выберите сотрудника</option>
                {data.employees.map((employee) => (
                  <option key={employee.employee_id} value={employee.employee_id}>
                    #{employee.employee_id} • {employee.last_name} {employee.first_name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Тип сертификата">
              <select
                value={resolvedCertificationForm.certificationTypeId}
                onChange={(event) =>
                  setCertificationForm((current) => ({
                    ...current,
                    certificationTypeId: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={certificationMutation.isPending}
                required
              >
                <option value="">Выберите тип</option>
                {data.certificationTypes.map((certificationType) => (
                  <option
                    key={certificationType.certification_type_id}
                    value={certificationType.certification_type_id}
                  >
                    {certificationType.certification_name}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Номер сертификата">
              <input
                type="text"
                value={resolvedCertificationForm.certificateNo}
                onChange={(event) =>
                  setCertificationForm((current) => ({
                    ...current,
                    certificateNo: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={certificationMutation.isPending}
              />
            </Field>

            <Field label="Выдан">
              <input
                type="date"
                value={resolvedCertificationForm.issuedOn}
                onChange={(event) =>
                  setCertificationForm((current) => ({
                    ...current,
                    issuedOn: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={certificationMutation.isPending}
              />
            </Field>

            <Field label="Истекает">
              <input
                type="date"
                value={resolvedCertificationForm.expiresOn}
                onChange={(event) =>
                  setCertificationForm((current) => ({
                    ...current,
                    expiresOn: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={certificationMutation.isPending}
              />
            </Field>
          </div>

          <Field label="Комментарий">
            <textarea
              value={resolvedCertificationForm.note}
              onChange={(event) =>
                setCertificationForm((current) => ({
                  ...current,
                  note: event.target.value,
                }))
              }
              className={textareaClassName}
              disabled={certificationMutation.isPending}
              placeholder="Необязательное описание или примечание"
            />
          </Field>

          <label className="inline-flex items-center gap-3 text-sm text-white">
            <input
              type="checkbox"
              checked={resolvedCertificationForm.isCurrent}
              onChange={(event) =>
                setCertificationForm((current) => ({
                  ...current,
                  isCurrent: event.target.checked,
                }))
              }
              className="h-4 w-4 rounded border-white/20 bg-white/5 text-[var(--accent)]"
              disabled={certificationMutation.isPending}
            />
            Сертификат активен
          </label>

          <FeedbackMessage feedback={certificationFeedback} />

          <FeedbackMessage feedback={certificationDeleteFeedback} />

          <div className="flex flex-wrap gap-3">
            <SubmitButton pending={certificationMutation.isPending}>
              Сохранить сертификат
            </SubmitButton>
            <DestructiveButton
              pending={certificationDeleteMutation.isPending}
              disabled={resolvedCertificationForm.selectedRowId === "new"}
              title={
                resolvedCertificationForm.selectedRowId === "new"
                  ? "Выберите существующий сертификат, чтобы удалить его."
                  : undefined
              }
              onClick={() => void certificationDeleteMutation.mutateAsync()}
            >
              Удалить сертификат
            </DestructiveButton>
          </div>
        </form>
      </ActionSection>
      </div>
    </div>
  );
}

export function ProductionMutationPanels({
  supabase,
  data,
  capabilities,
}: {
  supabase: AirEnterpriseSupabaseClient;
  data: ProductionData;
  capabilities: RoleCapabilities;
}) {
  const queryClient = useQueryClient();
  const sectionOptions = sortNumbers([
    ...data.operations.map((operation) => operation.section_id),
    ...data.plans.map((plan) => plan.section_id),
    ...data.installations
      .map((installation) => installation.section_id)
      .filter((sectionId): sectionId is number => sectionId != null),
  ]);
  const brigadeOptions = sortNumbers([
    ...data.operations.map((operation) => operation.brigade_id),
    ...data.plans
      .map((plan) => plan.planned_brigade_id)
      .filter((brigadeId): brigadeId is number => brigadeId != null),
  ]);
  const [statusFeedback, setStatusFeedback] = useState<MutationFeedback>(null);
  const [planFeedback, setPlanFeedback] = useState<MutationFeedback>(null);
  const [planDeleteFeedback, setPlanDeleteFeedback] =
    useState<MutationFeedback>(null);
  const [installationFeedback, setInstallationFeedback] =
    useState<MutationFeedback>(null);
  const [installationDeleteFeedback, setInstallationDeleteFeedback] =
    useState<MutationFeedback>(null);
  const [productFeedback, setProductFeedback] = useState<MutationFeedback>(null);
  const [productDeleteFeedback, setProductDeleteFeedback] =
    useState<MutationFeedback>(null);
  const [productDeleteId, setProductDeleteId] = useState("");
  const [planDeleteId, setPlanDeleteId] = useState("");
  const [installationDeleteId, setInstallationDeleteId] = useState("");
  const [statusForm, setStatusForm] = useState(() => ({
    productId: "",
    newStatus: "",
    reason: "",
  }));
  const [planForm, setPlanForm] = useState(() => ({
    selectedPlanId: "new",
    productId: "",
    routeStepId: "",
    sectionId: "",
    plannedBrigadeId: "",
    plannedStartAt: "",
    plannedFinishAt: "",
    plannedLaborHours: "",
    plannedWorkersCount: "",
    planStatus: "PLANNED",
    planNote: "",
  }));
  const [installationForm, setInstallationForm] = useState(() => ({
    productId: "",
    componentId: "",
    componentSerialNo: "",
    quantityInstalled: "1",
    installedAt: currentDateTimeLocalValue(),
    sectionId: "",
    note: "",
  }));
  const [productForm, setProductForm] = useState(() => ({
    serialNumber: "",
    productTypeId: "",
    workshopId: "",
    manufacturingStartedAt: currentDateTimeLocalValue(),
    manufacturingFinishedAt: "",
    status: "PLANNED",
    factoryAcceptanceNo: "",
    note: "",
  }));

  function getStatusOptions(productId: string) {
    const product = data.products.find(
      (currentProduct) => String(currentProduct.product_id) === productId,
    );

    if (!product) {
      return [] as string[];
    }

    const directTransitions = data.statusTransitions
      .filter((transition) => transition.from_status === product.status)
      .map((transition) => transition.to_status);

    if (directTransitions.length) {
      return [...new Set(directTransitions)];
    }

    return [...new Set(data.statusTransitions.map((transition) => transition.to_status))];
  }
  const defaultProductId = String(data.products[0]?.product_id ?? "");
  const defaultWorkshopId = String(data.workshops[0]?.workshop_id ?? "");
  const defaultProductTypeId = String(data.productTypes[0]?.product_type_id ?? "");
  const defaultSectionId = String(sectionOptions[0] ?? "");
  const defaultComponentId = String(data.components[0]?.component_id ?? "");
  const resolvedProductForm = {
    ...productForm,
    productTypeId: productForm.productTypeId || defaultProductTypeId,
    workshopId: productForm.workshopId || defaultWorkshopId,
  };
  const resolvedStatusProductId = statusForm.productId || defaultProductId;
  const resolvedStatusOptions = getStatusOptions(resolvedStatusProductId);
  const resolvedStatusForm = {
    ...statusForm,
    productId: resolvedStatusProductId,
    newStatus: resolvedStatusOptions.includes(statusForm.newStatus)
      ? statusForm.newStatus
      : (resolvedStatusOptions[0] ?? ""),
  };
  const resolvedPlanForm = {
    ...planForm,
    productId: planForm.productId || defaultProductId,
    sectionId: planForm.sectionId || defaultSectionId,
  };
  const resolvedInstallationForm = {
    ...installationForm,
    productId: installationForm.productId || defaultProductId,
    componentId: installationForm.componentId || defaultComponentId,
    sectionId: installationForm.sectionId || defaultSectionId,
  };

  const statusMutation = useMutation({
    mutationFn: async () => {
      assertSelected(resolvedStatusForm.productId, "изделие");
      assertSelected(resolvedStatusForm.newStatus, "новый статус");
      assertOptionalText(resolvedStatusForm.reason, "Причина смены статуса", 300);

      await updateProductStatus(supabase, {
        productId: Number(resolvedStatusForm.productId),
        newStatus: resolvedStatusForm.newStatus,
        reason: resolvedStatusForm.reason.trim() || null,
      });
    },
    onSuccess: async () => {
      setStatusFeedback({
        kind: "success",
        message: "Статус изделия обновлен. История должна попасть в production-контур через триггерный слой.",
      });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["production"] }),
        queryClient.invalidateQueries({ queryKey: ["overview"] }),
      ]);
    },
    onError: (error) => {
      setStatusFeedback({
        kind: "error",
        message: getErrorMessage(error),
      });
    },
  });

  const planMutation = useMutation({
    mutationFn: async () => {
      assertSelected(resolvedPlanForm.productId, "изделие");
      assertSelected(resolvedPlanForm.routeStepId, "шаг маршрута");
      assertSelected(resolvedPlanForm.sectionId, "участок");
      assertValid(
        validateNumber(resolvedPlanForm.routeStepId, "ID шага маршрута", {
          min: 1,
          integer: true,
        }),
      );
      assertOptionalDateTime(resolvedPlanForm.plannedStartAt, "Плановый старт");
      assertOptionalDateTime(resolvedPlanForm.plannedFinishAt, "Плановый финиш");
      assertDateTimeOrder(
        resolvedPlanForm.plannedStartAt,
        resolvedPlanForm.plannedFinishAt,
        "Плановый старт",
        "Плановый финиш",
      );
      assertOptionalNumber(resolvedPlanForm.plannedLaborHours, "Трудоемкость", {
        min: 0,
      });
      assertOptionalNumber(
        resolvedPlanForm.plannedWorkersCount,
        "Количество рабочих",
        { min: 1, integer: true },
      );
      assertValid(
        validateTextField(resolvedPlanForm.planStatus, "Статус плана", {
          required: true,
          maxLength: 20,
        }),
      );
      assertOptionalText(resolvedPlanForm.planNote, "Комментарий к плану", 300);

      const allowedPlanStatuses = [
        "PLANNED",
        "APPROVED",
        "IN_PROGRESS",
        "DONE",
        "CANCELLED",
      ];
      if (!allowedPlanStatuses.includes(resolvedPlanForm.planStatus.trim())) {
        throw new Error(
          `Статус плана должен быть одним из: ${allowedPlanStatuses.join(", ")}.`,
        );
      }

      await upsertProductOperationPlan(supabase, {
        productId: Number(resolvedPlanForm.productId),
        routeStepId: Number(resolvedPlanForm.routeStepId),
        sectionId: Number(resolvedPlanForm.sectionId),
        plannedBrigadeId: integerOrNull(resolvedPlanForm.plannedBrigadeId),
        plannedStartAt: dateTimeOrNull(resolvedPlanForm.plannedStartAt),
        plannedFinishAt: dateTimeOrNull(resolvedPlanForm.plannedFinishAt),
        plannedLaborHours: numberOrNull(resolvedPlanForm.plannedLaborHours),
        plannedWorkersCount: integerOrNull(resolvedPlanForm.plannedWorkersCount),
        planStatus: resolvedPlanForm.planStatus.trim() || "PLANNED",
        planNote: resolvedPlanForm.planNote.trim() || null,
      });
    },
    onSuccess: async () => {
      setPlanFeedback({
        kind: "success",
        message: "План операции сохранен.",
      });

      await queryClient.invalidateQueries({ queryKey: ["production"] });
    },
    onError: (error) => {
      setPlanFeedback({
        kind: "error",
        message: getErrorMessage(error),
      });
    },
  });

  const installationMutation = useMutation({
    mutationFn: async () => {
      assertSelected(resolvedInstallationForm.productId, "изделие");
      assertSelected(resolvedInstallationForm.componentId, "компонент");
      assertSelected(resolvedInstallationForm.sectionId, "участок");
      assertOptionalText(
        resolvedInstallationForm.componentSerialNo,
        "Серийный номер компонента",
        100,
      );
      assertValid(
        validateNumber(
          resolvedInstallationForm.quantityInstalled || "1",
          "Количество установленного компонента",
          { min: 0.001 },
        ),
      );
      assertOptionalDateTime(
        resolvedInstallationForm.installedAt,
        "Дата установки компонента",
      );
      assertOptionalText(resolvedInstallationForm.note, "Комментарий", 300);

      await addProductComponentInstallation(supabase, {
        productId: Number(resolvedInstallationForm.productId),
        componentId: Number(resolvedInstallationForm.componentId),
        componentSerialNo: resolvedInstallationForm.componentSerialNo.trim() || null,
        quantityInstalled: Number(resolvedInstallationForm.quantityInstalled || "1"),
        installedAt:
          dateTimeOrNull(resolvedInstallationForm.installedAt) ??
          new Date().toISOString(),
        sectionId: Number(resolvedInstallationForm.sectionId),
        note: resolvedInstallationForm.note.trim() || null,
      });
    },
    onSuccess: async () => {
      setInstallationFeedback({
        kind: "success",
        message: "Установка компонента добавлена в производственный контур.",
      });

      await queryClient.invalidateQueries({ queryKey: ["production"] });
    },
    onError: (error) => {
      setInstallationFeedback({
        kind: "error",
        message: getErrorMessage(error),
      });
    },
  });

  const productMutation = useMutation({
    mutationFn: async () => {
      assertValid(
        validateTextField(resolvedProductForm.serialNumber, "Серийный номер", {
          required: true,
          maxLength: 50,
        }),
      );
      assertSelected(resolvedProductForm.productTypeId, "тип изделия");
      assertSelected(resolvedProductForm.workshopId, "цех");

      const startedValidation = validateDate(
        resolvedProductForm.manufacturingStartedAt,
        "Старт производства",
        { required: true },
      );
      if (!startedValidation.isValid) {
        throw new Error(startedValidation.error);
      }
      assertOptionalDateTime(
        resolvedProductForm.manufacturingFinishedAt,
        "Финиш производства",
      );
      assertDateTimeOrder(
        resolvedProductForm.manufacturingStartedAt,
        resolvedProductForm.manufacturingFinishedAt,
        "Старт производства",
        "Финиш производства",
      );
      assertOptionalText(resolvedProductForm.factoryAcceptanceNo, "Приемка", 50);
      assertOptionalText(resolvedProductForm.note, "Комментарий", 300);

      return createProduct(supabase, {
        serialNumber: sanitizeString(resolvedProductForm.serialNumber.trim()),
        productTypeId: Number(resolvedProductForm.productTypeId),
        workshopId: Number(resolvedProductForm.workshopId),
        manufacturingStartedAt: dateTimeOrNull(resolvedProductForm.manufacturingStartedAt) ?? new Date().toISOString(),
        manufacturingFinishedAt: dateTimeOrNull(resolvedProductForm.manufacturingFinishedAt),
        status: resolvedProductForm.status.trim() || "PLANNED",
        factoryAcceptanceNo: resolvedProductForm.factoryAcceptanceNo.trim()
          ? sanitizeString(resolvedProductForm.factoryAcceptanceNo.trim())
          : null,
        note: resolvedProductForm.note.trim() ? sanitizeString(resolvedProductForm.note.trim()) : null,
      });
    },
    onSuccess: async () => {
      setProductFeedback({
        kind: "success",
        message: "Изделие добавлено в производственный контур.",
      });

      setProductForm((current) => ({
        ...current,
        serialNumber: "",
        manufacturingFinishedAt: "",
        factoryAcceptanceNo: "",
        note: "",
      }));

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["production"] }),
        queryClient.invalidateQueries({ queryKey: ["overview"] }),
        queryClient.invalidateQueries({ queryKey: ["reports"] }),
      ]);
    },
    onError: (error) => {
      setProductFeedback({
        kind: "error",
        message: getErrorMessage(error),
      });
    },
  });

  const productDeleteMutation = useMutation({
    mutationFn: async () => {
      if (!productDeleteId) {
        throw new Error("Выберите изделие для удаления.");
      }

      if (
        !window.confirm(
          "Удалить выбранное изделие? Связанные операции, планы, испытания и установки могут быть удалены каскадно.",
        )
      ) {
        return;
      }

      await deleteProduct(supabase, Number(productDeleteId));
    },
    onSuccess: async () => {
      setProductDeleteFeedback({
        kind: "success",
        message: "Изделие удалено.",
      });
      setProductDeleteId("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["production"] }),
        queryClient.invalidateQueries({ queryKey: ["overview"] }),
        queryClient.invalidateQueries({ queryKey: ["reports"] }),
        queryClient.invalidateQueries({ queryKey: ["testing"] }),
      ]);
    },
    onError: (error) => {
      setProductDeleteFeedback({
        kind: "error",
        message: getErrorMessage(error),
      });
    },
  });

  const planDeleteMutation = useMutation({
    mutationFn: async () => {
      if (!planDeleteId) {
        throw new Error("Выберите план операции для удаления.");
      }

      if (!window.confirm("Удалить выбранный план операции?")) {
        return;
      }

      await deleteProductOperationPlan(supabase, Number(planDeleteId));
    },
    onSuccess: async () => {
      setPlanDeleteFeedback({
        kind: "success",
        message: "План операции удален.",
      });
      setPlanDeleteId("");
      await queryClient.invalidateQueries({ queryKey: ["production"] });
    },
    onError: (error) => {
      setPlanDeleteFeedback({
        kind: "error",
        message: getErrorMessage(error),
      });
    },
  });

  const installationDeleteMutation = useMutation({
    mutationFn: async () => {
      if (!installationDeleteId) {
        throw new Error("Выберите установку компонента для удаления.");
      }

      if (!window.confirm("Удалить выбранную установку компонента?")) {
        return;
      }

      await deleteProductComponentInstallation(
        supabase,
        Number(installationDeleteId),
      );
    },
    onSuccess: async () => {
      setInstallationDeleteFeedback({
        kind: "success",
        message: "Установка компонента удалена.",
      });
      setInstallationDeleteId("");
      await queryClient.invalidateQueries({ queryKey: ["production"] });
    },
    onError: (error) => {
      setInstallationDeleteFeedback({
        kind: "error",
        message: getErrorMessage(error),
      });
    },
  });

  if (
    !capabilities.canUpdateProductStatus &&
    !capabilities.canManageProductionPlans &&
    !capabilities.canManageComponentInstallations
  ) {
    return null;
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-5 xl:grid-cols-2">
      <div id="create-product-form" className="glass-panel rounded-[24px] p-5">
        <div className="border-b border-white/8 pb-4">
          <h3 className="text-base font-semibold tracking-[0.01em] text-white sm:text-lg">
            Новое изделие
          </h3>
          <p className="hidden mt-2 text-sm leading-7 text-[var(--foreground-muted)]">
            Производственная роль может добавить изделие прямо в таблицу `products`.
          </p>
        </div>

        <form
          noValidate
          className="mt-5 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            setProductFeedback(null);
            void productMutation.mutateAsync();
          }}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Серийный номер">
              <input
                type="text"
                value={resolvedProductForm.serialNumber}
                onChange={(event) =>
                  setProductForm((current) => ({
                    ...current,
                    serialNumber: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={productMutation.isPending}
                required
                maxLength={50}
              />
            </Field>

            <Field label="Тип изделия">
              <select
                value={resolvedProductForm.productTypeId}
                onChange={(event) =>
                  setProductForm((current) => ({
                    ...current,
                    productTypeId: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={productMutation.isPending}
                required
              >
                <option value="">Выберите тип</option>
                {data.productTypes.map((productType) => (
                  <option key={productType.product_type_id} value={productType.product_type_id}>
                    {productType.type_code} • {productType.product_name}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Цех">
              <select
                value={resolvedProductForm.workshopId}
                onChange={(event) =>
                  setProductForm((current) => ({
                    ...current,
                    workshopId: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={productMutation.isPending}
                required
              >
                <option value="">Выберите цех</option>
                {data.workshops.map((workshop) => (
                  <option key={workshop.workshop_id} value={workshop.workshop_id}>
                    {workshop.workshop_code} • {workshop.workshop_name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Статус">
              <select
                value={productForm.status}
                onChange={(event) =>
                  setProductForm((current) => ({
                    ...current,
                    status: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={productMutation.isPending}
                required
              >
                {["PLANNED", "IN_ASSEMBLY", "READY_FOR_TEST", "IN_TESTING", "COMPLETED", "SHIPPED", "CANCELLED"].map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Старт производства">
              <input
                type="datetime-local"
                value={productForm.manufacturingStartedAt}
                onChange={(event) =>
                  setProductForm((current) => ({
                    ...current,
                    manufacturingStartedAt: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={productMutation.isPending}
                required
              />
            </Field>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Финиш производства">
              <input
                type="datetime-local"
                value={productForm.manufacturingFinishedAt}
                onChange={(event) =>
                  setProductForm((current) => ({
                    ...current,
                    manufacturingFinishedAt: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={productMutation.isPending}
              />
            </Field>

            <Field label="Приемка">
              <input
                type="text"
                value={productForm.factoryAcceptanceNo}
                onChange={(event) =>
                  setProductForm((current) => ({
                    ...current,
                    factoryAcceptanceNo: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={productMutation.isPending}
                maxLength={50}
              />
            </Field>
          </div>

          <Field label="Комментарий">
            <textarea
              value={productForm.note}
              onChange={(event) =>
                setProductForm((current) => ({
                  ...current,
                  note: event.target.value,
                }))
              }
              className={textareaClassName}
              disabled={productMutation.isPending}
              placeholder="Комментарий к изделию"
            />
          </Field>

          <FeedbackMessage feedback={productFeedback} />

          <SubmitButton pending={productMutation.isPending}>
            Добавить изделие
          </SubmitButton>
        </form>
      </div>

      <ActionSection
        id="delete-product-form"
        title="Удаление изделия"
        description="Удаление записи из таблицы products."
        note="Связанные испытания, планы, операции и установки компонентов могут быть удалены каскадно."
      >
        <Field label="Изделие">
          <select
            value={productDeleteId}
            onChange={(event) => setProductDeleteId(event.target.value)}
            className={controlClassName}
            disabled={productDeleteMutation.isPending}
          >
            <option value="">Выберите изделие</option>
            {data.products.map((product) => (
              <option key={product.product_id} value={product.product_id}>
                #{product.product_id} • {product.serial_number} • {product.status}
              </option>
            ))}
          </select>
        </Field>

        <FeedbackMessage feedback={productDeleteFeedback} />

        <DestructiveButton
          pending={productDeleteMutation.isPending}
          disabled={!productDeleteId}
          title={
            productDeleteId
              ? undefined
              : "Выберите изделие, чтобы удалить его."
          }
          onClick={() => void productDeleteMutation.mutateAsync()}
        >
          Удалить изделие
        </DestructiveButton>
      </ActionSection>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
      {capabilities.canUpdateProductStatus ? (
        <ActionSection
          id="update-product-status-form"
          title="Смена статуса изделия"
          description="Производственные роли меняют статус изделия управляемым действием."
          note="Отдельный delete для истории статусов в текущем варианте intentionally закрыт."
        >
          <form
            noValidate
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              setStatusFeedback(null);
              void statusMutation.mutateAsync();
            }}
          >
            <Field label="Изделие">
              <select
                value={resolvedStatusForm.productId}
                onChange={(event) => {
                  const productId = event.target.value;
                  const statusOptions = getStatusOptions(productId);

                  setStatusForm((current) => ({
                    ...current,
                    productId,
                    newStatus: statusOptions[0] ?? "",
                  }));
                }}
                className={controlClassName}
                disabled={statusMutation.isPending}
                required
              >
                <option value="">Выберите изделие</option>
                {data.products.map((product) => (
                  <option key={product.product_id} value={product.product_id}>
                    #{product.product_id} • {product.serial_number} • {product.status}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Новый статус">
              <select
                value={resolvedStatusForm.newStatus}
                onChange={(event) =>
                  setStatusForm((current) => ({
                    ...current,
                    newStatus: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={statusMutation.isPending}
                required
              >
                <option value="">Выберите статус</option>
                {resolvedStatusOptions.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Причина / комментарий">
              <textarea
                value={resolvedStatusForm.reason}
                onChange={(event) =>
                  setStatusForm((current) => ({
                    ...current,
                    reason: event.target.value,
                  }))
                }
                className={textareaClassName}
                disabled={statusMutation.isPending}
                placeholder="Почему меняется статус"
              />
            </Field>

            <FeedbackMessage feedback={statusFeedback} />

            <SubmitButton pending={statusMutation.isPending}>
              Обновить статус
            </SubmitButton>
          </form>
        </ActionSection>
      ) : null}

      {capabilities.canManageProductionPlans ? (
        <ActionSection
          id="create-operation-plan-form"
          title="Планы операций"
          description="Создание и редактирование производственных планов."
          note="Для удаления выберите конкретный план в отдельной панели удаления ниже."
        >
          <form
            noValidate
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              setPlanFeedback(null);
              void planMutation.mutateAsync();
            }}
          >
            <Field label="Загрузить существующий план">
              <select
                value={planForm.selectedPlanId}
                onChange={(event) => {
                  const selectedPlanId = event.target.value;
                  const row = data.plans.find(
                    (plan) => String(plan.product_operation_plan_id) === selectedPlanId,
                  );

                  if (!row) {
                    setPlanForm((current) => ({
                      ...current,
                      selectedPlanId,
                      productId:
                        current.productId || String(data.products[0]?.product_id ?? ""),
                      routeStepId: "",
                      sectionId: current.sectionId || String(sectionOptions[0] ?? ""),
                      plannedBrigadeId: "",
                      plannedStartAt: "",
                      plannedFinishAt: "",
                      plannedLaborHours: "",
                      plannedWorkersCount: "",
                      planStatus: "PLANNED",
                      planNote: "",
                    }));
                    return;
                  }

                  setPlanForm({
                    selectedPlanId,
                    productId: String(row.product_id),
                    routeStepId: String(row.route_step_id),
                    sectionId: String(row.section_id),
                    plannedBrigadeId:
                      row.planned_brigade_id != null
                        ? String(row.planned_brigade_id)
                        : "",
                    plannedStartAt: toDateTimeLocalValue(row.planned_start_at),
                    plannedFinishAt: toDateTimeLocalValue(row.planned_finish_at),
                    plannedLaborHours: "",
                    plannedWorkersCount:
                      row.planned_workers_count != null
                        ? String(row.planned_workers_count)
                        : "",
                    planStatus: row.plan_status,
                    planNote: "",
                  });
                }}
                className={controlClassName}
                disabled={planMutation.isPending}
              >
                <option value="new">Новый план</option>
                {data.plans.map((plan) => (
                  <option
                    key={plan.product_operation_plan_id}
                    value={plan.product_operation_plan_id}
                  >
                    #{plan.product_operation_plan_id} • изделие {plan.product_id} • шаг{" "}
                    {plan.route_step_id}
                  </option>
                ))}
              </select>
            </Field>

            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Изделие">
                <select
                  value={resolvedPlanForm.productId}
                  onChange={(event) =>
                    setPlanForm((current) => ({
                      ...current,
                      productId: event.target.value,
                    }))
                  }
                  className={controlClassName}
                  disabled={planMutation.isPending}
                  required
                >
                  <option value="">Выберите изделие</option>
                  {data.products.map((product) => (
                    <option key={product.product_id} value={product.product_id}>
                      #{product.product_id} • {product.serial_number}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Шаг маршрута">
                <input
                  type="number"
                  min="1"
                  value={resolvedPlanForm.routeStepId}
                  onChange={(event) =>
                    setPlanForm((current) => ({
                      ...current,
                      routeStepId: event.target.value,
                    }))
                  }
                  className={controlClassName}
                  disabled={planMutation.isPending}
                  required
                />
              </Field>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Участок">
                <select
                  value={resolvedPlanForm.sectionId}
                  onChange={(event) =>
                    setPlanForm((current) => ({
                      ...current,
                      sectionId: event.target.value,
                    }))
                  }
                  className={controlClassName}
                  disabled={planMutation.isPending}
                  required
                >
                  <option value="">Выберите участок</option>
                  {sectionOptions.map((sectionId) => (
                    <option key={sectionId} value={sectionId}>
                      Участок {sectionId}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Плановая бригада">
                <select
                  value={resolvedPlanForm.plannedBrigadeId}
                  onChange={(event) =>
                    setPlanForm((current) => ({
                      ...current,
                      plannedBrigadeId: event.target.value,
                    }))
                  }
                  className={controlClassName}
                  disabled={planMutation.isPending}
                >
                  <option value="">Без привязки к бригаде</option>
                  {brigadeOptions.map((brigadeId) => (
                    <option key={brigadeId} value={brigadeId}>
                      Бригада {brigadeId}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Плановый старт">
                <input
                  type="datetime-local"
                  value={resolvedPlanForm.plannedStartAt}
                  onChange={(event) =>
                    setPlanForm((current) => ({
                      ...current,
                      plannedStartAt: event.target.value,
                    }))
                  }
                  className={controlClassName}
                  disabled={planMutation.isPending}
                />
              </Field>

              <Field label="Плановый финиш">
                <input
                  type="datetime-local"
                  value={resolvedPlanForm.plannedFinishAt}
                  onChange={(event) =>
                    setPlanForm((current) => ({
                      ...current,
                      plannedFinishAt: event.target.value,
                    }))
                  }
                  className={controlClassName}
                  disabled={planMutation.isPending}
                />
              </Field>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <Field label="Трудоемкость">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={resolvedPlanForm.plannedLaborHours}
                  onChange={(event) =>
                    setPlanForm((current) => ({
                      ...current,
                      plannedLaborHours: event.target.value,
                    }))
                  }
                  className={controlClassName}
                  disabled={planMutation.isPending}
                />
              </Field>

              <Field label="Количество рабочих">
                <input
                  type="number"
                  min="1"
                  value={resolvedPlanForm.plannedWorkersCount}
                  onChange={(event) =>
                    setPlanForm((current) => ({
                      ...current,
                      plannedWorkersCount: event.target.value,
                    }))
                  }
                  className={controlClassName}
                  disabled={planMutation.isPending}
                />
              </Field>

              <Field label="Статус плана">
                <select
                  value={resolvedPlanForm.planStatus}
                  onChange={(event) =>
                    setPlanForm((current) => ({
                      ...current,
                      planStatus: event.target.value,
                    }))
                  }
                  className={controlClassName}
                  disabled={planMutation.isPending}
                  required
                >
                  {["PLANNED", "APPROVED", "IN_PROGRESS", "DONE", "CANCELLED"].map(
                    (status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ),
                  )}
                </select>
              </Field>
            </div>

            <Field label="Комментарий">
              <textarea
                value={resolvedPlanForm.planNote}
                onChange={(event) =>
                  setPlanForm((current) => ({
                    ...current,
                    planNote: event.target.value,
                  }))
                }
                className={textareaClassName}
                disabled={planMutation.isPending}
                placeholder="Комментарий к плану"
              />
            </Field>

            <FeedbackMessage feedback={planFeedback} />

            <div className="flex flex-wrap gap-3">
              <SubmitButton pending={planMutation.isPending}>
                Сохранить план
              </SubmitButton>
            </div>
          </form>
        </ActionSection>
      ) : null}

      {capabilities.canManageComponentInstallations ? (
        <ActionSection
          id="create-component-installation-form"
          title="Установка компонентов"
          description="Монтаж комплектующих по изделию и участку."
          note="Для удаления выберите существующую установку в отдельной панели удаления ниже."
        >
          <form
            noValidate
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              setInstallationFeedback(null);
              void installationMutation.mutateAsync();
            }}
          >
            <Field label="Изделие">
              <select
                value={resolvedInstallationForm.productId}
                onChange={(event) =>
                  setInstallationForm((current) => ({
                    ...current,
                    productId: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={installationMutation.isPending}
                required
              >
                <option value="">Выберите изделие</option>
                {data.products.map((product) => (
                  <option key={product.product_id} value={product.product_id}>
                    #{product.product_id} • {product.serial_number}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Компонент">
              <select
                value={resolvedInstallationForm.componentId}
                onChange={(event) =>
                  setInstallationForm((current) => ({
                    ...current,
                    componentId: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={installationMutation.isPending}
                required
              >
                <option value="">Выберите компонент</option>
                {data.components.map((component) => (
                  <option key={component.component_id} value={component.component_id}>
                    {component.component_code} • {component.component_name}
                  </option>
                ))}
              </select>
            </Field>

            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Участок">
                <select
                  value={resolvedInstallationForm.sectionId}
                  onChange={(event) =>
                    setInstallationForm((current) => ({
                      ...current,
                      sectionId: event.target.value,
                    }))
                  }
                  className={controlClassName}
                  disabled={installationMutation.isPending}
                  required
                >
                  <option value="">Выберите участок</option>
                  {sectionOptions.map((sectionId) => (
                    <option key={sectionId} value={sectionId}>
                      Участок {sectionId}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Серийный номер">
                <input
                  type="text"
                  value={resolvedInstallationForm.componentSerialNo}
                  onChange={(event) =>
                    setInstallationForm((current) => ({
                      ...current,
                      componentSerialNo: event.target.value,
                    }))
                  }
                  className={controlClassName}
                  disabled={installationMutation.isPending}
                />
              </Field>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Количество">
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={resolvedInstallationForm.quantityInstalled}
                  onChange={(event) =>
                    setInstallationForm((current) => ({
                      ...current,
                      quantityInstalled: event.target.value,
                    }))
                  }
                  className={controlClassName}
                  disabled={installationMutation.isPending}
                  required
                />
              </Field>

              <Field label="Когда установлено">
                <input
                  type="datetime-local"
                  value={resolvedInstallationForm.installedAt}
                  onChange={(event) =>
                    setInstallationForm((current) => ({
                      ...current,
                      installedAt: event.target.value,
                    }))
                  }
                  className={controlClassName}
                  disabled={installationMutation.isPending}
                  required
                />
              </Field>
            </div>

            <Field label="Комментарий">
              <textarea
                value={resolvedInstallationForm.note}
                onChange={(event) =>
                  setInstallationForm((current) => ({
                    ...current,
                    note: event.target.value,
                  }))
                }
                className={textareaClassName}
                disabled={installationMutation.isPending}
                placeholder="Примечание по монтажу"
              />
            </Field>

            <FeedbackMessage feedback={installationFeedback} />

            <SubmitButton pending={installationMutation.isPending}>
              Добавить установку
            </SubmitButton>
          </form>
        </ActionSection>
      ) : null}
      </div>

      {(capabilities.canManageProductionPlans ||
        capabilities.canManageComponentInstallations) ? (
        <div className="grid gap-5 xl:grid-cols-2">
          {capabilities.canManageProductionPlans ? (
            <ActionSection
              id="delete-operation-plan-form"
              title="Удаление плана операции"
              description="Удаление записи из product_operation_plans."
            >
              <Field label="План операции">
                <select
                  value={planDeleteId}
                  onChange={(event) => setPlanDeleteId(event.target.value)}
                  className={controlClassName}
                  disabled={planDeleteMutation.isPending}
                >
                  <option value="">Выберите план</option>
                  {data.plans.map((plan) => (
                    <option
                      key={plan.product_operation_plan_id}
                      value={plan.product_operation_plan_id}
                    >
                      #{plan.product_operation_plan_id} • изделие {plan.product_id} • шаг {plan.route_step_id}
                    </option>
                  ))}
                </select>
              </Field>

              <FeedbackMessage feedback={planDeleteFeedback} />

              <DestructiveButton
                pending={planDeleteMutation.isPending}
                disabled={!planDeleteId}
                title={
                  planDeleteId
                    ? undefined
                    : "Выберите план операции, чтобы удалить его."
                }
                onClick={() => void planDeleteMutation.mutateAsync()}
              >
                Удалить план операции
              </DestructiveButton>
            </ActionSection>
          ) : null}

          {capabilities.canManageComponentInstallations ? (
            <ActionSection
              id="delete-component-installation-form"
              title="Удаление установки компонента"
              description="Удаление записи из product_component_installations."
            >
              <Field label="Установка">
                <select
                  value={installationDeleteId}
                  onChange={(event) => setInstallationDeleteId(event.target.value)}
                  className={controlClassName}
                  disabled={installationDeleteMutation.isPending}
                >
                  <option value="">Выберите установку</option>
                  {data.installations.map((installation) => (
                    <option
                      key={installation.product_component_installation_id}
                      value={installation.product_component_installation_id}
                    >
                      #{installation.product_component_installation_id} • изделие {installation.product_id} • компонент {installation.component_id}
                    </option>
                  ))}
                </select>
              </Field>

              <FeedbackMessage feedback={installationDeleteFeedback} />

              <DestructiveButton
                pending={installationDeleteMutation.isPending}
                disabled={!installationDeleteId}
                title={
                  installationDeleteId
                    ? undefined
                    : "Выберите установку компонента, чтобы удалить ее."
                }
                onClick={() => void installationDeleteMutation.mutateAsync()}
              >
                Удалить установку
              </DestructiveButton>
            </ActionSection>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function TestingMutationPanels({
  supabase,
  data,
  capabilities,
}: {
  supabase: AirEnterpriseSupabaseClient;
  data: TestingData;
  capabilities: RoleCapabilities;
}) {
  const queryClient = useQueryClient();
  const [measurementFeedback, setMeasurementFeedback] =
    useState<MutationFeedback>(null);
  const [measurementDeleteFeedback, setMeasurementDeleteFeedback] =
    useState<MutationFeedback>(null);
  const [failureFeedback, setFailureFeedback] = useState<MutationFeedback>(null);
  const [failureDeleteFeedback, setFailureDeleteFeedback] =
    useState<MutationFeedback>(null);
  const [testFeedback, setTestFeedback] = useState<MutationFeedback>(null);
  const [testDeleteFeedback, setTestDeleteFeedback] =
    useState<MutationFeedback>(null);
  const [measurementDeleteId, setMeasurementDeleteId] = useState("");
  const [failureDeleteId, setFailureDeleteId] = useState("");
  const [testDeleteId, setTestDeleteId] = useState("");
  const [measurementForm, setMeasurementForm] = useState(() => ({
    testId: "",
    equipmentId: "",
    parameterName: "",
    measuredValueNumeric: "",
    measuredValueText: "",
    measurementUnit: "",
    lowerTolerance: "",
    upperTolerance: "",
    measuredAt: currentDateTimeLocalValue(),
    note: "",
  }));
  const [failureForm, setFailureForm] = useState(() => ({
    testId: "",
    failureReasonId: "",
    detectedAt: currentDateTimeLocalValue(),
    description: "",
  }));
  const [testForm, setTestForm] = useState(() => ({
    productId: "",
    laboratoryId: "",
    testName: "",
    startedAt: currentDateTimeLocalValue(),
    endedAt: "",
    result: "IN_PROGRESS",
    protocolNo: "",
    note: "",
  }));
  const defaultTestId = String(data.tests[0]?.test_id ?? "");
  const defaultEquipmentId = String(data.equipment[0]?.equipment_id ?? "");
  const defaultFailureReasonId = String(
    data.failureReasons[0]?.failure_reason_id ?? "",
  );
  const defaultTestProductId = String(data.products[0]?.product_id ?? "");
  const defaultLaboratoryId = String(data.laboratories[0]?.laboratory_id ?? "");
  const resolvedMeasurementForm = {
    ...measurementForm,
    testId: measurementForm.testId || defaultTestId,
    equipmentId: measurementForm.equipmentId || defaultEquipmentId,
  };
  const resolvedFailureForm = {
    ...failureForm,
    testId: failureForm.testId || defaultTestId,
    failureReasonId: failureForm.failureReasonId || defaultFailureReasonId,
  };
  const resolvedTestForm = {
    ...testForm,
    productId: testForm.productId || defaultTestProductId,
    laboratoryId: testForm.laboratoryId || defaultLaboratoryId,
  };

  const measurementMutation = useMutation({
    mutationFn: async () => {
      assertSelected(resolvedMeasurementForm.testId, "тест");
      assertSelected(resolvedMeasurementForm.equipmentId, "оборудование");
      assertValid(
        validateTextField(resolvedMeasurementForm.parameterName, "Параметр", {
          required: true,
          maxLength: 150,
        }),
      );
      assertOptionalNumber(
        resolvedMeasurementForm.measuredValueNumeric,
        "Числовое значение",
      );
      assertOptionalText(
        resolvedMeasurementForm.measuredValueText,
        "Текстовое значение",
        300,
      );
      if (
        !resolvedMeasurementForm.measuredValueNumeric.trim() &&
        !resolvedMeasurementForm.measuredValueText.trim()
      ) {
        throw new Error(
          "Укажите хотя бы одно значение измерения: числовое или текстовое.",
        );
      }
      assertOptionalText(
        resolvedMeasurementForm.measurementUnit,
        "Единица измерения",
        30,
      );
      assertOptionalNumber(
        resolvedMeasurementForm.lowerTolerance,
        "Нижний допуск",
      );
      assertOptionalNumber(
        resolvedMeasurementForm.upperTolerance,
        "Верхний допуск",
      );
      const lowerTolerance = numberOrNull(resolvedMeasurementForm.lowerTolerance);
      const upperTolerance = numberOrNull(resolvedMeasurementForm.upperTolerance);
      if (
        lowerTolerance !== null &&
        upperTolerance !== null &&
        upperTolerance < lowerTolerance
      ) {
        throw new Error("Верхний допуск не может быть меньше нижнего допуска.");
      }
      assertValid(
        validateDate(resolvedMeasurementForm.measuredAt, "Время измерения", {
          required: true,
        }),
      );
      assertOptionalText(resolvedMeasurementForm.note, "Комментарий", 300);

      await addTestMeasurement(supabase, {
        testId: Number(resolvedMeasurementForm.testId),
        equipmentId: Number(resolvedMeasurementForm.equipmentId),
        parameterName: resolvedMeasurementForm.parameterName.trim(),
        measuredValueNumeric: numberOrNull(
          resolvedMeasurementForm.measuredValueNumeric,
        ),
        measuredValueText: resolvedMeasurementForm.measuredValueText.trim() || null,
        measurementUnit: resolvedMeasurementForm.measurementUnit.trim() || null,
        lowerTolerance: numberOrNull(resolvedMeasurementForm.lowerTolerance),
        upperTolerance: numberOrNull(resolvedMeasurementForm.upperTolerance),
        measuredAt:
          dateTimeOrNull(resolvedMeasurementForm.measuredAt) ??
          new Date().toISOString(),
        note: resolvedMeasurementForm.note.trim() || null,
      });
    },
    onSuccess: async () => {
      setMeasurementFeedback({
        kind: "success",
        message: "Измерение добавлено.",
      });

      await queryClient.invalidateQueries({ queryKey: ["testing"] });
    },
    onError: (error) => {
      setMeasurementFeedback({
        kind: "error",
        message: getErrorMessage(error),
      });
    },
  });

  const failureMutation = useMutation({
    mutationFn: async () => {
      assertSelected(resolvedFailureForm.testId, "тест");
      assertSelected(resolvedFailureForm.failureReasonId, "причину отказа");
      assertValid(
        validateDate(resolvedFailureForm.detectedAt, "Время обнаружения", {
          required: true,
        }),
      );
      assertValid(
        validateTextarea(resolvedFailureForm.description, "Описание отказа", {
          required: true,
          maxLength: 300,
        }),
      );

      await addTestFailure(supabase, {
        testId: Number(resolvedFailureForm.testId),
        failureReasonId: Number(resolvedFailureForm.failureReasonId),
        detectedAt:
          dateTimeOrNull(resolvedFailureForm.detectedAt) ??
          new Date().toISOString(),
        description: resolvedFailureForm.description.trim(),
      });
    },
    onSuccess: async () => {
      setFailureFeedback({
        kind: "success",
        message: "Отказ зафиксирован.",
      });

      await queryClient.invalidateQueries({ queryKey: ["testing"] });
    },
    onError: (error) => {
      setFailureFeedback({
        kind: "error",
        message: getErrorMessage(error),
      });
    },
  });

  const testMutation = useMutation({
    mutationFn: async () => {
      assertSelected(resolvedTestForm.productId, "изделие");
      assertSelected(resolvedTestForm.laboratoryId, "лабораторию");

      const testNameValidation = validateTextField(
        resolvedTestForm.testName,
        "Название испытания",
        { required: true, maxLength: 150 },
      );
      if (!testNameValidation.isValid) {
        throw new Error(testNameValidation.error);
      }
      assertValid(
        validateDate(resolvedTestForm.startedAt, "Старт испытания", {
          required: true,
        }),
      );
      assertOptionalDateTime(resolvedTestForm.endedAt, "Финиш испытания");
      assertDateTimeOrder(
        resolvedTestForm.startedAt,
        resolvedTestForm.endedAt,
        "Старт испытания",
        "Финиш испытания",
      );
      if (
        resolvedTestForm.result !== "IN_PROGRESS" &&
        !resolvedTestForm.endedAt.trim()
      ) {
        throw new Error(
          "Для завершенного, частичного, отмененного или проваленного испытания укажите время финиша.",
        );
      }
      assertOptionalText(resolvedTestForm.protocolNo, "Протокол", 50);
      assertOptionalText(resolvedTestForm.note, "Комментарий", 300);

      return createTest(supabase, {
        productId: Number(resolvedTestForm.productId),
        laboratoryId: Number(resolvedTestForm.laboratoryId),
        testName: sanitizeString(resolvedTestForm.testName.trim()),
        startedAt:
          dateTimeOrNull(resolvedTestForm.startedAt) ?? new Date().toISOString(),
        endedAt: dateTimeOrNull(resolvedTestForm.endedAt),
        result: resolvedTestForm.result as
          | "IN_PROGRESS"
          | "PASSED"
          | "FAILED"
          | "PARTIAL"
          | "CANCELLED",
        protocolNo: resolvedTestForm.protocolNo.trim()
          ? sanitizeString(resolvedTestForm.protocolNo.trim())
          : null,
        note: resolvedTestForm.note.trim()
          ? sanitizeString(resolvedTestForm.note.trim())
          : null,
      });
    },
    onSuccess: async () => {
      setTestFeedback({
        kind: "success",
        message: "Новый тест добавлен в испытательный контур.",
      });

      setTestForm((current) => ({
        ...current,
        testName: "",
        endedAt: "",
        protocolNo: "",
        note: "",
      }));

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["testing"] }),
        queryClient.invalidateQueries({ queryKey: ["overview"] }),
        queryClient.invalidateQueries({ queryKey: ["reports"] }),
      ]);
    },
    onError: (error) => {
      setTestFeedback({
        kind: "error",
        message: getErrorMessage(error),
      });
    },
  });

  const testDeleteMutation = useMutation({
    mutationFn: async () => {
      if (!testDeleteId) {
        throw new Error("Выберите тест для удаления.");
      }

      if (
        !window.confirm(
          "Удалить выбранный тест? Связанные измерения, отказы, испытатели и оборудование могут быть удалены каскадно.",
        )
      ) {
        return;
      }

      await deleteTest(supabase, Number(testDeleteId));
    },
    onSuccess: async () => {
      setTestDeleteFeedback({
        kind: "success",
        message: "Тест удален.",
      });
      setTestDeleteId("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["testing"] }),
        queryClient.invalidateQueries({ queryKey: ["overview"] }),
        queryClient.invalidateQueries({ queryKey: ["reports"] }),
      ]);
    },
    onError: (error) => {
      setTestDeleteFeedback({
        kind: "error",
        message: getErrorMessage(error),
      });
    },
  });

  const measurementDeleteMutation = useMutation({
    mutationFn: async () => {
      if (!measurementDeleteId) {
        throw new Error("Выберите измерение для удаления.");
      }

      if (!window.confirm("Удалить выбранное измерение?")) {
        return;
      }

      await deleteTestMeasurement(supabase, Number(measurementDeleteId));
    },
    onSuccess: async () => {
      setMeasurementDeleteFeedback({
        kind: "success",
        message: "Измерение удалено.",
      });
      setMeasurementDeleteId("");
      await queryClient.invalidateQueries({ queryKey: ["testing"] });
    },
    onError: (error) => {
      setMeasurementDeleteFeedback({
        kind: "error",
        message: getErrorMessage(error),
      });
    },
  });

  const failureDeleteMutation = useMutation({
    mutationFn: async () => {
      if (!failureDeleteId) {
        throw new Error("Выберите отказ для удаления.");
      }

      if (!window.confirm("Удалить выбранный отказ?")) {
        return;
      }

      await deleteTestFailure(supabase, Number(failureDeleteId));
    },
    onSuccess: async () => {
      setFailureDeleteFeedback({
        kind: "success",
        message: "Отказ удален.",
      });
      setFailureDeleteId("");
      await queryClient.invalidateQueries({ queryKey: ["testing"] });
    },
    onError: (error) => {
      setFailureDeleteFeedback({
        kind: "error",
        message: getErrorMessage(error),
      });
    },
  });

  if (!capabilities.canManageTesting) {
    return null;
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-5 xl:grid-cols-2">
      <div id="create-test-form" className="glass-panel rounded-[24px] p-5">
        <div className="border-b border-white/8 pb-4">
          <h3 className="text-base font-semibold tracking-[0.01em] text-white sm:text-lg">
            Новый тест
          </h3>
          <p className="hidden mt-2 text-sm leading-7 text-[var(--foreground-muted)]">
            Испытатели и руководители лабораторий могут создавать новые испытания прямо в таблице `tests`.
          </p>
        </div>

        <form
          noValidate
          className="mt-5 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            setTestFeedback(null);
            void testMutation.mutateAsync();
          }}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Изделие">
              <select
                value={resolvedTestForm.productId}
                onChange={(event) =>
                  setTestForm((current) => ({
                    ...current,
                    productId: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={testMutation.isPending}
                required
              >
                <option value="">Выберите изделие</option>
                {data.products.map((product) => (
                  <option key={product.product_id} value={product.product_id}>
                    #{product.product_id} • {product.serial_number}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Лаборатория">
              <select
                value={resolvedTestForm.laboratoryId}
                onChange={(event) =>
                  setTestForm((current) => ({
                    ...current,
                    laboratoryId: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={testMutation.isPending}
                required
              >
                <option value="">Выберите лабораторию</option>
                {data.laboratories.map((laboratory) => (
                  <option key={laboratory.laboratory_id} value={laboratory.laboratory_id}>
                    {laboratory.laboratory_code} • {laboratory.laboratory_name}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Название теста">
              <input
                type="text"
                value={resolvedTestForm.testName}
                onChange={(event) =>
                  setTestForm((current) => ({
                    ...current,
                    testName: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={testMutation.isPending}
                required
                maxLength={150}
              />
            </Field>

            <Field label="Протокол">
              <input
                type="text"
                value={resolvedTestForm.protocolNo}
                onChange={(event) =>
                  setTestForm((current) => ({
                    ...current,
                    protocolNo: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={testMutation.isPending}
                maxLength={50}
              />
            </Field>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Старт испытания">
              <input
                type="datetime-local"
                value={resolvedTestForm.startedAt}
                onChange={(event) =>
                  setTestForm((current) => ({
                    ...current,
                    startedAt: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={testMutation.isPending}
                required
              />
            </Field>

            <Field label="Финиш испытания">
              <input
                type="datetime-local"
                value={resolvedTestForm.endedAt}
                onChange={(event) =>
                  setTestForm((current) => ({
                    ...current,
                    endedAt: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={testMutation.isPending}
              />
            </Field>

            <Field label="Результат">
              <select
                value={resolvedTestForm.result}
                onChange={(event) =>
                  setTestForm((current) => ({
                    ...current,
                    result: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={testMutation.isPending}
                required
              >
                {["IN_PROGRESS", "PASSED", "FAILED", "PARTIAL", "CANCELLED"].map((result) => (
                  <option key={result} value={result}>
                    {result}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Комментарий">
            <textarea
              value={resolvedTestForm.note}
              onChange={(event) =>
                setTestForm((current) => ({
                  ...current,
                  note: event.target.value,
                }))
              }
              className={textareaClassName}
              disabled={testMutation.isPending}
              placeholder="Примечание к испытанию"
            />
          </Field>

          <FeedbackMessage feedback={testFeedback} />

          <SubmitButton pending={testMutation.isPending}>Добавить тест</SubmitButton>
        </form>
      </div>

      <ActionSection
        id="delete-test-form"
        title="Удаление теста"
        description="Удаление записи из таблицы tests."
        note="Связанные измерения, отказы, испытатели и использованное оборудование могут быть удалены каскадно."
      >
        <Field label="Тест">
          <select
            value={testDeleteId}
            onChange={(event) => setTestDeleteId(event.target.value)}
            className={controlClassName}
            disabled={testDeleteMutation.isPending}
          >
            <option value="">Выберите тест</option>
            {data.tests.map((test) => (
              <option key={test.test_id} value={test.test_id}>
                #{test.test_id} • {test.test_name} • {test.result}
              </option>
            ))}
          </select>
        </Field>

        <FeedbackMessage feedback={testDeleteFeedback} />

        <DestructiveButton
          pending={testDeleteMutation.isPending}
          disabled={!testDeleteId}
          title={
            testDeleteId ? undefined : "Выберите тест, чтобы удалить его."
          }
          onClick={() => void testDeleteMutation.mutateAsync()}
        >
          Удалить тест
        </DestructiveButton>
      </ActionSection>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
      <ActionSection
        id="create-test-measurement-form"
        title="Добавить измерение"
        description="Испытатели и руководители лабораторий фиксируют измерения испытаний."
        note="Для удаления используйте отдельную панель ниже."
      >
        <form
          noValidate
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            setMeasurementFeedback(null);
            void measurementMutation.mutateAsync();
          }}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Тест">
              <select
                value={resolvedMeasurementForm.testId}
                onChange={(event) =>
                  setMeasurementForm((current) => ({
                    ...current,
                    testId: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={measurementMutation.isPending}
                required
              >
                <option value="">Выберите тест</option>
                {data.tests.map((test) => (
                  <option key={test.test_id} value={test.test_id}>
                    #{test.test_id} • {test.test_name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Оборудование">
              <select
                value={resolvedMeasurementForm.equipmentId}
                onChange={(event) =>
                  setMeasurementForm((current) => ({
                    ...current,
                    equipmentId: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={measurementMutation.isPending}
                required
              >
                <option value="">Выберите оборудование</option>
                {data.equipment.map((equipment) => (
                  <option key={equipment.equipment_id} value={equipment.equipment_id}>
                    {equipment.inventory_no} • {equipment.equipment_name}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Параметр">
              <input
                type="text"
                value={resolvedMeasurementForm.parameterName}
                onChange={(event) =>
                  setMeasurementForm((current) => ({
                    ...current,
                    parameterName: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={measurementMutation.isPending}
                required
              />
            </Field>

            <Field label="Единица измерения">
              <input
                type="text"
                value={resolvedMeasurementForm.measurementUnit}
                onChange={(event) =>
                  setMeasurementForm((current) => ({
                    ...current,
                    measurementUnit: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={measurementMutation.isPending}
              />
            </Field>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Числовое значение">
              <input
                type="number"
                step="0.001"
                value={resolvedMeasurementForm.measuredValueNumeric}
                onChange={(event) =>
                  setMeasurementForm((current) => ({
                    ...current,
                    measuredValueNumeric: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={measurementMutation.isPending}
              />
            </Field>

            <Field label="Текстовое значение">
              <input
                type="text"
                value={resolvedMeasurementForm.measuredValueText}
                onChange={(event) =>
                  setMeasurementForm((current) => ({
                    ...current,
                    measuredValueText: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={measurementMutation.isPending}
              />
            </Field>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Нижний допуск">
              <input
                type="number"
                step="0.001"
                value={resolvedMeasurementForm.lowerTolerance}
                onChange={(event) =>
                  setMeasurementForm((current) => ({
                    ...current,
                    lowerTolerance: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={measurementMutation.isPending}
              />
            </Field>

            <Field label="Верхний допуск">
              <input
                type="number"
                step="0.001"
                value={resolvedMeasurementForm.upperTolerance}
                onChange={(event) =>
                  setMeasurementForm((current) => ({
                    ...current,
                    upperTolerance: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={measurementMutation.isPending}
              />
            </Field>

            <Field label="Когда измерено">
              <input
                type="datetime-local"
                value={resolvedMeasurementForm.measuredAt}
                onChange={(event) =>
                  setMeasurementForm((current) => ({
                    ...current,
                    measuredAt: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={measurementMutation.isPending}
                required
              />
            </Field>
          </div>

          <Field label="Комментарий">
            <textarea
              value={resolvedMeasurementForm.note}
              onChange={(event) =>
                setMeasurementForm((current) => ({
                  ...current,
                  note: event.target.value,
                }))
              }
              className={textareaClassName}
              disabled={measurementMutation.isPending}
              placeholder="Примечание к измерению"
            />
          </Field>

          <FeedbackMessage feedback={measurementFeedback} />

          <SubmitButton pending={measurementMutation.isPending}>
            Добавить измерение
          </SubmitButton>
        </form>
      </ActionSection>

      <ActionSection
        id="create-test-failure-form"
        title="Добавить отказ"
        description="Фиксация отказов и несоответствий по испытаниям."
        note="Для удаления используйте отдельную панель ниже."
      >
        <form
          noValidate
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            setFailureFeedback(null);
            void failureMutation.mutateAsync();
          }}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Тест">
              <select
                value={resolvedFailureForm.testId}
                onChange={(event) =>
                  setFailureForm((current) => ({
                    ...current,
                    testId: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={failureMutation.isPending}
                required
              >
                <option value="">Выберите тест</option>
                {data.tests.map((test) => (
                  <option key={test.test_id} value={test.test_id}>
                    #{test.test_id} • {test.test_name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Причина отказа">
              <select
                value={resolvedFailureForm.failureReasonId}
                onChange={(event) =>
                  setFailureForm((current) => ({
                    ...current,
                    failureReasonId: event.target.value,
                  }))
                }
                className={controlClassName}
                disabled={failureMutation.isPending}
                required
              >
                <option value="">Выберите причину</option>
                {data.failureReasons.map((reason) => (
                  <option
                    key={reason.failure_reason_id}
                    value={reason.failure_reason_id}
                  >
                    {reason.failure_reason_name} • {reason.severity_code}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Когда обнаружено">
            <input
              type="datetime-local"
              value={resolvedFailureForm.detectedAt}
              onChange={(event) =>
                setFailureForm((current) => ({
                  ...current,
                  detectedAt: event.target.value,
                }))
              }
              className={controlClassName}
              disabled={failureMutation.isPending}
              required
            />
          </Field>

          <Field label="Описание">
            <textarea
              value={resolvedFailureForm.description}
              onChange={(event) =>
                setFailureForm((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
              className={textareaClassName}
              disabled={failureMutation.isPending}
              placeholder="Что именно произошло во время испытания"
              required
            />
          </Field>

          <FeedbackMessage feedback={failureFeedback} />

          <SubmitButton pending={failureMutation.isPending}>
            Добавить отказ
          </SubmitButton>
        </form>
      </ActionSection>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <ActionSection
          id="delete-test-measurement-form"
          title="Удаление измерения"
          description="Удаление записи из test_measurements."
        >
          <Field label="Измерение">
            <select
              value={measurementDeleteId}
              onChange={(event) => setMeasurementDeleteId(event.target.value)}
              className={controlClassName}
              disabled={measurementDeleteMutation.isPending}
            >
              <option value="">Выберите измерение</option>
              {data.measurements.map((measurement) => (
                <option key={measurement.measurement_id} value={measurement.measurement_id}>
                  #{measurement.measurement_id} • тест {measurement.test_id} • {measurement.parameter_name}
                </option>
              ))}
            </select>
          </Field>

          <FeedbackMessage feedback={measurementDeleteFeedback} />

          <DestructiveButton
            pending={measurementDeleteMutation.isPending}
            disabled={!measurementDeleteId}
            title={
              measurementDeleteId
                ? undefined
                : "Выберите измерение, чтобы удалить его."
            }
            onClick={() => void measurementDeleteMutation.mutateAsync()}
          >
            Удалить измерение
          </DestructiveButton>
        </ActionSection>

        <ActionSection
          id="delete-test-failure-form"
          title="Удаление отказа"
          description="Удаление записи из test_failures."
        >
          <Field label="Отказ">
            <select
              value={failureDeleteId}
              onChange={(event) => setFailureDeleteId(event.target.value)}
              className={controlClassName}
              disabled={failureDeleteMutation.isPending}
            >
              <option value="">Выберите отказ</option>
              {data.failures.map((failure) => (
                <option key={failure.test_failure_id} value={failure.test_failure_id}>
                  #{failure.test_failure_id} • тест {failure.test_id} • причина {failure.failure_reason_id}
                </option>
              ))}
            </select>
          </Field>

          <FeedbackMessage feedback={failureDeleteFeedback} />

          <DestructiveButton
            pending={failureDeleteMutation.isPending}
            disabled={!failureDeleteId}
            title={
              failureDeleteId ? undefined : "Выберите отказ, чтобы удалить его."
            }
            onClick={() => void failureDeleteMutation.mutateAsync()}
          >
            Удалить отказ
          </DestructiveButton>
        </ActionSection>
      </div>
    </div>
  );
}
