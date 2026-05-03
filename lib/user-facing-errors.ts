type ExplainErrorOptions = {
  label?: string;
  fallback?: string;
};

function extractMessage(error: unknown) {
  if (!error) {
    return "";
  }

  if (typeof error === "string") {
    return error;
  }

  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    return typeof message === "string" ? message : "";
  }

  return "";
}

function withLabel(label: string | undefined, message: string) {
  return label ? `${label}: ${message}` : message;
}

const databaseErrorTranslations: Array<{
  fragments: string[];
  message: string;
}> = [
  {
    fragments: ["auditor_user_id is immutable"],
    message: "У уже созданного аудиторского замечания нельзя менять автора.",
  },
  {
    fragments: ["target_table is immutable"],
    message: "У уже созданного аудиторского замечания нельзя менять проверяемую таблицу.",
  },
  {
    fragments: ["entity_key is immutable"],
    message: "У уже созданного аудиторского замечания нельзя менять ключ проверяемой записи.",
  },
  {
    fragments: ["target_table is required"],
    message: "Укажите таблицу или раздел, к которому относится замечание аудитора.",
  },
  {
    fragments: ["entity_key is required"],
    message: "Укажите ключ или номер записи, к которой относится замечание аудитора.",
  },
  {
    fragments: ["note is required"],
    message: "Заполните текст замечания аудитора.",
  },
  {
    fragments: ["audit finding not found"],
    message: "Аудиторское замечание не найдено или недоступно по текущим правам.",
  },
  {
    fragments: ["violates not-null constraint"],
    message: "Заполните все обязательные поля перед сохранением.",
  },
  {
    fragments: ["violates foreign key constraint"],
    message: "Выбранная связанная запись не найдена в базе. Обновите данные и выберите значение из списка.",
  },
  {
    fragments: ["violates check constraint", "ck_products_dates"],
    message: "Финиш производства не может быть раньше старта производства.",
  },
  {
    fragments: ["violates check constraint", "ck_tests_dates"],
    message: "Финиш испытания не может быть раньше старта испытания.",
  },
  {
    fragments: ["violates check constraint", "ck_test_measurements_value_presence"],
    message: "Для измерения нужно указать числовое или текстовое значение.",
  },
  {
    fragments: ["violates check constraint", "ck_test_measurements_tolerance"],
    message: "Верхний допуск измерения не может быть меньше нижнего.",
  },
  {
    fragments: ["violates check constraint", "ck_product_component_installations_dates"],
    message: "Дата снятия компонента не может быть раньше даты установки.",
  },
  {
    fragments: ["invalid status transition"],
    message: "Недопустимый переход статуса изделия. Выберите следующий статус из доступной цепочки.",
  },
  {
    fragments: ["completed/final test must have end time"],
    message: "Для завершенного испытания нужно указать время окончания.",
  },
  {
    fragments: ["test program is not applicable"],
    message: "Выбранная программа испытаний не подходит для этого изделия.",
  },
  {
    fragments: ["equipment", "already occupied"],
    message: "Оборудование уже занято в другом испытании в пересекающийся период.",
  },
  {
    fragments: ["tester", "already occupied"],
    message: "Испытатель уже занят в другом испытании в пересекающийся период.",
  },
  {
    fragments: ["same laboratory"],
    message: "Оборудование или испытатель должны относиться к той же лаборатории, что и испытание.",
  },
  {
    fragments: ["absent in bom"],
    message: "Компонент отсутствует в составе изделия этого типа.",
  },
];

function findDatabaseErrorTranslation(lowerMessage: string) {
  return databaseErrorTranslations.find((translation) =>
    translation.fragments.every((fragment) =>
      lowerMessage.includes(fragment.toLowerCase()),
    ),
  )?.message;
}

export function explainUserFacingError(
  error: unknown,
  options: ExplainErrorOptions = {},
) {
  const fallback =
    options.fallback ??
    "Операция завершилась ошибкой без подробного текста. Повторите попытку и проверьте введенные данные.";
  const rawMessage = extractMessage(error).replace(/\s+/g, " ").trim();
  const message = rawMessage.replace(/^[A-Za-z0-9_.-]+:\s+/, "");

  if (!rawMessage) {
    return withLabel(options.label, fallback);
  }

  const lower = message.toLowerCase();
  const translatedDatabaseError = findDatabaseErrorTranslation(lower);

  if (translatedDatabaseError) {
    return withLabel(options.label, translatedDatabaseError);
  }

  if (message.includes("Missing NEXT_PUBLIC_SUPABASE_URL")) {
    return withLabel(
      options.label,
      "Не настроено подключение к Supabase. Проверьте переменные `NEXT_PUBLIC_SUPABASE_URL` и `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` в `.env.local`.",
    );
  }

  if (message.includes("Invalid schema: air_enterprise")) {
    return withLabel(
      options.label,
      "REST API Supabase не видит схему `air_enterprise`. Добавьте ее в `Data API -> Exposed schemas`, убедитесь что SQL применен в этот же проект и перезагрузите приложение.",
    );
  }

  if (message.includes("Could not find the function air_enterprise.rpc_")) {
    return withLabel(
      options.label,
      "В текущей базе нет нужной серверной процедуры. Примените актуальный SQL-патч для этой среды и повторите попытку.",
    );
  }

  if (
    message.includes(
      "there is no unique or exclusion constraint matching the ON CONFLICT specification",
    )
  ) {
    return withLabel(
      options.label,
      "Серверный слой записи не совпадает с текущими ограничениями таблицы. Примените SQL-патч для квалификаций и сертификатов в Supabase SQL Editor.",
    );
  }

  if (lower.includes("invalid login credentials")) {
    return withLabel(
      options.label,
      "Не удалось войти. Проверьте почту и пароль.",
    );
  }

  if (lower.includes("email not confirmed")) {
    return withLabel(
      options.label,
      "Вход заблокирован, потому что почта еще не подтверждена в Supabase Auth.",
    );
  }

  if (
    lower.includes("jwt expired") ||
    lower.includes("invalid refresh token") ||
    lower.includes("refresh token") ||
    lower.includes("session not found")
  ) {
    return withLabel(
      options.label,
      "Сессия истекла или стала недействительной. Выйдите и войдите заново.",
    );
  }

  if (lower.includes("authentication required")) {
    return withLabel(
      options.label,
      "Для этой операции нужна активная авторизация. Войдите в систему заново и повторите попытку.",
    );
  }

  if (
    lower.includes("row-level security") ||
    lower.includes("permission denied") ||
    lower.includes("insufficient privileges")
  ) {
    return withLabel(
      options.label,
      "У текущего пользователя нет прав на эту операцию. Проверьте роль, область доступа и активность профиля.",
    );
  }

  if (
    lower.includes("duplicate key value violates unique constraint") ||
    lower.includes("already exists")
  ) {
    return withLabel(
      options.label,
      "Такая запись уже существует. Проверьте, не был ли этот объект добавлен ранее.",
    );
  }

  if (
    lower.includes("materialized view") &&
    lower.includes("has not been populated")
  ) {
    return withLabel(
      options.label,
      "Аналитический срез еще не заполнен. Выполните обновление материализованных представлений или процедуру обновления аналитики в Supabase.",
    );
  }

  if (lower.includes("rpc returned no data")) {
    return withLabel(
      options.label,
      "Сервер не вернул результат. Обычно это означает, что запись не создалась или недоступна по текущим правам.",
    );
  }

  if (lower.includes("invalid input syntax for type")) {
    return withLabel(
      options.label,
      "Одно из полей заполнено в неверном формате. Проверьте числа, даты и идентификаторы.",
    );
  }

  if (
    lower.includes("auditor_user_id is immutable") ||
    lower.includes("target_table is immutable") ||
    lower.includes("entity_key is immutable")
  ) {
    return withLabel(
      options.label,
      "Для уже созданного замечания нельзя менять автора или целевой объект. Обновляйте только статус, риск и комментарии.",
    );
  }

  if (/[А-Яа-яЁё]/.test(message)) {
    return withLabel(
      options.label,
      `Проверка базы отклонила операцию: ${message}`,
    );
  }

  return withLabel(options.label, message);
}
