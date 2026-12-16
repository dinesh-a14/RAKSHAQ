
package com.rakshaq.web.controller;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/reports-analytics")
public class ReportsAnalyticsController {

    @Value("${rakshaq.database.url}")
    private String databaseUrl;

    private Connection getReadOnlyConnection() throws Exception {
        Connection connection = DriverManager.getConnection(databaseUrl);

        try (Statement statement = connection.createStatement()) {
            statement.execute("PRAGMA query_only = ON");
        }

        return connection;
    }

    private List<Map<String, Object>> queryRows(
            String sql, List<Object> parameters) throws Exception {

        List<Map<String, Object>> rows = new ArrayList<>();

        try (Connection connection = getReadOnlyConnection();
             PreparedStatement ps = connection.prepareStatement(sql)) {

            for (int i = 0; i < parameters.size(); i++) {
                ps.setObject(i + 1, parameters.get(i));
            }

            try (ResultSet rs = ps.executeQuery()) {
                int columnCount = rs.getMetaData().getColumnCount();

                while (rs.next()) {
                    Map<String, Object> row = new LinkedHashMap<>();

                    for (int i = 1; i <= columnCount; i++) {
                        row.put(
                            rs.getMetaData().getColumnLabel(i),
                            rs.getObject(i)
                        );
                    }

                    rows.add(row);
                }
            }
        }

        return rows;
    }

    private int queryCount(String sql) throws Exception {
        List<Map<String, Object>> rows = queryRows(sql, List.of());

        if (rows.isEmpty()) {
            return 0;
        }

        Object value = rows.get(0).values().iterator().next();
        return value == null ? 0 : ((Number) value).intValue();
    }

    private List<Object> dateParameters(String startDate, String endDate) {
        List<Object> parameters = new ArrayList<>();

        if (startDate != null && !startDate.isBlank()) {
            parameters.add(startDate.trim());
        }

        if (endDate != null && !endDate.isBlank()) {
            parameters.add(endDate.trim());
        }

        return parameters;
    }

    private String dateCondition(
            String column, String startDate, String endDate) {

        StringBuilder condition = new StringBuilder();

        if (startDate != null && !startDate.isBlank()) {
            condition.append(" AND date(")
                .append(column)
                .append(") >= date(?) ");
        }

        if (endDate != null && !endDate.isBlank()) {
            condition.append(" AND date(")
                .append(column)
                .append(") <= date(?) ");
        }

        return condition.toString();
    }

    private Map<String, Object> errorResponse(Exception exception) {
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("success", false);
        response.put("databaseConnected", false);
        response.put("error", exception.getMessage());
        return response;
    }

    // =========================================
    // 1. ANALYTICS OVERVIEW
    // =========================================

    @GetMapping("/overview")
    public ResponseEntity<Map<String, Object>> getOverview(
            @RequestParam(defaultValue = "") String startDate,
            @RequestParam(defaultValue = "") String endDate) {

        Map<String, Object> response = new LinkedHashMap<>();

        try {
            String activityFilter =
                dateCondition("timestamp", startDate, endDate);

            String alertFilter =
                dateCondition("timestamp", startDate, endDate);

            String investigationFilter =
                dateCondition("alert_timestamp", startDate, endDate);

            List<Object> activityParams =
                dateParameters(startDate, endDate);

            List<Object> alertParams =
                dateParameters(startDate, endDate);

            List<Object> investigationParams =
                dateParameters(startDate, endDate);

            response.put("totalActivities",
                queryRows(
                    "SELECT COUNT(*) AS total FROM activities WHERE 1=1 "
                        + activityFilter,
                    activityParams
                ).get(0).get("total"));

            response.put("totalAlerts",
                queryRows(
                    "SELECT COUNT(*) AS total FROM alerts WHERE 1=1 "
                        + alertFilter,
                    alertParams
                ).get(0).get("total"));

            response.put("totalUsers",
                queryCount("SELECT COUNT(*) FROM users"));

            response.put("totalInvestigations",
                queryRows(
                    "SELECT COUNT(*) AS total FROM investigations "
                        + "WHERE 1=1 " + investigationFilter,
                    investigationParams
                ).get(0).get("total"));

            response.put("openInvestigations",
                queryRows(
                    "SELECT COUNT(*) AS total FROM investigations "
                        + "WHERE UPPER(status) = 'OPEN' "
                        + investigationFilter,
                    investigationParams
                ).get(0).get("total"));

            response.put("totalRiskPoints",
                queryRows(
                    "SELECT COALESCE(SUM(risk_points), 0) AS total "
                        + "FROM alerts WHERE 1=1 " + alertFilter,
                    alertParams
                ).get(0).get("total"));

            response.put("databaseConnected", true);
            response.put("success", true);

            return ResponseEntity.ok(response);

        } catch (Exception exception) {
            return ResponseEntity
                .status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(errorResponse(exception));
        }
    }

    // =========================================
    // 2. ALERT SEVERITY DISTRIBUTION
    // =========================================

    @GetMapping("/alert-severity")
    public ResponseEntity<Map<String, Object>> getAlertSeverity(
            @RequestParam(defaultValue = "") String startDate,
            @RequestParam(defaultValue = "") String endDate) {

        Map<String, Object> response = new LinkedHashMap<>();

        try {
            String sql = """
                SELECT
                    severity AS label,
                    COUNT(*) AS total
                FROM alerts
                WHERE 1 = 1
                """ + dateCondition("timestamp", startDate, endDate) + """
                GROUP BY severity
                ORDER BY total DESC
                """;

            response.put("items",
                queryRows(sql, dateParameters(startDate, endDate)));

            response.put("success", true);
            response.put("databaseConnected", true);

            return ResponseEntity.ok(response);

        } catch (Exception exception) {
            return ResponseEntity
                .status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(errorResponse(exception));
        }
    }

    // =========================================
    // 3. ACTIVITY TYPE DISTRIBUTION
    // =========================================

    @GetMapping("/activity-types")
    public ResponseEntity<Map<String, Object>> getActivityTypes(
            @RequestParam(defaultValue = "") String startDate,
            @RequestParam(defaultValue = "") String endDate) {

        Map<String, Object> response = new LinkedHashMap<>();

        try {
            String sql = """
                SELECT
                    activity_type AS label,
                    COUNT(*) AS total
                FROM activities
                WHERE 1 = 1
                """ + dateCondition("timestamp", startDate, endDate) + """
                GROUP BY activity_type
                ORDER BY total DESC
                """;

            response.put("items",
                queryRows(sql, dateParameters(startDate, endDate)));

            response.put("success", true);
            response.put("databaseConnected", true);

            return ResponseEntity.ok(response);

        } catch (Exception exception) {
            return ResponseEntity
                .status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(errorResponse(exception));
        }
    }

    // =========================================
    // 4. INVESTIGATION STATUS
    // =========================================

    @GetMapping("/investigation-status")
    public ResponseEntity<Map<String, Object>> getInvestigationStatus(
            @RequestParam(defaultValue = "") String startDate,
            @RequestParam(defaultValue = "") String endDate) {

        Map<String, Object> response = new LinkedHashMap<>();

        try {
            String sql = """
                SELECT
                    status AS label,
                    COUNT(*) AS total
                FROM investigations
                WHERE 1 = 1
                """ + dateCondition(
                    "alert_timestamp", startDate, endDate) + """
                GROUP BY status
                ORDER BY total DESC
                """;

            response.put("items",
                queryRows(sql, dateParameters(startDate, endDate)));

            response.put("success", true);
            response.put("databaseConnected", true);

            return ResponseEntity.ok(response);

        } catch (Exception exception) {
            return ResponseEntity
                .status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(errorResponse(exception));
        }
    }

    // =========================================
    // 5. TOP 10 USERS BY RISK POINTS
    // =========================================

    @GetMapping("/top-risk-users")
    public ResponseEntity<Map<String, Object>> getTopRiskUsers(
            @RequestParam(defaultValue = "") String startDate,
            @RequestParam(defaultValue = "") String endDate) {

        Map<String, Object> response = new LinkedHashMap<>();

        try {
            String sql = """
                SELECT
                    username,
                    COUNT(*) AS alert_count,
                    COALESCE(SUM(risk_points), 0) AS total_risk_points
                FROM alerts
                WHERE 1 = 1
                """ + dateCondition("timestamp", startDate, endDate) + """
                GROUP BY username
                ORDER BY total_risk_points DESC, alert_count DESC
                LIMIT 10
                """;

            response.put("users",
                queryRows(sql, dateParameters(startDate, endDate)));

            response.put("success", true);
            response.put("databaseConnected", true);

            return ResponseEntity.ok(response);

        } catch (Exception exception) {
            return ResponseEntity
                .status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(errorResponse(exception));
        }
    }

    // =========================================
    // 6. IP ADDRESS STATUS
    // =========================================

    @GetMapping("/ip-status")
    public ResponseEntity<Map<String, Object>> getIpStatus() {

        Map<String, Object> response = new LinkedHashMap<>();

        try {
            String sql = """
                SELECT
                    status AS label,
                    COUNT(*) AS total
                FROM ip_addresses
                GROUP BY status
                ORDER BY total DESC
                """;

            response.put("items", queryRows(sql, List.of()));
            response.put("success", true);
            response.put("databaseConnected", true);

            return ResponseEntity.ok(response);

        } catch (Exception exception) {
            return ResponseEntity
                .status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(errorResponse(exception));
        }
    }

    // =========================================
    // 7. CSV REPORT EXPORT
    // =========================================

    @GetMapping("/export")
    public ResponseEntity<String> exportReport(
            @RequestParam(defaultValue = "") String startDate,
            @RequestParam(defaultValue = "") String endDate) {

        try {
            String sql = """
                SELECT
                    id,
                    username,
                    alert_type,
                    severity,
                    description,
                    risk_points,
                    timestamp
                FROM alerts
                WHERE 1 = 1
                """ + dateCondition("timestamp", startDate, endDate) + """
                ORDER BY timestamp DESC, id DESC
                """;

            List<Map<String, Object>> rows =
                queryRows(sql, dateParameters(startDate, endDate));

            StringBuilder csv = new StringBuilder();

            csv.append(
                "ID,Username,Alert Type,Severity,Description,Risk Points,Timestamp\n"
            );

            for (Map<String, Object> row : rows) {
                csv.append(csvValue(row.get("id"))).append(",");
                csv.append(csvValue(row.get("username"))).append(",");
                csv.append(csvValue(row.get("alert_type"))).append(",");
                csv.append(csvValue(row.get("severity"))).append(",");
                csv.append(csvValue(row.get("description"))).append(",");
                csv.append(csvValue(row.get("risk_points"))).append(",");
                csv.append(csvValue(row.get("timestamp"))).append("\n");
            }

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(
                MediaType.parseMediaType("text/csv; charset=UTF-8"));
            headers.set(
                HttpHeaders.CONTENT_DISPOSITION,
                "attachment; filename=rakshaq-alert-report.csv");

            return new ResponseEntity<>(
                "\uFEFF" + csv,
                headers,
                HttpStatus.OK
            );

        } catch (Exception exception) {
            return ResponseEntity
                .status(HttpStatus.INTERNAL_SERVER_ERROR)
                .contentType(MediaType.TEXT_PLAIN)
                .body("Report export failed: " + exception.getMessage());
        }
    }

    private String csvValue(Object value) {
        if (value == null) {
            return "\"\"";
        }

        String text = String.valueOf(value);
        return "\"" + text.replace("\"", "\"\"") + "\"";
    }
}
