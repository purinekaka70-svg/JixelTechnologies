function toggleMenu() {
    const sideMenu = document.getElementById("sideMenu");
    const header = document.querySelector(".header");

    if (sideMenu) {
        sideMenu.classList.toggle("active");
    }

    if (header) {
        header.classList.toggle("menu-open");
    }
}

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

function createCountyCard(name, index) {
    const card = document.createElement("div");
    card.className = "county-card";
    card.innerHTML = `
        <strong>${index + 1}. ${name}</strong>
        <span>${name} Branch</span>
    `;
    return card;
}

function renderCounties(filter = "") {
    const grid = document.getElementById("countyGrid");
    const counter = document.getElementById("countyCount");
    if (!grid || !counter) return;

    const normalizedFilter = String(filter || "").trim().toLowerCase();
    const visible = COUNTIES.filter((county) => county.toLowerCase().includes(normalizedFilter));

    grid.innerHTML = "";
    visible.forEach((county, idx) => {
        grid.appendChild(createCountyCard(county, COUNTIES.indexOf(county)));
    });

    counter.textContent = `${visible.length} / ${COUNTIES.length} counties`;
}

document.addEventListener("DOMContentLoaded", () => {
    if (window.CalxinSession) {
        window.CalxinSession.updateAuthUi();
    }

    const search = document.getElementById("countySearch");
    if (search) {
        search.addEventListener("input", (event) => {
            renderCounties(event.target.value);
        });
    }

    renderCounties("");

    document.querySelectorAll(".side-menu .nav-menu a").forEach((link) => {
        link.addEventListener("click", () => {
            const sideMenu = document.getElementById("sideMenu");
            const header = document.querySelector(".header");
            if (sideMenu) sideMenu.classList.remove("active");
            if (header) header.classList.remove("menu-open");
        });
    });
});

window.toggleMenu = toggleMenu;

