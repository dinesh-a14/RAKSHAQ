
package com.rakshaq.web.controller;

import java.util.regex.Pattern;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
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
@RequestMapping("/api/ip")
public class IpManagementController {

    @Value("${rakshaq.database.url}")
    private String databaseUrl;

    @GetMapping
    public ResponseEntity<Map<String, Object>> getIpAddresses() {

        Map<String, Object> response = new LinkedHashMap<>();
        List<Map<String, Object>> ipAddresses = new ArrayList<>();

        String summarySql = """
                SELECT
                    COUNT(*) AS totalIps,
                    SUM(CASE WHEN UPPER(status) = 'TRUSTED' THEN 1 ELSE 0 END) AS trustedIps,
                    SUM(CASE WHEN UPPER(status) = 'BLOCKED' THEN 1 ELSE 0 END) AS blockedIps,
                    SUM(CASE WHEN UPPER(status) = 'SUSPICIOUS' THEN 1 ELSE 0 END) AS suspiciousIps
                FROM ip_addresses
                """;

        String recordsSql = """
                SELECT ip_address, username, status, description
                FROM ip_addresses
                ORDER BY ip_address
                """;

        try (Connection connection =
                     DriverManager.getConnection(databaseUrl)) {

            try (java.sql.Statement statement = connection.createStatement()) {
                statement.execute("PRAGMA query_only = ON");
            }

            // LOAD IP STATISTICS
            try (PreparedStatement statement =
                         connection.prepareStatement(summarySql);
                 ResultSet resultSet = statement.executeQuery()) {

                if (resultSet.next()) {
                    response.put("totalIps", resultSet.getInt("totalIps"));
                    response.put("trustedIps", resultSet.getInt("trustedIps"));
                    response.put("blockedIps", resultSet.getInt("blockedIps"));
                    response.put("suspiciousIps", resultSet.getInt("suspiciousIps"));
                }
            }

            // LOAD IP RECORDS
            try (PreparedStatement statement =
                         connection.prepareStatement(recordsSql);
                 ResultSet resultSet = statement.executeQuery()) {

                while (resultSet.next()) {

                    Map<String, Object> ip = new LinkedHashMap<>();

                    ip.put("ipAddress", resultSet.getString("ip_address"));
                    ip.put("username", resultSet.getString("username"));
                    ip.put("status", resultSet.getString("status"));
                    ip.put("description", resultSet.getString("description"));

                    ipAddresses.add(ip);
                }
            }

            response.put("ips", ipAddresses);
            response.put("databaseConnected", true);

            return ResponseEntity.ok(response);

        } catch (SQLException exception) {

            exception.printStackTrace();

            response.put("databaseConnected", false);
            response.put("error", "Unable to retrieve IP address records.");

            return ResponseEntity
                    .status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(response);
        }
    }

// =========================================
// ADD NEW IP ADDRESS
// =========================================

@PostMapping
public ResponseEntity<Map<String, Object>> addIpAddress(
        @RequestBody Map<String, String> request) {

    Map<String, Object> response = new LinkedHashMap<>();

    String ipAddress = request.getOrDefault("ipAddress", "").trim();
    String username = request.getOrDefault("username", "").trim();
    String status = request.getOrDefault("status", "").trim().toUpperCase();
    String description = request.getOrDefault("description", "").trim();

    // VALIDATE IPV4 ADDRESS
    String ipv4Pattern =
            "^(25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])"
            + "(\\.(25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])){3}$";

    if (!Pattern.matches(ipv4Pattern, ipAddress)) {
        response.put("success", false);
        response.put("message", "Please enter a valid IPv4 address.");
        return ResponseEntity.badRequest().body(response);
    }

    // VALIDATE USERNAME
    if (username.isEmpty() || username.length() > 50) {
        response.put("success", false);
        response.put("message", "Username must contain 1 to 50 characters.");
        return ResponseEntity.badRequest().body(response);
    }

    // VALIDATE STATUS
    if (!status.equals("TRUSTED")
            && !status.equals("BLOCKED")
            && !status.equals("SUSPICIOUS")) {

        response.put("success", false);
        response.put("message", "Invalid IP status.");
        return ResponseEntity.badRequest().body(response);
    }

    // VALIDATE DESCRIPTION
    if (description.length() > 250) {
        response.put("success", false);
        response.put("message", "Description cannot exceed 250 characters.");
        return ResponseEntity.badRequest().body(response);
    }

    String checkSql =
            "SELECT 1 FROM ip_addresses WHERE ip_address = ? LIMIT 1";

    String insertSql = """
            INSERT INTO ip_addresses
            (ip_address, username, status, description)
            VALUES (?, ?, ?, ?)
            """;

    try (Connection connection =
                 DriverManager.getConnection(databaseUrl)) {

        connection.setAutoCommit(false);

        try {
            // CHECK FOR DUPLICATE IP
            try (PreparedStatement checkStatement =
                         connection.prepareStatement(checkSql)) {

                checkStatement.setString(1, ipAddress);

                try (ResultSet resultSet = checkStatement.executeQuery()) {

                    if (resultSet.next()) {
                        connection.rollback();

                        response.put("success", false);
                        response.put("message",
                                "This IP address is already registered.");

                        return ResponseEntity.status(HttpStatus.CONFLICT)
                                .body(response);
                    }
                }
            }

            // INSERT NEW IP
            try (PreparedStatement insertStatement =
                         connection.prepareStatement(insertSql)) {

                insertStatement.setString(1, ipAddress);
                insertStatement.setString(2, username);
                insertStatement.setString(3, status);
                insertStatement.setString(4, description);

                insertStatement.executeUpdate();
            }

            connection.commit();

            response.put("success", true);
            response.put("message", "IP address registered successfully.");
            response.put("ipAddress", ipAddress);

            return ResponseEntity.status(HttpStatus.CREATED).body(response);

        } catch (SQLException exception) {
            connection.rollback();
            throw exception;
        }

    } catch (SQLException exception) {

        exception.printStackTrace();

        response.put("success", false);
        response.put("message", "Database error while registering IP.");

        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(response);
    }
}

}
