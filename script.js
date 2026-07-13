const API_URL = "http://127.0.0.1:5000/explore";
const OVERPASS_URL = "https://overpass-api.de/api/interpreter";
const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";

const JOB_TITLES = [
    "Forklift Operator", "Order Picker", "Package Handler",
    "Shipping & Receiving Clerk", "Inventory Associate",
    "Loader / Unloader", "Warehouse Associate",
    "Quality Control Inspector", "Material Handler", "Dock Worker"
];
const SHIFT_LABELS = ["Day Shift", "Night Shift", "Weekend Shift", "Rotating Shift"];
const URGENCY_LABELS = ["Hiring Now", "Urgent", "New Posting", "Open"];

const map = L.map('map', { zoomControl: false }).setView([25, 40], 3);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap'
}).addTo(map);
L.control.zoom({ position: 'bottomleft' }).addTo(map);

const resultsArea = document.getElementById("results-area");
const searchInput = document.getElementById("search-input");
const suggestionsBox = document.getElementById("suggestions");
const searchClear = document.getElementById("search-clear");

let marker = null;
let jobMarkers = [];
let searchTimeout = null;

// ---- UTILS ----
const demandClass = (c) => ['high', 'surge', 'mod', 'steady', 'low'].includes(c) ? c : 'mod';

function clearJobMarkers() {
    jobMarkers.forEach(m => map.removeLayer(m));
    jobMarkers = [];
}

function getDistanceKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2)**2 +
              Math.cos(lat1*Math.PI/180) * Math.cos(lat2*Math.PI/180) * Math.sin(dLon/2)**2;
    return (R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a))).toFixed(1);
}

// Simple deterministic hash so the same warehouse always gets the same
// generated job posting details (title, pay, shift, urgency).
function hashSeed(id) {
    let h = 0;
    const str = String(id);
    for (let i = 0; i < str.length; i++) {
        h = (h * 31 + str.charCodeAt(i)) >>> 0;
    }
    return h;
}

function generateJobPosting(id) {
    const h = hashSeed(id);
    const title = JOB_TITLES[h % JOB_TITLES.length];
    const shift = SHIFT_LABELS[(h >> 3) % SHIFT_LABELS.length];
    const urgency = URGENCY_LABELS[(h >> 5) % URGENCY_LABELS.length];
    const payBase = 15 + (h % 12);
    const openings = 1 + (h % 9);
    return { title, shift, urgency, pay: payBase, openings };
}

const jobIcon = L.divIcon({
    className: '',
    html: `<div style="width:22px;height:22px;background:#FFC72C;border:2px solid #11151d;border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:0 2px 8px rgba(255,199,44,0.6);"></div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 22]
});

// ---- SEARCH / GEOCODE ----
searchInput.addEventListener("input", () => {
    const q = searchInput.value.trim();
    searchClear.style.display = q ? "block" : "none";
    clearTimeout(searchTimeout);
    if (q.length < 2) { suggestionsBox.innerHTML = ""; suggestionsBox.style.display = "none"; return; }
    searchTimeout = setTimeout(() => fetchSuggestions(q), 350);
});

searchClear.addEventListener("click", () => {
    searchInput.value = "";
    searchClear.style.display = "none";
    suggestionsBox.innerHTML = "";
    suggestionsBox.style.display = "none";
    searchInput.focus();
});

searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
        const q = searchInput.value.trim();
        if (q) { clearTimeout(searchTimeout); fetchSuggestions(q, true); }
    }
});

async function fetchSuggestions(q, autoSelect = false) {
    try {
        const res = await fetch(`${NOMINATIM_URL}?q=${encodeURIComponent(q)}&format=json&limit=5`, {
            headers: { "Accept-Language": "en" }
        });
        const data = await res.json();
        if (autoSelect && data.length > 0) {
            selectPlace(data[0]);
            return;
        }
        showSuggestions(data);
    } catch(e) {
        suggestionsBox.style.display = "none";
    }
}

function showSuggestions(places) {
    if (!places.length) { suggestionsBox.style.display = "none"; return; }
    suggestionsBox.innerHTML = places.map((p, i) => {
        const name = p.display_name.split(",").slice(0, 3).join(", ");
        const type = p.type || p.class || "";
        return `<div class="suggestion-item" data-i="${i}" data-lat="${p.lat}" data-lon="${p.lon}" data-name="${p.display_name}">
            <div class="sug-name">${name}</div>
            <div class="sug-type">${type}</div>
        </div>`;
    }).join("");
    suggestionsBox.style.display = "block";

    suggestionsBox.querySelectorAll(".suggestion-item").forEach(el => {
        el.addEventListener("click", () => {
            selectPlace({
                lat: el.dataset.lat,
                lon: el.dataset.lon,
                display_name: el.dataset.name
            });
        });
    });
}

function selectPlace(place) {
    const lat = parseFloat(place.lat).toFixed(4);
    const lon = parseFloat(place.lon).toFixed(4);
    const name = place.display_name.split(",").slice(0, 2).join(", ");

    searchInput.value = name;
    suggestionsBox.style.display = "none";

    map.setView([lat, lon], 11);
    triggerSearch(lat, lon);
}

// ---- MAP CLICK ----
map.on("click", function(e) {
    const lat = e.latlng.lat.toFixed(4);
    const lon = e.latlng.lng.toFixed(4);
    suggestionsBox.style.display = "none";
    triggerSearch(lat, lon);
});

document.addEventListener("click", (e) => {
    if (!e.target.closest("#search-wrap")) {
        suggestionsBox.style.display = "none";
    }
});

// ---- MAIN SEARCH ----
async function triggerSearch(lat, lon) {
    clearJobMarkers();
    if (marker) map.removeLayer(marker);
    marker = L.marker([lat, lon]).addTo(map);
    marker.bindPopup(`<b style="font-size:12px">📍 ${lat}, ${lon}</b>`).openPopup();

    document.getElementById("hint-card").style.display = "none";

    resultsArea.innerHTML = `
        <div class="loading-state">
            <div class="spinner"></div>
            <div class="loading-label">Scanning job market...</div>
        </div>
    `;

    try {
        const [apiRes, warehouses] = await Promise.all([
            fetch(API_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ lat, lon })
            }),
            fetchNearbyWarehouses(lat, lon)
        ]);

        const data = await apiRes.json();

        // Drop pins on real nearby warehouse/industrial buildings
        const validSpots = warehouses.filter(s => {
            const slat = s.lat || s.center?.lat;
            const slon = s.lon || s.center?.lon;
            return slat && slon;
        }).slice(0, 10);

        validSpots.forEach(spot => {
            const slat = spot.lat || spot.center?.lat;
            const slon = spot.lon || spot.center?.lon;
            const name = spot.tags?.name || "Warehouse Facility";
            const job = generateJobPosting(spot.id);
            const dist = getDistanceKm(lat, lon, slat, slon);
            const m = L.marker([slat, slon], { icon: jobIcon }).addTo(map);
            m.bindPopup(`
                <div style="font-family:system-ui;min-width:160px">
                    <b style="font-size:13px;color:#cc9e1f">${name}</b><br>
                    <span style="font-size:11px;color:#333">${job.title}</span><br>
                    <span style="font-size:11px;color:#666">$${job.pay}/hr · ${job.shift}</span><br>
                    <span style="font-size:11px;color:#888">${job.openings} opening(s) · ${dist} km away</span>
                </div>
            `);
            jobMarkers.push(m);
        });

        if (validSpots.length > 0) {
            const group = L.featureGroup([marker, ...jobMarkers]);
            map.fitBounds(group.getBounds().pad(0.2));
        }

        // Build job listing cards
        const spotsHTML = validSpots.length > 0
            ? `<div class="act-section-label">Nearby warehouses (${validSpots.length} found)</div>
               ${validSpots.map(spot => {
                    const slat = spot.lat || spot.center?.lat;
                    const slon = spot.lon || spot.center?.lon;
                    const name = spot.tags?.name || "Warehouse Facility";
                    const job = generateJobPosting(spot.id);
                    const dist = getDistanceKm(lat, lon, slat, slon);
                    const mapsUrl = `https://www.google.com/maps?q=${slat},${slon}`;
                    const badgeClass = job.urgency === "Open" ? "open" : "";
                    return `<div class="trail-card" onclick="window.open('${mapsUrl}','_blank')">
                        <div class="trail-dot"></div>
                        <div class="trail-info">
                            <div class="trail-name">${name} — ${job.title}</div>
                            <div class="trail-meta">$${job.pay}/hr · ${job.shift} · ${job.openings} opening(s) · ${dist} km away</div>
                        </div>
                        <div class="trail-badge ${badgeClass}">${job.urgency}</div>
                    </div>`;
               }).join('')}`
            : `<div class="act-section-label">Nearby warehouses</div>
               <div class="no-spots">No warehouse/industrial buildings found within 30 km — try clicking a more industrial or suburban area</div>`;

        const rolesHTML = (data.top_roles || []).map((role, i) => `
            <div class="activity-card" style="animation-delay:${i * 0.07}s">
                <span class="act-num">0${i+1}</span>
                <span class="act-name">${role}</span>
                <span class="act-arrow">›</span>
            </div>
        `).join('');

        const shiftsHTML = (data.shift_options || []).map(s => `<div class="shift-pill">${s}</div>`).join('');

        resultsArea.innerHTML = `
            <div class="coord-badge">
                <div>
                    <div class="label">Coordinates</div>
                    <div class="value">${lat}° / ${lon}°</div>
                </div>
                <div class="dot"></div>
            </div>
            <div class="stat-row">
                <div class="stat-card positions">
                    <div class="slabel">Open Positions</div>
                    <div class="svalue">${data.open_positions ?? '—'}</div>
                </div>
                <div class="stat-card pay">
                    <div class="slabel">Pay Range</div>
                    <div class="svalue">${data.pay_range || '—'}</div>
                </div>
            </div>
            <div class="diff-card">
                <div class="diff-label">Demand level</div>
                <div class="diff-badge ${demandClass(data.demand_class)}">${data.demand_tier || 'Unknown'}</div>
            </div>
            <div class="commute-note">${data.commute_note || ''}</div>
            <div class="act-section-label">Top roles in demand</div>
            ${rolesHTML}
            <div class="act-section-label">Shift options</div>
            <div class="shift-pill-row">${shiftsHTML}</div>
            ${spotsHTML}
        `;

    } catch(err) {
        resultsArea.innerHTML = `
            <div class="coord-badge" style="border-color:rgba(255,77,79,0.3)">
                <div>
                    <div class="label" style="color:#ff4d4f">Connection error</div>
                    <div class="value" style="font-size:13px;color:#8a8f9e">Make sure Flask is running on port 5000</div>
                </div>
            </div>
        `;
    }
}

async function fetchNearbyWarehouses(lat, lon) {
    const radius = 30000;
    const query = `
        [out:json][timeout:25];
        (
          node["building"="warehouse"](around:${radius},${lat},${lon});
          way["building"="warehouse"](around:${radius},${lat},${lon});
          node["building"="industrial"](around:${radius},${lat},${lon});
          way["building"="industrial"](around:${radius},${lat},${lon});
          way["landuse"="industrial"](around:${radius},${lat},${lon});
          node["shop"="storage_rental"](around:${radius},${lat},${lon});
        );
        out center 15;
    `;
    const res = await fetch(OVERPASS_URL, { method: "POST", body: query });
    const data = await res.json();
    return data.elements || [];
}
