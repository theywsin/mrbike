import "server-only";
import { localPhone } from "@/components/phone";

export async function sendOtpSms({ phoneNumber, code }) {
  const token = process.env.MELIPAYAMAK_API_TOKEN;
  const pattern = Number(process.env.MELIPAYAMAK_PATTERN_ID);
  if (!token || !Number.isInteger(pattern) || pattern < 1 || pattern > 2147483647) {
    throw new Error("SMS_CONFIGURATION");
  }

  try {
    const response = await fetch(`https://console.melipayamak.com/api/send/shared/${encodeURIComponent(token)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ bodyId: pattern, to: localPhone(phoneNumber), args: [code] }),
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(7000),
    });
    const data = await response.json();
    if (!response.ok || !/^[1-9]\d*$/.test(String(data?.recId))) {
      throw new Error("SMS_REJECTED");
    }
  } catch {
    // Limit logs and responses to a generic status. The provider URL contains a secret.
    throw new Error("SMS_UNAVAILABLE");
  }
}
