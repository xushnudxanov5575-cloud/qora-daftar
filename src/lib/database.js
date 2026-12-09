import { supabase } from "./supabase";

const fail = (error) => {
  if (error) throw new Error(error.message || "Supabase bilan ishlashda xatolik");
};

export async function loadCustomers() {
  const { data: rows, error } = await supabase
    .from("customers")
    .select("id, user_id, full_name, phone, address, notes, created_at")
    .order("created_at", { ascending: false });
  fail(error);
  if (!rows?.length) return [];

  const ids = rows.map((row) => row.id);
  const { data: debts, error: debtError } = await supabase
    .from("debts")
    .select("id, customer_id, total_amount, paid_amount, note, status, created_at")
    .in("customer_id", ids)
    .order("created_at", { ascending: false });
  fail(debtError);

  const debtIds = (debts || []).map((debt) => debt.id);
  let items = [];
  let payments = [];
  if (debtIds.length) {
    const [itemsResult, paymentsResult] = await Promise.all([
      supabase.from("debt_items").select("id, debt_id, product_name, quantity, unit_price").in("debt_id", debtIds),
      supabase.from("payments").select("id, debt_id, amount, note, created_at").in("debt_id", debtIds).order("created_at", { ascending: false }),
    ]);
    fail(itemsResult.error);
    fail(paymentsResult.error);
    items = itemsResult.data || [];
    payments = paymentsResult.data || [];
  }

  return rows.map((row) => {
    const customerDebts = (debts || []).filter((debt) => debt.customer_id === row.id);
    const history = [];
    customerDebts.forEach((debt) => {
      const debtItems = items.filter((item) => item.debt_id === debt.id);
      history.push({
        id: debt.id,
        debtId: debt.id,
        type: "debt",
        title: debtItems.map((item) => item.product_name).filter(Boolean).join(", ") || debt.note || "Qarz",
        amount: Number(debt.total_amount || 0),
        note: debt.note || "",
        date: new Date(debt.created_at).toLocaleDateString("sv-SE"),
      });
      payments.filter((payment) => payment.debt_id === debt.id).forEach((payment) => {
        history.push({
          id: payment.id,
          debtId: debt.id,
          type: "payment",
          title: payment.note || "To‘lov",
          amount: Number(payment.amount || 0),
          date: new Date(payment.created_at).toLocaleDateString("sv-SE"),
        });
      });
    });
    history.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    return {
      id: row.id,
      userId: row.user_id,
      name: row.full_name,
      phone: row.phone,
      address: row.address || "",
      notes: row.notes || "",
      debt: customerDebts.reduce((sum, debt) => sum + Number(debt.total_amount || 0) - Number(debt.paid_amount || 0), 0),
      history,
    };
  });
}

export async function loadMessages() {
  const { data, error } = await supabase
    .from("messages")
    .select("id, customer_id, sender_role, message, created_at")
    .order("created_at", { ascending: true });
  fail(error);
  return (data || []).map((item) => ({
    id: item.id,
    customerId: item.customer_id,
    sender: item.sender_role,
    text: item.message,
    time: new Date(item.created_at).toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" }),
  }));
}

export async function createCustomer(values) {
  const { data, error } = await supabase
    .from("customers")
    .insert({ full_name: values.name, phone: values.phone, address: values.address || null, notes: values.notes || null })
    .select("id")
    .single();
  fail(error);
  return data;
}

export async function updateCustomer(id, values) {
  const { error } = await supabase
    .from("customers")
    .update({ full_name: values.name, phone: values.phone, address: values.address || null })
    .eq("id", id);
  fail(error);
}

export async function removeCustomer(id) {
  const { error } = await supabase.from("customers").delete().eq("id", id);
  fail(error);
}

export async function createDebt(customerId, values) {
  const { data: debt, error } = await supabase
    .from("debts")
    .insert({ customer_id: customerId, total_amount: values.amount, paid_amount: 0, note: values.note || null, status: "unpaid" })
    .select("id")
    .single();
  fail(error);
  if (values.productName) {
    const quantity = Number(values.quantity) > 0 ? Number(values.quantity) : 1;
    const { error: itemError } = await supabase.from("debt_items").insert({
      debt_id: debt.id,
      product_name: values.productName,
      quantity,
      unit_price: Number(values.amount) / quantity,
    });
    fail(itemError);
  }
}

export async function createPayment(customerId, amount, note) {
  const { data: debts, error } = await supabase
    .from("debts")
    .select("id, total_amount, paid_amount")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: true });
  fail(error);
  let remaining = Number(amount);
  const available = (debts || []).reduce((sum, debt) => sum + Number(debt.total_amount) - Number(debt.paid_amount), 0);
  if (remaining <= 0 || remaining > available) throw new Error("To‘lov summasi mavjud qarzdan katta");
  for (const debt of debts || []) {
    if (remaining <= 0) break;
    const due = Number(debt.total_amount) - Number(debt.paid_amount);
    if (due <= 0) continue;
    const part = Math.min(due, remaining);
    const newPaid = Number(debt.paid_amount) + part;
    const { error: paymentError } = await supabase.from("payments").insert({ debt_id: debt.id, amount: part, note: note || "Qisman to‘lov" });
    fail(paymentError);
    const { error: updateError } = await supabase.from("debts").update({
      paid_amount: newPaid,
      status: newPaid >= Number(debt.total_amount) ? "paid" : "partial",
    }).eq("id", debt.id);
    fail(updateError);
    remaining -= part;
  }
}

export async function sendMessage(customerId, sender, message) {
  const { error } = await supabase.from("messages").insert({
    customer_id: customerId,
    sender_role: sender,
    message,
  });
  fail(error);
}

export async function deleteHistoryEntry(historyItem) {
  if (historyItem.type === "payment") {
    const { data: payment, error } = await supabase
      .from("payments").select("id, debt_id, amount").eq("id", historyItem.id).single();
    fail(error);
    const { data: debt, error: debtError } = await supabase
      .from("debts").select("id, total_amount, paid_amount").eq("id", payment.debt_id).single();
    fail(debtError);
    const nextPaid = Math.max(0, Number(debt.paid_amount) - Number(payment.amount));
    const { error: deleteError } = await supabase.from("payments").delete().eq("id", payment.id);
    fail(deleteError);
    const { error: updateError } = await supabase.from("debts").update({
      paid_amount: nextPaid,
      status: nextPaid === 0 ? "unpaid" : nextPaid >= Number(debt.total_amount) ? "paid" : "partial",
    }).eq("id", debt.id);
    fail(updateError);
    return;
  }
  const debtId = historyItem.debtId || historyItem.id;
  const { error } = await supabase.from("debts").delete().eq("id", debtId);
  fail(error);
}
