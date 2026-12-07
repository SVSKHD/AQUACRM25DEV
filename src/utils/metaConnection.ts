// Instagram connection (Meta OAuth) status from GET /v1/social/meta/status.
// The backend never sends a token; tokenFingerprint is a short hash prefix.

export type MetaConnection = {
  accountId: string | null;
  username: string | null;
  tokenType: string | null;
  expiresAt: string | null;
  neverExpires: boolean;
  dataAccessExpiresAt: string | null;
  scopes: string[];
  tokenFingerprint: string | null;
  connectedAt: string | null;
  lastCheckedAt: string | null;
  lastCheckOk: boolean | null;
  lastSuccessAt: string | null;
  lastError: string | null;
  lastAttemptAt: string | null;
  lastAttemptError: string | null;
};

export type MetaStatus = {
  platform: string;
  ready: boolean;
  missing: string[];
  problems: string[];
  appId: string | null;
  configuredAccountId: string | null;
  configuredUsername: string | null;
  tokenStored: boolean;
  currentTokenFingerprint: string | null;
  restartRequired: boolean;
  connection: MetaConnection | null;
};

export type ConnectionState =
  "connected" | "check_failed" | "unchecked" | "not_connected" | "setup_needed";

type Raw = Record<string, unknown>;

const str = (value: unknown) =>
  typeof value === "string" && value ? value : null;
const list = (value: unknown) =>
  Array.isArray(value) ? value.filter((v) => typeof v === "string") : [];

const normalizeConnection = (raw: unknown): MetaConnection | null => {
  if (!raw || typeof raw !== "object") return null;
  const c = raw as Raw;
  return {
    accountId: str(c.accountId),
    username: str(c.username),
    tokenType: str(c.tokenType),
    expiresAt: str(c.expiresAt),
    neverExpires: c.neverExpires === true,
    dataAccessExpiresAt: str(c.dataAccessExpiresAt),
    scopes: list(c.scopes),
    tokenFingerprint: str(c.tokenFingerprint),
    connectedAt: str(c.connectedAt),
    lastCheckedAt: str(c.lastCheckedAt),
    lastCheckOk: typeof c.lastCheckOk === "boolean" ? c.lastCheckOk : null,
    lastSuccessAt: str(c.lastSuccessAt),
    lastError: str(c.lastError),
    lastAttemptAt: str(c.lastAttemptAt),
    lastAttemptError: str(c.lastAttemptError),
  };
};

export const normalizeMetaStatus = (raw: unknown): MetaStatus | null => {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Raw;
  return {
    platform: str(s.platform) || "instagram",
    ready: s.ready === true,
    missing: list(s.missing),
    problems: list(s.problems),
    appId: str(s.appId),
    configuredAccountId: str(s.configuredAccountId),
    configuredUsername: str(s.configuredUsername),
    tokenStored: s.tokenStored === true,
    currentTokenFingerprint: str(s.currentTokenFingerprint),
    restartRequired: s.restartRequired === true,
    connection: normalizeConnection(s.connection),
  };
};

export const connectionState = (status: MetaStatus): ConnectionState => {
  if (!status.ready) return "setup_needed";
  if (!status.tokenStored) return "not_connected";
  const c = status.connection;
  // A token stored by hand (Settings → Environment) that was never checked.
  if (!c || c.lastCheckOk === null) return "unchecked";
  // The stored token changed since the last check.
  if (
    c.tokenFingerprint &&
    status.currentTokenFingerprint &&
    c.tokenFingerprint !== status.currentTokenFingerprint
  )
    return "unchecked";
  return c.lastCheckOk ? "connected" : "check_failed";
};

export const CONNECTION_LABELS: Record<ConnectionState, string> = {
  connected: "Connected",
  check_failed: "Check failed",
  unchecked: "Not checked yet",
  not_connected: "Not connected",
  setup_needed: "Setup needed",
};

// ?reason= values from the OAuth callback.
export const CALLBACK_MESSAGES: Record<string, string> = {
  invalid_state:
    "That Connect link wasn't recognised. Start again with Connect Instagram.",
  expired_state:
    "The Connect link expired (10 minutes). Start again with Connect Instagram.",
  replayed_state:
    "That Connect link was already used. Start again with Connect Instagram.",
  denied: "Access was not granted on Meta, so nothing changed.",
  authorization_failed: "Meta didn't complete the authorisation.",
  missing_code: "Meta didn't send an authorisation code. Try again.",
  code_expired: "The Meta code expired before it was used. Try again.",
  exchange_failed: "Meta refused the token exchange. Try again.",
  token_invalid: "Meta says the new token isn't valid.",
  token_wrong_app: "The token belongs to a different Meta app.",
  token_expiring: "The new token expires within a day, so it wasn't saved.",
  missing_permissions:
    "Publishing permissions (instagram_basic, instagram_content_publish) weren't granted.",
  wrong_account:
    "That login can't use the Aquakart Instagram account (or it's a different account).",
  not_configured:
    "Meta settings are missing on the server (Settings → Environment).",
  store_failed: "The token was valid but couldn't be saved. Try again.",
  unexpected: "Something went wrong while connecting. Try again.",
};

export const callbackMessage = (reason: string | null) =>
  (reason && CALLBACK_MESSAGES[reason]) || CALLBACK_MESSAGES.unexpected;

export const REQUIRED_SCOPES = [
  "instagram_basic",
  "instagram_content_publish",
] as const;
