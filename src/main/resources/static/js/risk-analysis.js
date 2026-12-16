
let severityChartInstance = null;
let userRiskChartInstance = null;

document.addEventListener("DOMContentLoaded", function () {

    // DARK / LIGHT THEME
    const themeToggle = document.getElementById("themeToggle");

    function applySavedTheme() {
        const savedTheme = localStorage.getItem("rakshaq-theme");

        document.body.classList.toggle(
            "light-theme",
            savedTheme === "light"
        );
    }

    applySavedTheme();

    if (themeToggle) {
        themeToggle.addEventListener("click", function () {

            document.body.classList.toggle("light-theme");

            const isLight =
                document.body.classList.contains("light-theme");

            localStorage.setItem(
                "rakshaq-theme",
                isLight ? "light" : "dark"
            );
        });
    }

    // REFRESH BUTTON
    const refreshButton = document.getElementById("riskRefreshButton");

    if (refreshButton) {
        refreshButton.addEventListener("click", loadRiskAnalysis);
    }

    loadRiskAnalysis();
});

async function loadRiskAnalysis() {

    const connectionStatus =
        document.getElementById("riskConnectionStatus");

    try {

        if (connectionStatus) {
            connectionStatus.textContent = "UPDATING...";
            connectionStatus.className = "connection-status";
        }

        const response = await fetch("/api/risk/summary", {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("Risk API returned HTTP " + response.status);
        }

        const data = await response.json();

        if (data.databaseConnected !== true) {
            throw new Error("Database connection unavailable");
        }

        // Update statistics
        updateRiskStatistics(data);

        // Update charts
        updateSeverityChart(data.severityDistribution || {});
        updateUserRiskChart(data.highestRiskUsers || []);

        // Update tables
        renderHighestRiskUsers(data.highestRiskUsers || []);
        renderRecentAlerts(data.recentAlerts || []);

        if (connectionStatus) {
            connectionStatus.textContent = "DATABASE CONNECTED";
            connectionStatus.classList.add("connected");
        }

    } catch (error) {

        console.error("Risk Analysis Error:", error);

        if (connectionStatus) {
            connectionStatus.textContent = "CONNECTION ERROR";
            connectionStatus.className =
                "connection-status disconnected";
        }

        showTableMessage(
            document.getElementById("highestRiskUsersBody"),
            5,
            "Unable to load user risk data."
        );

        showTableMessage(
            document.getElementById("riskRecentAlertsBody"),
            6,
            "Unable to load security alerts."
        );
    }
}


// ==========================================
// UPDATE RISK STATISTICS
// ==========================================

function updateRiskStatistics(data) {

    setText("riskTotalAlerts",
        Number(data.totalAlerts || 0).toLocaleString());

    setText("riskTotalPoints",
        Number(data.totalRiskPoints || 0).toLocaleString());

    setText("riskAveragePoints",
        Number(data.averageRiskPoints || 0).toFixed(2));

    setText("riskMaximumPoints",
        Number(data.maximumRiskPoints || 0).toLocaleString());
}

function setText(elementId, value) {

    const element = document.getElementById(elementId);

    if (element) {
        element.textContent = value;
    }
}


// ==========================================
// ALERT SEVERITY DOUGHNUT CHART
// ==========================================

function updateSeverityChart(distribution) {

    const canvas = document.getElementById("severityChart");

    if (!canvas) {
        throw new Error("Severity chart canvas not found.");
    }

    if (typeof Chart === "undefined") {
        throw new Error("Chart.js library is not loaded.");
    }

    const labels = Object.keys(distribution);
    const values = Object.values(distribution);

    if (severityChartInstance) {
        severityChartInstance.destroy();
    }

    severityChartInstance = new Chart(canvas, {

        type: "doughnut",

        data: {
            labels: labels,

            datasets: [{
                data: values,

                backgroundColor: labels.map(function (label) {

                    if (label === "CRITICAL") return "#ff3b55";
                    if (label === "HIGH") return "#ff7043";
                    if (label === "MEDIUM") return "#ffbd4a";
                    if (label === "LOW") return "#36b9a0";

                    return "#718096";
                }),

                borderColor: "#111c32",
                borderWidth: 4,
                hoverOffset: 8
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "68%",

            plugins: {
                legend: {
                    display: false
                },

                tooltip: {
                    callbacks: {
                        label: function (context) {
                            return context.label + ": " +
                                context.raw + " alerts";
                        }
                    }
                }
            }
        }
    });

    renderSeverityLegend(labels, values);
}


function renderSeverityLegend(labels, values) {

    const legend = document.getElementById("severityLegend");

    if (!legend) {
        return;
    }

    legend.replaceChildren();

    labels.forEach(function (label, index) {

        const item = document.createElement("div");
        item.className = "severity-legend-item";

        const marker = document.createElement("span");
        marker.className = "severity-marker";

        marker.style.backgroundColor =
            severityChartInstance.data.datasets[0]
                .backgroundColor[index];

        const text = document.createElement("span");
        text.textContent = label + " (" + values[index] + ")";

        item.appendChild(marker);
        item.appendChild(text);

        legend.appendChild(item);
    });
}


// ==========================================
// USER RISK BAR CHART
// ==========================================

function updateUserRiskChart(users) {

    const canvas = document.getElementById("userRiskChart");

    if (!canvas) {
        throw new Error("User risk chart canvas not found.");
    }

    if (typeof Chart === "undefined") {
        throw new Error("Chart.js library is not loaded.");
    }

    const labels = users.map(function (user) {
        return user.username;
    });

    const values = users.map(function (user) {
        return user.totalRiskPoints;
    });

    if (userRiskChartInstance) {
        userRiskChartInstance.destroy();
    }

    userRiskChartInstance = new Chart(canvas, {

        type: "bar",

        data: {
            labels: labels,

            datasets: [{
                label: "Risk Points",
                data: values,
                backgroundColor: "#3988ff",
                borderRadius: 6,
                maxBarThickness: 48
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,
            indexAxis: "y",

            plugins: {
                legend: {
                    display: false
                }
            },

            scales: {

                x: {
                    beginAtZero: true,

                    grid: {
                        color: "rgba(140,160,190,0.12)"
                    },

                    ticks: {
                        color: "#91a4c2"
                    },

                    title: {
                        display: true,
                        text: "Risk Points",
                        color: "#91a4c2"
                    }
                },

                y: {
                    grid: {
                        display: false
                    },

                    ticks: {
                        color: "#c4d0e3"
                    }
                }
            }
        }
    });
}


// ==========================================
// HIGHEST-RISK USERS TABLE
// ==========================================

function renderHighestRiskUsers(users) {

    const tbody =
        document.getElementById("highestRiskUsersBody");

    if (!tbody) {
        return;
    }

    tbody.replaceChildren();

    if (!users.length) {
        showTableMessage(
            tbody,
            5,
            "No user risk records found."
        );
        return;
    }

    users.forEach(function (user, index) {

        const row = document.createElement("tr");

        addCell(row, index + 1);
        addCell(row, user.username);
        addCell(row, user.alertCount);
        addCell(row, user.totalRiskPoints);
        addCell(row, user.maximumRiskPoints);

        tbody.appendChild(row);
    });
}


// ==========================================
// RECENT SECURITY ALERTS TABLE
// ==========================================

function renderRecentAlerts(alerts) {

    const tbody =
        document.getElementById("riskRecentAlertsBody");

    if (!tbody) {
        return;
    }

    tbody.replaceChildren();

    if (!alerts.length) {
        showTableMessage(
            tbody,
            6,
            "No security alerts found."
        );
        return;
    }

    alerts.forEach(function (alert) {

        const row = document.createElement("tr");

        addCell(row, alert.id);
        addCell(row, alert.username);
        addCell(row, alert.alertType);

        const severityCell = document.createElement("td");

        const severityBadge =
            document.createElement("span");

        const severity =
            String(alert.severity || "UNKNOWN").toLowerCase();

        severityBadge.className =
            "risk-severity-badge " + severity;

        severityBadge.textContent =
            alert.severity || "UNKNOWN";

        severityCell.appendChild(severityBadge);
        row.appendChild(severityCell);

        addCell(row, alert.riskPoints);
        addCell(row, alert.timestamp);

        tbody.appendChild(row);
    });
}


// ==========================================
// TABLE HELPER FUNCTIONS
// ==========================================

function addCell(row, value) {

    const cell = document.createElement("td");

    if (value === null || value === undefined) {
        cell.textContent = "—";
    } else {
        cell.textContent = String(value);
    }

    row.appendChild(cell);
}


function showTableMessage(tbody, colspan, message) {

    if (!tbody) {
        return;
    }

    tbody.replaceChildren();

    const row = document.createElement("tr");
    const cell = document.createElement("td");

    cell.colSpan = colspan;
    cell.className = "risk-loading";
    cell.textContent = message;

    row.appendChild(cell);
    tbody.appendChild(row);
}
