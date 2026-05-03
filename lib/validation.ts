export type ValidationResult = {
  isValid: boolean;
  error?: string;
};

export function validateDisplayName(value: string | null): ValidationResult {
  if (!value || value.trim().length === 0) {
    return { isValid: false, error: "Имя отображения обязательно" };
  }
  if (value.length > 100) {
    return { isValid: false, error: "Имя отображения слишком длинное (макс. 100 символов)" };
  }
  return { isValid: true };
}

export type ValidationOptions = {
  required?: boolean;
  minLength?: number;
  maxLength?: number;
};

export function validateTextField(value: string, fieldName: string, options?: ValidationOptions): ValidationResult {
  if (options?.required && (!value || value.trim().length === 0)) {
    return { isValid: false, error: `${fieldName} обязательно` };
  }
  if (!options?.required && (!value || value.trim().length === 0)) {
    return { isValid: true }; // Не обязательно
  }
  if (options?.minLength && value.length < options.minLength) {
    return { isValid: false, error: `${fieldName} должно быть не менее ${options.minLength} символов` };
  }
  if (options?.maxLength && value.length > options.maxLength) {
    return { isValid: false, error: `${fieldName} слишком длинное (макс. ${options.maxLength} символов)` };
  }
  return { isValid: true };
}

export function validateTextarea(value: string, fieldName: string, options?: ValidationOptions): ValidationResult {
  return validateTextField(value, fieldName, options);
}

export type NumberValidationOptions = ValidationOptions & {
  min?: number;
  max?: number;
  integer?: boolean;
};

export function validateNumber(value: string | number, fieldName?: string, options?: NumberValidationOptions): ValidationResult {
  const num = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(num)) {
    return { isValid: false, error: fieldName ? `${fieldName} должно быть числом` : "Должно быть числом" };
  }
  if (options?.integer && !Number.isInteger(num)) {
    return { isValid: false, error: fieldName ? `${fieldName} должно быть целым числом` : "Должно быть целым числом" };
  }
  if (options?.min !== undefined && num < options.min) {
    return { isValid: false, error: fieldName ? `${fieldName} должно быть не менее ${options.min}` : `Минимум ${options.min}` };
  }
  if (options?.max !== undefined && num > options.max) {
    return { isValid: false, error: fieldName ? `${fieldName} должно быть не более ${options.max}` : `Максимум ${options.max}` };
  }
  return { isValid: true };
}

export type DateValidationOptions = ValidationOptions & {
  maxDate?: string;
  minDate?: string;
};

export function validateDate(value: string, fieldName?: string, options?: DateValidationOptions): ValidationResult {
  if (!value) {
    if (options?.required) {
      return { isValid: false, error: fieldName ? `${fieldName} обязательно` : "Дата обязательна" };
    }
    return { isValid: true };
  }
  const date = new Date(value);
  if (isNaN(date.getTime())) {
    return { isValid: false, error: fieldName ? `Неверный формат ${fieldName.toLowerCase()}` : "Неверный формат даты" };
  }
  if (options?.minDate) {
    const minDate = new Date(options.minDate);
    if (date < minDate) {
      return { isValid: false, error: fieldName ? `${fieldName} должна быть не раньше ${options.minDate}` : `Дата должна быть не раньше ${options.minDate}` };
    }
  }
  if (options?.maxDate) {
    const maxDate = new Date(options.maxDate);
    if (date > maxDate) {
      return { isValid: false, error: fieldName ? `${fieldName} должна быть не позже ${options.maxDate}` : `Дата должна быть не позже ${options.maxDate}` };
    }
  }
  return { isValid: true };
}

export function validateDateRange(startValue: string, endValue: string, startFieldName?: string, endFieldName?: string): ValidationResult {
  const start = new Date(startValue);
  const end = new Date(endValue);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    return { isValid: false, error: "Неверный формат дат" };
  }
  if (start > end) {
    return { isValid: false, error: `${startFieldName || 'Дата начала'} должна быть раньше ${endFieldName || 'даты окончания'}` };
  }
  return { isValid: true };
}

export function validateEntityKey(value: string): ValidationResult {
  if (!value || value.trim().length === 0) {
    return { isValid: false, error: "Ключ сущности обязателен" };
  }
  if (!/^[a-zA-Z0-9_-]+$/.test(value)) {
    return { isValid: false, error: "Ключ сущности может содержать только буквы, цифры, дефисы и подчеркивания" };
  }
  return { isValid: true };
}

export function validateCertificateNumber(value: string, required?: boolean): ValidationResult {
  if (required && (!value || value.trim().length === 0)) {
    return { isValid: false, error: "Номер сертификата обязателен" };
  }
  if (!required && (!value || value.trim().length === 0)) {
    return { isValid: true };
  }
  // Пример валидации - можно настроить
  return { isValid: true };
}

export function sanitizeString(value: string): string {
  return value.trim().replace(/[<>\"'&]/g, ''); // Базовая санитизация
}