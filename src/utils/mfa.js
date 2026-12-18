import { supabase } from "../lib/supabase";

export async function getTotpFactor() {
  if (!supabase) {
    throw new Error("Supabase MFA uchun ulanish sozlanmagan");
  }
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) throw error;
  return data?.totp?.find((factor) => factor.status === "verified") || null;
}

export async function verifyTotpCode(factorId, code) {
  if (!supabase) {
    throw new Error("Supabase MFA uchun ulanish sozlanmagan");
  }
  const { data: challenge, error: challengeError } =
    await supabase.auth.mfa.challenge({ factorId });
  if (challengeError) throw challengeError;

  const { data, error } = await supabase.auth.mfa.verify({
    factorId,
    challengeId: challenge.id,
    code: String(code || "").trim(),
  });
  if (error) throw error;
  return data;
}
