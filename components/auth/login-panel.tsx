"use client";

import { AlertTriangle, KeyRound, Lock, Mail } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";

type LoginPanelProps = {
  disabled?: boolean;
  error: string | null;
  pending: boolean;
  onSignIn: (credentials: { email: string; password: string }) => Promise<void>;
};

export function LoginPanel({
  disabled = false,
  error,
  pending,
  onSignIn,
}: LoginPanelProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedEmail = email.trim();

    if (!normalizedEmail) {
      setLocalError("Введите электронную почту.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setLocalError("Почта должна быть в формате name@example.com.");
      return;
    }

    if (!password) {
      setLocalError("Введите пароль.");
      return;
    }

    setLocalError(null);
    await onSignIn({ email: normalizedEmail, password });
  }

  const visibleError = localError ?? error;
  const inputClassName =
    "w-full rounded-xl border border-white/12 bg-[var(--field)] py-3 pl-12 pr-4 text-white outline-none transition placeholder:text-white/35 hover:border-white/20 focus:border-[var(--accent)] focus:bg-[var(--field-strong)] focus:ring-4 focus:ring-[var(--accent)]/10 disabled:cursor-not-allowed disabled:opacity-55";

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="glass-panel signal-grid grid w-full max-w-6xl overflow-hidden rounded-[32px] lg:grid-cols-[1.15fr_0.85fr]">
        <section className="relative overflow-hidden border-b border-white/8 px-6 py-8 sm:px-10 sm:py-12 lg:border-b-0 lg:border-r">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(99,200,220,0.2),transparent_26%),radial-gradient(circle_at_bottom_left,rgba(240,176,79,0.14),transparent_34%)]" />
          <div className="relative flex h-full flex-col justify-between gap-8">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs uppercase tracking-[0.3em] text-[var(--foreground-muted)]">
                <KeyRound className="h-3.5 w-3.5 text-[var(--signal)]" />
                Air Enterprise OS
              </div>
              <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                Единый центр управления авиапредприятием.
              </h1>
              <p className="max-w-xl text-base leading-8 text-[var(--foreground-muted)] sm:text-lg">
                Персонал, производство, испытания, отчеты и роли в одном
                защищенном рабочем контуре.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-3xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-[var(--foreground-muted)]">
                  Персонал
                </p>
                <p className="mt-3 text-sm leading-7 text-white/80">
                  Карточки сотрудников, квалификации, сертификаты и история
                  разрядов.
                </p>
              </div>
              <div className="rounded-3xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-[var(--foreground-muted)]">
                  Производство
                </p>
                <p className="mt-3 text-sm leading-7 text-white/80">
                  Изделия, операции, планы, составы и установленные компоненты.
                </p>
              </div>
              <div className="rounded-3xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-[var(--foreground-muted)]">
                  Испытания
                </p>
                <p className="mt-3 text-sm leading-7 text-white/80">
                  Испытания, измерения, отказы и программы лабораторного контура.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="bg-[linear-gradient(180deg,rgba(7,13,18,0.9),rgba(9,15,20,0.96))] px-6 py-8 sm:px-10 sm:py-12">
          <div className="mx-auto flex h-full max-w-md flex-col justify-center">
            <div className="mb-8 space-y-3">
              <p className="font-mono text-sm uppercase tracking-[0.28em] text-[var(--accent)]">
                Доступ
              </p>
              <h2 className="text-3xl font-semibold text-white">
                Войти в рабочий контур
              </h2>
              <p className="hidden text-sm leading-7 text-[var(--foreground-muted)]">
                Используйте учетную запись сотрудника. После входа приложение
                загрузит профиль, роли и области доступа.
              </p>
            </div>

            <form className="space-y-4" onSubmit={handleSubmit} noValidate>
              <label className="block space-y-2">
                <span className="text-sm text-[var(--foreground-muted)]">
                  Электронная почта
                </span>
                <span className="relative block">
                  <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--foreground-muted)]" />
                  <input
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setLocalError(null);
                    }}
                    className={inputClassName}
                    placeholder="operator@air.local"
                    required
                    disabled={disabled || pending}
                  />
                </span>
              </label>

              <label className="block space-y-2">
                <span className="text-sm text-[var(--foreground-muted)]">
                  Пароль
                </span>
                <span className="relative block">
                  <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--foreground-muted)]" />
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      setLocalError(null);
                    }}
                    className={inputClassName}
                    placeholder="********"
                    required
                    disabled={disabled || pending}
                  />
                </span>
              </label>

              <button
                type="submit"
                disabled={disabled || pending}
                className={cn(
                  "mt-2 inline-flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 font-medium text-[#071017] transition",
                  disabled || pending
                    ? "cursor-not-allowed bg-white/20 text-white/60"
                    : "bg-[var(--signal)] hover:bg-[#ffc870]",
                )}
              >
                <KeyRound className="h-4 w-4" />
                {pending ? "Проверяем учетные данные..." : "Войти"}
              </button>
            </form>

            <div className="hidden mt-6 rounded-3xl border border-white/10 bg-white/5 p-4 text-sm leading-7 text-[var(--foreground-muted)]">
              <p className="font-medium text-white">Как это работает</p>
              <p className="mt-2">
                После входа клиент читает только те строки, которые разрешены
                вашей ролью: `enterprise_admin`, `hr_manager`, `tester_user` и
                другими ролями из схемы `air_enterprise`.
              </p>
            </div>

            {visibleError ? (
              <div className="mt-4 flex items-start gap-3 rounded-2xl border border-[color:var(--danger)]/30 bg-[color:var(--danger)]/10 p-4 text-sm text-white">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--danger)]" />
                <p>{visibleError}</p>
              </div>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}
