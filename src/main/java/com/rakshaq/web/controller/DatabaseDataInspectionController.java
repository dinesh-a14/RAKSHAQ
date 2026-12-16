
package com.rakshaq.web.controller;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class DatabaseDataInspectionController {

    @Value("${rakshaq.database.url}")
    private String databaseUrl;

    @GetMapping("/api/database/summary")
    public Map<String, Object> getDatabaseSummary() {

        Map<String, Object> result = new LinkedHashMap<>();

        try (Connection connection =
                 DriverManager.getConnection(databaseUrl);
             Statement statement = connection.createStatement()) {

            statement.execute("PRAGMA query_only = ON");

            Map<String, Integer> counts = new LinkedHashMap<>();

            String[] tables = {
                "users",
                "activities",
                "alerts",
                "investigations",
                "ip_addresses"
            };

            for (String table : tables) {
                try (ResultSet rs = statement.executeQuery(
                        "SELECT COUNT(*) FROM " + table)) {
                    if (rs.next()) {
                        counts.put(table, rs.getInt(1));
                    }
                }
            }

            Map<String, List<String>> values =
                new LinkedHashMap<>();

            values.put("activityTypes",
                getDistinctValues(connection, "activities", "activity_type"));

            values.put("alertSeverities",
                getDistinctValues(connection, "alerts", "severity"));

            values.put("ipStatuses",
                getDistinctValues(connection, "ip_addresses", "status"));

            values.put("investigationStatuses",
                getDistinctValues(connection, "investigations", "status"));

            result.put("databaseConnected", true);
            result.put("tableCounts", counts);
            result.put("distinctValues", values);

        } catch (Exception exception) {
            result.put("databaseConnected", false);
            result.put("error", exception.getMessage());
        }

        return result;
    }

    private List<String> getDistinctValues(
            Connection connection,
            String table,
            String column) throws Exception {

        List<String> values = new ArrayList<>();

        String sql = "SELECT DISTINCT " + column +
                     " FROM " + table +
                     " WHERE " + column + " IS NOT NULL" +
                     " ORDER BY " + column;

        try (Statement statement = connection.createStatement();
             ResultSet rs = statement.executeQuery(sql)) {

            while (rs.next()) {
                values.add(rs.getString(1));
            }
        }

        return values;
    }
}
