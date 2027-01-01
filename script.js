/* =========================================
   AGROSHIELD - SMART FARMING PLATFORM
   Complete script.js
   ========================================= */

"use strict";

/* ---------- STORAGE ---------- */

const STORE = {
    crops: "agroshield_crops_v1",
    soils: "agroshield_soils_v1",
    activities: "agroshield_activities_v1",
    calendar: "agroshield_calendar_v1",
    tracker: "agroshield_tracker_v1"
};

const MODEL_SIZE = 224;
const ORT_VERSION = "1.20.1";

const MODEL_URL = new URL("./model/leafwise.onnx", document.baseURI).href;
const LABELS_URL = new URL("./model/labels.json", document.baseURI).href;

const ORT_URL =
    `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/ort.min.mjs`;

const WASM_URL =
    `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/`;

let ort = null;
let session = null;
let labels = null;
let modelLoading = null;
let selectedFile = null;
let imageURL = null;
let weatherLoading = false;

/* ---------- CROP LIBRARY ---------- */

const cropCatalog = [
    {
        name: "Tomato",
        emoji: "🍅",
        type: "Vegetable",
        description: "Monitor leaf spots, wilting and fruit damage. Use healthy seedlings and maintain field cleanliness."
    },
    {
        name: "Rice",
        emoji: "🌾",
        type: "Cereal",
        description: "Monitor leaf damage, stem symptoms and water conditions. Use locally recommended varieties."
    },
    {
        name: "Maize",
        emoji: "🌽",
        type: "Cereal",
        description: "Inspect leaves, stems and whorls regularly for pests and disease symptoms."
    },
    {
        name: "Chilli",
        emoji: "🌶️",
        type: "Vegetable",
        description: "Check leaves for curling, discolouration and pest activity."
    },
    {
        name: "Cotton",
        emoji: "☁️",
        type: "Commercial crop",
        description: "Monitor boll damage and sucking pests. Follow integrated pest management."
    },
    {
        name: "Potato",
        emoji: "🥔",
        type: "Vegetable",
        description: "Use healthy seed tubers and monitor foliage for disease symptoms."
    },
    {
        name: "Groundnut",
        emoji: "🥜",
        type: "Oilseed",
        description: "Monitor leaf health and soil moisture. Practise crop rotation."
    },
    {
        name: "Ragi",
        emoji: "🌱",
        type: "Millet",
        description: "Use suitable local varieties and monitor weeds and crop growth."
    },
    {
        name: "Sugarcane",
        emoji: "🎋",
        type: "Commercial crop",
        description: "Use healthy planting material and monitor stalks and leaves."
    },
    {
        name: "Onion",
        emoji: "🧅",
        type: "Vegetable",
        description: "Inspect leaves for spotting, drying and pest damage."
    },
    {
        name: "Coconut",
        emoji: "🥥",
        type: "Plantation",
        description: "Inspect fronds, crown and nuts regularly."
    },
    {
        name: "Arecanut",
        emoji: "🌴",
        type: "Plantation",
        description: "Monitor palms for disease symptoms and maintain proper drainage."
    }
];

/* ---------- ORGANIC PRACTICES ---------- */

const trackerPractices = [
    [
        "Use compost or well-decomposed organic manure",
        "Supports soil structure and organic matter."
    ],
    [
        "Practise crop rotation",
        "Avoid repeatedly growing the same crop."
    ],
    [
        "Monitor crops before pest-control action",
        "Identify the problem before taking action."
    ],
    [
        "Conserve water",
        "Use irrigation carefully and prevent runoff."
    ],
    [
        "Encourage beneficial organisms",
        "Protect natural enemies of crop pests."
    ],
    [
        "Maintain field sanitation",
        "Remove and manage diseased plant material appropriately."
    ]
];

/* ---------- GENERAL UTILITIES ---------- */

function readStore(key, fallback = []) {
    try {
        const value = JSON.parse(localStorage.getItem(key));
        return Array.isArray(value) ? value : fallback;
    } catch {
        return fallback;
    }
}

function writeStore(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch {
        showToast("Unable to save. Browser storage may be full.");
        return false;
    }
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[char]));
}

function formatDate(value) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function showToast(message) {
    const toast = document.getElementById("toast");

    if (!toast) return;

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(showToast.timer);

    showToast.timer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);
}

function addActivity(title, detail) {
    const activities = readStore(STORE.activities);

    activities.unshift({
        id: Date.now(),
        title,
        detail,
        date: new Date().toISOString()
    });

    writeStore(STORE.activities, activities.slice(0, 40));

    renderActivity();
    updateStats();
}

/* ---------- NAVIGATION ---------- */

function navigate(page) {
    const target = document.getElementById("page-" + page);

    if (!target) return;

    document.querySelectorAll(".page").forEach(section => {
        section.classList.remove("active-page");
    });

    target.classList.add("active-page");

    document.querySelectorAll(".nav-item").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.page === page
        );
    });

    const nav = document.querySelector(
        `.nav-item[data-page="${page}"]`
    );

    const breadcrumb = document.getElementById("breadcrumbTitle");

    if (breadcrumb) {
        breadcrumb.textContent = nav
            ? nav.textContent.trim()
            : page;
    }

    document.getElementById("sidebar")?.classList.remove("open");

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

    if (page === "reports") renderHistory();
    if (page === "calendar") renderCalendar();
    if (page === "tracker") renderTracker();
    if (page === "admin") updateStats();
    if (page === "weather") loadWeather();
}

function setupNavigation() {
    document.querySelectorAll("[data-page]").forEach(button => {
        button.addEventListener("click", event => {
            event.preventDefault();
            navigate(button.dataset.page);
        });
    });

    document.getElementById("menuToggle")?.addEventListener("click", () => {
        document.getElementById("sidebar")?.classList.toggle("open");
    });

    document.addEventListener("click", event => {
        const sidebar = document.getElementById("sidebar");

        if (
            window.innerWidth <= 760 &&
            sidebar?.classList.contains("open") &&
            !sidebar.contains(event.target) &&
            !event.target.closest("#menuToggle")
        ) {
            sidebar.classList.remove("open");
        }
    });

    document.getElementById("notificationButton")?.addEventListener(
        "click",
        () => showToast("You are all caught up.")
    );
}

/* ---------- DASHBOARD ---------- */

function renderActivity() {
    const element = document.getElementById("activityList");

    if (!element) return;

    const activities = readStore(STORE.activities).slice(0, 5);

    if (!activities.length) {
        element.innerHTML = `
            <div class="empty-state">
                <strong>No activity yet</strong>
                <p>Your farming activities will appear here.</p>
            </div>
        `;
        return;
    }

    element.innerHTML = activities.map(item => `
        <div class="list-row">
            <div>
                <strong>${escapeHTML(item.title)}</strong>
                <small>
                    ${escapeHTML(item.detail)} · ${formatDate(item.date)}
                </small>
            </div>
        </div>
    `).join("");
}

function updateStats() {
    const crops = readStore(STORE.crops);
    const soils = readStore(STORE.soils);
    const activities = readStore(STORE.activities);
    const tracker = readStore(STORE.tracker);

    const set = (id, value) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    };

    set("cropCount", crops.length);
    set("soilCount", soils.length);

    set(
        "checkCount",
        activities.filter(item =>
            /crop|disease|image/i.test(item.title)
        ).length
    );

    set("taskCount", tracker.length);

    set("adminCrops", crops.length);
    set("adminSoils", soils.length);
    set("adminActivities", activities.length);
}

/* ---------- CROP LIBRARY ---------- */

function renderCrops(filter = "") {
    const grid = document.getElementById("cropGrid");

    if (!grid) return;

    const saved = readStore(STORE.crops);

    const items = cropCatalog.filter(crop =>
        (crop.name + " " + crop.type)
            .toLowerCase()
            .includes(filter.toLowerCase())
    );

    const count = document.getElementById("cropLibraryCount");

    if (count) {
        count.textContent =
            `${saved.length} saved · ${items.length} shown`;
    }

    grid.innerHTML = items.map(crop => `
        <article class="crop-card">
            <div class="crop-emoji">${crop.emoji}</div>
            <h3>${escapeHTML(crop.name)}</h3>
            <p>${escapeHTML(crop.description)}</p>

            <button
                class="${saved.includes(crop.name) ? "saved" : ""}"
                data-save-crop="${escapeHTML(crop.name)}">

                ${saved.includes(crop.name)
                    ? "✓ Saved"
                    : "＋ Save crop"}
            </button>
        </article>
    `).join("") || `
        <div class="empty-state">No crops match your search.</div>
    `;

    grid.querySelectorAll("[data-save-crop]").forEach(button => {
        button.addEventListener("click", () => {
            let crops = readStore(STORE.crops);
            const name = button.dataset.saveCrop;

            if (crops.includes(name)) {
                crops = crops.filter(item => item !== name);
            } else {
                crops.push(name);
            }

            writeStore(STORE.crops, crops);

            renderCrops(
                document.getElementById("cropSearch")?.value || ""
            );

            updateStats();

            addActivity(
                crops.includes(name) ? "Crop saved" : "Crop removed",
                name
            );

            showToast(
                crops.includes(name)
                    ? `${name} added to your crops`
                    : `${name} removed`
            );
        });
    });
}

/* =========================================
   FARMER-FRIENDLY SOIL ANALYSIS
   ========================================= */

function interpretSoil(data) {
    const ph = Number(data.ph);

    let phText;
    let phAdvice;
    let status;

    if (ph < 5.5) {
        phText = "Acidic soil";
        status = "Attention required";

        phAdvice =
            "Your soil is on the acidic side. Some crops may find it harder to absorb nutrients. Ask a soil laboratory or agricultural officer before adding any soil treatment.";
    } else if (ph <= 7.5) {
        phText = "Commonly suitable pH range";
        status = "Generally favourable";

        phAdvice =
            "This pH range is commonly suitable for many crops. The best pH still depends on the crop you grow.";
    } else {
        phText = "Alkaline soil";
        status = "Attention required";

        phAdvice =
            "Your soil is on the alkaline side. Some nutrients may become less available to plants. Follow a crop-specific laboratory recommendation.";
    }

    return {
        phText,
        phAdvice,
        status
    };
}

function setupSoilForm() {
    const form = document.getElementById("soilForm");

    if (!form) return;

    form.addEventListener("submit", event => {
        event.preventDefault();

        const data = {
            id: Date.now(),
            name: document.getElementById("soilName").value.trim(),
            ph: document.getElementById("soilPH").value,
            carbon: document.getElementById("soilCarbon").value,
            n: document.getElementById("soilN").value,
            p: document.getElementById("soilP").value,
            k: document.getElementById("soilK").value,
            type: document.getElementById("soilType").value,
            date: new Date().toISOString()
        };

        if (
            !data.name ||
            data.ph === "" ||
            Number(data.ph) < 0 ||
            Number(data.ph) > 14
        ) {
            showToast("Enter a report name and valid pH from 0 to 14.");
            return;
        }

        const soils = readStore(STORE.soils);

        soils.unshift(data);

        if (!writeStore(STORE.soils, soils.slice(0, 30))) return;

        const result = interpretSoil(data);

        const output = document.getElementById("soilResult");

        if (output) {
            output.innerHTML = `
                <div class="result-data">

                    <h3>🌱 Soil Health Report</h3>

                    <h4>${escapeHTML(data.name)}</h4>

                    <div class="result-line">
                        <span>Overall pH status</span>
                        <strong>${result.status}</strong>
                    </div>

                    <div class="result-line">
                        <span>Soil pH</span>
                        <strong>${escapeHTML(data.ph)} — ${result.phText}</strong>
                    </div>

                    <div class="result-advice">
                        <strong>What does this mean?</strong>
                        <p>${result.phAdvice}</p>
                    </div>

                    <h4>Understanding your soil values</h4>

                    <div class="result-line">
                        <span>Organic Carbon</span>
                        <strong>${data.carbon
                            ? escapeHTML(data.carbon) + "%"
                            : "Not provided"}</strong>
                    </div>

                    <p>
                        Organic carbon is part of the natural material
                        in soil. It helps soil structure and supports
                        healthy soil life.
                    </p>

                    <div class="result-line">
                        <span>Nitrogen (N)</span>
                        <strong>${data.n
                            ? escapeHTML(data.n)
                            : "Not provided"}</strong>
                    </div>

                    <p>
                        Nitrogen helps plants grow green leaves and stems.
                    </p>

                    <div class="result-line">
                        <span>Phosphorus (P)</span>
                        <strong>${data.p
                            ? escapeHTML(data.p)
                            : "Not provided"}</strong>
                    </div>

                    <p>
                        Phosphorus supports root development and energy
                        transfer in plants.
                    </p>

                    <div class="result-line">
                        <span>Potassium (K)</span>
                        <strong>${data.k
                            ? escapeHTML(data.k)
                            : "Not provided"}</strong>
                    </div>

                    <p>
                        Potassium supports plant strength, water
                        regulation and crop quality.
                    </p>

                    <div class="result-line">
                        <span>Soil type</span>
                        <strong>${escapeHTML(data.type || "Not provided")}</strong>
                    </div>

                    <div class="result-advice">
                        <strong>Farmer guidance</strong>
                        <p>
                            Your N, P and K values are displayed as
                            entered. Their low, medium or high status
                            cannot be determined safely without the
                            laboratory units, testing method, crop and
                            local interpretation standards.
                        </p>
                        <p>
                            Follow the recommendations on your soil
                            laboratory report or consult your local
                            agricultural officer before applying
                            fertiliser or soil amendments.
                        </p>
                    </div>

                    <p class="small-note">
                        Saved on this device · ${formatDate(data.date)}
                    </p>

                    <button onclick="window.print()">
                        🖨 Print Soil Report
                    </button>

                </div>
            `;
        }

        addActivity("Soil report saved", data.name);

        form.reset();

        showToast("Your soil health report has been saved.");
    });
}

/* =========================================
   LIVE WEATHER - OPEN METEO
   No API key required
   ========================================= */

function weatherDescription(code) {
    const descriptions = {
        0: ["Clear sky", "☀️"],
        1: ["Mainly clear", "🌤️"],
        2: ["Partly cloudy", "⛅"],
        3: ["Overcast", "☁️"],
        45: ["Foggy", "🌫️"],
        48: ["Depositing rime fog", "🌫️"],
        51: ["Light drizzle", "🌦️"],
        53: ["Moderate drizzle", "🌦️"],
        55: ["Heavy drizzle", "🌧️"],
        61: ["Light rain", "🌧️"],
        63: ["Moderate rain", "🌧️"],
        65: ["Heavy rain", "🌧️"],
        71: ["Light snowfall", "🌨️"],
        73: ["Moderate snowfall", "🌨️"],
        75: ["Heavy snowfall", "❄️"],
        80: ["Rain showers", "🌦️"],
        81: ["Moderate rain showers", "🌧️"],
        82: ["Heavy rain showers", "⛈️"],
        95: ["Thunderstorm", "⛈️"],
        96: ["Thunderstorm with hail", "⛈️"],
        99: ["Severe thunderstorm with hail", "⛈️"]
    };

    return descriptions[code] || ["Weather information", "🌤️"];
}

function weatherAdvice(current) {
    const advice = [];

    if (current.precipitation > 0) {
        advice.push(
            "Rain is currently being reported. Check field drainage and avoid unnecessary irrigation."
        );
    } else {
        advice.push(
            "No current precipitation is being reported. Check soil moisture before irrigation."
        );
    }

    if (current.temperature_2m >= 35) {
        advice.push(
            "High temperature: monitor crops for heat stress and plan irrigation according to crop needs."
        );
    } else if (current.temperature_2m <= 15) {
        advice.push(
            "Cool conditions: monitor sensitive crops and follow local crop guidance."
        );
    }

    if (current.wind_speed_10m >= 25) {
        advice.push(
            "Wind is relatively strong. Avoid spraying during unsuitable windy conditions."
        );
    }

    if (current.relative_humidity_2m >= 85) {
        advice.push(
            "High humidity can favour some crop diseases. Monitor leaves and maintain suitable spacing and airflow."
        );
    }

    return advice;
}

async function getWeatherLocation() {
    return new Promise(resolve => {
        if (!navigator.geolocation) {
            resolve({
                latitude: 12.2958,
                longitude: 76.6394,
                name: "Mysuru (default location)"
            });
            return;
        }

        navigator.geolocation.getCurrentPosition(
            position => {
                resolve({
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude,
                    name: "Your current location"
                });
            },
            () => {
                resolve({
                    latitude: 12.2958,
                    longitude: 76.6394,
                    name: "Mysuru (default location)"
                });
            },
            {
                timeout: 8000,
                maximumAge: 600000
            }
        );
    });
}

async function loadWeather() {
    const page = document.getElementById("page-weather");

    if (!page || weatherLoading) return;

    const button = document.getElementById("weatherButton");

    weatherLoading = true;

    if (button) {
        button.disabled = true;
        button.textContent = "Loading weather...";
    }

    const placeholder = page.querySelector(".weather-placeholder");

    if (placeholder) {
        placeholder.innerHTML = `
            <div class="result-placeholder">
                <strong>🌦 Getting live weather...</strong>
                <p>Connecting to the weather service.</p>
            </div>
        `;
    }

    try {
        const location = await getWeatherLocation();

        const url = new URL(
            "https://api.open-meteo.com/v1/forecast"
        );

        url.search = new URLSearchParams({
            latitude: location.latitude,
            longitude: location.longitude,
            current: [
                "temperature_2m",
                "relative_humidity_2m",
                "apparent_temperature",
                "is_day",
                "precipitation",
                "rain",
                "weather_code",
                "wind_speed_10m"
            ].join(","),
            daily: [
                "weather_code",
                "temperature_2m_max",
                "temperature_2m_min",
                "precipitation_probability_max"
            ].join(","),
            forecast_days: "3",
            timezone: "auto"
        });

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Weather service is temporarily unavailable.");
        }

        const data = await response.json();

        if (!data.current) {
            throw new Error("Current weather information was not received.");
        }

        const current = data.current;

        const description = weatherDescription(
            current.weather_code
        );

        const advice = weatherAdvice(current);

        const daily = data.daily;

        const forecastHTML = daily.time.map((date, index) => {
            const weather = weatherDescription(
                daily.weather_code[index]
            );

            const day = new Date(date + "T00:00:00")
                .toLocaleDateString("en-IN", {
                    weekday: "short",
                    day: "numeric",
                    month: "short"
                });

            return `
                <div class="result-line">
                    <span>
                        ${weather[1]} ${day} — ${weather[0]}
                    </span>
                    <strong>
                        ${Math.round(daily.temperature_2m_min[index])}°C
                        /
                        ${Math.round(daily.temperature_2m_max[index])}°C
                    </strong>
                </div>
                <small>
                    Rain chance:
                    ${daily.precipitation_probability_max[index] ?? "—"}%
                </small>
            `;
        }).join("");

        const weatherHTML = `
            <div class="result-data">

                <h3>🌤 Live Farm Weather</h3>

                <p>${escapeHTML(location.name)}</p>

                <h1 style="font-size:48px">
                    ${description[1]}
                    ${Math.round(current.temperature_2m)}°C
                </h1>

                <h3>${description[0]}</h3>

                <div class="result-line">
                    <span>Feels like</span>
                    <strong>
                        ${Math.round(current.apparent_temperature)}°C
                    </strong>
                </div>

                <div class="result-line">
                    <span>Humidity</span>
                    <strong>${current.relative_humidity_2m}%</strong>
                </div>

                <div class="result-line">
                    <span>Wind speed</span>
                    <strong>${current.wind_speed_10m} km/h</strong>
                </div>

                <div class="result-line">
                    <span>Rainfall</span>
                    <strong>${current.precipitation} mm</strong>
                </div>

                <div class="result-advice">
                    <h4>🌱 Farming Weather Advice</h4>
                    ${advice.map(item => `<p>• ${escapeHTML(item)}</p>`).join("")}
                </div>

                <h3>Three-Day Forecast</h3>

                ${forecastHTML}

                <p class="small-note">
                    Live weather data from Open-Meteo.
                    Weather information is not a substitute for
                    field observation.
                </p>

            </div>
        `;

        const output = page.querySelector(".weather-placeholder");

        if (output) {
            output.innerHTML = weatherHTML;
            output.classList.remove("weather-placeholder");
        } else {
            const existing = page.querySelector(".weather-live-result");

            if (existing) {
                existing.innerHTML = weatherHTML;
            } else {
                const box = document.createElement("div");
                box.className = "weather-live-result";
                box.innerHTML = weatherHTML;
                page.appendChild(box);
            }
        }

        showToast("Live weather updated.");

    } catch (error) {
        console.error("Weather error:", error);

        const output = page.querySelector(".weather-live-result") ||
            page.querySelector(".weather-placeholder");

        if (output) {
            output.innerHTML = `
                <div class="result-placeholder">
                    <strong>Weather could not be loaded</strong>
                    <p>${escapeHTML(error.message)}</p>
                    <p>Please check your internet connection and try again.</p>
                </div>
            `;
        }

        showToast("Unable to load weather.");
    } finally {
        weatherLoading = false;

        if (button) {
            button.disabled = false;
            button.textContent = "↻ Refresh Weather";
        }
    }
}

/* =========================================
   AI DISEASE DETECTION
   Existing ONNX model integration
   ========================================= */

async function loadModel() {
    if (session && labels && ort) return;

    if (modelLoading) return modelLoading;

    modelLoading = (async () => {
        const output = document.getElementById("diseaseResult");

        if (output) {
            output.innerHTML = `
                <div class="result-placeholder">
                    <strong>Loading AI model...</strong>
                    <p>The first load downloads the model.</p>
                </div>
            `;
        }

        try {
            ort = await import(ORT_URL);

            ort.env.wasm.wasmPaths = WASM_URL;
            ort.env.wasm.numThreads = 1;
            ort.env.logLevel = "error";

            const [modelResponse, labelsResponse] = await Promise.all([
                fetch(MODEL_URL),
                fetch(LABELS_URL)
            ]);

            if (!modelResponse.ok) {
                throw new Error("Could not load model/leafwise.onnx.");
            }

            if (!labelsResponse.ok) {
                throw new Error("Could not load model/labels.json.");
            }

            const [buffer, metadata] = await Promise.all([
                modelResponse.arrayBuffer(),
                labelsResponse.json()
            ]);

            if (
                !Array.isArray(metadata.classes) ||
                metadata.classes.length !== 38
            ) {
                throw new Error("The labels file must contain 38 classes.");
            }

            labels = metadata;

            session = await ort.InferenceSession.create(buffer, {
                executionProviders: ["wasm"],
                graphOptimizationLevel: "all"
            });

            if (
                !session.inputNames.includes("pixels") ||
                !session.outputNames.includes("probabilities")
            ) {
                throw new Error("Model input/output names do not match.");
            }

            showToast("AI model loaded successfully.");

        } catch (error) {
            session = null;
            labels = null;
            ort = null;
            throw error;
        } finally {
            modelLoading = null;
        }
    })();

    return modelLoading;
}

function makeTensor(image) {
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    const side = Math.min(width, height);

    if (!side) {
        throw new Error("Image could not be decoded.");
    }

    const canvas = document.createElement("canvas");

    canvas.width = MODEL_SIZE;
    canvas.height = MODEL_SIZE;

    const context = canvas.getContext("2d", {
        willReadFrequently: true
    });

    context.drawImage(
        image,
        (width - side) / 2,
        (height - side) / 2,
        side,
        side,
        0,
        0,
        MODEL_SIZE,
        MODEL_SIZE
    );

    const rgba = context.getImageData(
        0,
        0,
        MODEL_SIZE,
        MODEL_SIZE
    ).data;

    const plane = MODEL_SIZE * MODEL_SIZE;
    const chw = new Float32Array(plane * 3);

    for (let i = 0; i < plane; i++) {
        chw[i] = rgba[i * 4];
        chw[i + plane] = rgba[i * 4 + 1];
        chw[i + plane * 2] = rgba[i * 4 + 2];
    }

    return new ort.Tensor(
        "float32",
        chw,
        [1, 3, MODEL_SIZE, MODEL_SIZE]
    );
}

const diseaseGuidance = {
    "Scab": {
        symptoms: "Often appears as olive, dark or corky spots on leaves or fruit.",
        treatment: "Remove fallen infected leaves and fruit, improve airflow, and seek local advice on suitable disease management."
    },
    "Black Rot": {
        symptoms: "May cause dark lesions on leaves and fruit; symptoms vary with the plant part affected.",
        treatment: "Prune and dispose of affected material where appropriate, sanitise tools, and confirm the diagnosis before treatment."
    },
    "Cedar Rust": {
        symptoms: "Can produce yellow-orange spots on leaves and sometimes raised structures on the underside.",
        treatment: "Remove severely affected fallen leaves and ask a local horticulture specialist about nearby alternate hosts and management."
    },
    "Powdery Mildew": {
        symptoms: "Commonly forms white, powder-like patches on leaf surfaces.",
        treatment: "Improve spacing and airflow, avoid excess nitrogen, and use only locally approved controls after confirmation."
    },
    "Cercospora and Gray Leaf Spot": {
        symptoms: "May cause elongated tan-to-gray lesions, often bounded by leaf veins.",
        treatment: "Use locally recommended resistant varieties, rotate crops, manage infected residues and avoid unnecessary leaf wetness."
    },
    "Common Rust": {
        symptoms: "Often produces small rust-coloured raised pustules on leaf surfaces.",
        treatment: "Monitor spread, use locally recommended resistant varieties and confirm severity with an agricultural officer."
    },
    "Northern Leaf Blight": {
        symptoms: "Often causes long, cigar-shaped gray-green to tan lesions on maize leaves.",
        treatment: "Use resistant varieties where available, rotate crops and manage infected residues according to local guidance."
    },
    "Citrus Greening": {
        symptoms: "May cause blotchy mottling, yellow shoots and misshapen or unevenly coloured fruit.",
        treatment: "Contact the local horticulture department promptly; manage the disease and its insect vector only under official guidance."
    },
    "Bacterial Spot": {
        symptoms: "May cause small dark, water-soaked or raised spots on leaves and fruit.",
        treatment: "Use clean planting material, avoid handling wet plants, remove affected debris and obtain local confirmation before any spray."
    },
    "Early Blight": {
        symptoms: "Often causes brown leaf spots with concentric ring patterns, beginning on older leaves.",
        treatment: "Remove affected lower leaves where practical, rotate crops, mulch to reduce soil splash and confirm before treatment."
    },
    "Late Blight": {
        symptoms: "Can cause rapidly expanding water-soaked or dark lesions; white growth may appear in humid conditions.",
        treatment: "Seek prompt local agricultural advice. Avoid moving infected plants, keep foliage as dry as practical and follow official recommendations."
    },
    "Leaf Mold": {
        symptoms: "May cause pale yellow patches above leaves and olive-green or gray growth underneath.",
        treatment: "Improve ventilation, avoid prolonged leaf wetness and remove affected debris appropriately."
    },
    "Septoria Leaf Spot": {
        symptoms: "Often produces many small circular spots with pale centres and dark margins, usually on older leaves.",
        treatment: "Remove affected lower leaves, avoid overhead watering, rotate crops and manage crop debris."
    },
    "Spider Mites or Two-spotted Spider Mite": {
        symptoms: "May cause fine pale stippling, bronzing and sometimes delicate webbing on leaves.",
        treatment: "Inspect leaf undersides, conserve predatory mites and beneficial insects, and use only crop-approved controls if confirmed."
    },
    "Target Spot": {
        symptoms: "Can cause round brown lesions with concentric rings, sometimes with a yellow halo.",
        treatment: "Improve airflow, avoid prolonged leaf wetness, remove affected debris and confirm the cause before treatment."
    },
    "Yellow Leaf Curl Virus": {
        symptoms: "May cause upward leaf curling, yellowing, smaller leaves and stunted growth.",
        treatment: "Remove confirmed infected plants where advised, control whitefly through integrated methods and use healthy resistant seedlings."
    },
    "Mosaic Virus": {
        symptoms: "May cause mottled light-and-dark green patterns, leaf distortion and reduced growth.",
        treatment: "Remove confirmed infected plants where advised, sanitise tools and manage insect vectors using integrated local guidance."
    },
    "Leaf Scorch": {
        symptoms: "May cause browning or drying along leaf edges and tips.",
        treatment: "Check irrigation, heat and nutrient stress as well as disease; obtain a diagnosis before applying plant protection products."
    }
};

function getDiseaseGuidance(entry) {
    if (entry.healthy) {
        return {
            symptoms: "The model's closest match is a healthy leaf class. This does not rule out other plant or root problems.",
            treatment: "No disease treatment is indicated by this screening. Continue routine monitoring and good crop hygiene."
        };
    }
    return diseaseGuidance[entry.condition] || {
        symptoms: "The model detected a pattern associated with this condition. Symptoms can overlap with nutrient, water or other stresses.",
        treatment: "Confirm the condition with a local agricultural officer or plant pathologist before treatment. Remove affected debris only where appropriate."
    };
}

async function analyseImage() {
    const button = document.getElementById("analyseImageButton");
    const output = document.getElementById("diseaseResult");

    if (!selectedFile) {
        showToast("Choose a plant image first.");
        return;
    }

    button.disabled = true;
    button.textContent = "Analysing...";

    try {
        await loadModel();

        const image = new Image();
        image.src = imageURL;

        await new Promise((resolve, reject) => {
            image.onload = resolve;
            image.onerror = () => reject(new Error("Could not open selected image."));
        });

        output.innerHTML = `
            <div class="result-placeholder">
                <strong>Analysing plant image...</strong>
                <p>Identifying the closest supported plant and leaf condition.</p>
            </div>
        `;

        const tensor = makeTensor(image);
        const prediction = await session.run({ pixels: tensor });
        const values = Array.from(prediction.probabilities.data);

        if (values.length !== labels.classes.length) {
            throw new Error("Model output does not match labels.");
        }

        const top = values
            .map((probability, index) => ({
                probability,
                entry: labels.classes[index]
            }))
            .sort((a, b) => b.probability - a.probability)
            .slice(0, 3);

        if (!top.length) throw new Error("The model returned no prediction.");

        const best = top[0];
        const confidence = Math.round(best.probability * 100);

        // This classifier only knows the 38 classes listed in labels.json.
        // A low score is treated as unsupported/uncertain rather than a diagnosis.
        if (best.probability < 0.35) {
            output.innerHTML = `
                <div class="result-data">
                    <h3>Unable to identify confidently</h3>
                    <div class="result-line"><span>Best model match</span><strong>${escapeHTML(best.entry.label)}</strong></div>
                    <div class="result-line"><span>Model score</span><strong>${confidence}%</strong></div>
                    <div class="result-advice">
                        <strong>Try another photograph</strong>
                        <p>Use a sharp, well-lit close-up of one leaf. This model recognises only a limited set of plant and disease classes; it cannot reliably identify every plant.</p>
                    </div>
                </div>
            `;
            return;
        }

        const guidance = getDiseaseGuidance(best.entry);
        const rows = top.map((item, index) => `
            <div class="result-line">
                <span>${index + 1}. ${escapeHTML(item.entry.label)}</span>
                <strong>${(item.probability * 100).toFixed(1)}%</strong>
            </div>
        `).join("");

        output.innerHTML = `
            <div class="result-data">
                <h3>${best.entry.healthy ? "🌿 Plant appears healthy" : "⚠️ Possible disease detected"}</h3>
                <div class="result-line"><span>Identified plant</span><strong>${escapeHTML(best.entry.crop)}</strong></div>
                <div class="result-line"><span>Screening result</span><strong>${escapeHTML(best.entry.condition)}</strong></div>
                <div class="result-line"><span>Model score</span><strong>${confidence}%</strong></div>
                <h4>What to look for</h4>
                <p>${escapeHTML(guidance.symptoms)}</p>
                <h4>Suggested next steps</h4>
                <p>${escapeHTML(guidance.treatment)}</p>
                <h4>Other model matches</h4>
                ${rows}
                <div class="result-advice">
                    <strong>Important limitation</strong>
                    <p>This is an automated screening result, not a confirmed diagnosis. The model supports 14 plant types and 38 classes only; an unfamiliar plant, poor photo or different disease may be misclassified. Model scores are not confirmed disease probabilities.</p>
                    <p>Confirm the result with an agricultural officer or plant pathologist before applying any treatment.</p>
                </div>
                <p class="small-note">Image processed in this browser.</p>
            </div>
        `;

        addActivity("AI crop screening completed", `${best.entry.crop}: ${best.entry.condition}`);
        showToast("AI screening completed.");

    } catch (error) {
        console.error(error);
        output.innerHTML = `
            <div class="result-placeholder">
                <strong>AI analysis could not run</strong>
                <p>${escapeHTML(error.message)}</p>
                <p>Check your internet connection and confirm that model/leafwise.onnx and model/labels.json are present.</p>
            </div>
        `;
        showToast("AI model error.");
    } finally {
        button.disabled = !selectedFile;
        button.textContent = "Analyse leaf image →";
    }
}

/* ---------- IMAGE UPLOAD AND CAMERA ---------- */

function setupDiseaseUpload() {
    const gallery = document.getElementById("plantImage");
    const camera = document.getElementById("cameraImage");
    const preview = document.getElementById("imagePreview");
    const previewWrap = document.getElementById("imagePreviewWrap");
    const button = document.getElementById("analyseImageButton");
    const output = document.getElementById("diseaseResult");

    if (!gallery || !camera || !preview || !button || !output) return;

    function chooseImage(file) {
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            showToast("Please select an image.");
            return;
        }

        if (file.size > 10 * 1024 * 1024) {
            showToast("Image must be smaller than 10 MB.");
            return;
        }

        if (imageURL) URL.revokeObjectURL(imageURL);

        selectedFile = file;
        imageURL = URL.createObjectURL(file);

        preview.src = imageURL;
        previewWrap.classList.remove("hidden");

        button.disabled = false;

        output.innerHTML = `
            <div class="result-placeholder">
                <strong>Image selected</strong>
                <p>Tap Analyse leaf image to identify the plant and screen its leaf condition.</p>
            </div>
        `;

        showToast("Image ready for analysis.");
    }

    gallery.addEventListener("change", event => {
        chooseImage(event.target.files[0]);
    });

    camera.addEventListener("change", event => {
        chooseImage(event.target.files[0]);
    });

    document.getElementById("removeImage")?.addEventListener(
        "click",
        () => {
            selectedFile = null;

            if (imageURL) URL.revokeObjectURL(imageURL);

            imageURL = null;
            preview.src = "";

            previewWrap.classList.add("hidden");

            gallery.value = "";
            camera.value = "";

            button.disabled = true;

            output.innerHTML = `
                <strong>Waiting for a crop image</strong>
                <p>Choose a plant photograph to begin.</p>
            `;
        }
    );

    button.addEventListener("click", analyseImage);
    button.textContent = "Analyse leaf image →";
    button.disabled = true;
}

/* ---------- FARMING CALENDAR ---------- */

function renderCalendar() {
    const element = document.getElementById("calendarList");

    if (!element) return;

    const activities = readStore(STORE.calendar)
        .sort((a, b) => a.date.localeCompare(b.date));

    if (!activities.length) {
        element.innerHTML = `
            <div class="empty-state">
                <strong>No planned activities</strong>
                <p>Add a crop monitoring task above.</p>
            </div>
        `;
        return;
    }

    element.innerHTML = activities.map(item => `
        <div class="list-row">
            <div>
                <strong>${escapeHTML(item.title)}</strong>
                <small>${formatDate(item.date)}</small>
            </div>

            <button data-delete-calendar="${item.id}">
                Delete
            </button>
        </div>
    `).join("");

    element.querySelectorAll("[data-delete-calendar]").forEach(button => {
        button.addEventListener("click", () => {
            const remaining = readStore(STORE.calendar).filter(
                item => item.id !== Number(button.dataset.deleteCalendar)
            );

            writeStore(STORE.calendar, remaining);
            renderCalendar();

            showToast("Calendar activity deleted.");
        });
    });
}

function setupCalendar() {
    const dateInput = document.getElementById("calendarDate");

    if (!dateInput) return;

    dateInput.value = new Date().toISOString().slice(0, 10);

    document.getElementById("calendarForm")?.addEventListener(
        "submit",
        event => {
            event.preventDefault();

            const title = document.getElementById(
                "calendarActivity"
            ).value.trim();

            const date = dateInput.value;

            if (!title || !date) return;

            const activities = readStore(STORE.calendar);

            activities.push({
                id: Date.now(),
                title,
                date
            });

            writeStore(STORE.calendar, activities);

            event.target.reset();

            dateInput.value = new Date().toISOString().slice(0, 10);

            renderCalendar();

            addActivity("Calendar activity added", title);

            showToast("Activity added to your calendar.");
        }
    );
}

/* ---------- ORGANIC FARMING TRACKER ---------- */

function renderTracker() {
    const grid = document.getElementById("trackerGrid");

    if (!grid) return;

    const saved = readStore(STORE.tracker);

    grid.innerHTML = trackerPractices.map((item, index) => `
        <label class="tracker-item">

            <input
                type="checkbox"
                data-tracker="${index}"
                ${saved.includes(index) ? "checked" : ""}
            >

            <span>
                <strong>${escapeHTML(item[0])}</strong>
                <small>${escapeHTML(item[1])}</small>
            </span>

        </label>
    `).join("");

    grid.querySelectorAll("[data-tracker]").forEach(button => {
        button.addEventListener("change", () => {
            let activities = readStore(STORE.tracker);

            const index = Number(button.dataset.tracker);

            if (button.checked) {
                activities = [
                    ...new Set([...activities, index])
                ];
            } else {
                activities = activities.filter(
                    item => item !== index
                );
            }

            writeStore(STORE.tracker, activities);

            updateStats();

            addActivity(
                button.checked
                    ? "Organic practice completed"
                    : "Organic practice unchecked",
                trackerPractices[index][0]
            );

            showToast("Organic tracker updated.");
        });
    });
}

/* ---------- REPORT HISTORY ---------- */

function renderHistory() {
    const element = document.getElementById("historyList");

    if (!element) return;

    const activities = readStore(STORE.activities);

    if (!activities.length) {
        element.innerHTML = `
            <div class="empty-state">
                <strong>No saved activity</strong>
                <p>Your actions will appear here.</p>
            </div>
        `;
        return;
    }

    element.innerHTML = activities.map(item => `
        <div class="list-row">
            <div>
                <strong>${escapeHTML(item.title)}</strong>
                <small>
                    ${escapeHTML(item.detail)} · ${formatDate(item.date)}
                </small>
            </div>
        </div>
    `).join("");
}

function setupHistory() {
    document.getElementById("clearHistory")?.addEventListener(
        "click",
        () => {
            if (!confirm("Clear activity history from this browser?")) {
                return;
            }

            writeStore(STORE.activities, []);

            renderHistory();
            renderActivity();
            updateStats();

            showToast("Activity history cleared.");
        }
    );
}

/* ---------- INITIALIZE WEBSITE ---------- */

function init() {
    const today = document.getElementById("todayDate");

    if (today) {
        today.textContent = new Date().toLocaleDateString(
            "en-IN",
            {
                weekday: "short",
                day: "numeric",
                month: "short",
                year: "numeric"
            }
        );
    }

    setupNavigation();
    setupSoilForm();
    setupDiseaseUpload();
    setupCalendar();
    setupHistory();

    document.getElementById("cropSearch")?.addEventListener(
        "input",
        event => renderCrops(event.target.value)
    );

    document.getElementById("weatherButton")?.addEventListener(
        "click",
        loadWeather
    );

    renderCrops();
    renderActivity();
    renderCalendar();
    renderTracker();
    updateStats();

    // Load weather automatically if weather page is initially visible.
    if (
        document.getElementById("page-weather")
            ?.classList.contains("active-page")
    ) {
        loadWeather();
    }

    console.log("AGROSHIELD initialized successfully.");
}

document.addEventListener("DOMContentLoaded", init);
