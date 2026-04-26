const CONNECT = {
    counties: [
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
        "Kisii",
        "Nyamira",
        "Turkana",
        "West Pokot",
        "Samburu",
        "Trans Nzoia",
        "Uasin Gishu",
        "Elgeyo Marakwet",
        "Nandi",
        "Baringo",
        "Laikipia"
    ]
};

const state = {
    firebaseReady: false,
    auth: null,
    db: null,
    storage: null,
    user: null,
    userProfile: null,
    isAdmin: false,
    selectedBranchId: "",
    branchSearch: "",
    searchTerm: "",
    unsub: {
        messages: null,
        phones: null,
        sales: null
    },
    cache: {
        branchMembers: [],
        adminUsers: [],
        adminUsersById: new Map()
    }
};

function slugCounty(countyName) {
    return String(countyName || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
}

function branchIdFromCounty(countyName) {
    return `county-${slugCounty(countyName)}`;
}

function getBranchCatalog() {
    const branches = [
        {
            id: "hq-butere",
            name: "Head Office — Butere",
            county: "Kakamega",
            type: "head-office"
        },
        ...CONNECT.counties.map((county) => ({
            id: branchIdFromCounty(county),
            name: `${county} Branch`,
            county,
            type: "branch"
        }))
    ];
    return branches;
}

function getBranchById(branchId) {
    return getBranchCatalog().find((b) => b.id === branchId) || null;
}

function escapeHtml(text) {
    return String(text || "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll("\"", "&quot;")
        .replaceAll("'", "&#039;");
}

function setText(id, value) {
    const node = document.getElementById(id);
    if (!node) return;
    node.textContent = String(value ?? "");
}

function showMessage(id, message, type = "info") {
    const node = document.getElementById(id);
    if (!node) return;
    const text = String(message || "").trim();
    node.textContent = text;
    node.classList.toggle("show", Boolean(text));
    node.classList.toggle("error", type === "error");
    node.style.display = text ? "" : "none";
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

function formatTime(ts) {
    const date = new Date(ts);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleString([], { year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function money(value) {
    return `KES ${Number(value || 0).toLocaleString()}`;
}

function closeDrawer() {
    document.getElementById("drawer")?.classList.remove("show");
}

function openDrawer() {
    document.getElementById("drawer")?.classList.add("show");
}

function initDrawer() {
    document.getElementById("hamburgerBtn")?.addEventListener("click", openDrawer);
    document.getElementById("drawerCloseBtn")?.addEventListener("click", closeDrawer);
    document.getElementById("drawer")?.addEventListener("click", (event) => {
        if (event.target && event.target.id === "drawer") {
            closeDrawer();
        }
    });
}

function fillBranchSelect() {
    const select = document.getElementById("registerBranch");
    if (!select) return;
    const branches = getBranchCatalog();
    select.innerHTML = `<option value="">Select a branch</option>`;
    branches.forEach((branch) => {
        const option = document.createElement("option");
        option.value = branch.id;
        option.textContent = branch.type === "head-office" ? `${branch.name} (HQ)` : branch.name;
        select.appendChild(option);
    });
}

function initAuthTabs() {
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

function requireFirebase() {
    const config = window.FIREBASE_CONFIG || {};
    const ok = Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);
    if (!ok) {
        showMessage(
            "firebaseMessage",
            "Firebase is not configured. Open `calxin.auto-main/firebase-config.js` and paste your Firebase Web App config (see firebase-config.example.js).",
            "error"
        );
        return null;
    }

    try {
        firebase.initializeApp(config);
        const auth = firebase.auth();
        const db = firebase.firestore();
        const storage = firebase.storage();
        state.firebaseReady = true;
        state.auth = auth;
        state.db = db;
        state.storage = storage;
        showMessage("firebaseMessage", "");
        return { auth, db, storage };
    } catch (error) {
        showMessage("firebaseMessage", error.message || "Unable to initialize Firebase.", "error");
        return null;
    }
}

async function fetchAdminStatus(uid) {
    const snap = await state.db.collection("admins").doc(uid).get();
    return snap.exists;
}

async function fetchOrCreateProfile(user, profileInput = null) {
    const ref = state.db.collection("users").doc(user.uid);
    const snap = await ref.get();

    if (snap.exists) {
        return { id: snap.id, ...snap.data() };
    }

    const displayName = (profileInput && profileInput.displayName) || user.displayName || (user.email || "").split("@")[0] || "User";
    const branchId = (profileInput && profileInput.branchId) || "";
    const credential = (profileInput && profileInput.credential) || "Support Staff";

    const data = {
        uid: user.uid,
        email: user.email || "",
        displayName,
        credential,
        branchId,
        createdAt: Date.now()
    };

    await ref.set(data);
    return { id: user.uid, ...data };
}

function renderUserHeader() {
    const user = state.user;
    const profile = state.userProfile;
    if (!user || !profile) return;

    const avatar = document.getElementById("userAvatar");
    const name = document.getElementById("userName");
    const branch = document.getElementById("userBranch");

    const branchInfo = getBranchById(profile.branchId);
    const branchLabel = branchInfo ? branchInfo.name : "No branch assigned";

    if (avatar) {
        avatar.textContent = String(profile.displayName || profile.email || "?").trim().slice(0, 2).toUpperCase();
    }
    if (name) name.textContent = profile.displayName || profile.email || "User";
    if (branch) branch.textContent = `${profile.credential || "Staff"} • ${branchLabel}`;
}

function renderBranchHeader() {
    const branch = getBranchById(state.selectedBranchId);
    setText("branchName", branch ? branch.name : "Select a Branch");
    setText("memberCount", branch ? "" : "");
}

async function refreshBranchMembers() {
    if (!state.selectedBranchId) {
        state.cache.branchMembers = [];
        renderMembersPanel();
        return;
    }

    try {
        const snap = await state.db.collection("users").where("branchId", "==", state.selectedBranchId).get();
        const members = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        state.cache.branchMembers = members;
        setText("memberCount", `${members.length} member${members.length === 1 ? "" : "s"}`);
        renderMembersPanel();
    } catch (error) {
        console.error(error);
        state.cache.branchMembers = [];
        renderMembersPanel();
    }
}

function renderMembersPanel() {
    const container = document.getElementById("usersList");
    if (!container) return;

    const members = state.cache.branchMembers || [];

    if (!state.selectedBranchId) {
        container.innerHTML = `<div class="empty-state"><p>Select a branch.</p></div>`;
        return;
    }

    if (!members.length) {
        container.innerHTML = `<div class="empty-state"><p>No members found.</p></div>`;
        return;
    }

    container.innerHTML = "";
    members
        .slice()
        .sort((a, b) => String(a.displayName || "").localeCompare(String(b.displayName || "")))
        .forEach((member) => {
            const row = document.createElement("div");
            row.className = "user-row";
            row.innerHTML = `
                <strong>${escapeHtml(member.displayName || member.email || "User")}</strong>
                <span>${escapeHtml(member.credential || "Staff")}</span>
            `;
            container.appendChild(row);
        });
}

function renderBranchList() {
    const container = document.getElementById("branchList");
    if (!container) return;

    const filter = String(state.branchSearch || "").trim().toLowerCase();

    let branches = getBranchCatalog();
    if (!state.isAdmin && state.userProfile && state.userProfile.branchId) {
        branches = branches.filter((b) => b.id === state.userProfile.branchId);
    }

    if (filter) {
        branches = branches.filter((b) => `${b.name} ${b.county}`.toLowerCase().includes(filter));
    }

    container.innerHTML = "";
    branches.forEach((branch) => {
        const node = document.createElement("div");
        node.className = "branch-item";
        node.classList.toggle("active", branch.id === state.selectedBranchId);
        node.innerHTML = `
            <div>
                <div class="branch-item-name">${escapeHtml(branch.name)}</div>
                <div class="branch-item-meta">${escapeHtml(branch.county)}${branch.type === "head-office" ? " • HQ" : ""}</div>
            </div>
            <div class="badge">${branch.type === "head-office" ? "HQ" : "County"}</div>
        `;
        node.addEventListener("click", () => selectBranch(branch.id));
        container.appendChild(node);
    });

    if (!branches.length) {
        container.innerHTML = `<div class="empty-state"><p>No branches found.</p></div>`;
    }
}

function cleanupListeners() {
    Object.values(state.unsub).forEach((fn) => {
        if (typeof fn === "function") fn();
    });
    state.unsub.messages = null;
    state.unsub.phones = null;
    state.unsub.sales = null;
}

function messagesRef(branchId) {
    return state.db.collection("branches").doc(branchId).collection("messages");
}

function phonesRef(branchId) {
    return state.db.collection("branches").doc(branchId).collection("phones");
}

function salesRef(branchId) {
    return state.db.collection("branches").doc(branchId).collection("sales");
}

function branchDocRef(branchId) {
    return state.db.collection("branches").doc(branchId);
}

async function ensureBranchDoc(branchId) {
    const branch = getBranchById(branchId);
    if (!branch) return;
    await branchDocRef(branchId).set(
        {
            id: branch.id,
            name: branch.name,
            county: branch.county,
            type: branch.type,
            updatedAt: Date.now()
        },
        { merge: true }
    );
}

function renderMessageList(messages) {
    const container = document.getElementById("messagesContainer");
    if (!container) return;

    if (!state.selectedBranchId) {
        container.innerHTML = `<div class="empty-state"><p>Select a branch to view messages</p></div>`;
        return;
    }

    const filter = String(state.searchTerm || "").trim().toLowerCase();
    const visible = filter
        ? messages.filter((m) => String(m.text || "").toLowerCase().includes(filter) || String(m.senderName || "").toLowerCase().includes(filter))
        : messages;

    if (!visible.length) {
        container.innerHTML = `<div class="empty-state"><p>No messages yet. Say hello.</p></div>`;
        return;
    }

    container.innerHTML = "";
    visible.forEach((m) => {
        const bubble = document.createElement("div");
        bubble.className = "message-bubble";
        bubble.classList.toggle("mine", state.user && m.senderId === state.user.uid);
        bubble.innerHTML = `
            <div class="message-meta">
                <span>${escapeHtml(m.senderName || "User")}${m.senderCredential ? ` • ${escapeHtml(m.senderCredential)}` : ""}</span>
                <span>${formatTime(m.createdAt)}</span>
            </div>
            <div class="message-text">${escapeHtml(m.text || "")}</div>
        `;
        container.appendChild(bubble);
    });
    container.scrollTop = container.scrollHeight;
}

function listenToBranchMessages(branchId) {
    if (!branchId) return;
    state.unsub.messages = messagesRef(branchId)
        .orderBy("createdAt", "asc")
        .limitToLast(250)
        .onSnapshot(
            (snap) => {
                const messages = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
                state.cache.lastMessages = messages;
                renderMessageList(messages);
            },
            (error) => {
                console.error(error);
                showMessage("authMessage", error.message || "Unable to load messages.", "error");
            }
        );
}

function renderPhones(list) {
    const container = document.getElementById("phonesContainer");
    const totals = document.getElementById("phonesTotals");
    if (!container || !totals) return;

    if (!state.selectedBranchId) {
        container.innerHTML = `<div class="empty-state"><p>Select a branch first.</p></div>`;
        totals.textContent = "0 items";
        return;
    }

    const visible = Array.isArray(list) ? list : [];
    totals.textContent = `${visible.length} item${visible.length === 1 ? "" : "s"}`;

    if (!visible.length) {
        container.innerHTML = `<div class="empty-state"><p>No phones added yet.</p></div>`;
        return;
    }

    container.innerHTML = "";
    visible
        .slice()
        .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0))
        .forEach((phone) => {
            const card = document.createElement("div");
            card.className = "phone-card";
            const title = `${phone.brand || "Brand"} ${phone.model || ""}`.trim();
            card.innerHTML = `
                <h4>${escapeHtml(title)}</h4>
                ${phone.imageUrl ? `<div class="row"><img alt="Phone" src="${escapeHtml(phone.imageUrl)}" style="width:100%; max-height:220px; object-fit:cover; border-radius:14px; border:1px solid rgba(234,241,255,0.14);"></div>` : ""}
                <div class="row">
                    <span class="badge">Qty: ${Number(phone.quantity || 0)}</span>
                    <span class="badge">${money(phone.price || 0)}</span>
                    <span class="badge">${escapeHtml(phone.condition || "New")}</span>
                </div>
                ${phone.description ? `<div class="row"><span>${escapeHtml(phone.description)}</span></div>` : ""}
                <div class="actions">
                    <button class="btn btn-danger" type="button">Remove</button>
                </div>
            `;

            card.querySelector("button").addEventListener("click", async () => {
                if (!confirm("Remove this phone item?")) return;
                if (phone.imagePath) {
                    try {
                        await state.storage.ref(phone.imagePath).delete();
                    } catch (error) {
                        console.error(error);
                    }
                }
                await phonesRef(state.selectedBranchId).doc(phone.id).delete();
            });

            container.appendChild(card);
        });
}

function listenToPhones(branchId) {
    if (!branchId) return;
    state.unsub.phones = phonesRef(branchId)
        .orderBy("createdAt", "desc")
        .limit(200)
        .onSnapshot(
            (snap) => {
                const list = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
                renderPhones(list);
            },
            (error) => {
                console.error(error);
            }
        );
}

function renderSales(list) {
    const container = document.getElementById("salesContainer");
    const totals = document.getElementById("salesTotals");
    if (!container || !totals) return;

    if (!state.selectedBranchId) {
        container.innerHTML = `<div class="empty-state"><p>Select a branch first.</p></div>`;
        totals.textContent = money(0);
        return;
    }

    const visible = Array.isArray(list) ? list : [];
    const total = visible.reduce((sum, s) => sum + Number(s.amount || 0), 0);
    totals.textContent = `${money(total)} total`;

    if (!visible.length) {
        container.innerHTML = `<div class="empty-state"><p>No sales recorded yet.</p></div>`;
        return;
    }

    container.innerHTML = "";
    visible
        .slice()
        .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0))
        .forEach((sale) => {
            const bubble = document.createElement("div");
            bubble.className = "message-bubble";
            bubble.innerHTML = `
                <div class="message-meta">
                    <span>${escapeHtml(sale.title || "Sale")} • Qty ${Number(sale.quantity || 1)}</span>
                    <span>${formatTime(sale.createdAt)}</span>
                </div>
                <div class="message-text">
                    <strong>${money(sale.amount || 0)}</strong>
                    ${sale.notes ? `<div style="margin-top:6px; color: rgba(234,241,255,0.74);">${escapeHtml(sale.notes)}</div>` : ""}
                </div>
            `;
            container.appendChild(bubble);
        });
    container.scrollTop = 0;
}

function listenToSales(branchId) {
    if (!branchId) return;
    state.unsub.sales = salesRef(branchId)
        .orderBy("createdAt", "desc")
        .limit(200)
        .onSnapshot(
            (snap) => {
                const list = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
                renderSales(list);
            },
            (error) => {
                console.error(error);
            }
        );
}

async function selectBranch(branchId) {
    const profile = state.userProfile;
    if (!profile) return;

    const allowed = state.isAdmin || (profile.branchId && profile.branchId === branchId);
    if (!allowed) return;

    cleanupListeners();
    state.selectedBranchId = branchId;
    renderBranchList();
    renderBranchHeader();
    setActiveView("messagesView");

    await ensureBranchDoc(branchId);
    await refreshBranchMembers();
    listenToBranchMessages(branchId);
    listenToPhones(branchId);
    listenToSales(branchId);
}

async function sendBranchMessage() {
    const input = document.getElementById("messageInput");
    const text = String(input?.value || "").trim();
    if (!text) return;
    if (!state.selectedBranchId) {
        alert("Select a branch first.");
        return;
    }

    await ensureBranchDoc(state.selectedBranchId);
    await messagesRef(state.selectedBranchId).add({
        senderId: state.user.uid,
        senderName: state.userProfile.displayName || state.user.email,
        senderCredential: state.userProfile.credential || "Staff",
        text,
        createdAt: Date.now()
    });

    if (input) input.value = "";
}

function openModal(modalId) {
    document.getElementById(modalId)?.classList.add("show");
}

function closeModal(modalId) {
    document.getElementById(modalId)?.classList.remove("show");
}

function bindModalClosers() {
    document.querySelectorAll(".modal").forEach((modal) => {
        const close = modal.querySelector(".close-btn");
        if (close) {
            close.addEventListener("click", () => modal.classList.remove("show"));
        }
        modal.addEventListener("click", (event) => {
            if (event.target === modal) {
                modal.classList.remove("show");
            }
        });
    });
}

async function renderMembersModal() {
    const container = document.getElementById("branchMembersList");
    if (!container) return;
    if (!state.selectedBranchId) {
        container.innerHTML = `<div class="empty-state"><p>Select a branch first.</p></div>`;
        return;
    }

    await refreshBranchMembers();
    const members = state.cache.branchMembers || [];
    if (!members.length) {
        container.innerHTML = `<div class="empty-state"><p>No members found.</p></div>`;
        return;
    }

    container.innerHTML = "";
    members
        .slice()
        .sort((a, b) => String(a.displayName || "").localeCompare(String(b.displayName || "")))
        .forEach((member) => {
            const row = document.createElement("div");
            row.className = "user-row";
            row.style.cursor = "default";
            row.innerHTML = `
                <strong>${escapeHtml(member.displayName || member.email || "User")}</strong>
                <span>${escapeHtml(member.credential || "Staff")}</span>
            `;
            container.appendChild(row);
        });
}

async function saveSale(event) {
    event.preventDefault();
    showMessage("saleMessage", "");

    if (!state.selectedBranchId) {
        showMessage("saleMessage", "Select a branch first.", "error");
        return;
    }

    const title = String(document.getElementById("saleTitle")?.value || "").trim();
    const quantity = Math.max(1, Number(document.getElementById("saleQty")?.value || 1));
    const amount = Math.max(0, Number(document.getElementById("saleAmount")?.value || 0));
    const notes = String(document.getElementById("saleNotes")?.value || "").trim();

    if (!title) {
        showMessage("saleMessage", "Item / Service is required.", "error");
        return;
    }

    await ensureBranchDoc(state.selectedBranchId);
    await salesRef(state.selectedBranchId).add({
        title,
        quantity,
        amount,
        notes,
        createdAt: Date.now(),
        createdBy: state.user.uid
    });

    closeModal("addSaleModal");
    document.getElementById("addSaleForm")?.reset();
}

async function savePhone(event) {
    event.preventDefault();
    showMessage("phoneMessage", "");

    if (!state.selectedBranchId) {
        showMessage("phoneMessage", "Select a branch first.", "error");
        return;
    }

    const brand = String(document.getElementById("phoneBrand")?.value || "").trim();
    const model = String(document.getElementById("phoneModel")?.value || "").trim();
    const quantity = Math.max(1, Number(document.getElementById("phoneQuantity")?.value || 1));
    const price = Math.max(0, Number(document.getElementById("phonePrice")?.value || 0));
    const condition = String(document.getElementById("phoneCondition")?.value || "New").trim();
    const description = String(document.getElementById("phoneDescription")?.value || "").trim();
    const imageFile = document.getElementById("phoneImage")?.files?.[0] || null;

    if (!brand || !model) {
        showMessage("phoneMessage", "Brand and model are required.", "error");
        return;
    }

    await ensureBranchDoc(state.selectedBranchId);

    const phoneDocRef = phonesRef(state.selectedBranchId).doc();

    let imageUrl = "";
    let imagePath = "";

    if (imageFile) {
        const safeName = String(imageFile.name || "image").replace(/[^a-zA-Z0-9._-]+/g, "_");
        imagePath = `phone-images/${state.selectedBranchId}/${phoneDocRef.id}-${safeName}`;
        const uploadRef = state.storage.ref(imagePath);
        await uploadRef.put(imageFile, {
            contentType: imageFile.type || "image/jpeg"
        });
        imageUrl = await uploadRef.getDownloadURL();
    }

    await phoneDocRef.set({
        brand,
        model,
        quantity,
        price,
        condition,
        description,
        imageUrl,
        imagePath,
        createdAt: Date.now(),
        createdBy: state.user.uid
    });

    closeModal("addPhoneModal");
    document.getElementById("addPhoneForm")?.reset();
}

async function loadAdminUsers() {
    const snap = await state.db.collection("users").orderBy("createdAt", "desc").limit(500).get();
    const list = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    state.cache.adminUsers = list;
    state.cache.adminUsersById = new Map(list.map((u) => [u.id, u]));
}

async function renderAdminUsers() {
    if (!state.isAdmin) return;
    await loadAdminUsers();

    const tbody = document.getElementById("usersTableBody");
    const userCount = document.getElementById("userCount");
    if (!tbody || !userCount) return;

    const branches = getBranchCatalog();
    const branchOptions = branches
        .map((b) => `<option value="${escapeHtml(b.id)}">${escapeHtml(b.name)}</option>`)
        .join("");

    const filter = String(document.getElementById("userSearch")?.value || "").trim().toLowerCase();
    const list = filter
        ? state.cache.adminUsers.filter((u) => `${u.displayName} ${u.email} ${u.branchId} ${u.credential}`.toLowerCase().includes(filter))
        : state.cache.adminUsers;

    userCount.textContent = `${list.length} users`;

    tbody.innerHTML = "";
    for (const user of list) {
        const tr = document.createElement("tr");
        const branch = getBranchById(user.branchId);

        const adminSnap = await state.db.collection("admins").doc(user.id).get();
        const isAdmin = adminSnap.exists;

        tr.innerHTML = `
            <td>${escapeHtml(user.displayName || "")}</td>
            <td>${escapeHtml(user.email || "")}</td>
            <td>
                <select data-user-branch>
                    <option value="">—</option>
                    ${branchOptions}
                </select>
            </td>
            <td>
                <input data-user-role type="text" value="${escapeHtml(user.credential || "")}" style="min-width: 180px;">
            </td>
            <td>${isAdmin ? "Yes" : "No"}</td>
            <td>
                <button class="btn-icon-small" type="button" data-save-user title="Save">💾</button>
                <button class="btn-icon-small" type="button" data-toggle-admin title="Toggle admin">🛡️</button>
            </td>
        `;

        const branchSelect = tr.querySelector("[data-user-branch]");
        if (branchSelect) branchSelect.value = user.branchId || "";

        tr.querySelector("[data-save-user]")?.addEventListener("click", async () => {
            const nextBranchId = String(branchSelect?.value || "");
            const nextRole = String(tr.querySelector("[data-user-role]")?.value || "").trim() || "Support Staff";

            await state.db.collection("users").doc(user.id).set(
                {
                    branchId: nextBranchId,
                    credential: nextRole,
                    updatedAt: Date.now()
                },
                { merge: true }
            );
            await renderAdminUsers();
        });

        tr.querySelector("[data-toggle-admin]")?.addEventListener("click", async () => {
            const ref = state.db.collection("admins").doc(user.id);
            const current = await ref.get();
            if (current.exists) {
                await ref.delete();
            } else {
                await ref.set({ createdAt: Date.now(), createdBy: state.user.uid });
            }
            await renderAdminUsers();
        });

        tbody.appendChild(tr);
    }
}

function bindAppControls() {
    document.getElementById("branchSearch")?.addEventListener("input", (event) => {
        state.branchSearch = String(event.target.value || "");
        renderBranchList();
    });

    document.getElementById("messageSearch")?.addEventListener("input", (event) => {
        state.searchTerm = String(event.target.value || "");
        renderMessageList(state.cache.lastMessages || []);
    });

    document.getElementById("sendBtn")?.addEventListener("click", () => {
        sendBranchMessage().catch((error) => alert(error.message || "Unable to send message."));
    });

    document.getElementById("messageInput")?.addEventListener("keydown", (event) => {
        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            document.getElementById("sendBtn")?.click();
        }
    });

    document.getElementById("logoutBtn")?.addEventListener("click", async () => {
        cleanupListeners();
        await state.auth.signOut();
    });

    document.getElementById("refreshBranchesBtn")?.addEventListener("click", () => {
        renderBranchList();
    });

    document.getElementById("messagesBtn")?.addEventListener("click", () => setActiveView("messagesView"));
    document.getElementById("salesBtn")?.addEventListener("click", () => setActiveView("salesView"));
    document.getElementById("phonesBtn")?.addEventListener("click", () => setActiveView("phonesView"));

    document.getElementById("membersBtn")?.addEventListener("click", async () => {
        await renderMembersModal();
        openModal("membersModal");
    });

    document.getElementById("settingsBtn")?.addEventListener("click", () => {
        setText("myUid", state.user?.uid || "—");
        setText("myAdminStatus", state.isAdmin ? "Yes" : "No");
        const adminBtn = document.getElementById("openAdminBtn");
        if (adminBtn) adminBtn.style.display = state.isAdmin ? "" : "none";
        openModal("settingsModal");
    });

    document.getElementById("openAdminBtn")?.addEventListener("click", async () => {
        closeModal("settingsModal");
        await renderAdminUsers();
        openModal("adminModal");
    });

    document.getElementById("addSaleBtn")?.addEventListener("click", () => {
        showMessage("saleMessage", "");
        openModal("addSaleModal");
    });

    document.getElementById("addSaleForm")?.addEventListener("submit", (event) => {
        saveSale(event).catch((error) => showMessage("saleMessage", error.message || "Unable to save sale.", "error"));
    });

    document.getElementById("addPhoneBtn")?.addEventListener("click", () => {
        showMessage("phoneMessage", "");
        openModal("addPhoneModal");
    });

    document.getElementById("addPhoneForm")?.addEventListener("submit", (event) => {
        savePhone(event).catch((error) => showMessage("phoneMessage", error.message || "Unable to save phone.", "error"));
    });

    document.getElementById("userSearch")?.addEventListener("input", () => {
        renderAdminUsers().catch((error) => console.error(error));
    });
}

function bindAuthForms() {
    document.getElementById("loginForm")?.addEventListener("submit", async (event) => {
        event.preventDefault();
        showMessage("authMessage", "");

        const email = String(document.getElementById("loginEmail")?.value || "").trim().toLowerCase();
        const password = String(document.getElementById("loginPassword")?.value || "");
        if (!email || !password) {
            showMessage("authMessage", "Enter your email and password.", "error");
            return;
        }

        try {
            await state.auth.signInWithEmailAndPassword(email, password);
        } catch (error) {
            showMessage("authMessage", error.message || "Unable to sign in.", "error");
        }
    });

    document.getElementById("registerForm")?.addEventListener("submit", async (event) => {
        event.preventDefault();
        showMessage("authMessage", "");

        const credential = String(document.getElementById("registerCredential")?.value || "").trim();
        const email = String(document.getElementById("registerEmail")?.value || "").trim().toLowerCase();
        const branchId = String(document.getElementById("registerBranch")?.value || "").trim();
        const password = String(document.getElementById("registerPassword")?.value || "");
        const confirm = String(document.getElementById("registerConfirm")?.value || "");

        if (!credential) return showMessage("authMessage", "Select your position.", "error");
        if (!email) return showMessage("authMessage", "Enter a valid email.", "error");
        if (!branchId) return showMessage("authMessage", "Select a branch.", "error");
        if (!password || password.length < 6) return showMessage("authMessage", "Password must be at least 6 characters.", "error");
        if (password !== confirm) return showMessage("authMessage", "Passwords do not match.", "error");

        try {
            const result = await state.auth.createUserWithEmailAndPassword(email, password);
            const displayName = email.split("@")[0].replace(/[._-]+/g, " ").trim();
            await fetchOrCreateProfile(result.user, { displayName, credential, branchId });
        } catch (error) {
            showMessage("authMessage", error.message || "Unable to register.", "error");
        }
    });
}

async function boot(user) {
    state.user = user;
    state.isAdmin = await fetchAdminStatus(user.uid);
    state.userProfile = await fetchOrCreateProfile(user);

    renderUserHeader();
    renderBranchList();
    renderBranchHeader();
    bindAppControls();

    const startBranchId = state.isAdmin
        ? (state.userProfile.branchId || "hq-butere")
        : state.userProfile.branchId;

    showScreen("mainScreen");

    if (startBranchId) {
        await selectBranch(startBranchId);
    } else {
        alert("Your account has no branch assigned. Ask an admin to assign you, or re-register with a branch.");
    }
}

document.addEventListener("DOMContentLoaded", () => {
    initDrawer();
    bindModalClosers();
    initAuthTabs();
    fillBranchSelect();

    const firebaseHandle = requireFirebase();
    if (!firebaseHandle) {
        showScreen("loginScreen");
        bindAuthForms();
        return;
    }

    bindAuthForms();

    state.auth.onAuthStateChanged((user) => {
        cleanupListeners();
        if (!user) {
            state.user = null;
            state.userProfile = null;
            state.isAdmin = false;
            state.selectedBranchId = "";
            showScreen("loginScreen");
            return;
        }

        boot(user).catch((error) => {
            console.error(error);
            alert(error.message || "Unable to load app.");
            state.auth.signOut().catch(() => {});
        });
    });
});
