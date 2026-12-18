export function createInstallmentPlan({
  totalAmount,
  count,
  frequency = "monthly",
  startDate,
}) {
  const amount = Math.max(0, Number(totalAmount) || 0);
  const parts = Math.max(1, Math.min(60, Number(count) || 1));
  const baseDate = startDate ? new Date(`${startDate}T12:00:00`) : new Date();
  if (!Number.isFinite(baseDate.getTime()) || amount <= 0) return [];

  const baseAmount = Math.floor(amount / parts);
  const remainder = amount - baseAmount * parts;
  const items = [];
  for (let index = 0; index < parts; index += 1) {
    const dueDate = new Date(baseDate);
    if (frequency === "weekly") {
      dueDate.setDate(dueDate.getDate() + 7 * (index + 1));
    } else {
      dueDate.setMonth(dueDate.getMonth() + index + 1);
    }
    items.push({
      sequenceNumber: index + 1,
      amount: baseAmount + (index === parts - 1 ? remainder : 0),
      dueDate: dueDate.toISOString().slice(0, 10),
      status: "pending",
    });
  }
  return items;
}

export function getTrustRating({
  overdueCount = 0,
  overdueDays = 0,
  rules = {},
} = {}) {
  const riskyDays = Math.max(0, Number(rules.riskyOverdueDays ?? 30) || 0);
  const riskyCount = Math.max(0, Number(rules.riskyOverdueCount ?? 3) || 0);
  const attentionDays = Math.max(0, Number(rules.attentionOverdueDays ?? 7) || 0);
  const attentionCount = Math.max(0, Number(rules.attentionOverdueCount ?? 1) || 0);

  if (overdueDays >= riskyDays || overdueCount >= riskyCount) return "Xavfli";
  if (overdueDays >= attentionDays || overdueCount >= attentionCount) return "Diqqat";
  return "Ishonchli";
}
