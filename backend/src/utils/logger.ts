/** Minimal logger. Never pass secrets (tokens, API keys, passwords) to it. */
const fmt = (level: string, msg: string) =>
  `[${new Date().toISOString()}] ${level} ${msg}`;

const errText = (e: unknown): string => {
  if (e instanceof Error) return e.stack ?? e.message;
  return String(e);
};

export const logger = {
  info: (msg: string) => console.log(fmt("INFO ", msg)),
  warn: (msg: string, e?: unknown) =>
    console.warn(fmt("WARN ", e ? `${msg}: ${errText(e)}` : msg)),
  error: (msg: string, e?: unknown) =>
    console.error(fmt("ERROR", e ? `${msg}: ${errText(e)}` : msg)),
};
