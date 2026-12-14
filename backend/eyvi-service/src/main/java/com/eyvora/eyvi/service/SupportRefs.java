package com.eyvora.eyvi.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.HexFormat;
import java.util.Locale;

/** Small helpers shared by the support and lead services. */
final class SupportRefs {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final char[] ALPHABET =
            "ABCDEFGHJKLMNPQRSTUVWXYZ23456789".toCharArray();

    private SupportRefs() {
    }

    static String contact() {
        return generate("EYV-C-");
    }

    static String lead() {
        return generate("EYV-L-");
    }

    private static String generate(String prefix) {
        StringBuilder builder = new StringBuilder(prefix);
        for (int i = 0; i < 10; i++) {
            builder.append(ALPHABET[RANDOM.nextInt(ALPHABET.length)]);
        }
        return builder.toString();
    }

    /** SHA-256 of the normalised input, used only as an opaque dedupe key. */
    static String sha256(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(
                    digest.digest(input.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 is unavailable", e);
        }
    }

    /** Time-bucketed dedupe key: repeats inside one bucket collide by design. */
    static String bucketKey(long windowMillis, String... parts) {
        long bucket = System.currentTimeMillis() / Math.max(1, windowMillis);
        return sha256(bucket + "|" + String.join("|", parts));
    }

    static String lower(String value) {
        return value == null ? "" : value.trim().toLowerCase(Locale.ROOT);
    }

    static String collapse(String value) {
        return value == null ? "" : value.trim().replaceAll("\\s+", " ");
    }
}
