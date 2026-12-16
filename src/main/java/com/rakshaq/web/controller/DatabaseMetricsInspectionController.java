
package com.rakshaq.web.controller;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class DatabaseMetricsInspectionController {

    @Value("${rakshaq.database.url}")
    private String databaseUrl;

    @GetMapping("/api/database/metrics")
    public Map<String, Object> inspectMetrics() {

        Map<String, Object> result = new LinkedHashMap<>();

        try (Connection connection =
                 DriverManager.getConnection(databaseUrl);
             Statement statement = connection.createStatement()) {

            statement.execute("PRAGMA query_only = ON");

            String[] queries = {
                "SELECT severity, COUNT(*) AS total " +
                "FROM alerts GROUP BY severity",

                "SELECT activity_type, COUNT(*) AS total " +
                "FROM activities GROUP BY activity_type",

                "SELECT COALESCE(SUM(risk_points), 0) AS totalRiskPoints, " +
                "COALESCE(AVG(risk_points), 0) AS averageRiskPoints, " +
                "COALESCE(MAX(risk_points), 0) AS maximumRiskPoints " +
                "FROM alerts",

                "SELECT typeof(timestamp) AS timestampType, " +
                "timestamp AS timestampExample FROM alerts LIMIT 1",

                "SELECT status, COUNT(*) AS total " +
                "FROM ip_addresses GROUP BY status"
            };

            String[] labels = {
                "alertsBySeverity",
                "activitiesByType",
                "riskPointSummary",
                "timestampFormat",
                "ipStatusCounts"
            };

            for (int i = 0; i < queries.length; i++) {

                Map<String, Object> data = new LinkedHashMap<>();

                try (ResultSet rs =
                         statement.executeQuery(queries[i])) {

                    if (i == 2 || i == 3) {
                        if (rs.next()) {
                            data.put("details", rs.getString(1));
                            data.put("value", rs.getObject(2));

                            if (i == 2) {
                                data.put("maximumRiskPoints",
                                         rs.getObject(3));
                            }
                        }
                    } else {
                        Map<String, Integer> counts =
                            new LinkedHashMap<>();

                        while (rs.next()) {
                            counts.put(
                                rs.getString(1),
                                rs.getInt(2)
                            );
                        }

                        data.put("counts", counts);
                    }
                }

                result.put(labels[i], data);
            }

            result.put("databaseConnected", true);

        } catch (Exception exception) {
            result.put("databaseConnected", false);
            result.put("error", exception.getMessage());
        }

        return result;
    }
}
