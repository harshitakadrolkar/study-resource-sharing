// ==========================================
// STUDYSHARE — STUDY RESOURCE SHARING PLATFORM
// Plain JavaScript + Local Storage
// ==========================================

const USERS_KEY = "ss_users";
const RESOURCES_KEY = "ss_resources";
const SESSION_KEY = "ss_session";
const SEEDED_KEY = "ss_seeded";

const MAX_FILE_SIZE = 1.5 * 1024 * 1024; // 1.5 MB
const DEFAULT_SUBJECTS = [
    "Data Structures", "DBMS", "Operating Systems", "Computer Networks",
    "Web Development", "Mathematics", "Physics", "English"
];
const TYPE_INFO = {
    pdf: { icon: "📄", label: "PDF" },
    note: { icon: "📝", label: "Notes" },
    link: { icon: "🔗", label: "Link" }
};

let currentUser = null;
let currentView = "all";
let currentType = "all";
let currentSubject = "all";

// ---------- ELEMENTS ----------

const $ = id => document.getElementById(id);

const authScreen = $("authScreen");
const appScreen = $("appScreen");
const loginForm = $("loginForm");
const signupForm = $("signupForm");
const authMessage = $("authMessage");

const contentArea = $("contentArea");
const searchInput = $("searchInput");
const uploadModal = $("uploadModal");
const uploadForm = $("uploadForm");
const profileModal = $("profileModal");
const profileDropdown = $("profileDropdown");

// ---------- STORAGE HELPERS ----------

function load(key) {
    try {
        return JSON.parse(localStorage.getItem(key)) || [];
    } catch (error) {
        return [];
    }
}

function save(key, data) {
    try {
        localStorage.setItem(key, JSON.stringify(data));
        return true;
    } catch (error) {
        showToast("Browser storage is full. Try a smaller file or delete old uploads.");
        return false;
    }
}

function makeId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function findUser(email) {
    return load(USERS_KEY).find(user => user.email === email);
}

// ---------- SAMPLE DATA ----------

// Builds a tiny one-page PDF so the demo has a real file to open/download
function makeSamplePdf(title, lines) {
    const clean = text => text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
    let stream = `BT /F1 20 Tf 60 770 Td (${clean(title)}) Tj ET\n`;
    lines.forEach((line, index) => {
        stream += `BT /F1 12 Tf 60 ${730 - index * 22} Td (${clean(line)}) Tj ET\n`;
    });

    const objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
        `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"
    ];

    let pdf = "%PDF-1.4\n";
    const offsets = [];
    objects.forEach((body, index) => {
        offsets.push(pdf.length);
        pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
    });
    const xrefStart = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    offsets.forEach(offset => { pdf += `${String(offset).padStart(10, "0")} 00000 n \n`; });
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

    return "data:application/pdf;base64," + btoa(pdf);
}

function makeTextFile(text) {
    return "data:text/plain;base64," + btoa(text);
}

function seedData() {
    if (localStorage.getItem(SEEDED_KEY)) return;

    save(USERS_KEY, [
        { name: "StudyShare Admin", email: "admin@studyshare.com", course: "Administrator",
          bio: "", password: "admin123", role: "admin" },
        { name: "Aditi Kulkarni", email: "aditi@college.edu", course: "B.Tech CSE, 3rd year",
          bio: "I love making short notes!", password: "aditi123", role: "student" },
        { name: "Karan Verma", email: "karan@college.edu", course: "B.Tech IT, 2nd year",
          bio: "", password: "karan123", role: "student" }
    ]);

    const hour = 3600000;
    const samples = [
        { type: "pdf", title: "DBMS – Normalization Cheat Sheet", subject: "DBMS",
          description: "1NF to BCNF explained in one page with quick rules to remember for the exam.",
          fileName: "dbms-normalization.pdf", uploaderEmail: "aditi@college.edu", downloads: 12,
          fileData: makeSamplePdf("DBMS - Normalization Cheat Sheet", [
              "1NF: every column holds atomic values, no repeating groups.",
              "2NF: 1NF + no partial dependency on part of a composite key.",
              "3NF: 2NF + no transitive dependency (non-key -> non-key).",
              "BCNF: for every dependency X -> Y, X must be a super key.",
              "",
              "Tip: Normalize to reduce redundancy and update anomalies.",
              "Shared on StudyShare"
          ]) },
        { type: "note", title: "Operating Systems – Short Notes", subject: "Operating Systems",
          description: "Process scheduling, deadlocks and memory management summarised in bullet points.",
          fileName: "os-short-notes.txt", uploaderEmail: "karan@college.edu", downloads: 8,
          fileData: makeTextFile(
              "OPERATING SYSTEMS - SHORT NOTES\n\n" +
              "1. Scheduling: FCFS, SJF, Round Robin, Priority\n" +
              "2. Deadlock conditions: Mutual exclusion, Hold & wait, No preemption, Circular wait\n" +
              "3. Banker's algorithm is used for deadlock avoidance\n" +
              "4. Paging divides memory into fixed-size frames\n" +
              "5. Thrashing = too much paging, too little work\n") },
        { type: "link", title: "MDN JavaScript Guide", subject: "Web Development",
          description: "The best free reference for learning JavaScript from basics to advanced topics.",
          url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide",
          uploaderEmail: "aditi@college.edu", downloads: 21 },
        { type: "link", title: "SQL Tutorial – W3Schools", subject: "DBMS",
          description: "Try SQL queries right in the browser. Great for lab practice.",
          url: "https://www.w3schools.com/sql/", uploaderEmail: "karan@college.edu", downloads: 15 },
        { type: "link", title: "Khan Academy – Calculus 1", subject: "Mathematics",
          description: "Video lessons and practice on limits, derivatives and integrals.",
          url: "https://www.khanacademy.org/math/calculus-1", uploaderEmail: "aditi@college.edu", downloads: 6 },
        { type: "link", title: "Data Structures – GeeksforGeeks", subject: "Data Structures",
          description: "Arrays, linked lists, stacks, queues, trees and graphs with code examples.",
          url: "https://www.geeksforgeeks.org/data-structures/", uploaderEmail: "karan@college.edu", downloads: 18 }
    ];

    save(RESOURCES_KEY, samples.map((item, index) => ({
        id: makeId() + index,
        fileName: "",
        fileData: "",
        url: "",
        reports: [],
        createdAt: Date.now() - (index + 1) * 5 * hour,
        ...item
    })));

    localStorage.setItem(SEEDED_KEY, "yes");
}

// ---------- AUTH ----------

function showAuthMessage(message, isSuccess = false) {
    authMessage.textContent = message;
    authMessage.classList.toggle("success", isSuccess);
}

function switchAuth(mode) {
    const isLogin = mode === "login";
    loginForm.classList.toggle("hidden", !isLogin);
    signupForm.classList.toggle("hidden", isLogin);
    $("authTitle").textContent = isLogin ? "Welcome back" : "Create your account";
    $("authSubtitle").textContent = isLogin
        ? "Log in to continue to your library."
        : "Join your classmates and start sharing.";
    showAuthMessage("");
}

$("showSignup").addEventListener("click", () => switchAuth("signup"));
$("showLogin").addEventListener("click", () => switchAuth("login"));

signupForm.addEventListener("submit", function (event) {
    event.preventDefault();

    const email = $("signupEmail").value.trim().toLowerCase();
    const users = load(USERS_KEY);

    if (users.some(user => user.email === email)) {
        showAuthMessage("This email is already registered.");
        return;
    }

    users.push({
        name: $("signupName").value.trim(),
        email: email,
        course: $("signupCourse").value.trim(),
        bio: "",
        password: $("signupPassword").value,
        role: "student"
    });
    save(USERS_KEY, users);

    signupForm.reset();
    switchAuth("login");
    $("loginEmail").value = email;
    showAuthMessage("Account created! You can log in now.", true);
});

loginForm.addEventListener("submit", function (event) {
    event.preventDefault();

    const email = $("loginEmail").value.trim().toLowerCase();
    const user = findUser(email);

    if (!user || user.password !== $("loginPassword").value) {
        showAuthMessage("Incorrect email or password.");
        return;
    }

    currentUser = user;
    localStorage.setItem(SESSION_KEY, email);
    loginForm.reset();
    showAuthMessage("");
    openApplication();
});

$("logoutButton").addEventListener("click", function () {
    currentUser = null;
    localStorage.removeItem(SESSION_KEY);
    profileDropdown.classList.add("hidden");
    appScreen.classList.add("hidden");
    authScreen.classList.remove("hidden");
});

function openApplication() {
    authScreen.classList.add("hidden");
    appScreen.classList.remove("hidden");
    $("adminLink").classList.toggle("hidden", currentUser.role !== "admin");
    updateUserDetails();
    setView("all");
}

function updateUserDetails() {
    const initial = currentUser.name.charAt(0).toUpperCase();
    $("avatarButton").textContent = initial;
    $("profileAvatar").textContent = initial;
    $("dropdownName").textContent = currentUser.name;
    $("dropdownEmail").textContent = currentUser.email;
}

// ---------- PROFILE ----------

$("avatarButton").addEventListener("click", function (event) {
    event.stopPropagation();
    profileDropdown.classList.toggle("hidden");
});

document.addEventListener("click", function (event) {
    if (!profileDropdown.contains(event.target)) profileDropdown.classList.add("hidden");
});

$("openProfile").addEventListener("click", function () {
    profileDropdown.classList.add("hidden");

    const mine = load(RESOURCES_KEY).filter(r => r.uploaderEmail === currentUser.email);
    const downloads = mine.reduce((total, r) => total + r.downloads, 0);

    $("profileSummaryName").textContent = currentUser.name;
    $("profileStats").textContent =
        `${mine.length} upload${mine.length === 1 ? "" : "s"} · ${downloads} downloads of your files`;
    $("profileName").value = currentUser.name;
    $("profileEmail").value = currentUser.email;
    $("profileCourse").value = currentUser.course;
    $("profileBio").value = currentUser.bio || "";
    $("profileMessage").textContent = "";
    openModal(profileModal);
});

$("profileForm").addEventListener("submit", function (event) {
    event.preventDefault();

    const users = load(USERS_KEY);
    const user = users.find(u => u.email === currentUser.email);
    user.name = $("profileName").value.trim();
    user.course = $("profileCourse").value.trim();
    user.bio = $("profileBio").value.trim();
    save(USERS_KEY, users);

    currentUser = user;
    updateUserDetails();
    $("profileSummaryName").textContent = user.name;
    $("profileMessage").textContent = "Saved ✓";
    render();
});

// ---------- MODALS & TOAST ----------

function openModal(modal) {
    modal.classList.remove("hidden");
}

function closeModal(modal) {
    modal.classList.add("hidden");
}

document.querySelectorAll(".modal").forEach(modal => {
    modal.addEventListener("click", event => {
        if (event.target.hasAttribute("data-close")) closeModal(modal);
    });
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") document.querySelectorAll(".modal").forEach(closeModal);
});

let toastTimer;
function showToast(message) {
    const toast = $("toast");
    toast.textContent = message;
    toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.add("hidden"), 2600);
}

// ---------- SMALL HELPERS ----------

function el(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
}

function timeAgo(time) {
    const minutes = Math.floor((Date.now() - time) / 60000);
    if (minutes < 1) return "just now";
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hr${hours === 1 ? "" : "s"} ago`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
    return new Date(time).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function getSubjects() {
    const subjects = new Set(load(RESOURCES_KEY).map(r => r.subject));
    return [...subjects].sort((a, b) => a.localeCompare(b));
}

// ---------- NAVIGATION ----------

document.querySelectorAll(".nav-link").forEach(button => {
    button.addEventListener("click", () => setView(button.dataset.view));
});

document.querySelectorAll(".type-tab").forEach(tab => {
    tab.addEventListener("click", function () {
        currentType = tab.dataset.type;
        document.querySelectorAll(".type-tab").forEach(t => t.classList.toggle("active", t === tab));
        render();
    });
});

searchInput.addEventListener("input", render);

function setView(view) {
    currentView = view;
    document.querySelectorAll(".nav-link").forEach(link => {
        link.classList.toggle("active", link.dataset.view === view);
    });
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
}

function render() {
    const isAdmin = currentView === "admin";
    $("hero").classList.toggle("hidden", isAdmin);
    $("filters").classList.toggle("hidden", isAdmin);
    contentArea.innerHTML = "";

    if (isAdmin) {
        renderAdmin();
        return;
    }

    const firstName = currentUser.name.split(" ")[0];
    if (currentView === "mine") {
        $("heroTag").textContent = "⭐ YOUR CONTRIBUTIONS";
        $("heroTitle").textContent = "Everything you've shared so far";
    } else {
        $("heroTag").textContent = "📚 YOUR STUDY LIBRARY";
        $("heroTitle").textContent = `Hi ${firstName}! What are we studying today?`;
    }

    renderSubjectChips();
    renderResources();
}

// ---------- SEARCH BY SUBJECT ----------

function renderSubjectChips() {
    const subjects = getSubjects();
    if (currentSubject !== "all" && !subjects.includes(currentSubject)) currentSubject = "all";

    const chips = $("subjectChips");
    chips.innerHTML = "";
    ["all", ...subjects].forEach(subject => {
        const chip = el("button", "chip", subject === "all" ? "All subjects" : subject);
        chip.classList.toggle("active", subject === currentSubject);
        chip.addEventListener("click", () => {
            currentSubject = subject;
            render();
        });
        chips.appendChild(chip);
    });
}

function getVisibleResources() {
    const keyword = searchInput.value.trim().toLowerCase();

    return load(RESOURCES_KEY)
        .filter(r => {
            if (currentView === "mine" && r.uploaderEmail !== currentUser.email) return false;
            if (currentType !== "all" && r.type !== currentType) return false;
            if (currentSubject !== "all" && r.subject !== currentSubject) return false;
            if (keyword) {
                const text = `${r.title} ${r.subject} ${r.description}`.toLowerCase();
                if (!text.includes(keyword)) return false;
            }
            return true;
        })
        .sort((a, b) => b.createdAt - a.createdAt);
}

// ---------- BROWSE & DOWNLOAD ----------

function renderResources() {
    const resources = getVisibleResources();
    const title = currentSubject === "all"
        ? (currentView === "mine" ? "My uploads" : "All resources")
        : currentSubject;
    $("resultsTitle").textContent = title;
    $("resultsCount").textContent = `${resources.length} resource${resources.length === 1 ? "" : "s"}`;

    if (resources.length === 0) {
        const empty = el("div", "empty-state");
        const filtering = searchInput.value || currentType !== "all" || currentSubject !== "all";
        empty.append(
            el("div", "", filtering ? "🔍" : "🌱"),
            el("h3", "", filtering ? "No resources found" : "Nothing shared yet"),
            el("p", "", filtering
                ? "Try another keyword, subject or type."
                : "Click “＋ Upload” to share your first resource.")
        );
        contentArea.appendChild(empty);
        return;
    }

    const grid = el("div", "resource-grid");
    resources.forEach(resource => grid.appendChild(makeResourceCard(resource)));
    contentArea.appendChild(grid);
}

function makeResourceCard(resource) {
    const info = TYPE_INFO[resource.type];
    const uploader = findUser(resource.uploaderEmail);
    const isMine = resource.uploaderEmail === currentUser.email;
    const card = el("article", "resource-card");

    // Top: icon, title and tags
    const top = el("div", "card-top");
    top.appendChild(el("div", `type-icon ${resource.type}`, info.icon));
    const titleBox = el("div", "card-title");
    titleBox.appendChild(el("h3", "", resource.title));
    const tags = el("div", "card-tags");
    tags.append(el("span", "tag subject", resource.subject), el("span", `tag ${resource.type}`, info.label));
    titleBox.appendChild(tags);
    top.appendChild(titleBox);

    // Meta: who and when
    const meta = el("div", "card-meta");
    meta.append(
        el("span", "", `by ${uploader ? uploader.name : "Unknown"} · ${timeAgo(resource.createdAt)}`),
        el("span", "", `${resource.type === "link" ? "↗" : "⬇"} ${resource.downloads}`)
    );

    // Actions
    const actions = el("div", "card-actions");
    if (resource.type === "link") {
        const open = el("button", "btn btn-small btn-primary", "Open link ↗");
        const copy = el("button", "btn btn-small btn-soft", "Copy link");
        open.addEventListener("click", () => openResource(resource.id));
        copy.addEventListener("click", () => copyLink(resource.url));
        actions.append(open, copy);
    } else {
        const open = el("button", "btn btn-small btn-soft", "Open");
        const download = el("button", "btn btn-small btn-primary", "Download ⬇");
        open.addEventListener("click", () => openResource(resource.id));
        download.addEventListener("click", () => downloadResource(resource.id));
        actions.append(open, download);
    }

    if (isMine || currentUser.role === "admin") {
        const remove = el("button", "btn btn-small btn-danger report-button", "🗑");
        remove.title = "Delete";
        remove.addEventListener("click", () => {
            if (confirm(`Delete "${resource.title}"?`)) deleteResource(resource.id);
        });
        actions.appendChild(remove);
    } else {
        const reported = resource.reports.includes(currentUser.email);
        const report = el("button", "btn btn-small report-button", reported ? "⚑ Reported" : "⚑");
        report.title = "Report as inappropriate";
        report.disabled = reported;
        report.addEventListener("click", () => reportResource(resource.id));
        actions.appendChild(report);
    }

    card.append(top, el("p", "card-description", resource.description), meta, actions);
    return card;
}

function countDownload(id) {
    const resources = load(RESOURCES_KEY);
    const resource = resources.find(r => r.id === id);
    resource.downloads += 1;
    save(RESOURCES_KEY, resources);
    return resource;
}

// Turn the saved data URL back into a file the browser can open or save
function dataUrlToBlobUrl(dataUrl) {
    const [header, base64] = dataUrl.split(",");
    const mime = header.match(/data:(.*?);/)[1];
    const bytes = atob(base64);
    const array = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) array[i] = bytes.charCodeAt(i);
    return URL.createObjectURL(new Blob([array], { type: mime }));
}

function openResource(id) {
    const resource = countDownload(id);
    if (resource.type === "link") {
        window.open(resource.url, "_blank", "noopener");
    } else {
        window.open(dataUrlToBlobUrl(resource.fileData), "_blank");
    }
    render();
}

function downloadResource(id) {
    const resource = countDownload(id);
    const link = document.createElement("a");
    link.href = dataUrlToBlobUrl(resource.fileData);
    link.download = resource.fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    showToast(`Downloading ${resource.fileName}`);
    render();
}

function copyLink(url) {
    navigator.clipboard.writeText(url)
        .then(() => showToast("Link copied to clipboard"))
        .catch(() => showToast(url));
}

function reportResource(id) {
    const resources = load(RESOURCES_KEY);
    const resource = resources.find(r => r.id === id);
    if (!resource.reports.includes(currentUser.email)) resource.reports.push(currentUser.email);
    save(RESOURCES_KEY, resources);
    showToast("Thanks! An admin will review this resource.");
    render();
}

function deleteResource(id) {
    save(RESOURCES_KEY, load(RESOURCES_KEY).filter(r => r.id !== id));
    showToast("Resource deleted.");
    render();
}

// ---------- UPLOAD ----------

const fileInput = $("resFile");
const linkInput = $("resLink");

function updateUploadFields() {
    const type = uploadForm.querySelector("input[name='resType']:checked").value;
    $("fileField").classList.toggle("hidden", type === "link");
    $("linkField").classList.toggle("hidden", type !== "link");
    fileInput.required = type !== "link";
    linkInput.required = type === "link";

    if (type === "pdf") {
        $("fileLabel").textContent = "Choose a PDF file";
        fileInput.accept = ".pdf";
    } else {
        $("fileLabel").textContent = "Choose your notes file";
        fileInput.accept = ".pdf,.txt,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg";
    }
    fileInput.value = "";
    $("uploadError").textContent = "";
}

uploadForm.querySelectorAll("input[name='resType']").forEach(radio => {
    radio.addEventListener("change", updateUploadFields);
});

$("uploadButton").addEventListener("click", function () {
    uploadForm.reset();
    updateUploadFields();

    const datalist = $("subjectList");
    datalist.innerHTML = "";
    new Set([...DEFAULT_SUBJECTS, ...getSubjects()]).forEach(subject => {
        datalist.appendChild(new Option(subject));
    });
    openModal(uploadModal);
});

uploadForm.addEventListener("submit", function (event) {
    event.preventDefault();

    const type = uploadForm.querySelector("input[name='resType']:checked").value;
    const resource = {
        id: makeId(),
        type: type,
        title: $("resTitle").value.trim(),
        subject: $("resSubject").value.trim(),
        description: $("resDescription").value.trim(),
        fileName: "",
        fileData: "",
        url: "",
        uploaderEmail: currentUser.email,
        createdAt: Date.now(),
        downloads: 0,
        reports: []
    };

    // Use the existing spelling if the subject already exists (e.g. "dbms" → "DBMS")
    const existing = [...DEFAULT_SUBJECTS, ...getSubjects()]
        .find(s => s.toLowerCase() === resource.subject.toLowerCase());
    if (existing) resource.subject = existing;

    if (type === "link") {
        resource.url = linkInput.value.trim();
        finishUpload(resource);
        return;
    }

    const file = fileInput.files[0];
    if (type === "pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
        $("uploadError").textContent = "Please choose a .pdf file.";
        return;
    }
    if (file.size > MAX_FILE_SIZE) {
        $("uploadError").textContent = "That file is larger than 1.5 MB. Try a smaller one, or share it as a link.";
        return;
    }

    const reader = new FileReader();
    reader.onload = function () {
        resource.fileName = file.name;
        resource.fileData = reader.result;
        finishUpload(resource);
    };
    reader.readAsDataURL(file);
});

function finishUpload(resource) {
    const resources = load(RESOURCES_KEY);
    resources.push(resource);
    if (!save(RESOURCES_KEY, resources)) return;

    closeModal(uploadModal);
    showToast("Shared! Thanks for helping your classmates ♡");
    currentType = "all";
    currentSubject = "all";
    searchInput.value = "";
    document.querySelectorAll(".type-tab").forEach(t => t.classList.toggle("active", t.dataset.type === "all"));
    setView("mine");
}

// ---------- ADMIN CONTROL ----------

function renderAdmin() {
    if (currentUser.role !== "admin") return setView("all");

    const resources = load(RESOURCES_KEY).sort((a, b) =>
        b.reports.length - a.reports.length || b.createdAt - a.createdAt);
    const users = load(USERS_KEY);
    const reportedCount = resources.filter(r => r.reports.length > 0).length;

    $("resultsTitle").textContent = "Admin control";
    $("resultsCount").textContent = `${resources.length} resources · ${users.length} users`;

    const stats = el("div", "stats");
    [
        [resources.length, "Resources"],
        [users.length, "Users"],
        [resources.reduce((total, r) => total + r.downloads, 0), "Downloads & visits"],
        [reportedCount, "Reported"]
    ].forEach(([value, label]) => {
        const stat = el("div", "stat");
        stat.append(el("strong", "", value), el("span", "", label));
        stats.appendChild(stat);
    });

    // Resources table — reported ones are listed first
    const resourceCard = el("div", "table-card");
    resourceCard.appendChild(el("h3", "", "Manage uploaded resources"));
    const table = el("table");
    table.innerHTML = "<thead><tr><th>RESOURCE</th><th>SUBJECT</th><th>UPLOADED BY</th><th>STATUS</th><th>ACTIONS</th></tr></thead>";
    const body = el("tbody");

    resources.forEach(resource => {
        const uploader = findUser(resource.uploaderEmail);
        const row = el("tr");
        if (resource.reports.length) row.classList.add("is-reported");

        const nameCell = el("td");
        nameCell.append(el("strong", "", `${TYPE_INFO[resource.type].icon} ${resource.title}`), el("br"),
            el("span", "muted", resource.type === "link" ? resource.url : resource.fileName));

        const statusCell = el("td");
        statusCell.appendChild(resource.reports.length
            ? el("span", "tag reported", `⚑ Reported ×${resource.reports.length}`)
            : el("span", "tag link", "OK"));

        const actionCell = el("td");
        const actionBox = el("div", "row-actions");
        const open = el("button", "btn btn-small btn-soft", "Open");
        open.addEventListener("click", () => openResource(resource.id));
        actionBox.appendChild(open);
        if (resource.reports.length) {
            const keep = el("button", "btn btn-small btn-sage", "Keep");
            keep.title = "Dismiss reports";
            keep.addEventListener("click", () => dismissReports(resource.id));
            actionBox.appendChild(keep);
        }
        const remove = el("button", "btn btn-small btn-danger", "Remove");
        remove.addEventListener("click", () => {
            if (confirm(`Remove "${resource.title}"?`)) deleteResource(resource.id);
        });
        actionBox.appendChild(remove);
        actionCell.appendChild(actionBox);

        row.append(nameCell, el("td", "", resource.subject),
            el("td", "", uploader ? uploader.name : "Unknown"), statusCell, actionCell);
        body.appendChild(row);
    });

    if (resources.length === 0) {
        const row = el("tr");
        const cell = el("td", "muted", "No resources uploaded yet.");
        cell.colSpan = 5;
        row.appendChild(cell);
        body.appendChild(row);
    }
    table.appendChild(body);
    resourceCard.appendChild(table);

    // Users table
    const userCard = el("div", "table-card");
    userCard.appendChild(el("h3", "", "Users"));
    const userTable = el("table");
    userTable.innerHTML = "<thead><tr><th>NAME</th><th>EMAIL</th><th>COURSE</th><th>UPLOADS</th><th></th></tr></thead>";
    const userBody = el("tbody");
    users.forEach(user => {
        const row = el("tr");
        const uploads = resources.filter(r => r.uploaderEmail === user.email).length;
        const actionCell = el("td");
        if (user.role === "admin") {
            actionCell.appendChild(el("span", "tag subject", "Admin"));
        } else {
            const remove = el("button", "btn btn-small btn-danger", "Remove");
            remove.addEventListener("click", () => {
                if (confirm(`Remove ${user.name} and all their uploads?`)) deleteUser(user.email);
            });
            actionCell.appendChild(remove);
        }
        row.append(el("td", "", user.name), el("td", "", user.email),
            el("td", "", user.course), el("td", "", uploads), actionCell);
        userBody.appendChild(row);
    });
    userTable.appendChild(userBody);
    userCard.appendChild(userTable);

    contentArea.append(stats, resourceCard, userCard);
}

function dismissReports(id) {
    const resources = load(RESOURCES_KEY);
    resources.find(r => r.id === id).reports = [];
    save(RESOURCES_KEY, resources);
    showToast("Reports dismissed.");
    render();
}

function deleteUser(email) {
    save(USERS_KEY, load(USERS_KEY).filter(u => u.email !== email));
    save(RESOURCES_KEY, load(RESOURCES_KEY).filter(r => r.uploaderEmail !== email));
    showToast("User and their uploads removed.");
    render();
}

// ---------- START ----------

function restoreSession() {
    seedData();
    const savedEmail = localStorage.getItem(SESSION_KEY);
    if (!savedEmail) return;

    const user = findUser(savedEmail);
    if (user) {
        currentUser = user;
        openApplication();
    } else {
        localStorage.removeItem(SESSION_KEY);
    }
}

restoreSession();
