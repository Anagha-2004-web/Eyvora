package com.eyvora.notification.service;

import com.eyvora.notification.dto.PaymentEmailData;
import com.eyvora.notification.dto.PaymentEmailItem;
import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Currency;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Component;

/**
 * Builds the HTML bodies. Kept free of side effects so it is easy to test and
 * so sending logic stays in {@link EmailDeliveryService}.
 *
 * <p>All customer-supplied values are HTML-escaped.</p>
 */
@Component
public class EmailTemplateBuilder {

    private static final String BRAND = "EYVORA";
    private static final String TEAL = "#0f766e";
    private static final String INK = "#1f2937";
    private static final String MUTED = "#6b7280";
    private static final String BORDER = "#e5e7eb";
    private static final String SURFACE = "#f8fafc";

    private static final DateTimeFormatter DATE_TIME =
            DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a", Locale.ENGLISH);
    private static final DateTimeFormatter DATE_ONLY =
            DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH);

    public String welcome(String customerName, String storeUrl) {
        String name = displayName(customerName);
        String body = ""
                + "<p style=\"margin:0 0 16px;font-size:16px;line-height:1.65;color:" + INK + ";\">"
                + "Hi " + escape(name) + ",</p>"
                + "<p style=\"margin:0 0 16px;font-size:16px;line-height:1.65;color:" + INK + ";\">"
                + "<strong>Welcome to Eyvora!</strong></p>"
                + "<p style=\"margin:0 0 16px;font-size:15px;line-height:1.7;color:" + INK + ";\">"
                + "We are delighted to have you join Eyvora. Explore our collection of eyewear, "
                + "discover frames that suit your style, and enjoy a seamless shopping experience with us.</p>"
                + "<p style=\"margin:0 0 24px;font-size:15px;line-height:1.7;color:" + INK + ";\">"
                + "Thank you for choosing Eyvora. We look forward to being a part of your style journey.</p>"
                + button("Explore Eyewear", storeUrl)
                + "<p style=\"margin:24px 0 0;font-size:15px;line-height:1.7;color:" + INK + ";\">"
                + "Warm regards,<br><strong>Team Eyvora</strong></p>";
        return layout("Welcome to Eyvora!", "Welcome aboard \u2014 your Eyvora journey starts here.", body);
    }

    public String orderConfirmation(Integer orderId, String customerName, String paymentMethod,
                                    BigDecimal total, String shippingAddress,
                                    List<PaymentEmailItem> items, String storeUrl) {
        String name = displayName(customerName);
        String method = "cod".equalsIgnoreCase(paymentMethod) ? "Cash on delivery" : "Online payment";
        String body = ""
                + "<p style=\"margin:0 0 16px;font-size:16px;line-height:1.65;color:" + INK + ";\">"
                + "Hi " + escape(name) + ",</p>"
                + "<p style=\"margin:0 0 20px;font-size:15px;line-height:1.7;color:" + INK + ";\">"
                + "Thank you for your order. We have passed the frames in it to the shops that stock them, "
                + "so each shop can pack and ship its own part of the order.</p>"
                + "<div style=\"border:1px solid " + BORDER + ";border-radius:10px;padding:18px 20px;margin:0 0 22px;background:" + SURFACE + ";\">"
                + "<h2 style=\"margin:0 0 12px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:" + MUTED + ";\">Order Summary</h2>"
                + row("Order ID", "#" + orderId, true)
                + row("Payment method", method, false)
                + row("Order total", money(total), true)
                + "</div>"
                + itemsTable(items)
                + addressBlock(shippingAddress)
                + "<p style=\"margin:20px 0 24px;font-size:15px;line-height:1.7;color:" + INK + ";\">"
                + "You will receive a separate tracking email for each shop as soon as its parcel is dispatched.</p>"
                + button("View My Orders", storeUrl + "/orders");
        return layout("Order #" + orderId + " confirmed \u2013 Eyvora",
                "Your Eyvora order has been placed and is being prepared by the shops.", body);
    }

    public String dealerNewOrder(Integer orderId, Integer subOrderId, String dealerName,
                                 String customerName, BigDecimal subtotal,
                                 List<PaymentEmailItem> items, String storeUrl) {
        String body = ""
                + "<p style=\"margin:0 0 16px;font-size:16px;line-height:1.65;color:" + INK + ";\">"
                + "Hello " + escape(displayName(dealerName)) + ",</p>"
                + "<p style=\"margin:0 0 20px;font-size:15px;line-height:1.7;color:" + INK + ";\">"
                + "A customer just placed an order that includes frames from your shop. "
                + "Please confirm it and pack the items from your dealer dashboard.</p>"
                + "<div style=\"border:1px solid " + BORDER + ";border-radius:10px;padding:18px 20px;margin:0 0 22px;background:" + SURFACE + ";\">"
                + "<h2 style=\"margin:0 0 12px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:" + MUTED + ";\">New Order</h2>"
                + row("Order ID", "#" + orderId, true)
                + row("Your shipment", "#" + subOrderId, false)
                + row("Customer", displayName(customerName), false)
                + row("Your subtotal", money(subtotal), true)
                + "</div>"
                + itemsTable(items)
                + button("Open Dealer Dashboard", storeUrl + "/dealer");
        return layout("New order #" + orderId + " for " + displayName(dealerName),
                "A new marketplace order is waiting for your shop.", body);
    }

    public String shipmentDispatched(Integer orderId, String customerName, String dealerName,
                                     String courier, String trackingNumber, String trackingUrl,
                                     LocalDate estimatedDelivery, String storeUrl) {
        String name = displayName(customerName);
        String eta = estimatedDelivery == null ? "\u2014" : DATE_ONLY.format(estimatedDelivery);
        String body = ""
                + "<p style=\"margin:0 0 16px;font-size:16px;line-height:1.65;color:" + INK + ";\">"
                + "Hi " + escape(name) + ",</p>"
                + "<p style=\"margin:0 0 20px;font-size:15px;line-height:1.7;color:" + INK + ";\">"
                + "Good news \u2014 the frames from <strong>" + escape(displayName(dealerName))
                + "</strong> are on their way. Your order #" + orderId + " may arrive in more than one parcel "
                + "because each shop ships its own items.</p>"
                + "<div style=\"border:1px solid #bbf7d0;border-radius:10px;padding:18px 20px;margin:0 0 22px;background:#ecfdf5;\">"
                + "<h2 style=\"margin:0 0 12px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#065f46;\">Shipment Tracking</h2>"
                + row("Courier", courier == null || courier.isBlank() ? "\u2014" : courier, false)
                + row("AWB / tracking number", trackingNumber == null || trackingNumber.isBlank() ? "\u2014" : trackingNumber, true)
                + row("Estimated delivery", eta, false)
                + "</div>"
                + (trackingUrl == null || trackingUrl.isBlank() ? "" : button("Track Shipment", trackingUrl))
                + "<div style=\"margin-top:24px;\">" + button("View My Orders", storeUrl + "/orders") + "</div>";
        return layout("Your Eyvora order #" + orderId + " has shipped",
                "A parcel from " + displayName(dealerName) + " is on its way.", body);
    }

    public String paymentConfirmation(PaymentEmailData data, String storeUrl) {
        String name = displayName(data.customerName());
        String body = ""
                + "<div style=\"text-align:center;margin:0 0 24px;\">"
                + "<div style=\"display:inline-block;width:56px;height:56px;line-height:56px;border-radius:50%;"
                + "background:#dcfce7;color:#15803d;font-size:28px;font-weight:700;\">&#10003;</div>"
                + "<h1 style=\"margin:14px 0 4px;font-size:22px;line-height:1.3;color:" + INK + ";\">Payment Successful</h1>"
                + "<p style=\"margin:0;font-size:15px;color:" + MUTED + ";\">Thank you, " + escape(name)
                + ". Your order is confirmed.</p></div>"
                + summaryTable(data)
                + itemsTable(data.items())
                + totalRow(data)
                + customerBlock(data)
                + "<p style=\"margin:24px 0 8px;font-size:15px;line-height:1.7;color:" + INK + ";\">"
                + "We are preparing your eyewear now and will keep you updated as it moves ahead.</p>"
                + "<p style=\"margin:0 0 24px;font-size:15px;line-height:1.7;color:" + INK + ";\">"
                + "Thank you for shopping with Eyvora.</p>"
                + button("View My Orders", storeUrl + "/orders");
        return layout("Payment Successful \u2013 Order #" + data.orderId(),
                "Your Eyvora payment was received and your order is confirmed.", body);
    }

    private String summaryTable(PaymentEmailData data) {
        String paymentId = data.razorpayPaymentId() == null || data.razorpayPaymentId().isBlank()
                ? "\u2014" : data.razorpayPaymentId();
        LocalDateTime paidAt = data.paidAt() == null ? LocalDateTime.now() : data.paidAt();
        return ""
                + "<div style=\"border:1px solid " + BORDER + ";border-radius:10px;padding:18px 20px;margin:0 0 24px;background:" + SURFACE + ";\">"
                + "<h2 style=\"margin:0 0 12px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:" + MUTED + ";\">Order Summary</h2>"
                + row("Order ID", "#" + data.orderId(), true)
                + row("Payment ID", paymentId, false)
                + row("Payment date", DATE_TIME.format(paidAt), false)
                + row("Payment method", data.paymentMethod() == null ? "Online payment" : data.paymentMethod(), false)
                + row("Payment status", "Successful", false)
                + "</div>";
    }

    private String itemsTable(List<PaymentEmailItem> items) {
        StringBuilder rows = new StringBuilder();
        if (items != null) {
            for (PaymentEmailItem item : items) {
                int qty = item.quantity() == null ? 0 : item.quantity();
                rows.append("<tr>")
                        .append("<td style=\"padding:12px 0;border-bottom:1px solid ").append(BORDER)
                        .append(";font-size:14px;line-height:1.5;color:").append(INK).append(";\">")
                        .append(escape(item.name() == null ? "Product" : item.name())).append("</td>")
                        .append("<td style=\"padding:12px 8px;border-bottom:1px solid ").append(BORDER)
                        .append(";font-size:14px;color:").append(INK).append(";text-align:center;\">")
                        .append(qty).append("</td>")
                        .append("<td style=\"padding:12px 0;border-bottom:1px solid ").append(BORDER)
                        .append(";font-size:14px;color:").append(INK).append(";text-align:right;\">")
                        .append(money(item.unitPrice())).append("</td>")
                        .append("<td class=\"email-nowrap\" style=\"padding:12px 0 12px 12px;border-bottom:1px solid ").append(BORDER)
                        .append(";font-size:14px;font-weight:600;color:").append(INK).append(";text-align:right;\">")
                        .append(money(item.lineTotal())).append("</td>")
                        .append("</tr>");
            }
        }
        return ""
                + "<h2 style=\"margin:0 0 8px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:" + MUTED + ";\">Items</h2>"
                + "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"border-collapse:collapse;margin:0 0 8px;\">"
                + "<tr>"
                + "<th align=\"left\" style=\"padding:0 0 8px;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:" + MUTED + ";font-weight:600;\">Product</th>"
                + "<th align=\"center\" style=\"padding:0 8px 8px;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:" + MUTED + ";font-weight:600;\">Qty</th>"
                + "<th align=\"right\" style=\"padding:0 0 8px;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:" + MUTED + ";font-weight:600;\">Price</th>"
                + "<th align=\"right\" style=\"padding:0 0 8px 12px;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:" + MUTED + ";font-weight:600;\">Total</th>"
                + "</tr>" + rows + "</table>";
    }

    private String totalRow(PaymentEmailData data) {
        return ""
                + "<div style=\"display:flex;justify-content:space-between;align-items:center;"
                + "padding:14px 18px;border-radius:10px;background:#ecfdf5;border:1px solid #bbf7d0;margin:0 0 24px;\">"
                + "<span style=\"font-size:14px;font-weight:600;color:#065f46;\">Total paid</span>"
                + "<span style=\"font-size:18px;font-weight:700;color:#065f46;\">" + money(data.totalAmount()) + "</span></div>";
    }

    private String customerBlock(PaymentEmailData data) {
        String address = data.shippingAddress() == null || data.shippingAddress().isBlank()
                ? null : data.shippingAddress().trim();
        StringBuilder html = new StringBuilder();
        html.append("<div style=\"border:1px solid ").append(BORDER).append(";border-radius:10px;padding:18px 20px;margin:0 0 8px;\">")
                .append("<h2 style=\"margin:0 0 12px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:").append(MUTED).append(";\">Customer</h2>")
                .append("<p style=\"margin:0 0 4px;font-size:14px;color:").append(INK).append(";\">")
                .append(escape(displayName(data.customerName()))).append("</p>")
                .append("<p style=\"margin:0;font-size:14px;color:").append(MUTED).append(";\">")
                .append(escape(data.email() == null ? "" : data.email())).append("</p>");
        if (address != null) {
            html.append("<h2 style=\"margin:18px 0 8px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:").append(MUTED).append(";\">Shipping address</h2>")
                    .append("<p style=\"margin:0;font-size:14px;line-height:1.7;color:").append(INK).append(";\">")
                    .append(escape(address).replace("\n", "<br>")).append("</p>");
        }
        html.append("</div>");
        return html.toString();
    }

    private String addressBlock(String shippingAddress) {
        if (shippingAddress == null || shippingAddress.isBlank()) {
            return "";
        }
        return "<div style=\"border:1px solid " + BORDER + ";border-radius:10px;padding:18px 20px;margin:0 0 8px;\">"
                + "<h2 style=\"margin:0 0 8px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:" + MUTED + ";\">Shipping address</h2>"
                + "<p style=\"margin:0;font-size:14px;line-height:1.7;color:" + INK + ";\">"
                + escape(shippingAddress.trim()).replace("\n", "<br>") + "</p></div>";
    }

    private String row(String label, String value, boolean strong) {
        return "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"border-collapse:collapse;\">"
                + "<tr><td style=\"padding:3px 0;font-size:13px;color:" + MUTED + ";\">" + escape(label) + "</td>"
                + "<td align=\"right\" style=\"padding:3px 0;font-size:13px;color:" + INK + ";"
                + (strong ? "font-weight:700;" : "") + "\">" + escape(value) + "</td></tr></table>";
    }

    private String button(String label, String href) {
        return "<div class=\"email-btn email-stack\" style=\"text-align:center;margin:8px 0 0;\">"
                + "<a href=\"" + escape(href) + "\" style=\"display:inline-block;padding:12px 26px;border-radius:8px;"
                + "background:" + TEAL + ";color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;\">"
                + escape(label) + "</a></div>";
    }

    /** Shared responsive shell: header wordmark, white card, muted footer. */
    private String layout(String documentTitle, String preheader, String content) {
        String mobileCss = ""
                + "<style>"
                + "/* Mobile: stack everything full-width, no fixed widths, wrap text */"
                + "@media (max-width: 600px) {"
                + "  .email-wrap { width: 100% !important; }"
                + "  .email-wrap table[width=\"600\"], .email-wrap table[style*=\"600px\"] { width: 100% !important; }"
                + "  .email-card { border-radius: 0 !important; }"
                + "  .email-card > tr > td { padding: 20px 16px !important; }"
                + "  .email-header { background: #0f766e !important; border-radius: 0 !important; }"
                + "  .email-header > td { padding: 20px 16px !important; }"
                + "  .email-body { padding: 20px 16px 24px !important; }"
                + "  .email-footer { padding: 16px 16px 20px !important; }"
                + "  .email-btn a { display: block !important; width: 100% !important; text-align: center !important; }"
                + "  .email-nowrap { white-space: normal !important; }"
                + "  .email-stack { display: block !important; width: 100% !important; }"
                + "  .email-hide { display: none !important; }"
                + "}"
                + "</style>";
        return "<!DOCTYPE html>"
                + "<html lang=\"en\" xmlns=\"http://www.w3.org/1999/xhtml\"><head>"
                + "<meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
                + "<meta name=\"x-apple-disable-message-reformatting\">"
                + "<title>" + escape(documentTitle) + "</title>"
                + mobileCss
                + "</head>"
                + "<body style=\"margin:0;padding:0;background:#eef2f5;\">"
                + "<div style=\"display:none;max-height:0;overflow:hidden;opacity:0;\">" + escape(preheader) + "</div>"
                + "<table role=\"presentation\" class=\"email-wrap\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"background:#eef2f5;padding:28px 12px;\">"
                + "<tr><td align=\"center\">"
                + "<table role=\"presentation\" class=\"email-card\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" "
                + "style=\"max-width:600px;width:100%;background:#ffffff;border-radius:14px;overflow:hidden;"
                + "box-shadow:0 6px 24px rgba(15,23,42,.08);\">"
                + "<tr><td class=\"email-header\" style=\"background:" + TEAL + ";padding:22px 28px;text-align:center;\">"
                + "<span style=\"font-size:24px;letter-spacing:.22em;font-weight:700;color:#ffffff;\">" + BRAND + "</span>"
                + "</td></tr>"
                + "<tr><td class=\"email-body\" style=\"padding:30px 28px 34px;\">" + content + "</td></tr>"
                + "<tr><td class=\"email-footer\" style=\"padding:18px 28px 24px;text-align:center;border-top:1px solid " + BORDER + ";\">"
                + "<p style=\"margin:0 0 4px;font-size:12px;color:" + MUTED + ";\">Eyvora \u2014 eyewear that fits your style.</p>"
                + "<p style=\"margin:0;font-size:11px;color:#9ca3af;\">This is an automated email. Please do not reply.</p>"
                + "</td></tr></table></td></tr></table></body></html>";
    }

    private String money(BigDecimal value) {
        NumberFormat format = NumberFormat.getCurrencyInstance(new Locale("en", "IN"));
        format.setCurrency(Currency.getInstance("INR"));
        return format.format(value == null ? BigDecimal.ZERO : value);
    }

    private String displayName(String name) {
        return (name == null || name.isBlank()) ? "there" : name.trim();
    }

    private String escape(String value) {
        if (value == null) return "";
        StringBuilder out = new StringBuilder(value.length() + 16);
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            switch (c) {
                case '&' -> out.append("&amp;");
                case '<' -> out.append("&lt;");
                case '>' -> out.append("&gt;");
                case '"' -> out.append("&quot;");
                case '\'' -> out.append("&#39;");
                default -> out.append(c);
            }
        }
        return out.toString();
    }
}
