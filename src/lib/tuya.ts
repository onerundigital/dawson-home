import crypto from "crypto";

export interface TuyaDevice {
  id: string;
  name: string;
  category: string;
  online: boolean;
  status: Array<{ code: string; value: unknown }>;
}

function getTuyaConfig() {
  const accessId = (process.env.TUYA_ACCESS_ID || "").trim();
  const accessSecret = (process.env.TUYA_ACCESS_SECRET || "").trim();
  const rawBase = (process.env.TUYA_BASE_URL || "")
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\/$/, "");

  const baseUrl = rawBase.startsWith("http")
    ? rawBase
    : "https://openapi.tuyaeu.com";

  if (!accessId || !accessSecret) {
    throw new Error("Missing TUYA_ACCESS_ID or TUYA_ACCESS_SECRET");
  }

  return { accessId, accessSecret, baseUrl };
}

function sha256Hex(content: string): string {
  return crypto.createHash("sha256").update(content, "utf8").digest("hex");
}

function hmacSha256Upper(secret: string, stringToSign: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(stringToSign, "utf8")
    .digest("hex")
    .toUpperCase();
}

async function tuyaRequest<T>(
  method: "GET" | "POST",
  pathWithQuery: string,
  accessToken?: string,
  bodyObj?: unknown
): Promise<T> {
  const { accessId, accessSecret, baseUrl } = getTuyaConfig();
  const t = Date.now().toString();
  const bodyStr = bodyObj ? JSON.stringify(bodyObj) : "";
  const contentHash = sha256Hex(bodyStr);

  const stringToSign = [method, contentHash, "", pathWithQuery].join("\n");
  const signStr = accessToken
    ? `${accessId}${accessToken}${t}${stringToSign}`
    : `${accessId}${t}${stringToSign}`;

  const sign = hmacSha256Upper(accessSecret, signStr);

  const headers: Record<string, string> = {
    client_id: accessId,
    sign,
    t,
    sign_method: "HMAC-SHA256",
  };

  if (accessToken) {
    headers.access_token = accessToken;
  }
  if (bodyObj) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(`${baseUrl}${pathWithQuery}`, {
    method,
    headers,
    body: bodyObj ? bodyStr : undefined,
    cache: "no-store",
  });

  const json = await res.json();
  if (!json.success) {
    throw new Error(`Tuya API error (${json.code}): ${json.msg}`);
  }

  return json.result as T;
}

export async function getTuyaAccessToken(): Promise<{
  accessToken: string;
  uid: string;
  expireTime: number;
}> {
  const res = await tuyaRequest<{
    access_token: string;
    uid: string;
    expire_time: number;
  }>("GET", "/v1.0/token?grant_type=1");

  return {
    accessToken: res.access_token,
    uid: res.uid,
    expireTime: Math.floor(Date.now() / 1000) + res.expire_time,
  };
}

export async function listTuyaDevices(): Promise<TuyaDevice[]> {
  const { accessToken, uid } = await getTuyaAccessToken();
  const devices = await tuyaRequest<TuyaDevice[]>(
    "GET",
    `/v1.0/users/${uid}/devices`,
    accessToken
  );
  return Array.isArray(devices) ? devices : [];
}

export async function sendTuyaCommands(
  deviceId: string,
  commands: Array<{ code: string; value: unknown }>
): Promise<boolean> {
  const { accessToken } = await getTuyaAccessToken();
  return tuyaRequest<boolean>(
    "POST",
    `/v1.0/devices/${deviceId}/commands`,
    accessToken,
    { commands }
  );
}
