"use client";

import {
  AlertTriangle,
  BadgeCheck,
  BriefcaseBusiness,
  Building2,
  Factory,
  FlaskConical,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  RefreshCcw,
  ScanSearch,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { startTransition, useEffect, useEffectEvent, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { LoginPanel } from "@/components/auth/login-panel";
import { DataTableCard } from "@/components/data/data-table-card";
import {
  AuditFindingMutationPanel,
  IdentityLinkMutationPanel,
  PersonnelMutationPanels,
  ProductionMutationPanels,
  ProfileMutationPanel,
  TestingMutationPanels,
} from "@/components/data/role-action-panels";
import { ReportsModule } from "@/components/data/reports-module";
import {
  formatCount,
  formatDate,
  formatDateTime,
  formatHours,
  getRoleCodes,
  getRoleCapabilities,
  formatPersonName,
  formatRoleLabel,
  formatScope,
  MODULES,
  pickInitialModule,
  type IdentityData,
  type ModuleKey,
  type RoleCapabilities,
} from "@/lib/air-enterprise";
import {
  fetchIdentityData,
  fetchOverviewData,
  fetchPersonnelData,
  fetchProductionData,
  fetchSecurityData,
  fetchStructureData,
  fetchTestingData,
} from "@/lib/air-enterprise-data";
import { cn } from "@/lib/cn";
import { explainUserFacingError } from "@/lib/user-facing-errors";
import {
  getSupabaseBrowserClient,
  getSupabaseBrowserClientState,
} from "@/lib/supabase/browser";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const moduleIcons = {
  overview: LayoutDashboard,
  reports: ScanSearch,
  personnel: BriefcaseBusiness,
  structure: Building2,
  production: Factory,
  testing: FlaskConical,
  security: ShieldCheck,
} satisfies Record<ModuleKey, typeof LayoutDashboard>;

function TableActionButton({
  label,
  targetId,
}: {
  label: string;
  targetId: string;
}) {
  return (
    <button
      type="button"
      onClick={() => {
        const target = document.getElementById(targetId);
        target?.scrollIntoView({ behavior: "smooth", block: "start" });
      }}
      className="rounded-full border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-medium text-white transition hover:border-[var(--accent)]/35 hover:bg-[var(--accent)]/12"
    >
      {label}
    </button>
  );
}

export function DesktopApp() {
  const queryClient = useQueryClient();
  const supabaseState = getSupabaseBrowserClientState();
  const supabase = supabaseState.client;
  const envError = supabaseState.error;
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(() => !supabase);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authPending, setAuthPending] = useState(false);
  const [activeModule, setActiveModule] = useState<ModuleKey>("overview");
  const moduleSeedUserIdRef = useRef<string | null>(null);
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  const handleAuthState = useEffectEvent((nextSession: Session | null) => {
    setSession(nextSession);
    setAuthReady(true);
    setAuthError(null);
    moduleSeedUserIdRef.current = null;

    if (!nextSession) {
      queryClient.clear();
      setActiveModule("overview");
    }
  });

  useEffect(() => {
    if (!supabase) {
      return;
    }

    let active = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) {
        return;
      }

      if (error) {
        setAuthError(error.message);
      }

      setSession(data.session ?? null);
      setAuthReady(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        handleAuthState(nextSession);
      },
    );

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [queryClient, supabase]);

  useEffect(() => {
    function capturePrompt(event: Event) {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    }

    window.addEventListener("beforeinstallprompt", capturePrompt);

    return () => {
      window.removeEventListener("beforeinstallprompt", capturePrompt);
    };
  }, []);

  const identityQuery = useQuery({
    queryKey: ["identity", session?.user.id],
    queryFn: async () => fetchIdentityData(supabase!, session!.user.id),
    enabled: Boolean(supabase && session?.user.id),
  });

  const capabilities = identityQuery.data
    ? getRoleCapabilities(identityQuery.data.roles, identityQuery.data.scopes)
    : null;
  const availableModules =
    capabilities?.modules.map(
      (moduleKey) => MODULES.find((module) => module.key === moduleKey)!,
    ) ?? MODULES.filter((module) => module.key === "overview");

  useEffect(() => {
    if (!identityQuery.data || !capabilities || !session?.user.id) {
      return;
    }

    const preferredModule = pickInitialModule(
      identityQuery.data.roles,
      identityQuery.data.scopes,
    );

    if (moduleSeedUserIdRef.current !== session.user.id) {
      startTransition(() => {
        setActiveModule(preferredModule);
      });
      moduleSeedUserIdRef.current = session.user.id;
      return;
    }

    startTransition(() => {
      setActiveModule((currentModule) => {
        if (capabilities.modules.includes(currentModule)) {
          return currentModule;
        }

        return preferredModule;
      });
    });
  }, [capabilities, identityQuery.data, session?.user.id]);

  async function handleSignIn(credentials: {
    email: string;
    password: string;
  }) {
    if (!supabase) {
      setAuthError(
        explainUserFacingError(
          envError ?? "Клиент базы данных недоступен.",
        ),
      );
      return;
    }

    setAuthPending(true);
    setAuthError(null);

    const { error } = await supabase.auth.signInWithPassword(credentials);
    if (error) {
      setAuthError(explainUserFacingError(error));
    }

    setAuthPending(false);
  }

  async function handleSignOut() {
    if (!supabase) {
      return;
    }

    setAuthPending(true);
    const { error } = await supabase.auth.signOut();
    if (error) {
      setAuthError(explainUserFacingError(error));
    }
    setAuthPending(false);
  }

  async function handleInstall() {
    if (!installPrompt) {
      return;
    }

    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  }

  if (!authReady) {
    return <LoadingScreen title="Поднимаем клиентский контур..." />;
  }

  if (!session) {
    return (
      <LoginPanel
        disabled={Boolean(envError)}
        error={authError ?? (envError ? explainUserFacingError(envError) : null)}
        pending={authPending}
        onSignIn={handleSignIn}
      />
    );
  }

  if (identityQuery.isError) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <ModuleError
          title="Не удалось загрузить профиль и роли"
          error={identityQuery.error}
          onRetry={() => void identityQuery.refetch()}
        />
      </div>
    );
  }

  if (identityQuery.isLoading || !identityQuery.data) {
    return <LoadingScreen title="Загружаем профиль, роли и области доступа..." />;
  }

  const activeModuleMeta =
    availableModules.find((module) => module.key === activeModule) ?? MODULES[0];

  return (
    <div className="min-h-screen px-3 py-3 sm:px-4 sm:py-4">
      <div className="glass-panel signal-grid mx-auto grid min-h-[calc(100vh-1.5rem)] max-w-[1680px] overflow-hidden rounded-[32px] lg:grid-cols-[292px_minmax(0,1fr)]">
        <aside className="border-b border-white/8 bg-[linear-gradient(180deg,rgba(6,13,19,0.96),rgba(7,18,24,0.92))] p-4 lg:border-b-0 lg:border-r lg:p-5">
          <div className="flex h-full flex-col gap-5">
            <div className="space-y-4">
              <div className="rounded-[28px] border border-white/10 bg-white/5 p-4">
                <p className="font-mono text-xs uppercase tracking-[0.28em] text-[var(--signal)]">
                  Air Enterprise
                </p>
                <h1 className="mt-3 text-2xl font-semibold text-white">
                  Центр управления
                </h1>
                <p className="hidden mt-2 text-sm leading-7 text-[var(--foreground-muted)]">
                  Рабочее приложение для ролей, производства и отчетов.
                </p>
              </div>

              <div className="rounded-[28px] border border-white/10 bg-white/5 p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-[var(--foreground-muted)]">
                  Текущий пользователь
                </p>
                <p className="mt-3 text-lg font-semibold text-white">
                  {identityQuery.data.profile?.display_name ??
                    session.user.user_metadata.display_name ??
                    session.user.email}
                </p>
                <p className="mt-1 text-sm text-[var(--foreground-muted)]">
                  {identityQuery.data.profile?.email ?? session.user.email}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {identityQuery.data.roles.length ? (
                    identityQuery.data.roles.map((role) => (
                      <span
                        key={`${role.role_code}-${role.valid_from ?? "active"}`}
                        className="rounded-full border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-3 py-1 text-xs font-medium text-[var(--accent)]"
                      >
                        {formatRoleLabel(role.role_code)}
                      </span>
                    ))
                  ) : (
                    <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-[var(--foreground-muted)]">
                      Роли пока не назначены
                    </span>
                  )}
                </div>
              </div>
            </div>

            <nav className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
              {availableModules.map((module) => {
                const Icon = moduleIcons[module.key];
                const isActive = activeModule === module.key;

                return (
                  <button
                    key={module.key}
                    type="button"
                    onClick={() =>
                      startTransition(() => {
                        setActiveModule(module.key);
                      })
                    }
                    className={cn(
                      "group min-w-[220px] rounded-[24px] border px-4 py-3 text-left transition duration-200 lg:min-w-0",
                      isActive
                        ? "border-[var(--accent)]/35 bg-[linear-gradient(180deg,rgba(99,200,220,0.18),rgba(99,200,220,0.09))] shadow-[0_18px_44px_rgba(14,59,72,0.34)]"
                        : "border-white/8 bg-white/[0.035] hover:border-white/16 hover:bg-white/[0.075] hover:-translate-y-0.5",
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={cn(
                          "rounded-2xl border p-2 transition",
                          isActive
                            ? "border-[var(--accent)]/25 bg-[var(--accent)]/16"
                            : "border-white/8 bg-white/[0.055] group-hover:border-white/12 group-hover:bg-white/[0.08]",
                        )}
                      >
                        <Icon
                          className={cn(
                            "h-5 w-5",
                            isActive ? "text-[var(--accent)]" : "text-white/90",
                          )}
                        />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className={cn(
                            "block font-medium tracking-[0.01em]",
                            isActive
                              ? "text-white"
                              : "text-white/[0.92] group-hover:text-white",
                          )}
                        >
                          {module.title}
                        </span>
                        <span
                          className={cn(
                            "mt-1 block text-[11px] leading-5",
                            isActive
                              ? "text-white/78"
                              : "text-[var(--foreground-muted)] group-hover:text-white/76",
                          )}
                        >
                          {module.subtitle}
                        </span>
                      </span>
                      {isActive ? (
                        <span className="rounded-full border border-[var(--accent)]/30 bg-[var(--accent)]/12 px-2 py-1 text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--accent)]">
                          Активно
                        </span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </nav>

            <div className="mt-auto flex flex-col gap-3">
              {installPrompt ? (
                <button
                  type="button"
                  onClick={handleInstall}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3 text-sm text-white transition hover:border-[var(--signal)]/50 hover:bg-[var(--signal)]/10"
                >
                  <Sparkles className="h-4 w-4 text-[var(--signal)]" />
                  Установить как приложение
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => void handleSignOut()}
                disabled={authPending}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-[var(--foreground-muted)] transition hover:border-white/20 hover:bg-white/[0.07] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" />
                Выйти из сессии
              </button>
            </div>
          </div>
        </aside>

        <main className="flex min-w-0 flex-col">
          <header className="flex flex-col gap-4 border-b border-white/8 px-4 py-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.28em] text-[var(--accent)]">
                  Рабочая область
                </p>
                <h2 className="mt-2 text-3xl font-semibold text-white">
                  {activeModuleMeta.title}
                </h2>
              </div>

              <div className="rounded-[24px] border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-[var(--foreground-muted)]">
                <div className="flex items-center gap-2 text-white">
                  <BadgeCheck className="h-4 w-4 text-[var(--success)]" />
                  Доступ проверяется политиками БД
                </div>
                <p className="mt-2 text-[13px] leading-6 text-white/76">
                  Область:{" "}
                  {identityQuery.data.scopes.length
                    ? identityQuery.data.scopes
                        .slice(0, 2)
                        .map((scope) => formatScope(scope))
                        .join(" | ")
                    : "роль без явной области или доступ только к своему профилю"}
                </p>
              </div>
            </div>

            {!identityQuery.data.profile?.is_active ? (
              <WarningBanner
                warnings={[
                  "Профиль пользователя помечен как неактивный. Часть клиентских запросов может быть ограничена политиками доступа.",
                ]}
              />
            ) : null}
          </header>

          <section className="flex-1 px-4 py-4 sm:px-6 lg:px-8">
            {activeModule === "overview" ? (
              <OverviewModule
                identity={identityQuery.data}
                supabase={supabase!}
              />
            ) : null}
            {activeModule === "reports" ? (
              <ReportsModule supabase={supabase!} />
            ) : null}
            {activeModule === "personnel" ? (
              <PersonnelModule
                capabilities={capabilities!}
                roles={identityQuery.data.roles}
                supabase={supabase!}
              />
            ) : null}
            {activeModule === "structure" ? (
              <StructureModule
                roles={identityQuery.data.roles}
                supabase={supabase!}
              />
            ) : null}
            {activeModule === "production" ? (
              <ProductionModule capabilities={capabilities!} supabase={supabase!} />
            ) : null}
            {activeModule === "testing" ? (
              <TestingModule capabilities={capabilities!} supabase={supabase!} />
            ) : null}
            {activeModule === "security" ? (
              <SecurityModule
                capabilities={capabilities!}
                identity={identityQuery.data}
                session={session}
                supabase={supabase!}
              />
            ) : null}
          </section>
        </main>
      </div>
    </div>
  );
}

function LoadingScreen({ title }: { title: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="glass-panel rounded-[28px] px-8 py-7 text-center">
        <LoaderCircle className="mx-auto h-10 w-10 animate-spin text-[var(--accent)]" />
        <p className="mt-4 text-lg font-medium text-white">{title}</p>
        <p className="mt-2 text-sm text-[var(--foreground-muted)]">
          Синхронизируем клиент, профиль и роль-зависимые данные предприятия.
        </p>
      </div>
    </div>
  );
}

function WarningBanner({ warnings }: { warnings: string[] }) {
  return (
    <div className="space-y-2 rounded-[24px] border border-[var(--signal)]/25 bg-[linear-gradient(180deg,rgba(240,176,79,0.12),rgba(240,176,79,0.06))] p-4">
      {warnings.map((warning) => (
        <div key={warning} className="flex items-start gap-3 text-sm leading-7 text-white/90">
          <AlertTriangle className="mt-1 h-4 w-4 shrink-0 text-[var(--signal)]" />
          <p>{warning}</p>
        </div>
      ))}
    </div>
  );
}

function MetricCard({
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
      <p className="hidden mt-2 text-sm leading-7 text-[var(--foreground-muted)]">
        {subtitle}
      </p>
    </div>
  );
}

function OverviewModule({
  identity,
  supabase,
}: {
  identity: IdentityData;
  supabase: ReturnType<typeof getSupabaseBrowserClient>;
}) {
  const roleCodes = new Set(getRoleCodes(identity.roles));
  const isAuditorOverview =
    roleCodes.has("auditor") &&
    !roleCodes.has("enterprise_admin") &&
    !roleCodes.has("production_analyst");

  const overviewQuery = useQuery({
    queryKey: ["overview"],
    queryFn: async () => fetchOverviewData(supabase),
  });

  const overviewAuditQuery = useQuery({
    queryKey: ["overview-audit", isAuditorOverview],
    queryFn: async () =>
      fetchSecurityData(supabase, {
        includeAuditLog: true,
      }),
    enabled: isAuditorOverview,
  });

  if (overviewQuery.isError) {
    return (
      <ModuleError
        title="Не удалось собрать производственную сводку"
        error={overviewQuery.error}
        onRetry={() => void overviewQuery.refetch()}
      />
    );
  }

  if (isAuditorOverview && overviewAuditQuery.isError) {
    return (
      <ModuleError
        title="Не удалось собрать аудиторскую сводку"
        error={overviewAuditQuery.error}
        onRetry={() => void overviewAuditQuery.refetch()}
      />
    );
  }

  if (overviewQuery.isLoading || !overviewQuery.data) {
    return <ModuleLoading title="Собираем производственную сводку..." />;
  }

  if (isAuditorOverview && (overviewAuditQuery.isLoading || !overviewAuditQuery.data)) {
    return <ModuleLoading title="Собираем аудиторскую сводку..." />;
  }

  if (isAuditorOverview && overviewAuditQuery.data) {
    const openFindings = overviewAuditQuery.data.auditFindings.filter(
      (finding) => finding.finding_status !== "RESOLVED",
    );
    const resolvedFindings = overviewAuditQuery.data.auditFindings.filter(
      (finding) => finding.finding_status === "RESOLVED",
    );
    const warnings = [
      ...overviewQuery.data.warnings,
      ...overviewAuditQuery.data.warnings,
    ];

    return (
      <div className="space-y-5">
        {warnings.length ? <WarningBanner warnings={warnings} /> : null}

        <div className="grid gap-4 xl:grid-cols-4">
          <MetricCard
            title="Журнал аудита"
            value={formatCount(overviewAuditQuery.data.auditLog.length)}
            subtitle="Последние записи, доступные аудитору."
          />
          <MetricCard
            title="Замечания"
            value={formatCount(overviewAuditQuery.data.auditFindings.length)}
            subtitle="Все замечания текущего аудитора."
          />
          <MetricCard
            title="Открытые"
            value={formatCount(openFindings.length)}
            subtitle="Замечания, которые еще требуют проверки."
          />
          <MetricCard
            title="Закрытые"
            value={formatCount(resolvedFindings.length)}
            subtitle="Замечания со статусом RESOLVED."
          />
        </div>

        <DataTableCard
          title="Замечания аудитора"
          description="Текущий рабочий список аудитора."
          rows={overviewAuditQuery.data.auditFindings}
          columns={[
            {
              header: "Статус / риск",
              render: (row) => (
                <div>
                  <p className="font-medium">{row.finding_status}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">
                    {row.severity_code}
                  </p>
                </div>
              ),
              searchValue: (row) =>
                `${row.finding_status} ${row.severity_code} ${row.target_table} ${row.entity_key} ${row.note}`,
            },
            {
              header: "Объект",
              render: (row) => `${row.target_table} • ${row.entity_key}`,
              searchValue: (row) => `${row.target_table} ${row.entity_key}`,
            },
            {
              header: "Комментарий",
              render: (row) => row.note,
              searchValue: (row) =>
                `${row.note} ${row.resolution_note ?? ""}`,
            },
            {
              header: "Обновлено",
              render: (row) => formatDateTime(row.updated_at),
            },
          ]}
          emptyMessage="Замечания аудитора пока не созданы."
          searchPlaceholder="Статус, риск, объект, комментарий..."
        />

        <DataTableCard
          title="Журнал аудита"
          description="Последние системные изменения, доступные аудитору."
          rows={overviewAuditQuery.data.auditLog}
          columns={[
            {
              header: "Операция",
              render: (row) => (
                <div>
                  <p className="font-medium">{row.operation}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">
                    {row.table_name}
                  </p>
                </div>
              ),
              searchValue: (row) =>
                `${row.operation} ${row.table_name} ${row.changed_by} ${row.entity_key ?? ""}`,
            },
            {
              header: "Кто",
              render: (row) => row.changed_by,
            },
            {
              header: "Объект",
              render: (row) => row.entity_key ?? "—",
            },
            {
              header: "Время",
              render: (row) => formatDateTime(row.changed_at),
            },
          ]}
          emptyMessage="Журнал аудита пока пуст."
          searchPlaceholder="Операция, таблица, объект, кто..."
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {overviewQuery.data.warnings.length ? (
        <WarningBanner warnings={overviewQuery.data.warnings} />
      ) : null}

      <div className="grid gap-4 xl:grid-cols-4">
        <MetricCard
          title="Сотрудники"
          value={formatCount(overviewQuery.data.counts.employees)}
          subtitle="Количество доступных карточек в рамках текущего профиля."
        />
        <MetricCard
          title="Изделия"
          value={formatCount(overviewQuery.data.counts.products)}
          subtitle="Доступные записи по продукции с учетом текущей роли."
        />
        <MetricCard
          title="Испытания"
          value={formatCount(overviewQuery.data.counts.tests)}
          subtitle="Испытательный поток, доступный вашей роли и лабораторному контуру."
        />
        <MetricCard
          title="Участки"
          value={formatCount(overviewQuery.data.counts.sections)}
          subtitle="Структурные единицы, видимые для текущей сессии."
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <DataTableCard
          title="Текущий срез продукции"
          description="Актуальный список изделий, доступный текущему пользователю."
          rows={overviewQuery.data.currentProducts}
          columns={[
            {
              header: "Изделие",
              render: (row) => (
                <div>
                  <p className="font-medium">{row.serial_number}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">
                    #{row.product_id}
                  </p>
                </div>
              ),
              searchValue: (row) => `${row.serial_number} ${row.product_id}`,
            },
            {
              header: "Тип / категория",
              render: (row) => (
                <div>
                  <p>{row.product_name}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">
                    {row.category_name}
                  </p>
                </div>
              ),
              searchValue: (row) => `${row.product_name} ${row.category_name}`,
            },
            {
              header: "Статус",
              render: (row) => (
                <span className="rounded-full border border-[var(--accent)]/20 bg-[var(--accent)]/10 px-2.5 py-1 text-xs font-medium text-[var(--accent)]">
                  {row.status}
                </span>
              ),
              searchValue: (row) => row.status,
            },
            {
              header: "Локация",
              render: (row) =>
                [row.workshop_name, row.current_section_name, row.current_brigade_name]
                  .filter(Boolean)
                  .join(" / ") || "—",
              searchValue: (row) =>
                `${row.workshop_name} ${row.current_section_name ?? ""} ${row.current_brigade_name ?? ""}`,
            },
            {
              header: "Обновлено",
              render: (row) => formatDateTime(row.snapshot_created_at),
            },
          ]}
          emptyMessage="Нет доступных изделий в текущем срезе."
          searchPlaceholder="Серийный номер, тип, статус..."
          note="Содержимое таблицы автоматически фильтруется по роли пользователя."
        />

        <DataTableCard
          title="KPI рабочего среза"
          description="Ежемесячный выпуск и скорость сборки по тем цехам и типам изделий, которые доступны текущему пользователю."
          rows={overviewQuery.data.monthlyKpi}
          columns={[
            {
              header: "Месяц",
              render: (row) => formatDate(row.month_bucket),
              searchValue: (row) => row.month_bucket,
            },
            {
              header: "Цех / тип",
              render: (row) => `цех ${row.workshop_id} • тип ${row.product_type_id}`,
              searchValue: (row) =>
                `${row.workshop_id} ${row.product_type_id}`,
            },
            {
              header: "Выпуск",
              render: (row) => formatCount(row.built_count),
            },
            {
              header: "Среднее время",
              render: (row) => formatHours(row.avg_build_hours),
            },
            {
              header: "Успешные испытания",
              render: (row) => formatCount(row.passed_tests_products),
            },
          ]}
          emptyMessage="KPI пока не найдены для доступного среза."
          searchPlaceholder="Месяц, цех, тип изделия..."
        />
      </div>
    </div>
  );
}

function PersonnelModule({
  capabilities,
  roles,
  supabase,
}: {
  capabilities: RoleCapabilities;
  roles: IdentityData["roles"];
  supabase: ReturnType<typeof getSupabaseBrowserClient>;
}) {
  const personnelQuery = useQuery({
    queryKey: ["personnel"],
    queryFn: async () => fetchPersonnelData(supabase),
  });

  const qualificationTypeMap = new Map<number, string>();
  const certificationTypeMap = new Map<number, string>();
  const employeeLabelMap = new Map<number, string>();
  const roleCodes = new Set(getRoleCodes(roles));
  const isWorkerSelfService =
    roleCodes.has("worker_user") &&
    !roleCodes.has("enterprise_admin") &&
    !roleCodes.has("hr_manager");

  if (personnelQuery.data) {
    personnelQuery.data.employees.forEach((employee) => {
      employeeLabelMap.set(
        employee.employee_id,
        formatPersonName(employee) || employee.personnel_no,
      );
    });

    personnelQuery.data.qualificationTypes.forEach((qualificationType) => {
      qualificationTypeMap.set(
        qualificationType.qualification_type_id,
        qualificationType.qualification_name,
      );
    });

    personnelQuery.data.certificationTypes.forEach((certificationType) => {
      certificationTypeMap.set(
        certificationType.certification_type_id,
        certificationType.certification_name,
      );
    });
  }

  if (personnelQuery.isError) {
    return (
      <ModuleError
        title="Не удалось загрузить кадровый контур"
        error={personnelQuery.error}
        onRetry={() => void personnelQuery.refetch()}
      />
    );
  }

  if (personnelQuery.isLoading || !personnelQuery.data) {
    return <ModuleLoading title="Читаем кадровый контур..." />;
  }

  return (
    <div className="space-y-5">
      {personnelQuery.data.warnings.length ? (
        <WarningBanner warnings={personnelQuery.data.warnings} />
      ) : null}

      <PersonnelMutationPanels
        capabilities={capabilities}
        data={personnelQuery.data}
        supabase={supabase}
      />

      <DataTableCard
        title="Сотрудники"
          description="Список сотрудников виден в пределах текущей роли и назначенной области."
        rows={personnelQuery.data.employees}
        actions={
          capabilities.canManagePersonnel ? (
          <div className="flex flex-wrap gap-2">
            <TableActionButton label="Новый сотрудник" targetId="create-employee-form" />
            <TableActionButton label="Удалить сотрудника" targetId="delete-employee-form" />
          </div>
          ) : null
        }
        columns={[
          {
            header: "ФИО / табельный",
            render: (row) => (
              <div>
                <p className="font-medium">{formatPersonName(row)}</p>
                <p className="text-xs text-[var(--foreground-muted)]">
                  {row.personnel_no}
                </p>
              </div>
            ),
            searchValue: (row) =>
              `${formatPersonName(row)} ${row.personnel_no} ${row.email ?? ""}`,
          },
          {
            header: "Группа",
            render: (row) => row.personnel_group_code,
            searchValue: (row) => row.personnel_group_code,
          },
          {
            header: "Контакты",
            render: (row) => (
              <div>
                <p>{row.email ?? "—"}</p>
                <p className="text-xs text-[var(--foreground-muted)]">
                  {row.phone ?? "—"}
                </p>
              </div>
            ),
            searchValue: (row) => `${row.email ?? ""} ${row.phone ?? ""}`,
          },
          {
            header: "Найм",
            render: (row) => formatDate(row.hire_date),
          },
          {
            header: "Увольнение",
            render: (row) => formatDate(row.dismissal_date),
          },
        ]}
        emptyMessage="Нет доступных карточек сотрудников."
        searchPlaceholder="ФИО, табельный номер, email..."
      />

      <div className="grid gap-5 xl:grid-cols-2">
        <DataTableCard
          title="Назначения"
          description="Текущие назначения сотрудника по цехам, участкам и лабораториям."
          rows={personnelQuery.data.unitAssignments}
          columns={[
            {
              header: "Сотрудник / должность",
              render: (row) => (
                <div>
                  <p className="font-medium">
                    {employeeLabelMap.get(row.employee_id) ?? `#${row.employee_id}`}
                  </p>
                  <p className="text-xs text-[var(--foreground-muted)]">
                    {row.position_title}
                  </p>
                </div>
              ),
              searchValue: (row) =>
                `${employeeLabelMap.get(row.employee_id) ?? row.employee_id} ${row.position_title}`,
            },
            {
              header: "Контур",
              render: (row) =>
                row.section_id != null
                  ? `уч. ${row.section_id}`
                  : row.workshop_id != null
                    ? `цех ${row.workshop_id}`
                    : row.laboratory_id != null
                      ? `лаб. ${row.laboratory_id}`
                      : "—",
            },
            {
              header: "Период",
              render: (row) =>
                `${formatDate(row.start_date)} — ${formatDate(row.end_date)}`,
            },
            {
              header: "Основное",
              render: (row) => (row.is_primary ? "Да" : "Нет"),
            },
          ]}
          emptyMessage="Назначения не найдены."
          searchPlaceholder="Сотрудник, должность, цех, участок..."
        />

        <DataTableCard
          title="История разрядов"
          description="Разряды рабочих и категории ИТР в историческом разрезе."
          rows={isWorkerSelfService ? [] : personnelQuery.data.grades}
          columns={[
            {
              header: "Сотрудник",
              render: (row) => `#${row.employee_id}`,
              searchValue: (row) =>
                `${row.employee_id} ${row.tariff_grade ?? ""} ${row.engineering_category ?? ""}`,
            },
            {
              header: "Разряд / категория",
              render: (row) =>
                row.tariff_grade
                  ? `разряд ${row.tariff_grade}`
                  : row.engineering_category ?? "—",
            },
            {
              header: "С",
              render: (row) => formatDate(row.valid_from),
            },
            {
              header: "По",
              render: (row) => formatDate(row.valid_to),
            },
          ]}
          emptyMessage="История разрядов не найдена."
          searchPlaceholder="Сотрудник, разряд, категория..."
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
      <DataTableCard
        title="Квалификации"
        description="Текущие и исторические квалификации сотрудников."
        rows={isWorkerSelfService ? [] : personnelQuery.data.qualifications}
        actions={
          capabilities.canManagePersonnel ? (
          <TableActionButton
            label="Новая квалификация"
            targetId="create-qualification-form"
          />
          ) : null
        }
        columns={[
            {
              header: "Сотрудник",
              render: (row) => `#${row.employee_id}`,
              searchValue: (row) => String(row.employee_id),
            },
            {
              header: "Тип / уровень",
              render: (row) =>
                `${qualificationTypeMap.get(row.qualification_type_id) ?? `тип ${row.qualification_type_id}`} • уровень ${row.qualification_level ?? "—"}`,
              searchValue: (row) =>
                `${row.employee_id} ${qualificationTypeMap.get(row.qualification_type_id) ?? row.qualification_type_id} ${row.qualification_level ?? ""}`,
            },
            { header: "Выдано", render: (row) => formatDate(row.issued_on) },
            {
              header: "Истекает",
              render: (row) => formatDate(row.expires_on),
            },
          ]}
          emptyMessage="Квалификации не найдены."
          searchPlaceholder="Сотрудник, тип, уровень..."
        />

      <DataTableCard
        title="Сертификаты"
        description="Выданные сертификаты и срок их действия."
        rows={isWorkerSelfService ? [] : personnelQuery.data.certifications}
        actions={
          capabilities.canManagePersonnel ? (
          <TableActionButton
            label="Новый сертификат"
            targetId="create-certification-form"
          />
          ) : null
        }
        columns={[
            {
              header: "Сотрудник",
              render: (row) => `#${row.employee_id}`,
              searchValue: (row) => `${row.employee_id} ${row.certificate_no ?? ""}`,
            },
            {
              header: "Сертификат",
              render: (row) =>
                `${certificationTypeMap.get(row.certification_type_id) ?? `тип ${row.certification_type_id}`} • ${row.certificate_no ?? "без номера"}`,
              searchValue: (row) =>
                `${certificationTypeMap.get(row.certification_type_id) ?? row.certification_type_id} ${row.certificate_no ?? ""}`,
            },
            { header: "Выдан", render: (row) => formatDate(row.issued_on) },
            {
              header: "Истекает",
              render: (row) => formatDate(row.expires_on),
            },
          ]}
          emptyMessage="Сертификаты не найдены."
          searchPlaceholder="Номер, тип, сотрудник..."
        />
      </div>
    </div>
  );
}

function StructureModule({
  roles,
  supabase,
}: {
  roles: IdentityData["roles"];
  supabase: ReturnType<typeof getSupabaseBrowserClient>;
}) {
  const structureQuery = useQuery({
    queryKey: ["structure"],
    queryFn: async () => fetchStructureData(supabase),
  });

  const brigadeLabelMap = new Map<number, string>();
  const roleCodes = new Set(getRoleCodes(roles));
  const isBrigadeScopedView =
    (roleCodes.has("worker_user") || roleCodes.has("brigade_leader_user")) &&
    !roleCodes.has("enterprise_admin");

  if (structureQuery.data) {
    structureQuery.data.brigades.forEach((brigade) => {
      brigadeLabelMap.set(
        brigade.brigade_id,
        `${brigade.brigade_code} • ${brigade.brigade_name}`,
      );
    });
  }

  if (structureQuery.isError) {
    return (
      <ModuleError
        title="Не удалось загрузить оргструктуру"
        error={structureQuery.error}
        onRetry={() => void structureQuery.refetch()}
      />
    );
  }

  if (structureQuery.isLoading || !structureQuery.data) {
    return <ModuleLoading title="Читаем оргструктуру предприятия..." />;
  }

  return (
    <div className="space-y-5">
      {structureQuery.data.warnings.length ? (
        <WarningBanner warnings={structureQuery.data.warnings} />
      ) : null}

      <div className="grid gap-5 xl:grid-cols-2">
        <DataTableCard
          title="Цехи"
          description="Базовый справочник цехов, доступный всем authenticated пользователям."
          rows={isBrigadeScopedView ? [] : structureQuery.data.workshops}
          columns={[
            {
              header: "Код / название",
              render: (row) => (
                <div>
                  <p className="font-medium">{row.workshop_code}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">
                    {row.workshop_name}
                  </p>
                </div>
              ),
              searchValue: (row) => `${row.workshop_code} ${row.workshop_name}`,
            },
            {
              header: "Статус",
              render: (row) => (row.is_active ? "Активен" : "Выключен"),
            },
          ]}
          emptyMessage="Список цехов пуст."
          searchPlaceholder="Код или название цеха..."
        />

        <DataTableCard
          title="Участки"
          description="Участки внутри цехов, доступные текущему профилю."
          rows={isBrigadeScopedView ? [] : structureQuery.data.sections}
          columns={[
            {
              header: "Участок",
              render: (row) => (
                <div>
                  <p className="font-medium">{row.section_code}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">
                    {row.section_name}
                  </p>
                </div>
              ),
              searchValue: (row) => `${row.section_code} ${row.section_name}`,
            },
            {
              header: "Цех",
              render: (row) => `#${row.workshop_id}`,
              searchValue: (row) => String(row.workshop_id),
            },
            {
              header: "Статус",
              render: (row) => (row.is_active ? "Активен" : "Выключен"),
            },
          ]}
          emptyMessage="Участки не найдены."
          searchPlaceholder="Код, название, цех..."
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <DataTableCard
          title="Бригады"
          description="Производственные бригады, относящиеся к видимым участкам."
          rows={structureQuery.data.brigades}
          columns={[
            {
              header: "Код / название",
              render: (row) => (
                <div>
                  <p className="font-medium">{row.brigade_code}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">
                    {row.brigade_name}
                  </p>
                </div>
              ),
              searchValue: (row) => `${row.brigade_code} ${row.brigade_name}`,
            },
            {
              header: "Участок",
              render: (row) => `#${row.section_id}`,
            },
            {
              header: "Период",
              render: (row) =>
                `${formatDate(row.start_date)} — ${formatDate(row.end_date)}`,
            },
          ]}
          emptyMessage="Бригады не найдены."
          searchPlaceholder="Код, название, участок..."
        />

        <DataTableCard
          title="Состав бригады"
          description="Участники видимых бригад и их роли внутри состава."
          rows={structureQuery.data.brigadeMemberships}
          columns={[
            {
              header: "Бригада",
              render: (row) =>
                brigadeLabelMap.get(row.brigade_id) ?? `бригада ${row.brigade_id}`,
              searchValue: (row) =>
                `${brigadeLabelMap.get(row.brigade_id) ?? row.brigade_id} ${row.role_name}`,
            },
            {
              header: "Сотрудник / роль",
              render: (row) => `#${row.employee_id} • ${row.role_name}`,
              searchValue: (row) => `${row.employee_id} ${row.role_name}`,
            },
            {
              header: "Период",
              render: (row) =>
                `${formatDate(row.start_date)} — ${formatDate(row.end_date)}`,
            },
          ]}
          emptyMessage="Состав бригад не найден."
          searchPlaceholder="Бригада, сотрудник, роль..."
        />

        <DataTableCard
          title="Лаборатории"
          description="Лаборатории и полигоны, доступные в рамках текущей области."
          rows={isBrigadeScopedView ? [] : structureQuery.data.laboratories}
          columns={[
            {
              header: "Код / название",
              render: (row) => (
                <div>
                  <p className="font-medium">{row.laboratory_code}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">
                    {row.laboratory_name}
                  </p>
                </div>
              ),
              searchValue: (row) =>
                `${row.laboratory_code} ${row.laboratory_name} ${row.laboratory_type}`,
            },
            {
              header: "Тип",
              render: (row) => row.laboratory_type,
            },
            {
              header: "Статус",
              render: (row) => (row.is_active ? "Активна" : "Выключена"),
            },
          ]}
          emptyMessage="Лаборатории не найдены."
          searchPlaceholder="Код, название, тип..."
        />

        <DataTableCard
          title="Связи цехов и лабораторий"
          description="Таблица привязок лабораторий к цехам."
          rows={isBrigadeScopedView ? [] : structureQuery.data.workshopLinks}
          columns={[
            {
              header: "Цех / лаборатория",
              render: (row) => `цех ${row.workshop_id} • лаб. ${row.laboratory_id}`,
              searchValue: (row) =>
                `${row.workshop_id} ${row.laboratory_id} ${row.since_date}`,
            },
            {
              header: "С даты",
              render: (row) => formatDate(row.since_date),
            },
          ]}
          emptyMessage="Связи пока не найдены."
          searchPlaceholder="Цех, лаборатория, дата..."
        />
      </div>
    </div>
  );
}

function ProductionModule({
  capabilities,
  supabase,
}: {
  capabilities: RoleCapabilities;
  supabase: ReturnType<typeof getSupabaseBrowserClient>;
}) {
  const productionQuery = useQuery({
    queryKey: ["production"],
    queryFn: async () => fetchProductionData(supabase),
  });

  if (productionQuery.isError) {
    return (
      <ModuleError
        title="Не удалось загрузить производство"
        error={productionQuery.error}
        onRetry={() => void productionQuery.refetch()}
      />
    );
  }

  if (productionQuery.isLoading || !productionQuery.data) {
    return <ModuleLoading title="Собираем производственный контур..." />;
  }

  return (
    <div className="space-y-5">
      {productionQuery.data.warnings.length ? (
        <WarningBanner warnings={productionQuery.data.warnings} />
      ) : null}

      <ProductionMutationPanels
        capabilities={capabilities}
        data={productionQuery.data}
        supabase={supabase}
      />

      <DataTableCard
        title="Изделия"
        description="Список изделий с текущим статусом производства в доступной области."
        rows={productionQuery.data.products}
        actions={
          capabilities.canUpdateProductStatus ||
          capabilities.canManageProductionPlans ||
          capabilities.canManageComponentInstallations ? (
            <div className="flex flex-wrap gap-2">
              <TableActionButton label="Новое изделие" targetId="create-product-form" />
              <TableActionButton label="Удалить изделие" targetId="delete-product-form" />
              <TableActionButton label="Сменить статус" targetId="update-product-status-form" />
            </div>
          ) : null
        }
        columns={[
          {
            header: "Серийный номер",
            render: (row) => (
              <div>
                <p className="font-medium">{row.serial_number}</p>
                <p className="text-xs text-[var(--foreground-muted)]">
                  #{row.product_id}
                </p>
              </div>
            ),
            searchValue: (row) =>
              `${row.serial_number} ${row.product_id} ${row.status} ${row.factory_acceptance_no ?? ""}`,
          },
          {
            header: "Тип / цех",
            render: (row) => `тип ${row.product_type_id} • цех ${row.workshop_id}`,
          },
          {
            header: "Статус",
            render: (row) => row.status,
            searchValue: (row) => row.status,
          },
          {
            header: "Старт / финиш",
            render: (row) =>
              `${formatDateTime(row.manufacturing_started_at)} — ${formatDateTime(row.manufacturing_finished_at)}`,
          },
        ]}
        emptyMessage="Видимые изделия не найдены."
        searchPlaceholder="Серийный номер, статус, тип..."
      />

      <div className="grid gap-5 xl:grid-cols-2">
        <DataTableCard
          title="Операции по участкам"
          description="Фактические производственные операции, разрешенные текущему пользователю."
          rows={productionQuery.data.operations}
          columns={[
            {
              header: "Изделие / операция",
              render: (row) => `изд. ${row.product_id} • оп. ${row.product_section_operation_id}`,
              searchValue: (row) =>
                `${row.product_id} ${row.product_section_operation_id} ${row.status}`,
            },
            {
              header: "Участок / бригада",
              render: (row) => `уч. ${row.section_id} • бр. ${row.brigade_id}`,
            },
            {
              header: "Статус",
              render: (row) => row.status,
            },
            {
              header: "Интервал",
              render: (row) =>
                `${formatDateTime(row.operation_started_at)} — ${formatDateTime(row.operation_finished_at)}`,
            },
          ]}
          emptyMessage="Операции не найдены."
          searchPlaceholder="Изделие, операция, участок..."
        />

      <DataTableCard
        title="Работы операций"
        description="Связь производственной операции с видами работ."
        rows={productionQuery.data.operationWorks}
        columns={[
            {
              header: "Работа",
              render: (row) => `#${row.operation_work_id}`,
              searchValue: (row) =>
                `${row.operation_work_id} ${row.product_section_operation_id} ${row.work_type_id}`,
            },
            {
              header: "Операция / тип",
              render: (row) =>
                `оп. ${row.product_section_operation_id} • вид ${row.work_type_id}`,
            },
            {
              header: "Порядок",
              render: (row) => row.work_order.toString(),
            },
            {
              header: "Интервал",
              render: (row) =>
                `${formatDateTime(row.work_started_at)} — ${formatDateTime(row.work_finished_at)}`,
            },
          ]}
          emptyMessage="Работы операций не найдены."
          searchPlaceholder="Операция, работа, вид работ..."
        />

      <DataTableCard
        title="Планы операций"
        description="Плановые операции по изделиям и участкам."
        rows={productionQuery.data.plans}
        actions={
          capabilities.canManageProductionPlans ? (
          <div className="flex flex-wrap gap-2">
            <TableActionButton label="Новый план" targetId="create-operation-plan-form" />
            <TableActionButton label="Удалить план" targetId="delete-operation-plan-form" />
          </div>
          ) : null
        }
        columns={[
            {
              header: "План",
              render: (row) => `#${row.product_operation_plan_id}`,
              searchValue: (row) =>
                `${row.product_operation_plan_id} ${row.product_id} ${row.plan_status}`,
            },
            {
              header: "Изделие / шаг",
              render: (row) => `изд. ${row.product_id} • шаг ${row.route_step_id}`,
            },
            {
              header: "Участок / бригада",
              render: (row) =>
                `уч. ${row.section_id} • ${row.planned_brigade_id ? `бр. ${row.planned_brigade_id}` : "без бригады"}`,
            },
            {
              header: "Статус",
              render: (row) => row.plan_status,
            },
          ]}
          emptyMessage="Планы операций не найдены."
          searchPlaceholder="План, изделие, шаг, статус..."
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <DataTableCard
          title="Компоненты"
          description="Нормативный справочник компонентов и комплектующих."
          rows={productionQuery.data.components}
          columns={[
            {
              header: "Код / имя",
              render: (row) => (
                <div>
                  <p className="font-medium">{row.component_code}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">
                    {row.component_name}
                  </p>
                </div>
              ),
              searchValue: (row) =>
                `${row.component_code} ${row.component_name} ${row.component_group}`,
            },
            {
              header: "Группа",
              render: (row) => row.component_group,
            },
            {
              header: "Ед. / сериализация",
              render: (row) =>
                `${row.unit_of_measure} • ${row.serial_tracking ? "serial" : "batch"}`,
            },
          ]}
          emptyMessage="Компоненты не найдены."
          searchPlaceholder="Код, имя, группа..."
        />

        <DataTableCard
          title="BOM"
          description="Состав изделия по типам продукции."
          rows={productionQuery.data.bom}
          columns={[
            {
              header: "Тип / компонент",
              render: (row) =>
                `тип ${row.product_type_id} • комп. ${row.component_id}`,
              searchValue: (row) =>
                `${row.product_type_id} ${row.component_id} ${row.quantity_per_unit}`,
            },
            {
              header: "Количество",
              render: (row) => row.quantity_per_unit.toString(),
            },
            {
              header: "Обязателен",
              render: (row) => (row.is_mandatory ? "Да" : "Нет"),
            },
            {
              header: "Период",
              render: (row) =>
                `${formatDate(row.valid_from)} — ${formatDate(row.valid_to)}`,
            },
          ]}
          emptyMessage="Строки BOM не найдены."
          searchPlaceholder="Тип, компонент, количество..."
        />

      <DataTableCard
        title="Установки компонентов"
        description="Фактическая установка компонентов в изделия."
        rows={productionQuery.data.installations}
        actions={
          capabilities.canManageComponentInstallations ? (
          <div className="flex flex-wrap gap-2">
            <TableActionButton
              label="Новая установка"
              targetId="create-component-installation-form"
            />
            <TableActionButton
              label="Удалить установку"
              targetId="delete-component-installation-form"
            />
          </div>
          ) : null
        }
        columns={[
            {
              header: "Изделие / компонент",
              render: (row) =>
                `изд. ${row.product_id} • комп. ${row.component_id}`,
              searchValue: (row) =>
                `${row.product_id} ${row.component_id} ${row.component_serial_no ?? ""}`,
            },
            {
              header: "Серийный / количество",
              render: (row) =>
                `${row.component_serial_no ?? "без серийного"} • ${row.quantity_installed}`,
            },
            {
              header: "Установлен",
              render: (row) => formatDateTime(row.installed_at),
            },
            {
              header: "Снят",
              render: (row) => formatDateTime(row.removed_at),
            },
          ]}
          emptyMessage="Установки компонентов не найдены."
          searchPlaceholder="Изделие, компонент, серийный..."
        />
      </div>
    </div>
  );
}

function TestingModule({
  capabilities,
  supabase,
}: {
  capabilities: RoleCapabilities;
  supabase: ReturnType<typeof getSupabaseBrowserClient>;
}) {
  const testingQuery = useQuery({
    queryKey: ["testing"],
    queryFn: async () => fetchTestingData(supabase),
  });

  const failureReasonMap = new Map<number, string>();
  const equipmentLabelMap = new Map<number, string>();
  const testLabelMap = new Map<number, string>();

  if (testingQuery.data) {
    testingQuery.data.failureReasons.forEach((failureReason) => {
      failureReasonMap.set(
        failureReason.failure_reason_id,
        failureReason.failure_reason_name,
      );
    });

    testingQuery.data.equipment.forEach((equipment) => {
      equipmentLabelMap.set(
        equipment.equipment_id,
        `${equipment.inventory_no} • ${equipment.equipment_name}`,
      );
    });

    testingQuery.data.tests.forEach((test) => {
      testLabelMap.set(test.test_id, `${test.test_name} • #${test.test_id}`);
    });
  }

  if (testingQuery.isError) {
    return (
      <ModuleError
        title="Не удалось загрузить испытания"
        error={testingQuery.error}
        onRetry={() => void testingQuery.refetch()}
      />
    );
  }

  if (testingQuery.isLoading || !testingQuery.data) {
    return <ModuleLoading title="Читаем испытательный контур..." />;
  }

  return (
    <div className="space-y-5">
      {testingQuery.data.warnings.length ? (
        <WarningBanner warnings={testingQuery.data.warnings} />
      ) : null}

      <TestingMutationPanels
        capabilities={capabilities}
        data={testingQuery.data}
        supabase={supabase}
      />

      <DataTableCard
        title="Испытания"
        description="Список испытаний по доступным лабораториям и изделиям."
        rows={testingQuery.data.tests}
        actions={
          capabilities.canManageTesting ? (
          <div className="flex flex-wrap gap-2">
            <TableActionButton label="Новый тест" targetId="create-test-form" />
            <TableActionButton label="Удалить тест" targetId="delete-test-form" />
          </div>
          ) : null
        }
        columns={[
          {
            header: "Тест",
            render: (row) => (
              <div>
                <p className="font-medium">{row.test_name}</p>
                <p className="text-xs text-[var(--foreground-muted)]">
                  #{row.test_id}
                </p>
              </div>
            ),
            searchValue: (row) =>
              `${row.test_name} ${row.test_id} ${row.result} ${row.protocol_no ?? ""}`,
          },
          {
            header: "Изделие / лаборатория",
            render: (row) => `изд. ${row.product_id} • лаб. ${row.laboratory_id}`,
          },
          {
            header: "Статус",
            render: (row) => row.result,
          },
          {
            header: "Интервал",
            render: (row) =>
              `${formatDateTime(row.started_at)} — ${formatDateTime(row.ended_at)}`,
          },
        ]}
        emptyMessage="Испытания не найдены."
        searchPlaceholder="Тест, протокол, статус..."
      />

      <div className="grid gap-5 xl:grid-cols-2">
        <DataTableCard
          title="Испытатели в тестах"
          description="Связь испытаний с сотрудниками-испытателями."
          rows={testingQuery.data.testTesters}
          columns={[
            {
              header: "Тест",
              render: (row) => testLabelMap.get(row.test_id) ?? `тест ${row.test_id}`,
              searchValue: (row) =>
                `${testLabelMap.get(row.test_id) ?? row.test_id} ${row.employee_id} ${row.role_in_test}`,
            },
            {
              header: "Сотрудник",
              render: (row) => `#${row.employee_id}`,
            },
            {
              header: "Роль",
              render: (row) => row.role_in_test,
            },
          ]}
          emptyMessage="Назначенные испытатели не найдены."
          searchPlaceholder="Тест, сотрудник, роль..."
        />

        <DataTableCard
          title="Оборудование в тестах"
          description="Связь испытаний с оборудованием лаборатории."
          rows={testingQuery.data.testEquipment}
          columns={[
            {
              header: "Тест",
              render: (row) => testLabelMap.get(row.test_id) ?? `тест ${row.test_id}`,
              searchValue: (row) =>
                `${testLabelMap.get(row.test_id) ?? row.test_id} ${equipmentLabelMap.get(row.equipment_id) ?? row.equipment_id} ${row.usage_note ?? ""}`,
            },
            {
              header: "Оборудование",
              render: (row) =>
                equipmentLabelMap.get(row.equipment_id) ?? `#${row.equipment_id}`,
            },
            {
              header: "Примечание",
              render: (row) => row.usage_note ?? "—",
              searchValue: (row) => row.usage_note ?? "",
            },
          ]}
          emptyMessage="Оборудование по тестам не найдено."
          searchPlaceholder="Тест, оборудование, примечание..."
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
      <DataTableCard
        title="Измерения"
        description="Точки измерений по тестам и оборудованию."
        rows={testingQuery.data.measurements}
        actions={
          capabilities.canManageTesting ? (
          <div className="flex flex-wrap gap-2">
            <TableActionButton
              label="Новое измерение"
              targetId="create-test-measurement-form"
            />
            <TableActionButton
              label="Удалить измерение"
              targetId="delete-test-measurement-form"
            />
          </div>
          ) : null
        }
        columns={[
            {
              header: "Тест / параметр",
              render: (row) => `тест ${row.test_id} • ${row.parameter_name}`,
              searchValue: (row) =>
                `${row.test_id} ${row.parameter_name} ${row.measured_value_text ?? ""} ${row.measured_value_numeric ?? ""}`,
            },
            {
              header: "Значение",
              render: (row) =>
                row.measured_value_text ??
                `${row.measured_value_numeric ?? "—"} ${row.measurement_unit ?? ""}`,
            },
            {
              header: "Время",
              render: (row) => formatDateTime(row.measured_at),
            },
          ]}
          emptyMessage="Измерения не найдены."
          searchPlaceholder="Тест, параметр, значение..."
        />

      <DataTableCard
        title="Отказы"
        description="Случаи отказов и несоответствий в испытаниях."
        rows={testingQuery.data.failures}
        actions={
          capabilities.canManageTesting ? (
          <div className="flex flex-wrap gap-2">
            <TableActionButton label="Новый отказ" targetId="create-test-failure-form" />
            <TableActionButton label="Удалить отказ" targetId="delete-test-failure-form" />
          </div>
          ) : null
        }
        columns={[
            {
              header: "Тест / причина",
              render: (row) =>
                `тест ${row.test_id} • ${failureReasonMap.get(row.failure_reason_id) ?? `причина ${row.failure_reason_id}`}`,
              searchValue: (row) =>
                `${row.test_id} ${failureReasonMap.get(row.failure_reason_id) ?? row.failure_reason_id} ${row.description ?? ""}`,
            },
            {
              header: "Описание",
              render: (row) => row.description ?? "—",
              searchValue: (row) => row.description ?? "",
            },
            {
              header: "Обнаружен",
              render: (row) => formatDateTime(row.detected_at),
            },
          ]}
          emptyMessage="Отказы не найдены."
          searchPlaceholder="Тест, причина, описание..."
        />

        <DataTableCard
          title="Программы испытаний"
          description="Действующие и архивные программы испытаний."
          rows={testingQuery.data.programs}
          columns={[
            {
              header: "Код / название",
              render: (row) => (
                <div>
                  <p className="font-medium">{row.program_code}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">
                    {row.program_name}
                  </p>
                </div>
              ),
              searchValue: (row) =>
                `${row.program_code} ${row.program_name} ${row.version_no}`,
            },
            {
              header: "Версия",
              render: (row) => row.version_no.toString(),
            },
            {
              header: "Период",
              render: (row) =>
                `${formatDate(row.valid_from)} — ${formatDate(row.valid_to)}`,
            },
          ]}
          emptyMessage="Программы испытаний не найдены."
          searchPlaceholder="Код, название, версия..."
        />
      </div>

      <DataTableCard
        title="Шаги программ испытаний"
        description="Шаги внутри test programs с длительностью и обязательностью."
        rows={testingQuery.data.steps}
        columns={[
          {
            header: "Программа / шаг",
            render: (row) => `программа ${row.test_program_id} • шаг ${row.step_no}`,
            searchValue: (row) =>
              `${row.test_program_id} ${row.step_no} ${row.test_type_id}`,
          },
          {
            header: "Тип теста",
            render: (row) => `тип ${row.test_type_id}`,
          },
          {
            header: "Длительность",
            render: (row) => formatHours(row.planned_duration_hours),
          },
          {
            header: "Обязателен",
            render: (row) => (row.is_required ? "Да" : "Нет"),
          },
        ]}
        emptyMessage="Шаги программ не найдены."
        searchPlaceholder="Программа, шаг, тип теста..."
      />
    </div>
  );
}

function SecurityModule({
  capabilities,
  identity,
  session,
  supabase,
}: {
  capabilities: RoleCapabilities;
  identity: IdentityData;
  session: Session;
  supabase: ReturnType<typeof getSupabaseBrowserClient>;
}) {
  const roleCodes = new Set(getRoleCodes(identity.roles));
  const canReviewAuditTrail =
    roleCodes.has("auditor") || roleCodes.has("enterprise_admin");
  const canDeleteAuditFindings = roleCodes.has("enterprise_admin");

  const securityQuery = useQuery({
    queryKey: [
      "security",
      capabilities.canManageIdentityLinks,
      canReviewAuditTrail,
    ],
    queryFn: async () =>
      fetchSecurityData(supabase, {
        includeManagementData: capabilities.canManageIdentityLinks,
        includeAuditLog: canReviewAuditTrail,
      }),
  });

  if (securityQuery.isError) {
    return (
      <ModuleError
        title="Не удалось загрузить роли и доступ"
        error={securityQuery.error}
        onRetry={() => void securityQuery.refetch()}
      />
    );
  }

  if (securityQuery.isLoading || !securityQuery.data) {
    return <ModuleLoading title="Читаем слой ролей и доступа..." />;
  }

  return (
    <div className="space-y-5">
      {securityQuery.data.warnings.length ? (
        <WarningBanner warnings={securityQuery.data.warnings} />
      ) : null}

      <ProfileMutationPanel
        canUpdate={capabilities.canUpdateOwnProfile}
        profile={identity.profile}
        supabase={supabase}
      />

      <IdentityLinkMutationPanel
        canManage={capabilities.canManageIdentityLinks}
        data={securityQuery.data}
        supabase={supabase}
      />

      <AuditFindingMutationPanel
        canManage={canReviewAuditTrail}
        canDelete={canDeleteAuditFindings}
        data={securityQuery.data}
        supabase={supabase}
      />

      <section className="glass-panel rounded-[28px] p-5">
        <div className="grid gap-4 xl:grid-cols-2">
          <MetricCard
            title="Пользователь"
            value={session.user.id.slice(0, 8)}
            subtitle="Идентификатор учетной записи."
          />
          <MetricCard
            title="Области доступа"
            value={formatCount(identity.scopes.length)}
            subtitle="Количество активных ограничителей области видимости."
          />
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <DataTableCard
          title="Назначенные роли"
          description="Активные роли текущего пользователя."
          rows={identity.roles}
          columns={[
            {
              header: "Роль",
              render: (row) => formatRoleLabel(row.role_code),
              searchValue: (row) =>
                `${row.role_code} ${formatRoleLabel(row.role_code)}`,
            },
            {
              header: "Активность",
              render: (row) => (row.is_active ? "Активна" : "Неактивна"),
            },
            {
              header: "С",
              render: (row) => formatDateTime(row.valid_from),
            },
            {
              header: "По",
              render: (row) => formatDateTime(row.valid_to),
            },
          ]}
          emptyMessage="Роли не назначены."
          searchPlaceholder="Роль, код, период..."
        />

        <DataTableCard
          title="Области видимости"
          description="Локальные ограничения видимости по цеху, участку, лаборатории, бригаде или сотруднику."
          rows={identity.scopes}
          columns={[
            {
              header: "Роль",
              render: (row) => formatRoleLabel(row.role_code),
              searchValue: (row) => `${row.role_code} ${formatScope(row)}`,
            },
            {
              header: "Область",
              render: (row) => formatScope(row),
            },
            {
              header: "Период",
              render: (row) =>
                `${formatDateTime(row.valid_from)} — ${formatDateTime(row.valid_to)}`,
            },
          ]}
          emptyMessage="Явных областей видимости не найдено."
          searchPlaceholder="Роль, область, идентификаторы..."
        />
      </div>

      <DataTableCard
        title="Каталог ролей приложения"
        description="Системный справочник ролей, доступный authenticated-пользователям для сборки интерфейса."
        rows={securityQuery.data.roleCatalog}
        columns={[
          {
            header: "Код / имя",
            render: (row) => (
              <div>
                <p className="font-medium">{row.role_code}</p>
                <p className="text-xs text-[var(--foreground-muted)]">
                  {row.role_name}
                </p>
              </div>
            ),
            searchValue: (row) =>
              `${row.role_code} ${row.role_name} ${row.description ?? ""}`,
          },
          {
            header: "Описание",
            render: (row) => row.description ?? "—",
          },
        ]}
        emptyMessage="Каталог ролей пуст."
        searchPlaceholder="Код, имя, описание..."
        note="Этот экран полезен и для разработчика: он показывает, какие роли реально описаны в базе и как они должны отражаться в интерфейсе."
      />

      {canReviewAuditTrail ? (
        <>
          <DataTableCard
          title="Журнал аудита"
          description="Последние записи из audit_log."
          rows={securityQuery.data.auditLog}
          columns={[
            {
              header: "Операция",
              render: (row) => (
                <div>
                  <p className="font-medium">{row.operation}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">
                    {row.table_name}
                  </p>
                </div>
              ),
              searchValue: (row) =>
                `${row.operation} ${row.table_name} ${row.changed_by} ${row.entity_key ?? ""}`,
            },
            {
              header: "Кто",
              render: (row) => row.changed_by,
            },
            {
              header: "Объект",
              render: (row) => row.entity_key ?? "—",
            },
            {
              header: "Время",
              render: (row) => formatDateTime(row.changed_at),
            },
          ]}
          emptyMessage="Аудит-записи пока недоступны."
          searchPlaceholder="Операция, таблица, объект, кто..."
        />

          <DataTableCard
            title="Замечания аудитора"
            description="Проверки и замечания, созданные аудитором."
            rows={securityQuery.data.auditFindings}
            columns={[
              {
                header: "Статус / риск",
                render: (row) => (
                  <div>
                    <p className="font-medium">{row.finding_status}</p>
                    <p className="text-xs text-[var(--foreground-muted)]">
                      {row.severity_code}
                    </p>
                  </div>
                ),
                searchValue: (row) =>
                  `${row.finding_status} ${row.severity_code} ${row.target_table} ${row.entity_key} ${row.note}`,
              },
              {
                header: "Объект",
                render: (row) => `${row.target_table} • ${row.entity_key}`,
              },
              {
                header: "Комментарий",
                render: (row) => row.note,
                searchValue: (row) =>
                  `${row.note} ${row.resolution_note ?? ""}`,
              },
              {
                header: "Обновлено",
                render: (row) => formatDateTime(row.updated_at),
              },
            ]}
            emptyMessage="Замечания аудитора пока не созданы."
            searchPlaceholder="Статус, риск, объект, комментарий..."
          />
        </>
      ) : null}
    </div>
  );
}

function ModuleLoading({ title }: { title: string }) {
  return (
    <div className="glass-panel rounded-[28px] px-6 py-12 text-center">
      <LoaderCircle className="mx-auto h-9 w-9 animate-spin text-[var(--accent)]" />
      <p className="mt-4 text-lg font-medium text-white">{title}</p>
      <p className="hidden mt-2 text-sm text-[var(--foreground-muted)]">
        Загружаем данные, разрешенные текущему пользователю.
      </p>
    </div>
  );
}

function ModuleError({
  title,
  error,
  onRetry,
}: {
  title: string;
  error: unknown;
  onRetry: () => void;
}) {
  return (
    <div className="glass-panel mx-auto max-w-3xl rounded-[28px] px-6 py-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-[var(--danger)]/30 bg-[var(--danger)]/12">
          <AlertTriangle className="h-5 w-5 text-[var(--danger)]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-mono text-xs uppercase tracking-[0.24em] text-[var(--danger)]">
            Ошибка загрузки
          </p>
          <h3 className="mt-2 text-xl font-semibold text-white">{title}</h3>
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
