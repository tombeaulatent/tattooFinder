function stamp(): string {
  return new Date().toISOString().slice(11, 19);
}

export function logInfo(scope: string, message: string, extra?: unknown): void {
  if (extra !== undefined) {
    console.log(`[${stamp()}] [${scope}] ${message}`, extra);
  } else {
    console.log(`[${stamp()}] [${scope}] ${message}`);
  }
}

export function logWarn(scope: string, message: string, extra?: unknown): void {
  if (extra !== undefined) {
    console.warn(`[${stamp()}] [${scope}] ⚠ ${message}`, extra);
  } else {
    console.warn(`[${stamp()}] [${scope}] ⚠ ${message}`);
  }
}

export function logError(scope: string, message: string, err?: unknown): void {
  const detail =
    err instanceof Error
      ? `${err.message}${err.stack ? `\n${err.stack}` : ""}`
      : err !== undefined
        ? String(err)
        : "";
  if (detail) {
    console.error(`[${stamp()}] [${scope}] ✖ ${message}\n${detail}`);
  } else {
    console.error(`[${stamp()}] [${scope}] ✖ ${message}`);
  }
}
