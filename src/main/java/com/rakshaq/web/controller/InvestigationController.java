
package com.rakshaq.web.controller;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/investigations")
public class InvestigationController {

    @Value("${rakshaq.database.url}")
    private String databaseUrl;

    @GetMapping
    public ResponseEntity<Map<String, Object>> getInvestigations() {

        Map<String, Object> response = new LinkedHashMap<>();

        try (Connection connection =
                DriverManager.getConnection(databaseUrl)) {

            try (java.sql.Statement statement = connection.createStatement()) {
                statement.execute("PRAGMA query_only = ON");
            }


            String summarySql = """
                SELECT
                    COUNT(*) AS total,
                    SUM(CASE WHEN UPPER(status) = 'INVESTIGATING'
                        THEN 1 ELSE 0 END) AS investigating,
                    SUM(CASE WHEN UPPER(status) = 'RESOLVED'
                        THEN 1 ELSE 0 END) AS resolved,
                    SUM(CASE WHEN UPPER(status) = 'CLOSED'
                        THEN 1 ELSE 0 END) AS closed,
                    SUM(CASE WHEN UPPER(severity) IN ('HIGH', 'CRITICAL')
                        THEN 1 ELSE 0 END) AS highSeverity
                FROM investigations
                """;

            try (PreparedStatement statement =
                    connection.prepareStatement(summarySql);
                 ResultSet result = statement.executeQuery()) {

                if (result.next()) {
                    response.put("totalInvestigations",
                            result.getInt("total"));

                    response.put("investigating",
                            result.getInt("investigating"));

                    response.put("resolved",
                            result.getInt("resolved"));

                    response.put("closed",
                            result.getInt("closed"));

                    response.put("highSeverity",
                            result.getInt("highSeverity"));
                }
            }

            List<Map<String, Object>> investigations =
                    new ArrayList<>();

            String recordsSql = """
                SELECT
                    id,
                    username,
                    alert_type,
                    alert_timestamp,
                    severity,
                    description,
                    status,
                    notes,
                    updated_at
                FROM investigations
                ORDER BY updated_at DESC
                """;

            try (PreparedStatement statement =
                    connection.prepareStatement(recordsSql);
                 ResultSet result = statement.executeQuery()) {

                while (result.next()) {

                    Map<String, Object> investigation =
                            new LinkedHashMap<>();

                    investigation.put("id", result.getInt("id"));
                    investigation.put("username",
                            result.getString("username"));
                    investigation.put("alertType",
                            result.getString("alert_type"));
                    investigation.put("alertTimestamp",
                            result.getString("alert_timestamp"));
                    investigation.put("severity",
                            result.getString("severity"));
                    investigation.put("description",
                            result.getString("description"));
                    investigation.put("status",
                            result.getString("status"));
                    investigation.put("notes",
                            result.getString("notes"));
                    investigation.put("updatedAt",
                            result.getString("updated_at"));

                    investigations.add(investigation);
                }
            }

            response.put("investigations", investigations);
            response.put("databaseConnected", true);

            return ResponseEntity.ok(response);

        } catch (Exception exception) {

            response.put("databaseConnected", false);
            response.put("message",
                    "Unable to retrieve investigation records.");
            response.put("error", exception.getMessage());

            return ResponseEntity
                    .status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(response);
        }
    }
}
