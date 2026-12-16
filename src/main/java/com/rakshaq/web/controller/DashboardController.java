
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
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    @Value("${rakshaq.database.url}")
    private String databaseUrl;


    // =====================================
    // 1. DASHBOARD STATISTICS API
    // =====================================

    @GetMapping("/stats")
    public Map<String, Object> getDashboardStats() {

        Map<String, Object> stats = new LinkedHashMap<>();

        try (Connection connection =
                 DriverManager.getConnection(databaseUrl);
             Statement statement = connection.createStatement()) {

            statement.execute("PRAGMA query_only = ON");

            stats.put("totalUsers",
                getCount(statement,
                    "SELECT COUNT(*) FROM users"));

            stats.put("totalAlerts",
                getCount(statement,
                    "SELECT COUNT(*) FROM alerts"));

            stats.put("totalActivities",
                getCount(statement,
                    "SELECT COUNT(*) FROM activities"));

            stats.put("suspiciousActivities",
                getCount(statement,
                    """
                    SELECT COUNT(*)
                    FROM activities
                    WHERE activity_type IN (
                        'LOGIN_FAILURE',
                        'RESTRICTED_ACCESS'
                    )
                    """));

            stats.put("blockedIps",
                getCount(statement,
                    """
                    SELECT COUNT(*)
                    FROM ip_addresses
                    WHERE LOWER(TRIM(status)) = 'blocked'
                    """));

            stats.put("riskPoints",
                getNumericValue(statement,
                    """
                    SELECT COALESCE(SUM(risk_points), 0)
                    FROM alerts
                    """));

            stats.put("averageRiskPoints",
                getNumericValue(statement,
                    """
                    SELECT COALESCE(AVG(risk_points), 0)
                    FROM alerts
                    """));

            // ---------------------------------
            // ALERT SEVERITY COUNTS
            // ---------------------------------

            stats.put("highAlerts",
                getCount(statement,
                    "SELECT COUNT(*) FROM alerts WHERE UPPER(TRIM(severity)) = 'HIGH'"));

            stats.put("mediumAlerts",
                getCount(statement,
                    "SELECT COUNT(*) FROM alerts WHERE UPPER(TRIM(severity)) = 'MEDIUM'"));

            stats.put("criticalAlerts",
                getCount(statement,
                    "SELECT COUNT(*) FROM alerts WHERE UPPER(TRIM(severity)) = 'CRITICAL'"));


            // ---------------------------------
            // RISK POINTS BY SEVERITY
            // ---------------------------------

            stats.put("highRiskPoints",
                getNumericValue(statement,
                    "SELECT COALESCE(SUM(risk_points), 0) FROM alerts WHERE UPPER(TRIM(severity)) = 'HIGH'"));

            stats.put("mediumRiskPoints",
                getNumericValue(statement,
                    "SELECT COALESCE(SUM(risk_points), 0) FROM alerts WHERE UPPER(TRIM(severity)) = 'MEDIUM'"));

            stats.put("criticalRiskPoints",
                getNumericValue(statement,
                    "SELECT COALESCE(SUM(risk_points), 0) FROM alerts WHERE UPPER(TRIM(severity)) = 'CRITICAL'"));

            stats.put("databaseConnected", true);

        } catch (Exception exception) {

            stats.put("databaseConnected", false);
            stats.put("error", exception.getMessage());

        }

        return stats;
    }


    // =====================================
    // 2. SECURITY ALERTS API
    // =====================================

    @GetMapping("/alerts")
    public List<Map<String, Object>> getSecurityAlerts() {

        List<Map<String, Object>> alerts = new ArrayList<>();

        String sql = """
            SELECT
                username,
                alert_type,
                severity,
                description,
                risk_points,
                timestamp
            FROM alerts
            ORDER BY timestamp DESC
            LIMIT 10
            """;

        try (Connection connection =
                 DriverManager.getConnection(databaseUrl);
             Statement statement = connection.createStatement()) {

            statement.execute("PRAGMA query_only = ON");

            try (PreparedStatement preparedStatement =
                     connection.prepareStatement(sql);
                 ResultSet rs = preparedStatement.executeQuery()) {

                while (rs.next()) {

                    Map<String, Object> alert =
                        new LinkedHashMap<>();

                    alert.put("source",
                        rs.getString("username"));

                    alert.put("alertType",
                        rs.getString("alert_type"));

                    alert.put("severity",
                        rs.getString("severity"));

                    alert.put("description",
                        rs.getString("description"));

                    alert.put("riskPoints",
                        rs.getInt("risk_points"));

                    alert.put("timestamp",
                        rs.getString("timestamp"));

                    // Alerts table has no status column.
                    alert.put("status", "Recorded");

                    alerts.add(alert);
                }
            }

        } catch (Exception exception) {

            Map<String, Object> error =
                new LinkedHashMap<>();

            error.put("error", exception.getMessage());

            alerts.add(error);
        }

        return alerts;
    }


    // =====================================
    // 3. DAILY ACTIVITY CHART API
    // =====================================

    @GetMapping("/activity-chart")
    public Map<String, Object> getActivityChart() {

        Map<String, Object> chartData =
            new LinkedHashMap<>();

        List<String> labels = new ArrayList<>();

        List<Integer> totalActivities =
            new ArrayList<>();

        List<Integer> suspiciousActivities =
            new ArrayList<>();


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
                            THEN 1
                            ELSE 0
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

                COALESCE(
                    daily_activity.total_count,
                    0
                ) AS total_count,

                COALESCE(
                    daily_activity.suspicious_count,
                    0
                ) AS suspicious_count

            FROM dates

            LEFT JOIN daily_activity
                ON dates.day = daily_activity.activity_date

            ORDER BY dates.day
            """;


        try (Connection connection =
                 DriverManager.getConnection(databaseUrl);
             Statement statement = connection.createStatement()) {

            statement.execute("PRAGMA query_only = ON");

            try (PreparedStatement preparedStatement =
                     connection.prepareStatement(sql);
                 ResultSet rs = preparedStatement.executeQuery()) {

                while (rs.next()) {

                    labels.add(
                        rs.getString("day")
                    );

                    totalActivities.add(
                        rs.getInt("total_count")
                    );

                    suspiciousActivities.add(
                        rs.getInt("suspicious_count")
                    );
                }
            }

            chartData.put("labels", labels);

            chartData.put(
                "totalActivities",
                totalActivities
            );

            chartData.put(
                "suspiciousActivities",
                suspiciousActivities
            );

            chartData.put("databaseConnected", true);

        } catch (Exception exception) {

            chartData.put("databaseConnected", false);

            chartData.put(
                "error",
                exception.getMessage()
            );
        }

        return chartData;
    }


    // =====================================
    // 4. DATABASE COUNT HELPER
    // =====================================

    private int getCount(
            Statement statement,
            String sql) throws Exception {

        try (ResultSet rs =
                 statement.executeQuery(sql)) {

            return rs.next() ? rs.getInt(1) : 0;
        }
    }


    // =====================================
    // 5. DATABASE NUMERIC HELPER
    // =====================================

    private double getNumericValue(
            Statement statement,
            String sql) throws Exception {

        try (ResultSet rs =
                 statement.executeQuery(sql)) {

            return rs.next() ? rs.getDouble(1) : 0;
        }
    }

}
