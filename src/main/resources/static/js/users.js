
document.addEventListener("DOMContentLoaded", () => {

    const tableBody = document.getElementById("usersTableBody");
    const searchInput = document.getElementById("userSearch");
    const refreshButton = document.getElementById("refreshUsers");

    const addModal = document.getElementById("addUserModal");
    const editModal = document.getElementById("editUserModal");

    const addForm = document.getElementById("addUserForm");
    const editForm = document.getElementById("editUserForm");

    let allUsers = [];
    let editingUsername = null;
    // =====================================
// DARK / LIGHT THEME
// =====================================

const themeToggle = document.getElementById("themeToggle");

function applySavedTheme() {
    const savedTheme = localStorage.getItem("rakshaq-theme");

    document.body.classList.toggle(
        "light-theme",
        savedTheme === "light"
    );

    if (themeToggle) {
        themeToggle.textContent =
            savedTheme === "light" ? "🌙 Dark Mode" : "☀️ Light Mode";
    }
}

applySavedTheme();

if (themeToggle) {
    themeToggle.addEventListener("click", () => {
        document.body.classList.toggle("light-theme");

        const isLight = document.body.classList.contains("light-theme");

        localStorage.setItem(
            "rakshaq-theme",
            isLight ? "light" : "dark"
        );

        themeToggle.textContent =
            isLight ? "🌙 Dark Mode" : "☀️ Light Mode";
    });
}


    // =====================================
    // LOAD USERS
    // =====================================

    async function loadUsers() {

        tableBody.innerHTML =
            '<tr><td colspan="5">Loading users...</td></tr>';

        try {

            const response = await fetch("/api/users");

            if (!response.ok) {
                throw new Error("Unable to retrieve users.");
            }

            const data = await response.json();

            if (data.databaseConnected !== true) {
                throw new Error(data.error || "Database connection failed.");
            }

            allUsers = data.users || [];

            document.getElementById("totalUsers").textContent =
                data.totalUsers;

            document.getElementById("adminUsers").textContent =
                allUsers.filter(user =>
                    user.role?.toUpperCase() === "ADMIN"
                ).length;

            document.getElementById("standardUsers").textContent =
                allUsers.filter(user =>
                    user.role?.toUpperCase() === "USER"
                ).length;

            document.getElementById("databaseStatus").textContent =
                "ONLINE";

            filterAndRenderUsers();

        } catch (error) {

            console.error("User loading error:", error);

            tableBody.innerHTML =
                '<tr><td colspan="5">Unable to load users.</td></tr>';

            document.getElementById("databaseStatus").textContent =
                "ERROR";
        }
    }


    // =====================================
    // RENDER USERS
    // =====================================

    function renderUsers(users) {

        tableBody.replaceChildren();

        if (users.length === 0) {

            const row = document.createElement("tr");
            const cell = document.createElement("td");

            cell.colSpan = 5;
            cell.textContent = "No users found.";

            row.appendChild(cell);
            tableBody.appendChild(row);

            return;
        }

        users.forEach(user => {

            const row = document.createElement("tr");

            const username = document.createElement("td");
            username.textContent = user.username;

            const roleCell = document.createElement("td");
            const roleBadge = document.createElement("span");

            roleBadge.className = "severity medium";
            roleBadge.textContent = user.role;

            roleCell.appendChild(roleBadge);

            const ipCell = document.createElement("td");
            ipCell.textContent = user.normalIp || "Not available";

            const statusCell = document.createElement("td");
            const statusBadge = document.createElement("span");

            statusBadge.className = "alert-status";
            statusBadge.textContent = "REGISTERED";

            statusCell.appendChild(statusBadge);

            // ACTION BUTTONS

            const actionsCell = document.createElement("td");
            actionsCell.className = "user-actions";

            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.className = "edit-user-button";
            editButton.textContent = "Edit";

            editButton.addEventListener("click", () => {
                openEditModal(user);
            });

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.className = "delete-user-button";
            deleteButton.textContent = "Delete";

            deleteButton.addEventListener("click", () => {
                deleteUser(user.username);
            });

            actionsCell.append(editButton, deleteButton);

            row.append(
                username,
                roleCell,
                ipCell,
                statusCell,
                actionsCell
            );

            tableBody.appendChild(row);
        });
    }


    // =====================================
    // SEARCH
    // =====================================

    function filterAndRenderUsers() {

        const query = searchInput.value.trim().toLowerCase();

        const filteredUsers = allUsers.filter(user => {

            return (
                (user.username || "").toLowerCase().includes(query) ||
                (user.role || "").toLowerCase().includes(query) ||
                (user.normalIp || "").toLowerCase().includes(query)
            );
        });

        renderUsers(filteredUsers);
    }

    searchInput.addEventListener("input", filterAndRenderUsers);


    // =====================================
    // ADD USER
    // =====================================

    document.getElementById("addUserButton")
        .addEventListener("click", () => {

            addForm.reset();
            document.getElementById("addUserMessage").textContent = "";
            addModal.classList.add("show");
        });

    function closeAddModal() {
        addModal.classList.remove("show");
        addForm.reset();
    }

    document.getElementById("closeUserModal")
        .addEventListener("click", closeAddModal);

    document.getElementById("cancelUserButton")
        .addEventListener("click", closeAddModal);


    addForm.addEventListener("submit", async event => {

        event.preventDefault();

        const saveButton = document.getElementById("saveUserButton");
        const message = document.getElementById("addUserMessage");

        saveButton.disabled = true;
        saveButton.textContent = "Adding...";

        try {

            const userData = {
                username: document.getElementById("newUsername").value.trim(),
                role: document.getElementById("newRole").value,
                normalIp: document.getElementById("newNormalIp").value.trim()
            };

            const response = await fetch("/api/users", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(userData)
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Unable to add user.");
            }

            message.textContent = result.message;
            message.className = "modal-message success";

            await loadUsers();

            setTimeout(closeAddModal, 800);

        } catch (error) {

            message.textContent = error.message;
            message.className = "modal-message error";

        } finally {

            saveButton.disabled = false;
            saveButton.textContent = "Add User";
        }
    });


    // =====================================
    // OPEN EDIT MODAL
    // =====================================

    function openEditModal(user) {

        editingUsername = user.username;

        document.getElementById("editUsername").value =
            user.username;

        document.getElementById("editRole").value =
            user.role;

        document.getElementById("editNormalIp").value =
            user.normalIp;

        document.getElementById("editUserMessage").textContent = "";

        editModal.classList.add("show");
    }

    function closeEditModal() {

        editModal.classList.remove("show");
        editForm.reset();
        editingUsername = null;
    }

    document.getElementById("closeEditModal")
        .addEventListener("click", closeEditModal);

    document.getElementById("cancelEditButton")
        .addEventListener("click", closeEditModal);


    // =====================================
    // UPDATE USER
    // =====================================

    editForm.addEventListener("submit", async event => {

        event.preventDefault();

        if (!editingUsername) return;

        const button = document.getElementById("updateUserButton");
        const message = document.getElementById("editUserMessage");

        button.disabled = true;
        button.textContent = "Saving...";

        try {

            const updatedUser = {
                username: document.getElementById("editUsername").value.trim(),
                role: document.getElementById("editRole").value,
                normalIp: document.getElementById("editNormalIp").value.trim()
            };

            const response = await fetch(
                "/api/users/" + encodeURIComponent(editingUsername),
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(updatedUser)
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Unable to update user.");
            }

            message.textContent = result.message;
            message.className = "modal-message success";

            await loadUsers();

            setTimeout(closeEditModal, 800);

        } catch (error) {

            message.textContent = error.message;
            message.className = "modal-message error";

        } finally {

            button.disabled = false;
            button.textContent = "Save Changes";
        }
    });


    // =====================================
    // DELETE USER
    // =====================================

    async function deleteUser(username) {

        const confirmed = window.confirm(
            `Are you sure you want to delete user "${username}"? This action cannot be undone.`
        );

        if (!confirmed) return;

        try {

            const response = await fetch(
                "/api/users/" + encodeURIComponent(username),
                {
                    method: "DELETE"
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Unable to delete user.");
            }

            alert("User deleted successfully.");

            await loadUsers();

        } catch (error) {

            alert(error.message);
            console.error("Delete user error:", error);
        }
    }


    // =====================================
    // REFRESH
    // =====================================

    refreshButton.addEventListener("click", loadUsers);


    // =====================================
    // INITIALIZE
    // =====================================

    loadUsers();

});
