const STORAGE_KEYS = {
    branches: "jixels.connect.branches",
    users: "jixels.connect.users",
    session: "jixels.connect.session",
    messages: "jixels.connect.messages",
    dms: "jixels.connect.dms",
    phones: "jixels.connect.phones"
};

const ROLE_EXECUTIVE = new Set(["Director", "General Manager"]);

const COUNTIES = [
    "Mombasa",
    "Kwale",
    "Kilifi",
    "Tana River",
    "Lamu",
    "Taita Taveta",
    "Garissa",
    "Wajir",
    "Mandera",
    "Marsabit",
    "Isiolo",
    "Meru",
    "Tharaka Nithi",
    "Embu",
    "Kitui",
    "Machakos",
    "Makueni",
    "Nyandarua",
    "Nyeri",
    "Kirinyaga",
    "Murang’a",
    "Kiambu",
    "Nairobi",
    "Nyamira",
    "Turkana",
    "West Pokot",
    "Samburu",
    "Trans Nzoia",
    "Uasin Gishu",
    "Elgeyo Marakwet",
    "Nandi",
    "Baringo",
    "Laikipia",
    "Nakuru",
    "Narok",
    "Kajiado",
    "Kericho",
    "Bomet",
    "Kakamega",
    "Vihiga",
    "Bungoma",
    "Busia",
    "Siaya",
    "Kisumu",
    "Homa Bay",
    "Migori",
    "Kisii"
];

const appState = {
    currentUser: null,
    selectedBranchId: "",
    selectedDmUserId: "",
    branchSearch: "",
    messageSearch: ""
};

function readJson(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return fallback;
        return JSON.parse(raw);
    } catch {
        return fallback;
    }
}

function writeJson(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
}

function uid() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
        return window.crypto.randomUUID();
    }
    return `id_${Date.now()}_${Math.floor(Math.random() * 1e9)}`;
}

function formatTime(ts) {
    const date = new Date(ts);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleString([], { year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" });
}

async function sha256(text) {
    const value = String(text || "");
    if (!window.crypto || !window.crypto.subtle) {
        return btoa(unescape(encodeURIComponent(value)));
    }

    const encoder = new TextEncoder();
    const data = encoder.encode(value);
    const digest = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function getSession() {
    return readJson(STORAGE_KEYS.session, { userId: "" });
}

function setSession(userId) {
    writeJson(STORAGE_KEYS.session, { userId: String(userId || "") });
}

function clearSession() {
    writeJson(STORAGE_KEYS.session, { userId: "" });
}

function getBranches() {
    return readJson(STORAGE_KEYS.branches, []);
}

function setBranches(branches) {
    writeJson(STORAGE_KEYS.branches, Array.isArray(branches) ? branches : []);
}

function getUsers() {
    return readJson(STORAGE_KEYS.users, []);
}

function setUsers(users) {
    writeJson(STORAGE_KEYS.users, Array.isArray(users) ? users : []);
}

function getBranchMessages() {
    return readJson(STORAGE_KEYS.messages, {});
}

function setBranchMessages(messagesByBranch) {
    writeJson(STORAGE_KEYS.messages, messagesByBranch || {});
}

function getDmMessages() {
    return readJson(STORAGE_KEYS.dms, {});
}

function setDmMessages(dms) {
    writeJson(STORAGE_KEYS.dms, dms || {});
}

function getPhoneInventory() {
    return readJson(STORAGE_KEYS.phones, {});
}

function setPhoneInventory(phonesByBranch) {
    writeJson(STORAGE_KEYS.phones, phonesByBranch || {});
}

function showMessage(targetId, text, type = "info") {
    const node = document.getElementById(targetId);
    if (!node) return;

    const message = String(text || "").trim();
    node.textContent = message;
    node.classList.toggle("show", Boolean(message));
    node.classList.toggle("error", type === "error");
}

function showScreen(screenId) {
    document.querySelectorAll(".screen").forEach((node) => {
        node.classList.toggle("active", node.id === screenId);
    });
}

function setActiveView(viewId) {
    document.querySelectorAll(".view").forEach((node) => {
        node.classList.toggle("active", node.id === viewId);
    });
}

function normalizeEmail(value) {
    return String(value || "").trim().toLowerCase();
}

function seedDataIfMissing() {
    const existingBranches = getBranches();
    if (!existingBranches.length) {
        const now = Date.now();
        const branches = [
            {
                id: "hq-butere",
                name: "Head Office — Butere",
                county: "Kakamega",
                type: "head-office",
                description: "Jixels Technologies Limited Head Office (Butere, Kakamega County).",
                createdAt: now
            },
            ...COUNTIES.map((county) => ({
                id: `county-${county.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`,
                name: `${county} Branch`,
                county,
                type: "branch",
                description: `Jixels Technologies Limited branch in ${county} County.`,
                createdAt: now
            }))
        ];
        setBranches(branches);
    }

    if (!Array.isArray(getUsers())) {
        setUsers([]);
    }

    if (!getBranchMessages() || typeof getBranchMessages() !== "object") {
        setBranchMessages({});
    }

    if (!getDmMessages() || typeof getDmMessages() !== "object") {
        setDmMessages({});
    }

    if (!getPhoneInventory() || typeof getPhoneInventory() !== "object") {
        setPhoneInventory({});
    }
}

function populateBranchSelect() {
    const select = document.getElementById("registerBranch");
    if (!select) return;

    const branches = getBranches();
    select.innerHTML = `<option value="">Select a branch</option>`;
    branches.forEach((branch) => {
        const option = document.createElement("option");
        option.value = branch.id;
        option.textContent = branch.type === "head-office" ? `${branch.name} (HQ)` : branch.name;
        select.appendChild(option);
    });
}

function getCurrentUser() {
    const session = getSession();
    const users = getUsers();
    const user = users.find((u) => u && String(u.id) === String(session.userId));
    return user || null;
}

function requireAuth() {
    const user = getCurrentUser();
    if (!user) {
        clearSession();
        showScreen("loginScreen");
        return null;
    }
    return user;
}

function renderUserHeader() {
    const nameNode = document.getElementById("userName");
    const branchNode = document.getElementById("userBranch");
    const avatarNode = document.getElementById("userAvatar");

    const user = appState.currentUser;
    if (!user) return;

    const branches = getBranches();
    const branch = branches.find((b) => b.id === user.branchId);
    const displayBranch = branch ? branch.name : "Unknown branch";

    if (nameNode) nameNode.textContent = user.displayName || user.email;
    if (branchNode) branchNode.textContent = `${user.credential} • ${displayBranch}`;
    if (avatarNode) avatarNode.textContent = String(user.displayName || user.email || "?").trim().slice(0, 2).toUpperCase();
}

function renderBranches() {
    const container = document.getElementById("branchList");
    if (!container) return;

    const branches = getBranches();
    const users = getUsers();
    const filter = String(appState.branchSearch || "").trim().toLowerCase();

    const visible = branches.filter((b) => {
        if (!filter) return true;
        return `${b.name} ${b.county} ${b.type}`.toLowerCase().includes(filter);
    });

    container.innerHTML = "";
    visible.forEach((branch) => {
        const node = document.createElement("div");
        node.className = "branch-item";
        node.classList.toggle("active", branch.id === appState.selectedBranchId);

        const memberCount = users.filter((u) => u.branchId === branch.id).length;
        node.innerHTML = `
            <div>
                <div class="branch-item-name">${branch.name}</div>
                <div class="branch-item-meta">${branch.county}${branch.type === "head-office" ? " • HQ" : ""}</div>
            </div>
            <div class="badge">${memberCount} member${memberCount === 1 ? "" : "s"}</div>
        `;
        node.addEventListener("click", () => {
            selectBranch(branch.id);
        });

        container.appendChild(node);
    });
}

function getSelectedBranch() {
    const branches = getBranches();
    return branches.find((b) => b.id === appState.selectedBranchId) || null;
}

function selectBranch(branchId) {
    appState.selectedBranchId = String(branchId || "");
    setActiveView("branchView");
    renderBranches();
    renderBranchHeader();
    renderBranchMessages();
    renderUsersPanel();
}

function renderBranchHeader() {
    const nameNode = document.getElementById("branchName");
    const countNode = document.getElementById("memberCount");

    const branch = getSelectedBranch();
    const users = getUsers();
    if (!branch) {
        if (nameNode) nameNode.textContent = "Select a Branch";
        if (countNode) countNode.textContent = "";
        return;
    }

    if (nameNode) nameNode.textContent = branch.name;
    const memberCount = users.filter((u) => u.branchId === branch.id).length;
    if (countNode) countNode.textContent = `${memberCount} member${memberCount === 1 ? "" : "s"}`;
}

function renderBranchMessages() {
    const container = document.getElementById("messagesContainer");
    if (!container) return;

    const branch = getSelectedBranch();
    if (!branch) {
        container.innerHTML = `<div class="empty-state"><p>Select a branch to view messages</p></div>`;
        return;
    }

    const messagesByBranch = getBranchMessages();
    const list = Array.isArray(messagesByBranch[branch.id]) ? messagesByBranch[branch.id] : [];
    const users = getUsers();
    const filter = String(appState.messageSearch || "").trim().toLowerCase();

    const visible = filter
        ? list.filter((m) => String(m.text || "").toLowerCase().includes(filter) || String(m.senderName || "").toLowerCase().includes(filter))
        : list;

    if (!visible.length) {
        container.innerHTML = `<div class="empty-state"><p>No messages yet for ${branch.name}. Say hello.</p></div>`;
        return;
    }

    container.innerHTML = "";
    visible.forEach((message) => {
        const bubble = document.createElement("div");
        bubble.className = "message-bubble";
        bubble.classList.toggle("mine", appState.currentUser && message.senderId === appState.currentUser.id);

        const sender = users.find((u) => u.id === message.senderId);
        const senderName = message.senderName || (sender ? sender.displayName : "User");
        bubble.innerHTML = `
            <div class="message-meta">
                <span>${senderName}${message.senderCredential ? ` • ${message.senderCredential}` : ""}</span>
                <span>${formatTime(message.createdAt)}</span>
            </div>
            <div class="message-text">${escapeHtml(String(message.text || ""))}</div>
        `;
        container.appendChild(bubble);
    });

    container.scrollTop = container.scrollHeight;
}

function escapeHtml(text) {
    return String(text || "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll("\"", "&quot;")
        .replaceAll("'", "&#039;");
}

function addBranchMessage(text) {
    const branch = getSelectedBranch();
    if (!branch) {
        showMessage("authMessage", "Select a branch first.", "error");
        return;
    }

    const messageText = String(text || "").trim();
    if (!messageText) return;

    const messagesByBranch = getBranchMessages();
    const list = Array.isArray(messagesByBranch[branch.id]) ? messagesByBranch[branch.id] : [];

    list.push({
        id: uid(),
        branchId: branch.id,
        senderId: appState.currentUser.id,
        senderName: appState.currentUser.displayName || appState.currentUser.email,
        senderCredential: appState.currentUser.credential,
        text: messageText,
        createdAt: Date.now()
    });

    messagesByBranch[branch.id] = list.slice(-500);
    setBranchMessages(messagesByBranch);
    renderBranchMessages();
}

function renderUsersPanel() {
    const container = document.getElementById("usersList");
    if (!container) return;

    const users = getUsers();
    const branch = getSelectedBranch();

    const visible = branch
        ? users.filter((u) => u.branchId === branch.id && (!appState.currentUser || u.id !== appState.currentUser.id))
        : users.filter((u) => !appState.currentUser || u.id !== appState.currentUser.id);

    if (!visible.length) {
        container.innerHTML = `<div class="empty-state"><p>No users to show.</p></div>`;
        return;
    }

    container.innerHTML = "";
    visible.forEach((user) => {
        const row = document.createElement("div");
        row.className = "user-row";
        row.innerHTML = `
            <strong>${user.displayName || user.email}</strong>
            <span>${user.credential}</span>
        `;
        row.addEventListener("click", () => openDm(user.id));
        container.appendChild(row);
    });
}

function dmThreadKey(userA, userB) {
    const a = String(userA || "");
    const b = String(userB || "");
    return [a, b].sort().join("__");
}

function openDm(otherUserId) {
    appState.selectedDmUserId = String(otherUserId || "");
    setActiveView("dmView");
    renderDmHeader();
    renderDmMessages();
    renderUsersPanel();
}

function renderDmHeader() {
    const header = document.getElementById("dmUserName");
    if (!header) return;
    const users = getUsers();
    const target = users.find((u) => String(u.id) === String(appState.selectedDmUserId));
    header.textContent = target ? `Direct: ${target.displayName || target.email}` : "Direct Messages";
}

function renderDmMessages() {
    const container = document.getElementById("dmMessagesContainer");
    if (!container) return;

    const current = appState.currentUser;
    if (!current || !appState.selectedDmUserId) {
        container.innerHTML = `<div class="empty-state"><p>Select a user to start a direct chat.</p></div>`;
        return;
    }

    const dms = getDmMessages();
    const key = dmThreadKey(current.id, appState.selectedDmUserId);
    const list = Array.isArray(dms[key]) ? dms[key] : [];
    const users = getUsers();
    const target = users.find((u) => String(u.id) === String(appState.selectedDmUserId));

    if (!list.length) {
        container.innerHTML = `<div class="empty-state"><p>No messages yet with ${target ? target.displayName || target.email : "this user"}.</p></div>`;
        return;
    }

    container.innerHTML = "";
    list.forEach((message) => {
        const bubble = document.createElement("div");
        bubble.className = "message-bubble";
        bubble.classList.toggle("mine", message.senderId === current.id);
        bubble.innerHTML = `
            <div class="message-meta">
                <span>${message.senderName}${message.senderCredential ? ` • ${message.senderCredential}` : ""}</span>
                <span>${formatTime(message.createdAt)}</span>
            </div>
            <div class="message-text">${escapeHtml(String(message.text || ""))}</div>
        `;
        container.appendChild(bubble);
    });

    container.scrollTop = container.scrollHeight;
}

function sendDm(text) {
    const current = appState.currentUser;
    const otherId = appState.selectedDmUserId;
    if (!current || !otherId) return;

    const messageText = String(text || "").trim();
    if (!messageText) return;

    const dms = getDmMessages();
    const key = dmThreadKey(current.id, otherId);
    const list = Array.isArray(dms[key]) ? dms[key] : [];
    list.push({
        id: uid(),
        senderId: current.id,
        senderName: current.displayName || current.email,
        senderCredential: current.credential,
        text: messageText,
        createdAt: Date.now()
    });
    dms[key] = list.slice(-500);
    setDmMessages(dms);
    renderDmMessages();
}

function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.classList.add("show");
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.classList.remove("show");
}

function bindModalClosers() {
    document.querySelectorAll(".modal").forEach((modal) => {
        const close = modal.querySelector(".close-btn");
        if (close) {
            close.addEventListener("click", () => {
                modal.classList.remove("show");
            });
        }
        modal.addEventListener("click", (event) => {
            if (event.target === modal) {
                modal.classList.remove("show");
            }
        });
    });
}

function renderMembersModal() {
    const container = document.getElementById("branchMembersList");
    if (!container) return;
    const branch = getSelectedBranch();
    if (!branch) {
        container.innerHTML = `<div class="empty-state"><p>Select a branch first.</p></div>`;
        return;
    }

    const users = getUsers().filter((u) => u.branchId === branch.id);
    if (!users.length) {
        container.innerHTML = `<div class="empty-state"><p>No members registered for ${branch.name} yet.</p></div>`;
        return;
    }

    container.innerHTML = "";
    users.forEach((user) => {
        const row = document.createElement("div");
        row.className = "user-row";
        row.style.cursor = "default";
        row.innerHTML = `
            <strong>${user.displayName || user.email}</strong>
            <span>${user.credential}</span>
        `;
        container.appendChild(row);
    });
}

function renderPhonesView() {
    const container = document.getElementById("phonesContainer");
    if (!container) return;
    const branch = getSelectedBranch();
    if (!branch) {
        container.innerHTML = `<div class="empty-state"><p>Select a branch first.</p></div>`;
        return;
    }

    const inventory = getPhoneInventory();
    const list = Array.isArray(inventory[branch.id]) ? inventory[branch.id] : [];

    if (!list.length) {
        container.innerHTML = `<div class="empty-state"><p>No phones added yet for ${branch.name}.</p></div>`;
        return;
    }

    container.innerHTML = "";
    list.forEach((phone) => {
        const card = document.createElement("div");
        card.className = "phone-card";
        const title = `${phone.brand || "Brand"} ${phone.model || ""}`.trim();
        card.innerHTML = `
            <h4>${escapeHtml(title)}</h4>
            <div class="row">
                <span class="badge">Qty: ${Number(phone.quantity || 0)}</span>
                <span class="badge">KES ${Number(phone.price || 0).toLocaleString()}</span>
                <span class="badge">${escapeHtml(phone.condition || "New")}</span>
            </div>
            <div class="row">
                ${phone.color ? `<span>Color: ${escapeHtml(phone.color)}</span>` : ""}
                ${phone.storage ? `<span>Storage: ${escapeHtml(phone.storage)}</span>` : ""}
            </div>
            ${phone.description ? `<div class="row"><span>${escapeHtml(phone.description)}</span></div>` : ""}
            <div class="actions">
                <button class="btn btn-danger" type="button">Remove</button>
            </div>
        `;

        card.querySelector("button").addEventListener("click", () => {
            const next = getPhoneInventory();
            const currentList = Array.isArray(next[branch.id]) ? next[branch.id] : [];
            next[branch.id] = currentList.filter((p) => p.id !== phone.id);
            setPhoneInventory(next);
            renderPhonesView();
        });

        container.appendChild(card);
    });
}

function renderAdminPanel() {
    const branchesBody = document.getElementById("branchesTableBody");
    const usersBody = document.getElementById("usersTableBody");
    if (!branchesBody || !usersBody) return;

    const branches = getBranches();
    const users = getUsers();

    branchesBody.innerHTML = "";
    branches.forEach((branch) => {
        const tr = document.createElement("tr");
        const members = users.filter((u) => u.branchId === branch.id).length;
        tr.innerHTML = `
            <td>${escapeHtml(branch.name)}</td>
            <td>${members}</td>
            <td>${formatTime(branch.createdAt)}</td>
            <td>
                <button class="btn-icon-small" type="button" title="Delete branch">🗑️</button>
            </td>
        `;
        tr.querySelector("button").addEventListener("click", () => {
            if (branch.type === "head-office") {
                alert("Head Office branch cannot be deleted.");
                return;
            }
            if (!confirm(`Delete ${branch.name}? This will not delete users, but they will lose their branch assignment.`)) {
                return;
            }

            const nextBranches = getBranches().filter((b) => b.id !== branch.id);
            setBranches(nextBranches);

            const nextUsers = getUsers().map((u) => (u.branchId === branch.id ? { ...u, branchId: "" } : u));
            setUsers(nextUsers);

            if (appState.selectedBranchId === branch.id) {
                appState.selectedBranchId = "";
            }

            populateBranchSelect();
            renderBranches();
            renderBranchHeader();
            renderBranchMessages();
            renderUsersPanel();
            renderAdminPanel();
        });
        branchesBody.appendChild(tr);
    });

    usersBody.innerHTML = "";
    users.forEach((user) => {
        const tr = document.createElement("tr");
        const branch = getBranches().find((b) => b.id === user.branchId);
        tr.innerHTML = `
            <td>${escapeHtml(user.displayName || "")}</td>
            <td>${escapeHtml(user.email)}</td>
            <td>${escapeHtml(branch ? branch.name : "—")}</td>
            <td>${escapeHtml(user.credential)}</td>
            <td>
                <button class="btn-icon-small" type="button" title="Reset password">🔑</button>
            </td>
        `;
        tr.querySelector("button").addEventListener("click", async () => {
            const nextPassword = prompt(`Set a new password for ${user.email}:`);
            if (!nextPassword) return;
            const hash = await sha256(nextPassword);
            const nextUsers = getUsers().map((u) => (u.id === user.id ? { ...u, passwordHash: hash } : u));
            setUsers(nextUsers);
            alert("Password updated.");
        });
        usersBody.appendChild(tr);
    });
}

function bindAdminTabs() {
    document.querySelectorAll(".admin-tab").forEach((tab) => {
        tab.addEventListener("click", () => {
            document.querySelectorAll(".admin-tab").forEach((t) => t.classList.remove("active"));
            tab.classList.add("active");

            const target = tab.getAttribute("data-tab");
            document.querySelectorAll(".admin-section").forEach((section) => {
                section.classList.toggle("active", section.id === `${target}Tab`);
            });
        });
    });
}

function renderSettingsModal() {
    const modal = document.getElementById("settingsModal");
    if (!modal || !appState.currentUser) return;

    const existing = modal.querySelector("[data-admin-entry]");
    if (existing) existing.remove();

    if (!ROLE_EXECUTIVE.has(appState.currentUser.credential)) {
        return;
    }

    const body = modal.querySelector(".modal-body");
    if (!body) return;

    const entry = document.createElement("div");
    entry.setAttribute("data-admin-entry", "true");
    entry.style.marginTop = "16px";
    entry.innerHTML = `
        <h3>Admin</h3>
        <button class="btn btn-primary" type="button" id="openAdminBtn">Open Admin Panel</button>
        <p style="margin:10px 0 0; color: rgba(234,241,255,0.74); line-height:1.6;">Directors and General Managers can manage branches and users here.</p>
    `;
    body.appendChild(entry);

    entry.querySelector("#openAdminBtn").addEventListener("click", () => {
        closeModal("settingsModal");
        renderAdminPanel();
        openModal("adminModal");
    });
}

function bindSettingsPasswordForm() {
    const form = document.getElementById("passwordForm");
    if (!form) return;

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        showMessage("settingsMessage", "", "info");

        const currentPassword = document.getElementById("currentPassword")?.value || "";
        const newPassword = document.getElementById("newPassword")?.value || "";
        const confirmNew = document.getElementById("confirmNewPassword")?.value || "";

        if (!newPassword || newPassword.length < 4) {
            showMessage("settingsMessage", "New password must be at least 4 characters.", "error");
            return;
        }
        if (newPassword !== confirmNew) {
            showMessage("settingsMessage", "Passwords do not match.", "error");
            return;
        }

        const users = getUsers();
        const currentUser = appState.currentUser;
        const stored = users.find((u) => u.id === currentUser.id);
        if (!stored) return;

        const currentHash = await sha256(currentPassword);
        if (stored.passwordHash && stored.passwordHash !== currentHash) {
            showMessage("settingsMessage", "Current password is incorrect.", "error");
            return;
        }

        const newHash = await sha256(newPassword);
        setUsers(users.map((u) => (u.id === stored.id ? { ...u, passwordHash: newHash } : u)));
        showMessage("settingsMessage", "Password updated.", "info");
        form.reset();
    });
}

function bindAuthTabs() {
    document.querySelectorAll(".tab-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");

            const tab = btn.getAttribute("data-tab");
            document.querySelectorAll(".auth-form").forEach((form) => {
                form.classList.toggle("active", form.id === `${tab}Form`);
            });
            showMessage("authMessage", "");
        });
    });
}

function bindAuthForms() {
    const loginForm = document.getElementById("loginForm");
    const registerForm = document.getElementById("registerForm");

    if (loginForm) {
        loginForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            showMessage("authMessage", "");

            const email = normalizeEmail(document.getElementById("loginEmail")?.value);
            const password = document.getElementById("loginPassword")?.value || "";

            if (!email || !password) {
                showMessage("authMessage", "Enter your email and password.", "error");
                return;
            }

            const users = getUsers();
            const user = users.find((u) => normalizeEmail(u.email) === email);
            if (!user) {
                showMessage("authMessage", "Account not found. Please register.", "error");
                return;
            }

            const hash = await sha256(password);
            if (user.passwordHash !== hash) {
                showMessage("authMessage", "Incorrect password.", "error");
                return;
            }

            setSession(user.id);
            bootApp();
        });
    }

    if (registerForm) {
        registerForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            showMessage("authMessage", "");

            const credential = document.getElementById("registerCredential")?.value || "";
            const email = normalizeEmail(document.getElementById("registerEmail")?.value);
            const branchId = document.getElementById("registerBranch")?.value || "";
            const password = document.getElementById("registerPassword")?.value || "";
            const confirm = document.getElementById("registerConfirm")?.value || "";

            if (!credential) {
                showMessage("authMessage", "Select your position.", "error");
                return;
            }
            if (!email) {
                showMessage("authMessage", "Enter a valid email.", "error");
                return;
            }
            if (!branchId) {
                showMessage("authMessage", "Select a branch.", "error");
                return;
            }
            if (!password || password.length < 4) {
                showMessage("authMessage", "Password must be at least 4 characters.", "error");
                return;
            }
            if (password !== confirm) {
                showMessage("authMessage", "Passwords do not match.", "error");
                return;
            }

            const users = getUsers();
            if (users.some((u) => normalizeEmail(u.email) === email)) {
                showMessage("authMessage", "That email is already registered.", "error");
                return;
            }

            const displayName = email.split("@")[0].replace(/[._-]+/g, " ").trim().split(" ").map((p) => p.slice(0, 1).toUpperCase() + p.slice(1)).join(" ");
            const passwordHash = await sha256(password);

            const user = {
                id: uid(),
                email,
                displayName: displayName || email,
                credential,
                branchId,
                passwordHash,
                createdAt: Date.now()
            };

            setUsers([user, ...users]);
            setSession(user.id);
            bootApp();
        });
    }
}

function bindBranchControls() {
    const search = document.getElementById("branchSearch");
    if (search) {
        search.addEventListener("input", (event) => {
            appState.branchSearch = String(event.target.value || "");
            renderBranches();
        });
    }

    const messageSearch = document.getElementById("messageSearch");
    if (messageSearch) {
        messageSearch.addEventListener("input", (event) => {
            appState.messageSearch = String(event.target.value || "");
            renderBranchMessages();
        });
    }

    document.getElementById("sendBtn")?.addEventListener("click", () => {
        const input = document.getElementById("messageInput");
        addBranchMessage(input?.value);
        if (input) input.value = "";
    });

    document.getElementById("messageInput")?.addEventListener("keydown", (event) => {
        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            document.getElementById("sendBtn")?.click();
        }
    });

    document.getElementById("logoutBtn")?.addEventListener("click", () => {
        clearSession();
        appState.currentUser = null;
        appState.selectedBranchId = "";
        showScreen("loginScreen");
    });
}

function bindHeaderButtons() {
    document.getElementById("phoneBtn")?.addEventListener("click", () => {
        setActiveView("phonesView");
        renderPhonesView();
    });

    document.getElementById("membersBtn")?.addEventListener("click", () => {
        renderMembersModal();
        openModal("membersModal");
    });

    document.getElementById("settingsBtn")?.addEventListener("click", () => {
        renderSettingsModal();
        openModal("settingsModal");
    });

    document.getElementById("infoBtn")?.addEventListener("click", () => {
        const branch = getSelectedBranch();
        if (!branch) {
            alert("Select a branch first.");
            return;
        }
        alert(`${branch.name}\nCounty: ${branch.county}\n\n${branch.description || ""}`.trim());
    });
}

function bindAddBranch() {
    document.getElementById("addBranchBtn")?.addEventListener("click", () => {
        openModal("addBranchModal");
        showMessage("branchMessage", "");
    });

    document.getElementById("addBranchForm")?.addEventListener("submit", (event) => {
        event.preventDefault();
        showMessage("branchMessage", "");

        const name = String(document.getElementById("newBranchName")?.value || "").trim();
        const description = String(document.getElementById("newBranchDesc")?.value || "").trim();
        if (!name) {
            showMessage("branchMessage", "Branch name is required.", "error");
            return;
        }

        const branches = getBranches();
        if (branches.some((b) => b.name.toLowerCase() === name.toLowerCase())) {
            showMessage("branchMessage", "That branch name already exists.", "error");
            return;
        }

        const branch = {
            id: uid(),
            name,
            county: "Custom",
            type: "branch",
            description,
            createdAt: Date.now()
        };

        setBranches([branch, ...branches]);
        populateBranchSelect();
        renderBranches();
        closeModal("addBranchModal");
        event.target.reset();
    });
}

function bindPhones() {
    document.getElementById("addPhoneBtn")?.addEventListener("click", () => {
        const branch = getSelectedBranch();
        if (!branch) {
            alert("Select a branch first.");
            return;
        }
        showMessage("phoneMessage", "");
        openModal("addPhoneModal");
    });

    document.getElementById("addPhoneForm")?.addEventListener("submit", (event) => {
        event.preventDefault();
        showMessage("phoneMessage", "");

        const branch = getSelectedBranch();
        if (!branch) {
            showMessage("phoneMessage", "Select a branch first.", "error");
            return;
        }

        const brand = String(document.getElementById("phoneBrand")?.value || "").trim();
        const model = String(document.getElementById("phoneModel")?.value || "").trim();
        const quantity = Math.max(1, Number(document.getElementById("phoneQuantity")?.value || 1));
        const price = Math.max(0, Number(document.getElementById("phonePrice")?.value || 0));
        const color = String(document.getElementById("phoneColor")?.value || "").trim();
        const storage = String(document.getElementById("phoneStorage")?.value || "").trim();
        const condition = String(document.getElementById("phoneCondition")?.value || "New").trim();
        const description = String(document.getElementById("phoneDescription")?.value || "").trim();

        if (!brand || !model) {
            showMessage("phoneMessage", "Brand and model are required.", "error");
            return;
        }

        const inventory = getPhoneInventory();
        const list = Array.isArray(inventory[branch.id]) ? inventory[branch.id] : [];
        list.unshift({
            id: uid(),
            brand,
            model,
            quantity,
            price,
            color,
            storage,
            condition,
            description,
            createdAt: Date.now()
        });
        inventory[branch.id] = list.slice(0, 500);
        setPhoneInventory(inventory);

        closeModal("addPhoneModal");
        event.target.reset();
        setActiveView("phonesView");
        renderPhonesView();
    });
}

function bindDm() {
    document.getElementById("dmSendBtn")?.addEventListener("click", () => {
        const input = document.getElementById("dmInput");
        sendDm(input?.value);
        if (input) input.value = "";
    });

    document.getElementById("dmInput")?.addEventListener("keydown", (event) => {
        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            document.getElementById("dmSendBtn")?.click();
        }
    });
}

function bootApp() {
    seedDataIfMissing();
    populateBranchSelect();

    const user = requireAuth();
    if (!user) return;

    appState.currentUser = user;
    renderUserHeader();
    showScreen("mainScreen");

    bindModalClosers();

    bindBranchControls();
    bindHeaderButtons();
    bindAddBranch();
    bindPhones();
    bindDm();
    bindSettingsPasswordForm();
    bindAdminTabs();

    const branchToSelect = user.branchId || "hq-butere";
    selectBranch(branchToSelect);
    renderUsersPanel();
}

document.addEventListener("DOMContentLoaded", () => {
    seedDataIfMissing();
    populateBranchSelect();

    bindAuthTabs();
    bindAuthForms();
    bindModalClosers();

    const user = getCurrentUser();
    if (user) {
        bootApp();
    } else {
        showScreen("loginScreen");
    }

    document.querySelectorAll(".admin-tab").forEach((tab) => tab.setAttribute("type", "button"));
});
