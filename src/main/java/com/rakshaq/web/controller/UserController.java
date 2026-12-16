
package com.rakshaq.web.controller;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.Statement;
import java.sql.SQLException;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/users")
public class UserController {

    @Value("${rakshaq.database.url}")
    private String databaseUrl;

    // =====================================
    // VALIDATION PATTERNS
    // =====================================

    private static final Pattern USERNAME_PATTERN =
        Pattern.compile("^[A-Za-z0-9_.-]{3,30}$");

    private static final Pattern IPV4_PATTERN =
        Pattern.compile(
            "^(?:(?:25[0-5]|2[0-4][0-9]|1?[0-9]{1,2})\\.){3}" +
            "(?:25[0-5]|2[0-4][0-9]|1?[0-9]{1,2})$"
        );


    // =====================================
    // 1. GET ALL USERS
    // =====================================

    @GetMapping
    public Map<String, Object> getAllUsers() {

        Map<String, Object> response = new LinkedHashMap<>();

        List<Map<String, Object>> users = new ArrayList<>();

        String sql = """
            SELECT username, role, normal_ip
            FROM users
            ORDER BY username
            """;

        try (
            Connection connection =
                DriverManager.getConnection(databaseUrl);

            Statement statement =
                connection.createStatement()
        ) {

            statement.execute("PRAGMA query_only = ON");

            try (
                PreparedStatement preparedStatement =
                    connection.prepareStatement(sql);

                ResultSet rs =
                    preparedStatement.executeQuery()
            ) {

                while (rs.next()) {

                    Map<String, Object> user =
                        new LinkedHashMap<>();

                    user.put("username",
                        rs.getString("username"));

                    user.put("role",
                        rs.getString("role"));

                    user.put("normalIp",
                        rs.getString("normal_ip"));

                    users.add(user);
                }
            }

            response.put("users", users);
            response.put("totalUsers", users.size());
            response.put("databaseConnected", true);

        } catch (Exception exception) {

            response.put("databaseConnected", false);
            response.put("error", exception.getMessage());
        }

        return response;
    }


    // =====================================
    // 2. ADD NEW USER
    // =====================================

    @PostMapping
    public ResponseEntity<Map<String, Object>> addUser(
            @RequestBody Map<String, String> request) {

        String username = request.get("username");
        String role = request.get("role");
        String normalIp = request.get("normalIp");

        if (username == null ||
            role == null ||
            normalIp == null) {

            return errorResponse(
                HttpStatus.BAD_REQUEST,
                "All fields are required."
            );
        }

        username = username.trim();
        role = role.trim().toUpperCase();
        normalIp = normalIp.trim();

        if (!USERNAME_PATTERN.matcher(username).matches()) {

            return errorResponse(
                HttpStatus.BAD_REQUEST,
                "Username must contain 3-30 valid characters."
            );
        }

        if (!isValidRole(role)) {

            return errorResponse(
                HttpStatus.BAD_REQUEST,
                "Role must be USER or ADMIN."
            );
        }

        if (!IPV4_PATTERN.matcher(normalIp).matches()) {

            return errorResponse(
                HttpStatus.BAD_REQUEST,
                "Enter a valid IPv4 address."
            );
        }

        String sql = """
            INSERT INTO users (username, role, normal_ip)
            VALUES (?, ?, ?)
            """;

        try (
            Connection connection =
                DriverManager.getConnection(databaseUrl);

            PreparedStatement statement =
                connection.prepareStatement(sql)
        ) {

            statement.setString(1, username);
            statement.setString(2, role);
            statement.setString(3, normalIp);

            statement.executeUpdate();

            Map<String, Object> response =
                new LinkedHashMap<>();

            response.put("success", true);
            response.put("message", "User added successfully.");
            response.put("username", username);

            return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(response);

        } catch (SQLException exception) {

            if (isDuplicateError(exception)) {

                return errorResponse(
                    HttpStatus.CONFLICT,
                    "That username already exists."
                );
            }

            return errorResponse(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Unable to add user."
            );

        } catch (Exception exception) {

            return errorResponse(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Unable to add user."
            );
        }
    }


    // =====================================
    // 3. UPDATE EXISTING USER
    // =====================================

    @PutMapping("/{username}")
    public ResponseEntity<Map<String, Object>> updateUser(
            @PathVariable String username,
            @RequestBody Map<String, String> request) {

        if (username == null || username.isBlank()) {

            return errorResponse(
                HttpStatus.BAD_REQUEST,
                "Username is required."
            );
        }

        String newUsername = request.get("username");
        String role = request.get("role");
        String normalIp = request.get("normalIp");

        if (newUsername == null ||
            role == null ||
            normalIp == null) {

            return errorResponse(
                HttpStatus.BAD_REQUEST,
                "All fields are required."
            );
        }

        username = username.trim();
        newUsername = newUsername.trim();
        role = role.trim().toUpperCase();
        normalIp = normalIp.trim();

        if (!USERNAME_PATTERN.matcher(newUsername).matches()) {

            return errorResponse(
                HttpStatus.BAD_REQUEST,
                "Invalid username."
            );
        }

        if (!isValidRole(role)) {

            return errorResponse(
                HttpStatus.BAD_REQUEST,
                "Role must be USER or ADMIN."
            );
        }

        if (!IPV4_PATTERN.matcher(normalIp).matches()) {

            return errorResponse(
                HttpStatus.BAD_REQUEST,
                "Enter a valid IPv4 address."
            );
        }

        String sql = """
            UPDATE users
            SET username = ?, role = ?, normal_ip = ?
            WHERE username = ?
            """;

        try (
            Connection connection =
                DriverManager.getConnection(databaseUrl);

            PreparedStatement statement =
                connection.prepareStatement(sql)
        ) {

            statement.setString(1, newUsername);
            statement.setString(2, role);
            statement.setString(3, normalIp);
            statement.setString(4, username);

            int updated = statement.executeUpdate();

            if (updated == 0) {

                return errorResponse(
                    HttpStatus.NOT_FOUND,
                    "User not found."
                );
            }

            Map<String, Object> response =
                new LinkedHashMap<>();

            response.put("success", true);
            response.put("message", "User updated successfully.");
            response.put("username", newUsername);

            return ResponseEntity.ok(response);

        } catch (SQLException exception) {

            if (isDuplicateError(exception)) {

                return errorResponse(
                    HttpStatus.CONFLICT,
                    "That username already exists."
                );
            }

            return errorResponse(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Unable to update user."
            );

        } catch (Exception exception) {

            return errorResponse(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Unable to update user."
            );
        }
    }


    // =====================================
    // 4. DELETE USER
    // =====================================

    @DeleteMapping("/{username}")
    public ResponseEntity<Map<String, Object>> deleteUser(
            @PathVariable String username) {

        if (username == null || username.isBlank()) {

            return errorResponse(
                HttpStatus.BAD_REQUEST,
                "Username is required."
            );
        }

        String sql =
            "DELETE FROM users WHERE username = ?";

        try (
            Connection connection =
                DriverManager.getConnection(databaseUrl);

            PreparedStatement statement =
                connection.prepareStatement(sql)
        ) {

            statement.setString(1, username.trim());

            int deleted = statement.executeUpdate();

            if (deleted == 0) {

                return errorResponse(
                    HttpStatus.NOT_FOUND,
                    "User not found."
                );
            }

            Map<String, Object> response =
                new LinkedHashMap<>();

            response.put("success", true);
            response.put("message", "User deleted successfully.");

            return ResponseEntity.ok(response);

        } catch (Exception exception) {

            return errorResponse(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Unable to delete user."
            );
        }
    }


    // =====================================
    // 5. COMMON VALIDATION
    // =====================================

    private boolean isValidRole(String role) {

        return role.equals("USER") ||
               role.equals("ADMIN");
    }


    private boolean isDuplicateError(SQLException exception) {

        String message = exception.getMessage();

        return message != null &&
            message.toLowerCase().contains("unique");
    }


    // =====================================
    // 6. COMMON ERROR RESPONSE
    // =====================================

    private ResponseEntity<Map<String, Object>> errorResponse(
            HttpStatus status,
            String message) {

        Map<String, Object> response =
            new LinkedHashMap<>();

        response.put("success", false);
        response.put("message", message);

        return ResponseEntity
            .status(status)
            .body(response);
    }

}
