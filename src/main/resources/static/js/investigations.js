
let investigationStatusChart = null;
let allInvestigations = [];

document.addEventListener("DOMContentLoaded", () => {
    loadInvestigations();

    const refreshButton = document.getElementById("refreshInvestigations");
    const searchInput = document.getElementById("investigationSearch");
    const severityFilter = document.getElementById("severityFilter");
    const statusFilter = document.getElementById("statusFilter");
    const closeModal = document.getElementById("closeCaseModal");
    const themeToggle = document.getElementById("themeToggle");

    refreshButton.addEventListener("click", loadInvestigations);

    searchInput.addEventListener("input", renderInvestigationTable);
    severityFilter.addEventListener("change", renderInvestigationTable);
    statusFilter.addEventListener("change", renderInvestigationTable);

    closeModal.addEventListener("click", () => {
        document.getElementById("caseModal").classList.remove("show");
    });

    document.getElementById("caseModal").addEventListener("click", (event) => {
        if (event.target.id === "caseModal") {
            event.currentTarget.classList.remove("show");
        }
    });

    if (themeToggle) {
        const savedTheme = localStorage.getItem("rakshaq-theme");

        if (savedTheme === "light") {
            document.body.classList.add("light-theme");
            themeToggle.textContent = "☾";
        }

        themeToggle.addEventListener("click", () => {
            document.body.classList.toggle("light-theme");

            const isLight = document.body.classList.contains("light-theme");

            localStorage.setItem("rakshaq-theme", isLight ? "light" : "dark");
            themeToggle.textContent = isLight ? "☾" : "☼";
        });
    }
});


async function loadInvestigations() {

    const tableBody = document.getElementById("investigationTableBody");
    const message = document.getElementById("investigationMessage");

    tableBody.innerHTML = `
        <tr>
            <td colspan="7">Loading investigation records...</td>
        </tr>
    `;

    message.textContent = "";

    try {

        const response = await fetch("/api/investigations");

        if (!response.ok) {
            throw new Error("Unable to retrieve investigation records.");
        }

        const data = await response.json();

        if (!data.databaseConnected) {
            throw new Error(data.message || "Database connection failed.");
        }

        allInvestigations = Array.isArray(data.investigations)
            ? data.investigations
            : [];

        updateMetrics(data);
        updateHealthPanel(data);
        updateStatusChart(data);
        renderTimeline();
        renderInvestigationTable();

        message.textContent = "Investigation data loaded successfully.";

    } catch (error) {

        console.error("Investigation loading error:", error);

        tableBody.innerHTML = `
            <tr>
                <td colspan="7">Unable to load investigation records.</td>
            </tr>
        `;

        document.getElementById("healthDatabaseStatus").textContent =
            "DATABASE ERROR";

        document.getElementById("healthDatabaseStatus").classList.add("error");

        message.textContent = error.message;
    }
}


function updateMetrics(data) {

    document.getElementById("totalInvestigations").textContent =
        data.totalInvestigations ?? 0;

    document.getElementById("investigatingCount").textContent =
        data.investigating ?? 0;

    document.getElementById("resolvedCount").textContent =
        data.resolved ?? 0;

    document.getElementById("highSeverityCount").textContent =
        data.highSeverity ?? 0;

    document.getElementById("recordCount").textContent =
        `${allInvestigations.length} RECORDS`;
}


function updateHealthPanel(data) {

    const total = Number(data.totalInvestigations) || 0;
    const resolved = Number(data.resolved) || 0;
    const investigating = Number(data.investigating) || 0;
    const closed = Number(data.closed) || 0;

    const resolutionRate = total === 0
        ? 0
        : Math.round((resolved / total) * 100);

    document.getElementById("healthScore").textContent =
        `${resolutionRate}%`;

    document.getElementById("healthInvestigating").textContent =
        investigating;

    document.getElementById("healthResolved").textContent =
        resolved;

    document.getElementById("healthClosed").textContent =
        closed;

    document.getElementById("healthRing").style.background =
        `conic-gradient(#20c997 ${resolutionRate * 3.6}deg, #26364c ${resolutionRate * 3.6}deg 360deg)`;

    const databaseStatus = document.getElementById("healthDatabaseStatus");

    databaseStatus.textContent = "DATABASE CONNECTED";
    databaseStatus.classList.remove("error");
}


function updateStatusChart(data) {

    const canvas = document.getElementById("investigationStatusChart");

    if (!canvas || typeof Chart === "undefined") {
        return;
    }

    const chartData = [
        Number(data.investigating) || 0,
        Number(data.resolved) || 0,
        Number(data.closed) || 0,
        allInvestigations.filter(item =>
            String(item.status || "").toUpperCase() === "PENDING"
        ).length
    ];

    if (investigationStatusChart) {
        investigationStatusChart.destroy();
    }

    investigationStatusChart = new Chart(canvas, {
        type: "doughnut",

        data: {
            labels: [
                "Investigating",
                "Resolved",
                "Closed",
                "Pending"
            ],

            datasets: [{
                data: chartData,
                backgroundColor: [
                    "#ffad42",
                    "#20c997",
                    "#3985ff",
                    "#8496b2"
                ],
                borderColor: "#111e31",
                borderWidth: 4,
                hoverOffset: 8
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "72%",

            plugins: {
                legend: {
                    position: "bottom",
                    labels: {
                        color: getComputedStyle(document.body)
                            .getPropertyValue("--muted").trim(),
                        padding: 18,
                        usePointStyle: true,
                        pointStyle: "circle",
                        font: {
                            size: 11
                        }
                    }
                },

                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return ` ${context.label}: ${context.raw}`;
                        }
                    }
                }
            }
        }
    });
}


function renderTimeline() {

    const timeline = document.getElementById("investigationTimeline");

    if (allInvestigations.length === 0) {
        timeline.innerHTML = `
            <div class="timeline-empty">
                No investigation activity recorded.
            </div>
        `;
        return;
    }

    timeline.innerHTML = allInvestigations
        .slice(0, 5)
        .map(item => {

            const status = String(item.status || "UNKNOWN").toLowerCase();

            return `
                <div class="timeline-item">

                    <div class="timeline-marker ${escapeHtml(status)}"></div>

                    <div class="timeline-content">

                        <div class="timeline-title-row">
                            <strong>Case #${escapeHtml(item.id)}</strong>
                            <span class="investigation-status ${escapeHtml(status)}">
                                ${escapeHtml(item.status || "UNKNOWN")}
                            </span>
                        </div>

                        <p>
                            ${escapeHtml(item.alertType || "Unknown incident")}
                            involving
                            <strong>${escapeHtml(item.username || "Unknown user")}</strong>
                        </p>

                        <small>
                            Last updated: ${escapeHtml(item.updatedAt || "Not available")}
                        </small>

                    </div>

                </div>
            `;
        })
        .join("");
}


function renderInvestigationTable() {

    const tableBody = document.getElementById("investigationTableBody");

    const search = document.getElementById("investigationSearch")
        .value.trim().toLowerCase();

    const severity = document.getElementById("severityFilter")
        .value.toUpperCase();

    const status = document.getElementById("statusFilter")
        .value.toUpperCase();

    const filtered = allInvestigations.filter(item => {

        const searchableText = [
            item.id,
            item.username,
            item.alertType,
            item.description,
            item.status,
            item.severity
        ].join(" ").toLowerCase();

        const matchesSearch = searchableText.includes(search);

        const matchesSeverity = severity === "ALL" ||
            String(item.severity || "").toUpperCase() === severity;

        const matchesStatus = status === "ALL" ||
            String(item.status || "").toUpperCase() === status;

        return matchesSearch && matchesSeverity && matchesStatus;
    });

    if (filtered.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="7">No matching investigation records found.</td>
            </tr>
        `;

        return;
    }

    tableBody.innerHTML = filtered.map(item => {

        const severityClass = String(item.severity || "unknown").toLowerCase();
        const statusClass = String(item.status || "unknown").toLowerCase();

        return `
            <tr>

                <td>
                    <strong>#${escapeHtml(item.id)}</strong>
                </td>

                <td>${escapeHtml(item.username || "Unknown")}</td>

                <td>
                    <strong>${escapeHtml(item.alertType || "Unknown incident")}</strong>
                </td>

                <td>
                    <span class="severity ${escapeHtml(severityClass)}">
                        ${escapeHtml(item.severity || "UNKNOWN")}
                    </span>
                </td>

                <td>
                    <span class="investigation-status ${escapeHtml(statusClass)}">
                        ${escapeHtml(item.status || "UNKNOWN")}
                    </span>
                </td>

                <td>${escapeHtml(item.updatedAt || "Not available")}</td>

                <td>
                    <button
                        class="case-view-button"
                        data-case-id="${escapeHtml(item.id)}">
                        View Case
                    </button>
                </td>

            </tr>
        `;
    }).join("");

    tableBody.querySelectorAll(".case-view-button").forEach(button => {

        button.addEventListener("click", () => {
            openCaseDetails(button.dataset.caseId);
        });

    });
}


function openCaseDetails(caseId) {

    const item = allInvestigations.find(
        investigation => String(investigation.id) === String(caseId)
    );

    if (!item) {
        return;
    }

    document.getElementById("caseModalSubtitle").textContent =
        `Investigation Case #${item.id}`;

    document.getElementById("caseDetailsContent").innerHTML = `

        <div class="case-detail-row">
            <span>Case ID</span>
            <strong>#${escapeHtml(item.id)}</strong>
        </div>

        <div class="case-detail-row">
            <span>Username</span>
            <strong>${escapeHtml(item.username || "Unknown")}</strong>
        </div>

        <div class="case-detail-row">
            <span>Incident Type</span>
            <strong>${escapeHtml(item.alertType || "Unknown")}</strong>
        </div>

        <div class="case-detail-row">
            <span>Severity</span>
            <span class="severity ${escapeHtml(String(item.severity || "").toLowerCase())}">
                ${escapeHtml(item.severity || "UNKNOWN")}
            </span>
        </div>

        <div class="case-detail-row">
            <span>Status</span>
            <strong>${escapeHtml(item.status || "UNKNOWN")}</strong>
        </div>

        <div class="case-detail-block">
            <span>Description</span>
            <p>${escapeHtml(item.description || "No description available.")}</p>
        </div>

        <div class="case-detail-block">
            <span>Investigation Notes</span>
            <p>${escapeHtml(item.notes || "No notes recorded.")}</p>
        </div>

        <div class="case-detail-block">
            <span>Original Alert Time</span>
            <p>${escapeHtml(item.alertTimestamp || "Not available")}</p>
        </div>

        <div class="case-detail-block">
            <span>Last Updated</span>
            <p>${escapeHtml(item.updatedAt || "Not available")}</p>
        </div>

    `;

    document.getElementById("caseModal").classList.add("show");
}


function escapeHtml(value) {

    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}
