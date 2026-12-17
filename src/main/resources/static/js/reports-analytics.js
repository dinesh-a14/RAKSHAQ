
/* =========================================
   RAKSHAQ - REPORTS & ANALYTICS
   ========================================= */

const REPORTS_API = "/api/reports-analytics";

let alertSeverityChart = null;
let activityTypesChart = null;
let investigationStatusChart = null;
let ipStatusChart = null;

document.addEventListener("DOMContentLoaded", () => {
    initializeReports();

    document.getElementById("reportsRefreshButton")
        ?.addEventListener("click", loadReports);

    document.getElementById("applyReportFilters")
        ?.addEventListener("click", applyReportFilters);

    document.getElementById("clearReportFilters")
        ?.addEventListener("click", clearReportFilters);

    document.getElementById("exportReportButton")
        ?.addEventListener("click", exportReport);
});

function initializeReports() {
    if (typeof Chart === "undefined") {
        showConnectionStatus(false, "Chart library unavailable");
        return;
    }

    loadReports();
}

// =========================================
// API HELPERS
// =========================================

function getReportDateParameters() {
    const startDate =
        document.getElementById("reportStartDate").value;

    const endDate =
        document.getElementById("reportEndDate").value;

    const parameters = new URLSearchParams();

    if (startDate) {
        parameters.set("startDate", startDate);
    }

    if (endDate) {
        parameters.set("endDate", endDate);
    }

    return parameters;
}

async function fetchReport(endpoint, useDateFilter = true) {
    const parameters = useDateFilter
        ? getReportDateParameters()
        : new URLSearchParams();

    const query = parameters.toString();

    const url = `${REPORTS_API}/${endpoint}` +
        (query ? `?${query}` : "");

    const response = await fetch(url, {
        method: "GET",
        headers: {
            "Accept": "application/json"
        },
        cache: "no-store"
    });

    if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
    }

    const data = await response.json();

    if (data.success === false || data.databaseConnected === false) {
        throw new Error(data.error || "Unable to load report data.");
    }

    return data;
}

function showConnectionStatus(connected, message) {
    const container =
        document.querySelector(".reports-connection");

    const status =
        document.getElementById("reportsConnectionStatus");

    if (!container || !status) {
        return;
    }

    container.classList.toggle("connected", connected);
    container.classList.toggle("disconnected", !connected);

    status.textContent = message;
}

// =========================================
// LOAD ALL REPORTS
// =========================================

async function loadReports() {
    const refreshButton =
        document.getElementById("reportsRefreshButton");

    if (refreshButton) {
        refreshButton.disabled = true;
        refreshButton.textContent = "Loading...";
    }

    try {
        const [
            overview,
            severity,
            activityTypes,
            investigationStatus,
            topUsers,
            ipStatus
        ] = await Promise.all([
            fetchReport("overview"),
            fetchReport("alert-severity"),
            fetchReport("activity-types"),
            fetchReport("investigation-status"),
            fetchReport("top-risk-users"),
            fetchReport("ip-status", false)
        ]);

        renderOverview(overview);
        renderAlertSeverity(severity.items || []);
        renderActivityTypes(activityTypes.items || []);
        renderInvestigationStatus(investigationStatus.items || []);
        renderTopRiskUsers(topUsers.users || []);
        renderIpStatus(ipStatus.items || []);

        showConnectionStatus(true, "Database connected");

        document.getElementById("reportsLastUpdated").textContent =
            "Last updated: " + new Date().toLocaleString();

    } catch (error) {
        console.error("Reports loading error:", error);

        showConnectionStatus(false, "Database unavailable");

        document.getElementById("reportFilterMessage").textContent =
            "Unable to load reports. Check the server connection and try again.";

    } finally {
        if (refreshButton) {
            refreshButton.disabled = false;
            refreshButton.textContent = "↻ Refresh";
        }
    }
}

// =========================================
// OVERVIEW CARDS
// =========================================

function renderOverview(data) {
    setText("reportTotalActivities", data.totalActivities);
    setText("reportTotalAlerts", data.totalAlerts);
    setText("reportTotalUsers", data.totalUsers);
    setText("reportTotalInvestigations", data.totalInvestigations);
    setText("reportOpenInvestigations", data.openInvestigations);
    setText("reportTotalRiskPoints", data.totalRiskPoints);
}

function setText(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent =
            Number(value ?? 0).toLocaleString();
    }
}

// =========================================
// CHART HELPERS
// =========================================

const chartColors = [
    "#3985ff",
    "#ff5268",
    "#ffad42",
    "#20c997",
    "#a78bfa",
    "#22d3ee",
    "#f472b6",
    "#94a3b8",
    "#84cc16",
    "#fb923c"
];

function createReportChart({
    canvasId,
    emptyId,
    existingChart,
    items,
    chartType,
    horizontal = false
}) {
    const canvas = document.getElementById(canvasId);
    const emptyMessage = document.getElementById(emptyId);

    if (!canvas || !emptyMessage) {
        return null;
    }

    if (existingChart) {
        existingChart.destroy();
    }

    const validItems = items.filter(item =>
        item.label !== null &&
        item.label !== undefined
    );

    if (validItems.length === 0) {
        canvas.style.display = "none";
        emptyMessage.hidden = false;
        return null;
    }

    canvas.style.display = "block";
    emptyMessage.hidden = true;

    const labels = validItems.map(item => String(item.label));
    const values = validItems.map(item => Number(item.total || 0));

    const isBar = chartType === "bar";

    return new Chart(canvas, {
        type: chartType,
        data: {
            labels,
            datasets: [{
                label: "Records",
                data: values,
                backgroundColor: chartColors,
                borderColor: chartColors,
                borderWidth: isBar ? 0 : 1,
                borderRadius: isBar ? 5 : 0,
                hoverOffset: isBar ? 0 : 7
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            indexAxis: horizontal ? "y" : "x",
            plugins: {
                legend: {
                    display: !isBar,
                    position: "bottom",
                    labels: {
                        color: "#a9b8ce",
                        padding: 16,
                        usePointStyle: true,
                        font: {
                            size: 10
                        }
                    }
                },
                tooltip: {
                    callbacks: {
                        label: context => {
                            return ` ${Number(context.raw).toLocaleString()} records`;
                        }
                    }
                }
            },
            scales: isBar ? {
                x: {
                    beginAtZero: true,
                    ticks: {
                        color: "#8496b2",
                        precision: 0
                    },
                    grid: {
                        color: "rgba(132,150,178,0.10)"
                    }
                },
                y: {
                    ticks: {
                        color: "#a9b8ce",
                        font: {
                            size: 10
                        }
                    },
                    grid: {
                        display: false
                    }
                }
            } : {}
        }
    });
}

// =========================================
// ALERT SEVERITY CHART
// =========================================

function renderAlertSeverity(items) {
    alertSeverityChart = createReportChart({
        canvasId: "alertSeverityChart",
        emptyId: "alertSeverityEmpty",
        existingChart: alertSeverityChart,
        items,
        chartType: "doughnut"
    });
}

// =========================================
// ACTIVITY TYPE CHART
// =========================================

function renderActivityTypes(items) {
    activityTypesChart = createReportChart({
        canvasId: "activityTypesChart",
        emptyId: "activityTypesEmpty",
        existingChart: activityTypesChart,
        items,
        chartType: "bar",
        horizontal: true
    });
}

// =========================================
// INVESTIGATION STATUS CHART
// =========================================

function renderInvestigationStatus(items) {
    investigationStatusChart = createReportChart({
        canvasId: "investigationStatusChart",
        emptyId: "investigationStatusEmpty",
        existingChart: investigationStatusChart,
        items,
        chartType: "doughnut"
    });
}

// =========================================
// IP ADDRESS STATUS CHART
// =========================================

function renderIpStatus(items) {
    ipStatusChart = createReportChart({
        canvasId: "ipStatusChart",
        emptyId: "ipStatusEmpty",
        existingChart: ipStatusChart,
        items,
        chartType: "doughnut"
    });
}

// =========================================
// TOP RISK USERS TABLE
// =========================================

function renderTopRiskUsers(users) {
    const tbody = document.getElementById("topRiskUsersBody");
    const count = document.getElementById("topRiskUsersCount");

    if (!tbody || !count) {
        return;
    }

    tbody.replaceChildren();

    if (users.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 4;
        cell.className = "reports-no-data";
        cell.textContent = "No alert risk records found.";

        row.appendChild(cell);
        tbody.appendChild(row);

        count.textContent = "0 users";
        return;
    }

    users.forEach((user, index) => {
        const row = document.createElement("tr");

        const rankCell = document.createElement("td");
        rankCell.className = "risk-rank";
        rankCell.textContent = `#${index + 1}`;

        const usernameCell = document.createElement("td");
        usernameCell.textContent = user.username ?? "Unknown";

        const alertCell = document.createElement("td");
        alertCell.textContent =
            Number(user.alert_count || 0).toLocaleString();

        const riskCell = document.createElement("td");
        riskCell.className = "risk-points";
        riskCell.textContent =
            Number(user.total_risk_points || 0).toLocaleString();

        row.append(
            rankCell,
            usernameCell,
            alertCell,
            riskCell
        );

        tbody.appendChild(row);
    });

    count.textContent = `${users.length} users displayed`;
}

// =========================================
// APPLY DATE FILTERS
// =========================================

async function applyReportFilters() {
    const startDate =
        document.getElementById("reportStartDate").value;

    const endDate =
        document.getElementById("reportEndDate").value;

    if (startDate && endDate && startDate > endDate) {
        alert("Start date cannot be later than end date.");
        return;
    }

    document.getElementById("reportFilterMessage").textContent =
        startDate || endDate
            ? `Filtered reports: ${startDate || "Beginning"} to ${endDate || "Today"}`
            : "Showing all available records.";

    await loadReportsWithFilters();
}

async function loadReportsWithFilters() {
    const refreshButton =
        document.getElementById("reportsRefreshButton");

    if (refreshButton) {
        refreshButton.disabled = true;
        refreshButton.textContent = "Loading...";
    }

    try {
        const [
            overview,
            severity,
            activityTypes,
            investigationStatus,
            topUsers,
            ipStatus
        ] = await Promise.all([
            fetchReport("overview"),
            fetchReport("alert-severity"),
            fetchReport("activity-types"),
            fetchReport("investigation-status"),
            fetchReport("top-risk-users"),
            fetchReport("ip-status", false)
        ]);

        renderOverview(overview);
        renderAlertSeverity(severity.items || []);
        renderActivityTypes(activityTypes.items || []);
        renderInvestigationStatus(investigationStatus.items || []);
        renderTopRiskUsers(topUsers.users || []);
        renderIpStatus(ipStatus.items || []);

        showConnectionStatus(true, "Database connected");

        document.getElementById("reportsLastUpdated").textContent =
            "Last updated: " + new Date().toLocaleString();

    } catch (error) {
        console.error("Filtered reports error:", error);
        showConnectionStatus(false, "Database unavailable");

        document.getElementById("reportFilterMessage").textContent =
            "Unable to apply filters. Please try again.";

    } finally {
        if (refreshButton) {
            refreshButton.disabled = false;
            refreshButton.textContent = "↻ Refresh";
        }
    }
}

// =========================================
// CLEAR FILTERS
// =========================================

async function clearReportFilters() {
    document.getElementById("reportStartDate").value = "";
    document.getElementById("reportEndDate").value = "";

    document.getElementById("reportFilterMessage").textContent =
        "Showing all available records.";

    await loadReports();
}

// =========================================
// CSV EXPORT
// =========================================

function exportReport() {
    const startDate =
        document.getElementById("reportStartDate").value;

    const endDate =
        document.getElementById("reportEndDate").value;

    if (startDate && endDate && startDate > endDate) {
        alert("Start date cannot be later than end date.");
        return;
    }

    const parameters = getReportDateParameters();
    const query = parameters.toString();

    const url = `${REPORTS_API}/export` +
        (query ? `?${query}` : "");

    window.location.href = url;
}
// =========================================
// DARK / LIGHT THEME
// =========================================

document.addEventListener("DOMContentLoaded", () => {

    const themeToggle = document.getElementById("themeToggle");

    function updateThemeButton() {
        if (!themeToggle) return;

        const isLight = document.body.classList.contains("light-theme");

        themeToggle.innerHTML = isLight
            ? '<span>☾</span><span>Dark Mode</span>'
            : '<span>☀</span><span>Light Mode</span>';
    }

    // Apply saved theme
    const savedTheme = localStorage.getItem("rakshaq-theme");

    document.body.classList.toggle(
        "light-theme",
        savedTheme === "light"
    );

    updateThemeButton();

    // Toggle theme
    themeToggle?.addEventListener("click", () => {

        document.body.classList.toggle("light-theme");

        const isLight =
            document.body.classList.contains("light-theme");

        localStorage.setItem(
            "rakshaq-theme",
            isLight ? "light" : "dark"
        );

        updateThemeButton();
    });
});