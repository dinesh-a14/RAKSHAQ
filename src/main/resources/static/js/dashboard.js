
document.addEventListener("DOMContentLoaded", () => {

    // =====================================
    // 1. CURRENT DATE
    // =====================================

    const dateElement = document.getElementById("currentDate");

    function updateCurrentDate() {

        if (dateElement) {
            dateElement.textContent = new Date().toLocaleDateString(
                "en-IN",
                {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric"
                }
            );
        }
    }

    updateCurrentDate();


    // =====================================
    // 2. DARK / LIGHT THEME
    // =====================================

    const themeToggle = document.getElementById("themeToggle");

    function applySavedTheme() {

        const savedTheme = localStorage.getItem("rakshaq-theme");

        document.body.classList.toggle(
            "light-theme",
            savedTheme === "light"
        );
    }

    applySavedTheme();


    // =====================================
    // 3. COMMON DOM UPDATE FUNCTION
    // =====================================

    function updateElement(id, value) {

        const element = document.getElementById(id);

        if (element) {
            element.textContent = value ?? 0;
        }
    }


    // =====================================
    // 4. CHART CONFIGURATION
    // =====================================

    let threatChart = null;

    const chartCanvas = document.getElementById("threatChart");

    function formatChartDate(dateString) {

        const parts = dateString.split("-");

        if (parts.length !== 3) {
            return dateString;
        }

        const monthNames = [
            "Jan", "Feb", "Mar", "Apr",
            "May", "Jun", "Jul", "Aug",
            "Sep", "Oct", "Nov", "Dec"
        ];

        const monthIndex = Number(parts[1]) - 1;

        if (monthIndex < 0 || monthIndex > 11) {
            return dateString;
        }

        return parts[2] + " " + monthNames[monthIndex];
    }


    function createOrUpdateThreatChart(data) {

        if (!chartCanvas) {
            console.warn("Threat chart canvas not found.");
            return;
        }

        if (typeof Chart === "undefined") {
            console.error("Chart.js library is not loaded.");
            return;
        }

        const labels = data.labels || [];

        const totalData = data.totalActivities || [];

        const suspiciousData =
            data.suspiciousActivities || [];

        const formattedLabels = labels.map(formatChartDate);


        // ---------------------------------
        // UPDATE EXISTING CHART
        // ---------------------------------

        if (threatChart) {

            threatChart.data.labels = formattedLabels;

            threatChart.data.datasets[0].data = totalData;

            threatChart.data.datasets[1].data = suspiciousData;

            threatChart.update();

            return;
        }


        // ---------------------------------
        // CREATE NEW CHART
        // ---------------------------------

        threatChart = new Chart(chartCanvas, {

            type: "line",

            data: {

                labels: formattedLabels,

                datasets: [

                    {
                        label: "Total Activities",

                        data: totalData,

                        borderColor: "#3985ff",

                        backgroundColor: "rgba(57, 133, 255, 0.12)",

                        borderWidth: 3,

                        tension: 0.4,

                        fill: true,

                        pointRadius: 4,

                        pointHoverRadius: 7,

                        pointBackgroundColor: "#3985ff",

                        pointBorderColor: "#ffffff",

                        pointBorderWidth: 2
                    },

                    {
                        label: "Suspicious Activities",

                        data: suspiciousData,

                        borderColor: "#ff5268",

                        backgroundColor: "rgba(255, 82, 104, 0.10)",

                        borderWidth: 3,

                        tension: 0.4,

                        fill: true,

                        pointRadius: 4,

                        pointHoverRadius: 7,

                        pointBackgroundColor: "#ff5268",

                        pointBorderColor: "#ffffff",

                        pointBorderWidth: 2
                    }

                ]
            },


            options: {

                responsive: true,

                maintainAspectRatio: false,

                interaction: {
                    intersect: false,
                    mode: "index"
                },

                plugins: {

                    legend: {

                        display: true,

                        position: "top",

                        align: "end",

                        labels: {

                            color: "#8496b2",

                            usePointStyle: true,

                            pointStyle: "circle",

                            padding: 18,

                            font: {
                                size: 11
                            }
                        }
                    },

                    tooltip: {

                        enabled: true,

                        backgroundColor: "#111d33",

                        titleColor: "#ffffff",

                        bodyColor: "#dce6f5",

                        borderColor: "rgba(132, 150, 178, 0.2)",

                        borderWidth: 1,

                        padding: 12,

                        displayColors: true
                    }
                },


                scales: {

                    x: {

                        grid: {
                            display: false
                        },

                        ticks: {

                            color: "#8496b2",

                            font: {
                                size: 11
                            }
                        }
                    },

                    y: {

                        beginAtZero: true,

                        suggestedMax: 5,

                        ticks: {

                            precision: 0,

                            color: "#8496b2",

                            stepSize: 1,

                            font: {
                                size: 11
                            }
                        },

                        grid: {

                            color: "rgba(132, 150, 178, 0.12)"
                        }
                    }
                },

                animation: {
                    duration: 800
                }
            }
        });

        console.log("Threat activity chart created.");
    }


    // =====================================
    // 5. LOAD DASHBOARD STATISTICS
    // =====================================

    async function loadDashboardStats() {

        try {

            const response = await fetch(
                "/api/dashboard/stats",
                {
                    cache: "no-store"
                }
            );

            if (!response.ok) {
                throw new Error(
                    "Dashboard API returned status " +
                    response.status
                );
            }

            const data = await response.json();

            if (data.databaseConnected !== true) {
                throw new Error(
                    data.error || "Database connection failed."
                );
            }


            // BASIC METRICS

            updateElement("totalUsers", data.totalUsers);

            updateElement("activeThreats", data.totalAlerts);

            updateElement(
                "suspiciousActivities",
                data.suspiciousActivities
            );

            updateElement("blockedIps", data.blockedIps);


            // RISK OVERVIEW

            updateElement("riskScore", data.riskPoints);

            updateElement(
                "totalAlertsRisk",
                data.totalAlerts
            );

            const averageRisk =
                Number(data.averageRiskPoints ?? 0);

            updateElement(
                "averageRiskPoints",
                Number.isFinite(averageRisk)
                    ? averageRisk.toFixed(2)
                    : "0.00"
            );

            // SEVERITY COUNTS

            updateElement("highAlerts", data.highAlerts);
            updateElement("mediumAlerts", data.mediumAlerts);
            updateElement("criticalAlerts", data.criticalAlerts);


            // RISK POINTS BY SEVERITY

            updateElement("highRiskPoints", data.highRiskPoints);
            updateElement("mediumRiskPoints", data.mediumRiskPoints);
            updateElement("criticalRiskPoints", data.criticalRiskPoints);
            // DATABASE CONNECTION STATUS

            const databaseIndicator =
                document.querySelector(".database-indicator");

            if (databaseIndicator) {

                databaseIndicator.textContent =
                    "● DATABASE CONNECTED";

                databaseIndicator.classList.remove(
                    "database-disconnected"
                );
            }

            console.log(
                "Dashboard statistics loaded.",
                data
            );

        } catch (error) {

            console.error(
                "Dashboard statistics error:",
                error
            );

            const ids = [

        
                "totalUsers",
                "activeThreats",
                "suspiciousActivities",
                "blockedIps",
                "riskScore",
                "totalAlertsRisk",
                "averageRiskPoints",

                // Severity counts
                "highAlerts",
                "mediumAlerts",
                "criticalAlerts",

                // Risk points by severity
                "highRiskPoints",
                "mediumRiskPoints",
                "criticalRiskPoints"
            
            ];

            ids.forEach(id => updateElement(id, "—"));


            const databaseIndicator =
                document.querySelector(".database-indicator");

            if (databaseIndicator) {

                databaseIndicator.textContent =
                    "● DATABASE DISCONNECTED";

                databaseIndicator.classList.add(
                    "database-disconnected"
                );
            }
        }
    }


    // =====================================
    // 6. LOAD SECURITY ALERTS
    // =====================================

    async function loadSecurityAlerts() {

        const tableBody =
            document.getElementById("alertsTableBody");

        if (!tableBody) return;

        try {

            const response = await fetch(
                "/api/dashboard/alerts",
                {
                    cache: "no-store"
                }
            );

            if (!response.ok) {
                throw new Error(
                    "Unable to load security alerts. Status: " +
                    response.status
                );
            }

            const alerts = await response.json();

            tableBody.replaceChildren();


            if (!Array.isArray(alerts) || alerts.length === 0) {

                const row = document.createElement("tr");
                const cell = document.createElement("td");

                cell.colSpan = 5;

                cell.textContent =
                    "No security alerts found.";

                row.appendChild(cell);
                tableBody.appendChild(row);

                return;
            }


            alerts.forEach(alert => {

                const row = document.createElement("tr");


                // ALERT TYPE

                const alertType = document.createElement("td");

                alertType.textContent =
                    alert.alertType || "Unknown";


                // USER / SOURCE

                const source = document.createElement("td");

                source.textContent =
                    alert.source || "Unknown";


                // SEVERITY

                const severityCell =
                    document.createElement("td");

                const severityBadge =
                    document.createElement("span");

                const severity = [
                    "HIGH",
                    "MEDIUM",
                    "CRITICAL"
                ].includes(alert.severity)
                    ? alert.severity
                    : "UNKNOWN";

                severityBadge.className =
                    "severity " + severity.toLowerCase();

                severityBadge.textContent = severity;

                severityCell.appendChild(severityBadge);


                // DESCRIPTION

                const description =
                    document.createElement("td");

                description.textContent =
                    alert.description || "No description";


                // STATUS

                const statusCell =
                    document.createElement("td");

                const statusBadge =
                    document.createElement("span");

                statusBadge.className = "alert-status";

                statusBadge.textContent =
                    alert.status || "Recorded";

                statusCell.appendChild(statusBadge);


                // ADD CELLS TO ROW

                row.append(
                    alertType,
                    source,
                    severityCell,
                    description,
                    statusCell
                );

                tableBody.appendChild(row);

            });


            console.log(
                "Security alerts loaded.",
                alerts
            );

        } catch (error) {

            console.error(
                "Security alerts error:",
                error
            );

            tableBody.replaceChildren();

            const row = document.createElement("tr");
            const cell = document.createElement("td");

            cell.colSpan = 5;

            cell.textContent =
                "Unable to load security alerts.";

            row.appendChild(cell);
            tableBody.appendChild(row);
        }
    }


    // =====================================
    // 7. LOAD ACTIVITY CHART FROM DATABASE
    // =====================================

    async function loadActivityChart() {

        try {

            const response = await fetch(
                "/api/dashboard/activity-chart",
                {
                    cache: "no-store"
                }
            );

            if (!response.ok) {
                throw new Error(
                    "Activity chart API returned status " +
                    response.status
                );
            }

            const data = await response.json();

            if (data.databaseConnected !== true) {
                throw new Error(
                    data.error || "Unable to retrieve activity data."
                );
            }

            createOrUpdateThreatChart(data);

            console.log(
                "Real database activity chart loaded.",
                data
            );

        } catch (error) {

            console.error(
                "Activity chart loading error:",
                error
            );

            if (chartCanvas) {

                const container =
                    chartCanvas.parentElement;

                if (container) {

                    let errorMessage =
                        container.querySelector(".chart-error");

                    if (!errorMessage) {

                        errorMessage =
                            document.createElement("p");

                        errorMessage.className = "chart-error";

                        errorMessage.style.textAlign = "center";
                        errorMessage.style.padding = "20px";
                        errorMessage.style.color = "#ff5268";

                        container.appendChild(errorMessage);
                    }

                    errorMessage.textContent =
                        "Unable to load activity chart data.";
                }
            }
        }
    }


    // =====================================
    // 8. THEME TOGGLE EVENT
    // =====================================

    if (themeToggle) {

        themeToggle.addEventListener("click", () => {

            document.body.classList.toggle("light-theme");

            const isLight =
                document.body.classList.contains("light-theme");

            localStorage.setItem(
                "rakshaq-theme",
                isLight ? "light" : "dark"
            );

        });
    }


    // =====================================
    // 9. INITIALIZE DASHBOARD
    // =====================================

    loadDashboardStats();

    loadSecurityAlerts();

    loadActivityChart();


    // =====================================
    // 10. AUTOMATIC REFRESH
    // =====================================

    // Refresh all database information every 30 seconds.

    setInterval(() => {

        loadDashboardStats();

        loadSecurityAlerts();

        loadActivityChart();

    }, 30000);

});
