
/* =========================================
   RAKSHAQ - ACTIVITY MONITORING
========================================= */

let activityTrendChart = null;
let activityTypeChart = null;

let allActivityRecords = [];

const API = "/api/activity-monitoring";

const chartColors = [
    "#3985ff",
    "#ff5268",
    "#20c997",
    "#ffad42",
    "#a78bfa",
    "#22c1c3",
    "#ec4899",
    "#8496b2"
];


// =========================================
// INITIALIZATION
// =========================================

document.addEventListener("DOMContentLoaded", () => {

    initializeActivityMonitoring();

    document.getElementById("activityRefreshButton")
        ?.addEventListener("click", loadActivityMonitoring);

    document.getElementById("applyActivityFilters")
        ?.addEventListener("click", applyActivityFilters);

    document.getElementById("clearActivityFilters")
        ?.addEventListener("click", clearActivityFilters);

    document.getElementById("activitySearchInput")
        ?.addEventListener("keydown", event => {
            if (event.key === "Enter") {
                applyActivityFilters();
            }
        });

    document.getElementById("closeActivityModal")
        ?.addEventListener("click", closeActivityModal);

    document.getElementById("closeActivityModalFooter")
        ?.addEventListener("click", closeActivityModal);

    document.getElementById("activityDetailsModal")
        ?.addEventListener("click", event => {

            if (event.target.id === "activityDetailsModal") {
                closeActivityModal();
            }

        });

});


async function initializeActivityMonitoring() {

    await loadActivityMonitoring();

}


// =========================================
// LOAD ALL MODULE DATA
// =========================================

async function loadActivityMonitoring() {

    const refreshButton =
        document.getElementById("activityRefreshButton");

    if (refreshButton) {
        refreshButton.disabled = true;
        refreshButton.textContent = "Refreshing...";
    }

    try {

        await Promise.all([
            loadActivityStats(),
            loadActivityTrends(),
            loadActivityTypes(),
            loadActivityRecords()
        ]);

        updateConnectionStatus(true);

        const updated = document.getElementById("activityLastUpdated");

        if (updated) {
            updated.textContent =
                "Last updated: " + new Date().toLocaleString();
        }

    } catch (error) {

        console.error("Activity monitoring error:", error);

        updateConnectionStatus(false);

    } finally {

        if (refreshButton) {
            refreshButton.disabled = false;
            refreshButton.textContent = "↻ Refresh";
        }

    }

}


// =========================================
// CONNECTION STATUS
// =========================================

function updateConnectionStatus(connected) {

    const status =
        document.getElementById("activityConnectionStatus");

    const indicator = document.querySelector(
        ".connection-indicator"
    );

    if (!status || !indicator) return;

    indicator.classList.remove(
        "connected",
        "disconnected"
    );

    if (connected) {

        status.textContent = "Database Connected";
        indicator.classList.add("connected");

    } else {

        status.textContent = "Database Disconnected";
        indicator.classList.add("disconnected");

    }

}


// =========================================
// FETCH HELPER
// =========================================

async function fetchActivityData(url) {

    const response = await fetch(url, {
        method: "GET",
        headers: {
            "Accept": "application/json"
        }
    });

    if (!response.ok) {
        throw new Error("Server returned HTTP " + response.status);
    }

    return await response.json();

}


// =========================================
// 1. LOAD STATISTICS
// =========================================

async function loadActivityStats() {

    try {

        const data = await fetchActivityData(
            `${API}/stats`
        );

        if (!data.databaseConnected) {
            throw new Error(data.error || "Database unavailable");
        }

        setText("totalActivities", data.totalActivities);
        setText("successfulLogins", data.successfulLogins);
        setText("failedLogins", data.failedLogins);
        setText("suspiciousActivities", data.suspiciousActivities);

    } catch (error) {

        console.error("Statistics error:", error);

        setText("totalActivities", "--");
        setText("successfulLogins", "--");
        setText("failedLogins", "--");
        setText("suspiciousActivities", "--");

        throw error;

    }

}


// =========================================
// 2. LOAD ACTIVITY TRENDS
// =========================================

async function loadActivityTrends() {

    try {

        const data = await fetchActivityData(
            `${API}/trends`
        );

        if (!data.databaseConnected) {
            throw new Error(data.error || "Unable to load trends");
        }

        renderActivityTrendChart(data);

    } catch (error) {

        console.error("Activity trend error:", error);

        throw error;

    }

}


function renderActivityTrendChart(data) {

    const canvas = document.getElementById(
        "activityTrendChart"
    );

    if (!canvas || typeof Chart === "undefined") return;

    if (activityTrendChart) {
        activityTrendChart.destroy();
    }

    activityTrendChart = new Chart(canvas, {

        type: "line",

        data: {

            labels: data.labels,

            datasets: [

                {
                    label: "Total Activities",
                    data: data.totalActivities,

                    borderColor: "#3985ff",
                    backgroundColor: "rgba(57,133,255,.12)",

                    borderWidth: 2,
                    tension: .35,
                    fill: true,

                    pointRadius: 3,
                    pointHoverRadius: 6
                },

                {
                    label: "Suspicious Activities",
                    data: data.suspiciousActivities,

                    borderColor: "#ff5268",
                    backgroundColor: "rgba(255,82,104,.08)",

                    borderWidth: 2,
                    tension: .35,
                    fill: false,

                    pointRadius: 3,
                    pointHoverRadius: 6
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
                    labels: {
                        color: "#a7b5ca",
                        usePointStyle: true,
                        padding: 18,
                        font: {
                            size: 10
                        }
                    }
                }

            },

            scales: {

                x: {
                    grid: {
                        color: "rgba(132,150,178,.08)"
                    },

                    ticks: {
                        color: "#8496b2",
                        font: {
                            size: 9
                        }
                    }
                },

                y: {
                    beginAtZero: true,

                    ticks: {
                        precision: 0,
                        color: "#8496b2",
                        font: {
                            size: 9
                        }
                    },

                    grid: {
                        color: "rgba(132,150,178,.08)"
                    }
                }

            }

        }

    });

}


// =========================================
// 3. LOAD ACTIVITY TYPES
// =========================================

async function loadActivityTypes() {

    try {

        const data = await fetchActivityData(
            `${API}/types`
        );

        if (!data.databaseConnected) {
            throw new Error(data.error || "Unable to load types");
        }

        renderActivityTypeChart(data.types);

        populateActivityTypeFilter(data.types);

    } catch (error) {

        console.error("Activity type error:", error);

        throw error;

    }

}


function renderActivityTypeChart(types) {

    const canvas = document.getElementById(
        "activityTypeChart"
    );

    const legend = document.getElementById(
        "activityTypeLegend"
    );

    if (!canvas || typeof Chart === "undefined") return;

    if (activityTypeChart) {
        activityTypeChart.destroy();
    }

    const labels = types.map(item => item.activityType);
    const values = types.map(item => item.total);

    activityTypeChart = new Chart(canvas, {

        type: "doughnut",

        data: {

            labels: labels,

            datasets: [{

                data: values,

                backgroundColor: chartColors.slice(
                    0,
                    labels.length
                ),

                borderColor: "#111e31",
                borderWidth: 3,
                hoverOffset: 7

            }]

        },

        options: {

            responsive: true,
            maintainAspectRatio: false,

            cutout: "68%",

            plugins: {

                legend: {
                    display: false
                }

            }

        }

    });


    if (legend) {

        legend.innerHTML = types.map((item, index) => {

            return `
                <div class="legend-item">
                    <span class="legend-color"
                        style="background:${chartColors[index % chartColors.length]}">
                    </span>

                    <span>
                        ${escapeHTML(item.activityType)}
                        (${Number(item.total)})
                    </span>
                </div>
            `;

        }).join("");

    }

}


function populateActivityTypeFilter(types) {

    const select = document.getElementById(
        "activityTypeFilter"
    );

    if (!select) return;

    const selectedValue = select.value;

    select.innerHTML =
        '<option value="">All Activity Types</option>';

    types.forEach(item => {

        const option = document.createElement("option");

        option.value = item.activityType;
        option.textContent = item.activityType;

        select.appendChild(option);

    });

    if (types.some(item =>
        item.activityType === selectedValue
    )) {
        select.value = selectedValue;
    }

}


// =========================================
// 4. LOAD ACTIVITY RECORDS
// =========================================

async function loadActivityRecords(filters = {}) {

    const params = new URLSearchParams();

    Object.entries(filters).forEach(([key, value]) => {

        if (value) {
            params.append(key, value);
        }

    });

    const query = params.toString();

    const url = query
        ? `${API}/records?${query}`
        : `${API}/records`;

    const tbody = document.getElementById(
        "activityTableBody"
    );

    if (tbody) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="activity-loading">
                    Loading activity records...
                </td>
            </tr>
        `;
    }

    try {

        const data = await fetchActivityData(url);

        if (!data.databaseConnected) {
            throw new Error(data.error || "Unable to load records");
        }

        allActivityRecords = data.activities || [];

        renderActivityTable(allActivityRecords);

        setText(
            "activityRecordCount",
            `${data.totalRecords} records`
        );

    } catch (error) {

        console.error("Activity records error:", error);

        if (tbody) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" class="activity-error">
                        Unable to load activity records.
                    </td>
                </tr>
            `;
        }

        setText("activityRecordCount", "0 records");

        throw error;

    }

}


// =========================================
// 5. RENDER ACTIVITY TABLE
// =========================================

function renderActivityTable(activities) {

    const tbody = document.getElementById(
        "activityTableBody"
    );

    if (!tbody) return;

    if (!activities || activities.length === 0) {

        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="activity-empty">
                    No activity records found.
                </td>
            </tr>
        `;

        return;

    }

    tbody.innerHTML = activities.map(activity => {

        const suspicious =
            activity.classification === "SUSPICIOUS";

        const classification = suspicious
            ? "Suspicious"
            : "Normal";

        return `

            <tr>

                <td class="activity-id">
                    #${Number(activity.id)}
                </td>

                <td class="activity-username">
                    ${escapeHTML(activity.username)}
                </td>

                <td>
                    <span class="activity-type-badge">
                        ${escapeHTML(activity.activityType)}
                    </span>
                </td>

                <td class="activity-ip">
                    ${escapeHTML(activity.ipAddress || "N/A")}
                </td>

                <td>
                    ${escapeHTML(activity.timestamp)}
                </td>

                <td>
                    <span class="classification-badge ${suspicious ? "suspicious" : "normal"}">
                        ${classification}
                    </span>
                </td>

                <td>
                    <button
                        class="view-activity-button"
                        data-activity-id="${Number(activity.id)}">
                        View
                    </button>
                </td>

            </tr>

        `;

    }).join("");

}


// =========================================
// 6. ADVANCED FILTERS
// =========================================

async function applyActivityFilters() {

    const search = document.getElementById(
        "activitySearchInput"
    )?.value.trim() || "";

    const activityType = document.getElementById(
        "activityTypeFilter"
    )?.value || "";

    const security = document.getElementById(
        "activitySecurityFilter"
    )?.value || "";

    const startDate = document.getElementById(
        "activityStartDate"
    )?.value || "";

    const endDate = document.getElementById(
        "activityEndDate"
    )?.value || "";


    if (startDate && endDate && startDate > endDate) {

        alert("Start date cannot be later than end date.");

        return;

    }

    await loadActivityRecords({

        search: search,
        activityType: activityType,
        security: security,
        startDate: startDate,
        endDate: endDate

    });

}


async function clearActivityFilters() {

    document.getElementById(
        "activitySearchInput"
    ).value = "";

    document.getElementById(
        "activityTypeFilter"
    ).value = "";

    document.getElementById(
        "activitySecurityFilter"
    ).value = "";

    document.getElementById(
        "activityStartDate"
    ).value = "";

    document.getElementById(
        "activityEndDate"
    ).value = "";

    await loadActivityRecords();

}


// =========================================
// 7. ACTIVITY DETAILS
// =========================================

document.addEventListener("click", event => {

    const button = event.target.closest(
        ".view-activity-button"
    );

    if (!button) return;

    const id = Number(button.dataset.activityId);

    if (Number.isInteger(id) && id > 0) {
        showActivityDetails(id);
    }

});


async function showActivityDetails(id) {

    const modal = document.getElementById(
        "activityDetailsModal"
    );

    const content = document.getElementById(
        "activityModalContent"
    );

    if (!modal || !content) return;

    content.innerHTML = `
        <p class="activity-loading">
            Loading activity details...
        </p>
    `;

    modal.classList.add("active");

    try {

        const data = await fetchActivityData(
            `${API}/records/${id}`
        );

        if (!data.success) {
            throw new Error(data.message || "Record not found");
        }

        const fields = [

            ["Activity ID", "#" + data.id],

            ["Username", data.username],

            ["Activity Type", data.activityType],

            ["Description", data.description || "N/A"],

            ["IP Address", data.ipAddress || "N/A"],

            ["Timestamp", data.timestamp],

            ["Classification", data.classification]

        ];

        content.innerHTML = fields.map(([label, value]) => {

            return `
                <div class="detail-row">

                    <span class="detail-label">
                        ${escapeHTML(label)}
                    </span>

                    <span class="detail-value">
                        ${escapeHTML(value)}
                    </span>

                </div>
            `;

        }).join("");

    } catch (error) {

        console.error("Activity details error:", error);

        content.innerHTML = `
            <p class="activity-error">
                Unable to retrieve activity details.
            </p>
        `;

    }

}


function closeActivityModal() {

    document.getElementById(
        "activityDetailsModal"
    )?.classList.remove("active");

}


// =========================================
// 8. COMMON HELPERS
// =========================================

function setText(id, value) {

    const element = document.getElementById(id);

    if (element) {
        element.textContent = value ?? "--";
    }

}


function escapeHTML(value) {

    return String(value ?? "").replace(
        /[&<>"']/g,
        character => ({

            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"

        })[character]
    );

}

// =========================================
// CHART THEME SUPPORT
// =========================================

function updateActivityChartTheme() {

    const isLight = document.body.classList.contains("light-theme");

    const textColor = isLight ? "#475569" : "#a7b5ca";
    const tickColor = isLight ? "#64748b" : "#8496b2";
    const gridColor = isLight
        ? "rgba(100,116,139,.15)"
        : "rgba(132,150,178,.08)";

    if (activityTrendChart) {

        activityTrendChart.options.plugins.legend.labels.color = textColor;

        activityTrendChart.options.scales.x.ticks.color = tickColor;
        activityTrendChart.options.scales.y.ticks.color = tickColor;

        activityTrendChart.options.scales.x.grid.color = gridColor;
        activityTrendChart.options.scales.y.grid.color = gridColor;

        activityTrendChart.update();
    }

    if (activityTypeChart) {
        activityTypeChart.data.datasets[0].borderColor =
            isLight ? "#ffffff" : "#111e31";

        activityTypeChart.update();
    }
}

// Detect theme changes from the shared dashboard
const activityThemeObserver = new MutationObserver(() => {
    updateActivityChartTheme();
});

activityThemeObserver.observe(document.body, {
    attributes: true,
    attributeFilter: ["class"]
});

document.addEventListener("DOMContentLoaded", () => {
    updateActivityChartTheme();
});
// =====================================
// DARK / LIGHT THEME
// =====================================

document.addEventListener("DOMContentLoaded", () => {

    const themeToggle = document.getElementById("themeToggle");

    function applySavedTheme() {
        const savedTheme = localStorage.getItem("rakshaq-theme");

        document.body.classList.toggle(
            "light-theme",
            savedTheme === "light"
        );

        updateThemeButton();
    }

    function updateThemeButton() {
        if (!themeToggle) return;

        const isLight = document.body.classList.contains("light-theme");

        themeToggle.innerHTML = isLight
            ? '<i class="fas fa-moon"></i><span>Dark Mode</span>'
            : '<i class="fas fa-sun"></i><span>Light Mode</span>';
    }

    applySavedTheme();

    if (themeToggle) {
        themeToggle.addEventListener("click", () => {

            document.body.classList.toggle("light-theme");

            const isLight =
                document.body.classList.contains("light-theme");

            localStorage.setItem(
                "rakshaq-theme",
                isLight ? "light" : "dark"
            );

            updateThemeButton();
        });
    }
});