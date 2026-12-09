package com.eyvora.order.util;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

/**
 * Builds a demo tracking link from a courier name and AWB number.
 *
 * <p>There is no courier API integration in this project. Known couriers get
 * their public tracking URL pattern; anything else falls back to a search so
 * the customer always has something clickable to show.</p>
 */
public final class TrackingLinks {

    private TrackingLinks() {
    }

    public static String build(String courier, String awb) {
        if (awb == null || awb.isBlank()) {
            return null;
        }
        String number = awb.trim();
        String key = courier == null ? "" : courier.trim().toLowerCase(Locale.ROOT).replace(" ", "");
        return switch (key) {
            case "delhivery" -> "https://www.delhivery.com/track/package/" + number;
            case "bluedart", "blue-dart" -> "https://www.bluedart.com/tracking?trackFor=0&trackNo=" + number;
            case "dtdc" -> "https://www.dtdc.in/tracking/tracking_results.asp?strCnno=" + number;
            case "ekart" -> "https://ekartlogistics.com/track/" + number;
            case "xpressbees" -> "https://www.xpressbees.com/shipment/tracking?awbNo=" + number;
            default -> "https://www.google.com/search?q=" + URLEncoder.encode(
                    (courier == null ? "courier" : courier.trim()) + " tracking " + number,
                    StandardCharsets.UTF_8);
        };
    }
}
