import "server-only";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { phoneNumber } from "better-auth/plugins";
import { getDatabase } from "@/server/db";
import { sendOtpSms } from "./sms";

let auth;

export function authOrigin() {
  const url = new URL(process.env.BETTER_AUTH_URL ?? "http://127.0.0.1:3000");
  if (url.protocol !== "https:" && (url.protocol !== "http:" || !["127.0.0.1", "localhost"].includes(url.hostname))) {
    throw new Error("BETTER_AUTH_URL must be HTTPS outside local development");
  }
  return url.origin;
}

export function getAuth() {
  if (auth) return auth;

  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("BETTER_AUTH_SECRET must be set");
  const origin = authOrigin();
  auth = betterAuth({
    appName: "MR BIKE",
    baseURL: origin,
    secret,
    database: getDatabase(),
    emailAndPassword: { enabled: true, disableSignUp: true },
    // The HTTP entry point applies persistent limits for both phone and IP.
    rateLimit: { enabled: false },
    logger: { disabled: true },
    session: { expiresIn: 60 * 60 * 24 * 7, cookieCache: { enabled: false } },
    advanced: { useSecureCookies: origin.startsWith("https:") },
    plugins: [phoneNumber({
      otpLength: 6,
      expiresIn: 300,
      allowedAttempts: 3,
      phoneNumberValidator: (number) => /^\+989\d{9}$/.test(number),
      signUpOnVerification: {
        getTempEmail: (number) => `${number.slice(1)}@phone.invalid`,
        getTempName: () => "مشتری مستر بایک",
      },
      async sendOTP(payload) {
        try {
          await sendOtpSms(payload);
        } catch {
          console.warn("OTP delivery unavailable");
          throw new APIError("SERVICE_UNAVAILABLE", { code: "SMS_UNAVAILABLE" });
        }
      },
    })],
  });
  return auth;
}
