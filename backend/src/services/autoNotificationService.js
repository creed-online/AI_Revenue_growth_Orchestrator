import { prisma } from "../lib/prisma.js";
import { callModel, PROVIDER } from "../config/aiClient.js";
import { sendRealEmail, isRealEmail } from "./emailService.js";
import { renderMarketingEmail } from "./emailTemplateEngine.js";

/**
 * Determines if a customer should be notified based on their preferences and history
 */
export function shouldNotify(customer, prefs) {
  const frequency = prefs.frequency || "weekly";
  const lastNotified = customer.lastNotifiedAt ? new Date(customer.lastNotifiedAt) : null;
  const notificationCount = customer.notificationCount || 0;

  if (!lastNotified) return true;

  const now = new Date();
  const daysSinceLastNotification = (now - lastNotified) / (1000 * 60 * 60 * 24);

  switch (frequency) {
    case "daily":
      return daysSinceLastNotification >= 1;
    case "weekly":
      return daysSinceLastNotification >= 7;
    case "monthly":
      return daysSinceLastNotification >= 30;
    default:
      return daysSinceLastNotification >= 7;
  }
}

/**
 * Checks if current time falls within quiet hours
 */
export function isInQuietHours(prefs) {
  const quietHoursStart = prefs.quietHoursStart ?? 22;
  const quietHoursEnd = prefs.quietHoursEnd ?? 8;
  const now = new Date();
  const currentHour = now.getHours();

  if (quietHoursStart < quietHoursEnd) {
    return currentHour >= quietHoursStart && currentHour < quietHoursEnd;
  } else {
    return currentHour >= quietHoursStart || currentHour < quietHoursEnd;
  }
}

/**
 * Sends an automated replenishment email to a customer
 */
export async function sendAutomatedReplenishmentEmail({
  customerId,
  customerName,
  customerEmail,
  productName,
  productPrice,
  discountPercent,
  merchantId,
}) {
  const merchant = await prisma.merchant.findUnique({
    where: { id: Number(merchantId) },
    include: { integration: true },
  });
  const merchantName = merchant?.integration?.senderName?.trim() || merchant?.businessName?.trim() || "Your Store";

  const system = `You write short, warm marketing notification copy for an e-commerce replenishment campaign for "${merchantName}". Do NOT invent or change the discount percentage, product, or any numbers — use exactly what is given. Keep it concise: one subject line, one short body (2-3 sentences), one call-to-action phrase.`;

  const user = `Write an email notification for customer "${customerName}" about replenishing their ${productName}. Brand: "${merchantName}". Discount offered: ${discountPercent}%. Product price: ₹${productPrice}. Respond ONLY as JSON: {"subject": "...", "body": "...", "cta": "..."}`;

  const resp = await callModel({
    system,
    messages: [{ role: "user", content: user }],
    tools: [],
  });

  let copy;
  try {
    const cleaned = resp.text.replace(/```json|```/g, "").trim();
    copy = JSON.parse(cleaned);
  } catch {
    copy = {
      subject: `Time to restock ${productName}!`,
      body: `Hi ${customerName}, it looks like you're running low on ${productName}. We're offering ${discountPercent}% off to help you restock.`,
      cta: "Claim Offer",
    };
  }

  const send = await prisma.notificationSend.create({
    data: {
      campaignId: 0,
      customerId,
      channel: "email",
      subject: copy.subject ?? null,
      body: copy.body,
      cta: copy.cta ?? null,
    },
  });

  if (customerEmail && isRealEmail(customerEmail)) {
    const { html, text } = renderMarketingEmail({
      customerName,
      subject: copy.subject || `Your ${discountPercent}% Replenishment Offer`,
      body: copy.body,
      ctaText: copy.cta || "Claim Offer",
      discountPercent,
      productName,
      merchantName,
    });

    const emailResult = await sendRealEmail({
      merchantId,
      to: customerEmail,
      subject: copy.subject || `Your ${discountPercent}% Replenishment Offer`,
      text,
      html,
    });

    send.emailSent = emailResult.success;
    send.emailError = emailResult.error || null;
  } else {
    send.emailSent = false;
    send.emailError = customerEmail ? "demo_email" : "no_email";
  }

  return send;
}

export default { shouldNotify, isInQuietHours, sendAutomatedReplenishmentEmail };