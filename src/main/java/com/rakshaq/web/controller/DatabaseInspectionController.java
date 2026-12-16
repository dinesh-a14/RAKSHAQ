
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
public class DatabaseInspectionController {

    @Value("${rakshaq.database.url}")
    private String databaseUrl;

    @GetMapping("/api/database/inspect")
    public Map<String, Object> inspectDatabase() {

        Map<String, Object> result = new LinkedHashMap<>();

        List<Map<String, Object>> tables = new ArrayList<>();

        try (Connection connection =
                     DriverManager.getConnection(databaseUrl);
             Statement statement = connection.createStatement()) {

            // Restrict this connection to read-only SQL operations.
            statement.execute("PRAGMA query_only = ON");

            String sql = """
                SELECT name
                FROM sqlite_master
                WHERE type = 'table'
                AND name NOT LIKE 'sqlite_%'
                ORDER BY name
                """;

            try (ResultSet tableResults = statement.executeQuery(sql)) {

                while (tableResults.next()) {

                    String tableName = tableResults.getString("name");

                    Map<String, Object> table = new LinkedHashMap<>();

                    table.put("tableName", tableName);

                    List<String> columns = new ArrayList<>();

                    try (Statement columnStatement =
                                 connection.createStatement();
                         ResultSet columnResults =
                                 columnStatement.executeQuery(
                                     "PRAGMA table_info(\""
                                     + tableName.replace("\"", "\"\"")
                                     + "\")")) {

                        while (columnResults.next()) {
                            columns.add(
                                columnResults.getString("name")
                            );
                        }
                    }

                    table.put("columns", columns);
                    tables.add(table);
                }
            }

            result.put("databaseConnected", true);
            result.put("tables", tables);

        } catch (Exception exception) {

            result.put("databaseConnected", false);
            result.put("error", exception.getMessage());
        }

        return result;
    }
}
