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
