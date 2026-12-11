import { supabase } from "./supabase";

export const CLOUD_STATE_ID = "qora-daftar-main";

export async function loadCloudState() {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("app_state")
    .select("payload")
    .eq("id", CLOUD_STATE_ID)
    .maybeSingle();

  if (error) throw error;
  return data?.payload || null;
}

export async function saveCloudState(payload) {
  if (!supabase) return;
  const { error } = await supabase
    .from("app_state")
    .upsert(
      {
        id: CLOUD_STATE_ID,
        payload,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );

  if (error) throw error;
}

export async function saveSharedSettings({ shopName, adminCredentials }) {
  if (!supabase) return;

  const current = await loadCloudState();
  const nextPayload = {
    ...(current || {}),
    shopName,
    adminCredentials,
    updatedAt: new Date().toISOString(),
  };

  await saveCloudState(nextPayload);
}

export function subscribeCloudState(onPayload) {
  if (!supabase) return () => {};

  const channel = supabase
    .channel("qora-daftar-cloud-state")
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "app_state",
        filter: `id=eq.${CLOUD_STATE_ID}`,
      },
      (message) => {
        if (message.new?.payload) onPayload(message.new.payload);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
// git commit -m "Yangilik yoki o‘zgarish tavsifi"