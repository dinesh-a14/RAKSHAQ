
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
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class RiskAnalysisController {

    @Value("${rakshaq.database.url}")
    private String databaseUrl;

    @GetMapping("/api/risk/summary")
    public ResponseEntity<Map<String, Object>> getRiskSummary() {

        Map<String, Object> response = new LinkedHashMap<>();

        try (Connection connection =
                DriverManager.getConnection(databaseUrl);
             Statement statement = connection.createStatement()) {

            statement.execute("PRAGMA query_only = ON");

            // 1. Overall risk statistics
            String statisticsSql = """
                SELECT
                    COUNT(*) AS totalAlerts,
                    COALESCE(SUM(risk_points), 0) AS totalRiskPoints,
                    COALESCE(AVG(risk_points), 0) AS averageRiskPoints,
                    COALESCE(MAX(risk_points), 0) AS maximumRiskPoints
                FROM alerts
                """;

            try (ResultSet rs =
                    statement.executeQuery(statisticsSql)) {

                if (rs.next()) {
                    response.put("totalAlerts", rs.getInt("totalAlerts"));
                    response.put("totalRiskPoints",
                            rs.getInt("totalRiskPoints"));
                    response.put("averageRiskPoints",
                            rs.getDouble("averageRiskPoints"));
                    response.put("maximumRiskPoints",
                            rs.getInt("maximumRiskPoints"));
                }
            }

            // 2. Alert severity distribution
            Map<String, Integer> severityCounts =
                    new LinkedHashMap<>();

            String severitySql = """
                SELECT severity, COUNT(*) AS total
                FROM alerts
                GROUP BY severity
                ORDER BY total DESC
                """;

            try (ResultSet rs =
                    statement.executeQuery(severitySql)) {

                while (rs.next()) {
                    severityCounts.put(
                            rs.getString("severity"),
                            rs.getInt("total")
                    );
                }
            }

            response.put("severityDistribution", severityCounts);

            // 3. Highest-risk users
            List<Map<String, Object>> highestRiskUsers =
                    new ArrayList<>();

            String usersSql = """
                SELECT
                    username,
                    COUNT(*) AS alertCount,
                    SUM(risk_points) AS totalRiskPoints,
                    MAX(risk_points) AS maximumRiskPoints
                FROM alerts
                GROUP BY username
                ORDER BY totalRiskPoints DESC
                LIMIT 10
                """;

            try (ResultSet rs =
                    statement.executeQuery(usersSql)) {

                while (rs.next()) {

                    Map<String, Object> user =
                            new LinkedHashMap<>();

                    user.put("username", rs.getString("username"));
                    user.put("alertCount", rs.getInt("alertCount"));
                    user.put("totalRiskPoints",
                            rs.getInt("totalRiskPoints"));
                    user.put("maximumRiskPoints",
                            rs.getInt("maximumRiskPoints"));

                    highestRiskUsers.add(user);
                }
            }

            response.put("highestRiskUsers", highestRiskUsers);

            // 4. Recent security alerts
            List<Map<String, Object>> recentAlerts =
                    new ArrayList<>();

            String alertsSql = """
                SELECT
                    id,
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

            try (ResultSet rs =
                    statement.executeQuery(alertsSql)) {

                while (rs.next()) {

                    Map<String, Object> alert =
                            new LinkedHashMap<>();

                    alert.put("id", rs.getInt("id"));
                    alert.put("username", rs.getString("username"));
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

                    recentAlerts.add(alert);
                }
            }

            response.put("recentAlerts", recentAlerts);
            response.put("databaseConnected", true);

            return ResponseEntity.ok(response);

        } catch (Exception e) {

            response.put("databaseConnected", false);
            response.put("error", "Unable to retrieve risk analysis data.");

            return ResponseEntity.internalServerError()
                    .body(response);
        }
    }
}
