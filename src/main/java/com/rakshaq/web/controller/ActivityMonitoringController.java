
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
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/activity-monitoring")
public class ActivityMonitoringController {

    @Value("${rakshaq.database.url}")
    private String databaseUrl;

    private static final String SUSPICIOUS_CONDITION =
        "activity_type IN ('LOGIN_FAILURE', 'RESTRICTED_ACCESS')";

    // =========================================
    // 1. ACTIVITY STATISTICS
    // =========================================

    @GetMapping("/stats")
    public ResponseEntity<Map<String, Object>> getStats() {

        Map<String, Object> response = new LinkedHashMap<>();

        String sql = """
            SELECT
                COUNT(*) AS total_activities,

                SUM(CASE
                    WHEN activity_type = 'LOGIN_SUCCESS'
                    THEN 1 ELSE 0
                END) AS successful_logins,

                SUM(CASE
                    WHEN activity_type = 'LOGIN_FAILURE'
                    THEN 1 ELSE 0
                END) AS failed_logins,

                SUM(CASE
                    WHEN activity_type IN (
                        'LOGIN_FAILURE',
                        'RESTRICTED_ACCESS'
                    )
                    THEN 1 ELSE 0
                END) AS suspicious_activities

            FROM activities
            """;

        try (Connection connection =
                 DriverManager.getConnection(databaseUrl);
             Statement statement = connection.createStatement()) {

            statement.execute("PRAGMA query_only = ON");

            try (PreparedStatement ps =
                     connection.prepareStatement(sql);
                 ResultSet rs = ps.executeQuery()) {

                if (rs.next()) {

                    response.put("totalActivities",
                        rs.getInt("total_activities"));

                    response.put("successfulLogins",
                        rs.getInt("successful_logins"));

                    response.put("failedLogins",
                        rs.getInt("failed_logins"));

                    response.put("suspiciousActivities",
                        rs.getInt("suspicious_activities"));
                }
            }

            response.put("databaseConnected", true);

            return ResponseEntity.ok(response);

        } catch (Exception exception) {

            response.put("databaseConnected", false);
            response.put("error", exception.getMessage());

            return ResponseEntity
                .status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(response);
        }
    }


    // =========================================
    // 2. ACTIVITY TRENDS - LAST 7 DAYS
    // =========================================

    @GetMapping("/trends")
    public ResponseEntity<Map<String, Object>> getTrends() {

        Map<String, Object> response = new LinkedHashMap<>();

        List<String> labels = new ArrayList<>();
        List<Integer> totalActivities = new ArrayList<>();
        List<Integer> suspiciousActivities = new ArrayList<>();

        String sql = """
            WITH RECURSIVE dates(day) AS (

                SELECT date('now', 'localtime', '-6 days')

                UNION ALL

                SELECT date(day, '+1 day')
                FROM dates
                WHERE day < date('now', 'localtime')

            ),

            daily_activity AS (

                SELECT
                    date(timestamp) AS activity_date,

                    COUNT(*) AS total_count,

                    SUM(
                        CASE
                            WHEN activity_type IN (
                                'LOGIN_FAILURE',
                                'RESTRICTED_ACCESS'
                            )
                            THEN 1 ELSE 0
                        END
                    ) AS suspicious_count

                FROM activities

                WHERE date(timestamp) BETWEEN
                    date('now', 'localtime', '-6 days')
                    AND date('now', 'localtime')

                GROUP BY date(timestamp)

            )

            SELECT
                dates.day,
                COALESCE(daily_activity.total_count, 0)
                    AS total_count,
                COALESCE(daily_activity.suspicious_count, 0)
                    AS suspicious_count

            FROM dates

            LEFT JOIN daily_activity
                ON dates.day = daily_activity.activity_date

            ORDER BY dates.day
            """;

        try (Connection connection =
                 DriverManager.getConnection(databaseUrl);
             Statement statement = connection.createStatement()) {

            statement.execute("PRAGMA query_only = ON");

            try (PreparedStatement ps =
                     connection.prepareStatement(sql);
                 ResultSet rs = ps.executeQuery()) {

                while (rs.next()) {

                    labels.add(rs.getString("day"));

                    totalActivities.add(
                        rs.getInt("total_count"));

                    suspiciousActivities.add(
                        rs.getInt("suspicious_count"));
                }
            }

            response.put("labels", labels);
            response.put("totalActivities", totalActivities);
            response.put("suspiciousActivities",
                suspiciousActivities);

            response.put("databaseConnected", true);

            return ResponseEntity.ok(response);

        } catch (Exception exception) {

            response.put("databaseConnected", false);
            response.put("error", exception.getMessage());

            return ResponseEntity
                .status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(response);
        }
    }


    // =========================================
    // 3. ACTIVITY TYPE DISTRIBUTION
    // =========================================

    @GetMapping("/types")
    public ResponseEntity<Map<String, Object>> getActivityTypes() {

        Map<String, Object> response = new LinkedHashMap<>();

        List<Map<String, Object>> types = new ArrayList<>();

        String sql = """
            SELECT
                activity_type,
                COUNT(*) AS total
            FROM activities
            GROUP BY activity_type
            ORDER BY total DESC
            """;

        try (Connection connection =
                 DriverManager.getConnection(databaseUrl);
             Statement statement = connection.createStatement()) {

            statement.execute("PRAGMA query_only = ON");

            try (PreparedStatement ps =
                     connection.prepareStatement(sql);
                 ResultSet rs = ps.executeQuery()) {

                while (rs.next()) {

                    Map<String, Object> item =
                        new LinkedHashMap<>();

                    item.put("activityType",
                        rs.getString("activity_type"));

                    item.put("total",
                        rs.getInt("total"));

                    types.add(item);
                }
            }

            response.put("types", types);
            response.put("databaseConnected", true);

            return ResponseEntity.ok(response);

        } catch (Exception exception) {

            response.put("databaseConnected", false);
            response.put("error", exception.getMessage());

            return ResponseEntity
                .status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(response);
        }
    }


    // =========================================
    // 4. SEARCH AND FILTER ACTIVITY RECORDS
    // =========================================

    @GetMapping("/records")
    public ResponseEntity<Map<String, Object>> getActivities(

            @RequestParam(defaultValue = "") String search,

            @RequestParam(defaultValue = "") String activityType,

            @RequestParam(defaultValue = "") String security,

            @RequestParam(defaultValue = "") String startDate,

            @RequestParam(defaultValue = "") String endDate) {

        Map<String, Object> response = new LinkedHashMap<>();

        List<Map<String, Object>> activities = new ArrayList<>();

        StringBuilder sql = new StringBuilder("""
            SELECT
                id,
                username,
                activity_type,
                description,
                ip_address,
                timestamp,

                CASE
                    WHEN activity_type IN (
                        'LOGIN_FAILURE',
                        'RESTRICTED_ACCESS'
                    )
                    THEN 'SUSPICIOUS'
                    ELSE 'NORMAL'
                END AS classification

            FROM activities
            WHERE 1 = 1
            """);

        List<Object> parameters = new ArrayList<>();

        if (!search.isBlank()) {

            sql.append("""
                AND (
                    CAST(id AS TEXT) LIKE ?
                    OR username LIKE ?
                    OR ip_address LIKE ?
                    OR description LIKE ?
                )
                """);

            String value = "%" + search.trim() + "%";

            parameters.add(value);
            parameters.add(value);
            parameters.add(value);
            parameters.add(value);
        }

        if (!activityType.isBlank()) {

            sql.append(" AND activity_type = ? ");
            parameters.add(activityType.trim());
        }

        if ("SUSPICIOUS".equalsIgnoreCase(security)) {

            sql.append(" AND " + SUSPICIOUS_CONDITION);

        } else if ("NORMAL".equalsIgnoreCase(security)) {

            sql.append(" AND NOT (" + SUSPICIOUS_CONDITION + ")");
        }

        if (!startDate.isBlank()) {

            sql.append(" AND date(timestamp) >= date(?) ");
            parameters.add(startDate.trim());
        }

        if (!endDate.isBlank()) {

            sql.append(" AND date(timestamp) <= date(?) ");
            parameters.add(endDate.trim());
        }

        sql.append(" ORDER BY timestamp DESC, id DESC ");

        try (Connection connection =
                 DriverManager.getConnection(databaseUrl)) {

            try (Statement statement = connection.createStatement()) {
                statement.execute("PRAGMA query_only = ON");
            }

            try (PreparedStatement ps =
                     connection.prepareStatement(sql.toString())) {

                for (int i = 0; i < parameters.size(); i++) {
                    ps.setObject(i + 1, parameters.get(i));
                }

                try (ResultSet rs = ps.executeQuery()) {

                    while (rs.next()) {

                        Map<String, Object> activity =
                            new LinkedHashMap<>();

                        activity.put("id",
                            rs.getInt("id"));

                        activity.put("username",
                            rs.getString("username"));

                        activity.put("activityType",
                            rs.getString("activity_type"));

                        activity.put("description",
                            rs.getString("description"));

                        activity.put("ipAddress",
                            rs.getString("ip_address"));

                        activity.put("timestamp",
                            rs.getString("timestamp"));

                        activity.put("classification",
                            rs.getString("classification"));

                        activities.add(activity);
                    }
                }
            }

            response.put("activities", activities);
            response.put("totalRecords", activities.size());
            response.put("databaseConnected", true);

            return ResponseEntity.ok(response);

        } catch (Exception exception) {

            response.put("databaseConnected", false);
            response.put("error", exception.getMessage());

            return ResponseEntity
                .status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(response);
        }
    }


    // =========================================
    // 5. ACTIVITY DETAILS
    // =========================================

    @GetMapping("/records/{id}")
    public ResponseEntity<Map<String, Object>> getActivityDetails(
            @PathVariable int id) {

        Map<String, Object> response = new LinkedHashMap<>();

        String sql = """
            SELECT
                id,
                username,
                activity_type,
                description,
                ip_address,
                timestamp,

                CASE
                    WHEN activity_type IN (
                        'LOGIN_FAILURE',
                        'RESTRICTED_ACCESS'
                    )
                    THEN 'SUSPICIOUS'
                    ELSE 'NORMAL'
                END AS classification

            FROM activities
            WHERE id = ?
            """;

        try (Connection connection =
                 DriverManager.getConnection(databaseUrl)) {

            try (Statement statement = connection.createStatement()) {
                statement.execute("PRAGMA query_only = ON");
            }

            try (PreparedStatement ps =
                     connection.prepareStatement(sql)) {

                ps.setInt(1, id);

                try (ResultSet rs = ps.executeQuery()) {

                    if (!rs.next()) {

                        response.put("success", false);
                        response.put("message",
                            "Activity record not found.");

                        return ResponseEntity
                            .status(HttpStatus.NOT_FOUND)
                            .body(response);
                    }

                    response.put("id", rs.getInt("id"));
                    response.put("username",
                        rs.getString("username"));

                    response.put("activityType",
                        rs.getString("activity_type"));

                    response.put("description",
                        rs.getString("description"));

                    response.put("ipAddress",
                        rs.getString("ip_address"));

                    response.put("timestamp",
                        rs.getString("timestamp"));

                    response.put("classification",
                        rs.getString("classification"));

                    response.put("success", true);
                }
            }

            return ResponseEntity.ok(response);

        } catch (Exception exception) {

            response.put("success", false);
            response.put("error", exception.getMessage());

            return ResponseEntity
                .status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(response);
        }
    }
}
