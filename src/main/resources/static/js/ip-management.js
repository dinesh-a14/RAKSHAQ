
let ipDistributionChart = null;
let allIpRecords = [];

document.addEventListener("DOMContentLoaded", () => {
    initializeTheme();
    initializeIpModal();

    const refreshButton = document.getElementById("ipRefreshButton");
    const searchInput = document.getElementById("ipSearchInput");
    const statusFilter = document.getElementById("ipStatusFilter");

    if (refreshButton) {
        refreshButton.addEventListener("click", loadIpManagement);
    }

    if (searchInput) {
        searchInput.addEventListener("input", filterIpRecords);
    }

    if (statusFilter) {
        statusFilter.addEventListener("change", filterIpRecords);
    }

    loadIpManagement();
});


// =========================================
// THEME MANAGEMENT
// =========================================

function initializeTheme() {
    const themeToggle = document.getElementById("themeToggle");
    const savedTheme = localStorage.getItem("rakshaq-theme") || "dark";

    document.body.classList.toggle("light-theme", savedTheme === "light");

    if (themeToggle) {
        themeToggle.addEventListener("click", () => {
            const isLight = document.body.classList.toggle("light-theme");

            localStorage.setItem(
                "rakshaq-theme",
                isLight ? "light" : "dark"
            );
        });
    }
}


// =========================================
// LOAD IP DATA
// =========================================

async function loadIpManagement() {
    const connectionStatus = document.getElementById("ipConnectionStatus");

    try {
        if (connectionStatus) {
            connectionStatus.textContent = "CONNECTING...";
        }

        const response = await fetch("/api/ip", {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("Failed to load IP records.");
        }

        const data = await response.json();

        if (!data.databaseConnected) {
            throw new Error(data.error || "Database connection failed.");
        }

        allIpRecords = data.ips || [];

        updateIpStatistics(data);
        filterIpRecords();
        renderIpChart(data);
        updateProtectionStatus(data);

        if (connectionStatus) {
            connectionStatus.textContent = "DATABASE CONNECTED";
        }

        const lastUpdated = document.getElementById("ipLastUpdated");

        if (lastUpdated) {
            lastUpdated.textContent =
                "LAST UPDATED: " + new Date().toLocaleTimeString();
        }

    } catch (error) {
        console.error("IP Management Error:", error);

        if (connectionStatus) {
            connectionStatus.textContent = "CONNECTION FAILED";
        }

        const tableBody = document.getElementById("ipTableBody");

        if (tableBody) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="5">Unable to load IP records.</td>
                </tr>
            `;
        }
    }
}


// =========================================
// UPDATE STATISTICS
// =========================================

function updateIpStatistics(data) {
    setText("totalIpCount", data.totalIps ?? 0);
    setText("trustedIpCount", data.trustedIps ?? 0);
    setText("blockedIpCount", data.blockedIps ?? 0);
    setText("suspiciousIpCount", data.suspiciousIps ?? 0);
}


// =========================================
// RENDER IP TABLE
// =========================================

function renderIpTable(records) {
    const tableBody = document.getElementById("ipTableBody");

    if (!tableBody) return;

    if (records.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="5">No IP addresses found.</td>
            </tr>
        `;

        updateRecordCount(0);
        return;
    }

    tableBody.innerHTML = records.map(ip => {
        const status = (ip.status || "UNKNOWN").toUpperCase();

        return `
            <tr>
                <td>${escapeHtml(ip.ipAddress)}</td>
                <td>${escapeHtml(ip.username)}</td>
                <td>
                    <span class="ip-status-badge ${getStatusClass(status)}">
                        ${escapeHtml(status)}
                    </span>
                </td>
                <td>${escapeHtml(ip.description || "No description")}</td>
                <td>
                    <span class="ip-record-indicator">DATABASE RECORD</span>
                </td>
            </tr>
        `;
    }).join("");

    updateRecordCount(records.length);
}


// =========================================
// SEARCH AND FILTER
// =========================================

function filterIpRecords() {
    const searchValue =
        (document.getElementById("ipSearchInput")?.value || "")
            .toLowerCase()
            .trim();

    const selectedStatus =
        document.getElementById("ipStatusFilter")?.value || "ALL";

    const filteredRecords = allIpRecords.filter(ip => {
        const matchesSearch =
            (ip.ipAddress || "").toLowerCase().includes(searchValue) ||
            (ip.username || "").toLowerCase().includes(searchValue) ||
            (ip.description || "").toLowerCase().includes(searchValue);

        const matchesStatus =
            selectedStatus === "ALL" ||
            (ip.status || "").toUpperCase() === selectedStatus.toUpperCase();

        return matchesSearch && matchesStatus;
    });

    renderIpTable(filteredRecords);
}


// =========================================
// CHART
// =========================================

function renderIpChart(data) {
    const canvas = document.getElementById("ipDistributionChart");

    if (!canvas || typeof Chart === "undefined") return;

    const values = [
        Number(data.trustedIps) || 0,
        Number(data.blockedIps) || 0,
        Number(data.suspiciousIps) || 0
    ];

    const labels = ["Trusted", "Blocked", "Suspicious"];

    if (ipDistributionChart) {
        ipDistributionChart.destroy();
    }

    ipDistributionChart = new Chart(canvas, {
        type: "doughnut",

        data: {
            labels: labels,

            datasets: [{
                data: values,
                backgroundColor: ["#20D6A0", "#FF5268", "#A78BFA"],
                borderColor: "transparent",
                borderWidth: 0,
                hoverOffset: 8
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "70%",

            plugins: {
                legend: {
                    display: false
                }
            }
        }
    });

    renderChartLegend(labels, values);
}


// =========================================
// CHART LEGEND
// =========================================

function renderChartLegend(labels, values) {
    const legend = document.getElementById("ipDistributionLegend");

    if (!legend) return;

    const colors = ["#20D6A0", "#FF5268", "#A78BFA"];

    legend.innerHTML = labels.map((label, index) => `
        <div class="ip-legend-item">
            <span class="ip-legend-dot"
                style="background:${colors[index]}"></span>
            <span>${label}</span>
            <strong>${values[index]}</strong>
        </div>
    `).join("");
}


// =========================================
// PROTECTION STATUS
// =========================================

function updateProtectionStatus(data) {
    const protectionStatus =
        document.getElementById("ipProtectionStatus");

    if (!protectionStatus) return;

    if (Number(data.blockedIps) > 0 ||
        Number(data.suspiciousIps) > 0) {

        protectionStatus.textContent = "ATTENTION REQUIRED";

    } else {

        protectionStatus.textContent =
            "NO BLOCKED OR SUSPICIOUS IPS";
    }
}


// =========================================
// STATUS CSS CLASS
// =========================================

function getStatusClass(status) {
    switch (status) {
        case "TRUSTED":
            return "trusted";

        case "BLOCKED":
            return "blocked";

        case "SUSPICIOUS":
            return "suspicious";

        default:
            return "unknown";
    }
}


// =========================================
// HELPERS
// =========================================

function setText(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent = value;
    }
}

function updateRecordCount(count) {
    setText("ipRecordCount", count + " RECORDS");
}

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[character];
    });
}


// =========================================
// ADD IP MODAL AND BACKEND INTEGRATION
// =========================================


function initializeIpModal() {

    const modal = document.getElementById("addIpModal");
    const openButton = document.getElementById("addIpButton");
    const closeButton = document.getElementById("closeAddIpModal");
    const cancelButton = document.getElementById("cancelAddIp");

    const form = document.getElementById("addIpForm");
    const message = document.getElementById("addIpMessage");

    if (!modal || !form) return;

    // OPEN MODAL
    if (openButton) {
        openButton.addEventListener("click", () => {
            modal.classList.add("active");

            if (message) {
                message.textContent = "";
                message.classList.remove("success");
            }
        });
    }

    // CLOSE MODAL
    function closeModal() {
        modal.classList.remove("active");
        form.reset();

        if (message) {
            message.textContent = "";
            message.classList.remove("success");
        }
    }

    if (closeButton) {
        closeButton.addEventListener("click", closeModal);
    }

    if (cancelButton) {
        cancelButton.addEventListener("click", closeModal);
    }

    // CLICK OUTSIDE TO CLOSE
    modal.addEventListener("click", event => {
        if (event.target === modal) {
            closeModal();
        }
    });

    // ESCAPE KEY
    document.addEventListener("keydown", event => {
        if (
            event.key === "Escape" &&
            modal.classList.contains("active")
        ) {
            closeModal();
        }
    });

    // REGISTER IP ADDRESS
    form.addEventListener("submit", async event => {

        event.preventDefault();

        const submitButton =
            form.querySelector('button[type="submit"]');

        const payload = {
            ipAddress: document.getElementById("newIpAddress").value.trim(),
            username: document.getElementById("newIpUsername").value.trim(),
            status: document.getElementById("newIpStatus").value,
            description: document.getElementById("newIpDescription").value.trim()
        };

        if (message) {
            message.textContent = "Registering IP address...";
            message.classList.remove("success");
        }

        if (submitButton) {
            submitButton.disabled = true;
        }

        try {

            const response = await fetch("/api/ip", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload)
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.message || "Unable to register IP address."
                );
            }

            if (message) {
                message.textContent = result.message;
                message.classList.add("success");
            }

            // REFRESH TABLE, STATISTICS AND CHART
            await loadIpManagement();

            // CLOSE AFTER SUCCESS
            setTimeout(closeModal, 1000);

        } catch (error) {

            console.error("Add IP Error:", error);

            if (message) {
                message.textContent = error.message;
                message.classList.remove("success");
            }

        } finally {

            if (submitButton) {
                submitButton.disabled = false;
            }
        }
    });
}
