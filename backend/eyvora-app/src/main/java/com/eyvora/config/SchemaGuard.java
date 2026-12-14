package com.eyvora.config;

import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.sql.ResultSet;
import java.util.ArrayList;
import java.util.List;
import javax.sql.DataSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

@Component
@Order(1)
public class SchemaGuard implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(SchemaGuard.class);

    private final DataSource dataSource;

    @Value("${app.schema.validate-on-startup:true}")
    private boolean enabled;

    public SchemaGuard(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!enabled) {
            log.warn("Schema validation is disabled (app.schema.validate-on-startup=false).");
            return;
        }
        try (Connection connection = dataSource.getConnection()) {
            DatabaseMetaData meta = connection.getMetaData();
            String catalog = connection.getCatalog();
            List<String> missing = new ArrayList<>();

            requireTable(meta, catalog, "users", missing);
            requireTable(meta, catalog, "categories", missing);
            requireTable(meta, catalog, "products", missing);
            requireTable(meta, catalog, "cart", missing);
            requireTable(meta, catalog, "orders", missing);
            requireTable(meta, catalog, "order_items", missing);

            // Required additive migrations for this backend version
            requireTable(meta, catalog, "product_specs", missing, "V1__product_specs.sql");
            requireTable(meta, catalog, "payment_transactions", missing, "V3__payment_transactions.sql");
            requireTable(meta, catalog, "product_images", missing, "V8__product_images.sql");
            requireTable(meta, catalog, "user_prescriptions", missing, "V9__prescriptions.sql");
            requireTable(meta, catalog, "email_notifications", missing, "V10__email_notifications.sql");

            requireColumn(meta, catalog, "products", "is_featured", missing, "V2__product_merchandising.sql");
            requireColumn(meta, catalog, "products", "compare_at_price", missing, "V2__product_merchandising.sql");
            requireColumn(meta, catalog, "orders", "payment_status", missing, "V4__orders_extensions.sql");
            requireColumn(meta, catalog, "orders", "prescription_snapshot", missing, "V9__prescriptions.sql");

            // Marketplace migrations (see docs/MULTI-VENDOR.md)
            requireTable(meta, catalog, "dealers", missing, "V12__dealers_and_roles.sql");
            requireTable(meta, catalog, "brands", missing, "V13__brands.sql");
            requireColumn(meta, catalog, "products", "dealer_id", missing, "V14__products_marketplace.sql");
            requireColumn(meta, catalog, "products", "brand_id", missing, "V14__products_marketplace.sql");
            requireColumn(meta, catalog, "products", "tryon_asset_url", missing, "V14__products_marketplace.sql");
            requireColumn(meta, catalog, "products", "row_version", missing, "V14__products_marketplace.sql");
            requireColumn(meta, catalog, "orders", "subtotal_amount", missing, "V15__sub_orders.sql");
            requireTable(meta, catalog, "sub_orders", missing, "V15__sub_orders.sql");
            requireColumn(meta, catalog, "order_items", "sub_order_id", missing, "V16__order_items_sub_order.sql");
            requireTable(meta, catalog, "shipment_events", missing, "V17__shipment_events.sql");
            requireColumn(meta, catalog, "email_notifications", "subject", missing, "V18__email_outbox.sql");
            requireColumn(meta, catalog, "email_notifications", "body_html", missing, "V18__email_outbox.sql");

            // Contact Us and lead capture (Eyvi Stage 4/5)
            requireTable(meta, catalog, "support_contacts", missing, "V19__support_contacts.sql");
            requireTable(meta, catalog, "leads", missing, "V20__leads.sql");

            if (!missing.isEmpty()) {
                String message = "Database schema is missing required objects. Apply additive migrations before starting the app: "
                        + String.join("; ", missing)
                        + ". See db/migrations/draft and db/migrations/README.md. No destructive SQL will be run automatically.";
                throw new IllegalStateException(message);
            }
            log.info("Database schema validation passed.");
        } catch (IllegalStateException e) {
            throw e;
        } catch (Exception e) {
            // If DB is unreachable, fail fast with clear message but do not hide root cause.
            throw new IllegalStateException("Unable to validate database schema. Check DB_URL/DB_USERNAME/DB_PASSWORD and ensure MySQL is reachable and migrations are applied.", e);
        }
    }

    private void requireTable(DatabaseMetaData meta, String catalog, String table, List<String> missing) {
        requireTable(meta, catalog, table, missing, null);
    }

    private void requireTable(DatabaseMetaData meta, String catalog, String table, List<String> missing, String migration) {
        try (ResultSet rs = meta.getTables(catalog, null, table, new String[]{"TABLE"})) {
            if (!rs.next()) {
                missing.add("table " + table + (migration == null ? "" : " (" + migration + ")"));
            }
        } catch (Exception e) {
            missing.add("table " + table + " (unable to verify)");
        }
    }

    private void requireColumn(DatabaseMetaData meta, String catalog, String table, String column, List<String> missing, String migration) {
        try (ResultSet rs = meta.getColumns(catalog, null, table, column)) {
            if (!rs.next()) {
                missing.add("column " + table + "." + column + (migration == null ? "" : " (" + migration + ")"));
            }
        } catch (Exception e) {
            missing.add("column " + table + "." + column + " (unable to verify)");
        }
    }
}
