const dates = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  dateStyle: "medium", timeZone: "Asia/Tehran",
});

export const orderDate = (date) => dates.format(date);
export const orderStatus = (status) => ({
  pending: "در انتظار پرداخت", paid: "پرداخت‌شده", cancelled: "لغوشده",
  expired: "منقضی‌شده", refunded: "بازپرداخت‌شده",
})[status] ?? status;
export const shipmentStatus = (status) => ({
  pending: "آماده‌سازی", shipped: "ارسال‌شده", delivered: "تحویل‌شده",
  returned: "بازگشت‌خورده", cancelled: "لغوشده",
})[status] ?? status;
