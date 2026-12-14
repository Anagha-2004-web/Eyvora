package com.eyvora.eyvi.service;

import java.util.Set;

/**
 * The closed set of intents Eyvi understands. An LLM reply may only name one of
 * these, so a hallucinated intent can never reach a handler.
 */
public final class Intents {

    private Intents() {
    }

    public static final String GREETING = "GREETING";
    public static final String SMALL_TALK = "SMALL_TALK";
    public static final String UNKNOWN = "UNKNOWN";
    public static final String PRODUCT_SEARCH = "PRODUCT_SEARCH";
    public static final String EXPLORE_PRODUCTS = "EXPLORE_PRODUCTS";
    public static final String FIND_FACE_SHAPE = "FIND_FACE_SHAPE";
    public static final String TRY_ON = "TRY_ON";
    public static final String CART_VIEW = "CART_VIEW";
    public static final String CART_ADD = "CART_ADD";
    public static final String CART_REMOVE = "CART_REMOVE";
    public static final String CART_UPDATE = "CART_UPDATE";
    public static final String ORDER_LIST = "ORDER_LIST";
    public static final String ORDER_DETAIL = "ORDER_DETAIL";
    public static final String ORDER_TRACK = "ORDER_TRACK";
    public static final String ORDER_CANCEL = "ORDER_CANCEL";
    public static final String PAYMENT_STATUS = "PAYMENT_STATUS";
    public static final String PRESCRIPTION_HELP = "PRESCRIPTION_HELP";
    public static final String SIZE_HELP = "SIZE_HELP";
    public static final String CONTACT_SUPPORT = "CONTACT_SUPPORT";

    public static final Set<String> ALL = Set.of(
            GREETING, SMALL_TALK, UNKNOWN, PRODUCT_SEARCH, EXPLORE_PRODUCTS, FIND_FACE_SHAPE, TRY_ON,
            CART_VIEW, CART_ADD, CART_REMOVE, CART_UPDATE,
            ORDER_LIST, ORDER_DETAIL, ORDER_TRACK, ORDER_CANCEL, PAYMENT_STATUS,
            PRESCRIPTION_HELP, SIZE_HELP, CONTACT_SUPPORT);

    /** Intents that expose personal data and therefore require a valid JWT. */
    public static final Set<String> PERSONAL = Set.of(
            CART_VIEW, CART_ADD, CART_REMOVE, CART_UPDATE,
            ORDER_LIST, ORDER_DETAIL, ORDER_TRACK, ORDER_CANCEL, PAYMENT_STATUS);

    public static boolean requiresAuth(String intent) {
        return PERSONAL.contains(intent);
    }
}
