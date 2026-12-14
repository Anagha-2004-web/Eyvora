package com.eyvora.eyvi.service;

import java.math.BigDecimal;
import java.util.Map;

/** Safe extraction helpers for the loosely typed {@code entities} map. */
public final class EntityValues {

    private EntityValues() {
    }

    public static String string(Map<String, Object> entities, String key) {
        Object value = entities == null ? null : entities.get(key);
        if (value == null) {
            return null;
        }
        String text = String.valueOf(value).trim();
        return text.isEmpty() ? null : text;
    }

    public static Integer integer(Map<String, Object> entities, String key) {
        Object value = entities == null ? null : entities.get(key);
        if (value == null) {
            return null;
        }
        if (value instanceof Number number) {
            return number.intValue();
        }
        try {
            return Integer.valueOf(String.valueOf(value).replace(",", "").trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    public static BigDecimal decimal(Map<String, Object> entities, String key) {
        Object value = entities == null ? null : entities.get(key);
        if (value == null) {
            return null;
        }
        try {
            return new BigDecimal(String.valueOf(value).replace(",", "").replace("₹", "").trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    public static boolean bool(Map<String, Object> entities, String key) {
        Object value = entities == null ? null : entities.get(key);
        if (value == null) {
            return false;
        }
        if (value instanceof Boolean b) {
            return b;
        }
        return "true".equalsIgnoreCase(String.valueOf(value).trim());
    }
}
