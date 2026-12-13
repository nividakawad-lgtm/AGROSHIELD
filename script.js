/* AGROSHIELD complete script.js — v1.1 */
"use strict";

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

const cropCatalog = [
    {
        name: "Tomato",
        emoji: "🍅",
        type: "Vegetable",
        description: "Monitor leaf spots, wilting, fruit damage and sucking pests. Use clean seedlings and good field sanitation."
    },
    {
        name: "Rice",
        emoji: "🌾",
        type: "Cereal",
        description: "Monitor leaf damage, stem symptoms and water conditions. Use locally recommended varieties and balanced nutrients."
    },
    {
        name: "Maize",
        emoji: "🌽",
        type: "Cereal",
        description: "Inspect whorls, leaves and stems regularly. Timely monitoring helps detect pest and disease problems early."
    },
    {
        name: "Chilli",
        emoji: "🌶️",
        type: "Vegetable",
        description: "Check leaves and shoots for curling, discolouration and pest activity. Avoid unnecessary pesticide applications."
    },
    {
        name: "Cotton",
        emoji: "☁️",
        type: "Commercial crop",
        description: "Scout regularly for boll damage and sucking pests. Follow local integrated pest management advice."
    },
    {
        name: "Potato",
        emoji: "🥔",
        type: "Vegetable",
        description: "Use healthy seed tubers and monitor foliage for spots, blight-like symptoms and insect damage."
    },
    {
        name: "Groundnut",
        emoji: "🥜",
        type: "Oilseed",
        description: "Monitor leaf health and soil moisture. Crop rotation and field sanitation are useful preventive practices."
    },
    {
        name: "Ragi",
        emoji: "🌱",
        type: "Millet",
        description: "Use suitable local varieties and monitor crop growth, weeds and visible disease symptoms."
    },
    {
        name: "Sugarcane",
        emoji: "🎋",
        type: "Commercial crop",
        description: "Use healthy planting material and monitor stalks and leaves for borer or disease symptoms."
    },
    {
        name: "Onion",
        emoji: "🧅",
        type: "Vegetable",
        description: "Inspect leaves for spotting, drying and thrips-like damage. Maintain appropriate field drainage."
    },
    {
        name: "Coconut",
        emoji: "🥥",
        type: "Plantation",
        description: "Inspect fronds, crown and nuts periodically. Seek local expert advice for serious palm health issues."
    },
    {
        name: "Arecanut",
        emoji: "🌴",
        type: "Plantation",
        description: "Monitor palms for visible disease symptoms and ensure suitable drainage and nutrient management."
    }
];

const trackerPractices = [
    [
        "Use compost or well-decomposed organic manure",
        "Support soil organic matter and structure."
    ],
    [
        "Practise crop rotation where suitable",
        "Avoid repeatedly growing the same crop in the same field."
    ],
    [
        "Monitor crops before taking pest-control action",
        "Record pest levels and identify the cause first."
    ],
    [
        "Conserve water and prevent runoff",
        "Use irrigation carefully and maintain field drainage."
    ],
    [
        "Encourage beneficial organisms",
        "Protect natural enemies and avoid unnecessary broad-spectrum pesticide use."
    ],
    [
        "Maintain field sanitation",
        "Remove and manage diseased plant material appropriately."
    ]
];

let ort = null;
let session = null;
let labels = null;
let loading = null;
let selectedFile = null;
let imageURL = null;


// ======================================
// GENERAL STORAGE FUNCTIONS
// ======================================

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
        showToast("Could not save. Browser storage may be full or disabled.");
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

function formatDate(value) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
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


// ======================================
// NAVIGATION
// ======================================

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
        breadcrumb.textContent = nav ? nav.textContent.trim() : page;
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

    document.getElementById("notificationButton")?.addEventListener("click", () => {
        showToast("You are all caught up. New alerts will appear here.");
    });
}


// ======================================
// DASHBOARD
// ======================================

function renderActivity() {
    const element = document.getElementById("activityList");

    if (!element) return;

    const activities = readStore(STORE.activities).slice(0, 5);

    if (!activities.length) {
        element.innerHTML = `
            <div class="empty-state">
                <span>◷</span>
                <strong>No activity yet</strong>
                <p>Your soil analyses, crop checks and saved records will appear here.</p>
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

        if (element) {
            element.textContent = value;
        }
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


// ======================================
// CROP LIBRARY
// ======================================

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
        count.textContent = `${saved.length} saved · ${items.length} shown`;
    }

    grid.innerHTML = items.map(crop => `
        <article class="crop-card">
            <div class="crop-emoji">${crop.emoji}</div>

            <h3>${crop.name}</h3>

            <p>${crop.description}</p>

            <button
                class="${saved.includes(crop.name) ? "saved" : ""}"
                data-save-crop="${escapeHTML(crop.name)}">

                ${saved.includes(crop.name) ? "✓ Saved" : "＋ Save crop"}

            </button>
        </article>
    `).join("") || `
        <div class="empty-state">
            No crops match your search.
        </div>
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


// ======================================
// SOIL ANALYSIS
// ======================================

function interpretSoil(data) {
    const ph = Number(data.ph);

    return {
        phText:
            ph < 5.5
                ? "Acidic"
                : ph <= 7.5
                    ? "Within a commonly suitable range for many crops"
                    : "Alkaline",

        phAdvice:
            ph < 5.5
                ? "Some crops may be affected by soil acidity. Confirm with a soil laboratory or local soil specialist before considering amendments."
                : ph > 7.5
                    ? "Some nutrients may become less available in alkaline soil. Use crop-specific advice and a laboratory recommendation."
                    : "This pH range is commonly suitable for many crops, but ideal values differ by crop and soil conditions."
    };
}

function setupSoilForm() {
    document.getElementById("soilForm")?.addEventListener("submit", event => {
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
            showToast("Enter a report name and a valid pH from 0 to 14.");
            return;
        }

        const soils = readStore(STORE.soils);

        soils.unshift(data);

        if (!writeStore(STORE.soils, soils.slice(0, 30))) return;

        const result = interpretSoil(data);

        document.getElementById("soilResult").innerHTML = `
            <div class="result-data">

                <h4>${escapeHTML(data.name)}</h4>

                <div class="result-line">
                    <span>Soil pH</span>
                    <strong>${escapeHTML(data.ph)} · ${result.phText}</strong>
                </div>

                <div class="result-line">
                    <span>Organic carbon</span>
                    <strong>
                        ${data.carbon ? escapeHTML(data.carbon) + "%" : "Not provided"}
                    </strong>
                </div>

                <div class="result-line">
                    <span>Soil type</span>
                    <strong>${escapeHTML(data.type || "Not provided")}</strong>
                </div>

                <div class="result-line">
                    <span>N · P · K</span>
                    <strong>
                        ${[data.n || "—", data.p || "—", data.k || "—"]
                            .map(escapeHTML).join(" · ")}
                    </strong>
                </div>

                <div class="result-advice">
                    <strong>Educational interpretation</strong><br>

                    ${result.phAdvice}

                    <br><br>

                    NPK values cannot be classified reliably without units,
                    extraction method, crop and regional laboratory standards.
                    Please use the laboratory's interpretation and local
                    agricultural advice.
                </div>

                <p class="small-note">
                    Saved on this device · ${formatDate(data.date)}
                </p>

            </div>
        `;

        addActivity("Soil report saved", data.name);

        event.target.reset();

        showToast("Soil report saved on this device.");
    });
}


// ======================================
// AI MODEL LOADING
// ======================================

async function loadModel() {

    if (session && labels && ort) return;

    if (loading) return loading;

    loading = (async () => {

        try {

            const result = document.getElementById("diseaseResult");

            result.innerHTML = `
                <div class="result-placeholder">
                    <strong>Loading AI model…</strong>

                    <p>
                        First load downloads the model (about 9 MB).
                        Keep this page open.
                    </p>
                </div>
            `;

            // Load ONNX Runtime Web
            ort = await import(ORT_URL);

            ort.env.wasm.wasmPaths = WASM_URL;
            ort.env.wasm.numThreads = 1;
            ort.env.logLevel = "error";

            // Download model and labels
            const [modelResponse, labelsResponse] = await Promise.all([
                fetch(MODEL_URL),
                fetch(LABELS_URL)
            ]);

            if (!modelResponse.ok) {
                throw new Error(
                    `Model file could not load: HTTP ${modelResponse.status}. Check model/leafwise.onnx.`
                );
            }

            if (!labelsResponse.ok) {
                throw new Error(
                    `Labels file could not load: HTTP ${labelsResponse.status}. Check model/labels.json.`
                );
            }

            const [buffer, metadata] = await Promise.all([
                modelResponse.arrayBuffer(),
                labelsResponse.json()
            ]);

            if (
                !Array.isArray(metadata.classes) ||
                metadata.classes.length !== 38
            ) {
                throw new Error("labels.json must contain 38 classes.");
            }

            labels = metadata;

            // Create inference session
            session = await ort.InferenceSession.create(buffer, {
                executionProviders: ["wasm"],
                graphOptimizationLevel: "all"
            });

            if (
                !session.inputNames.includes("pixels") ||
                !session.outputNames.includes("probabilities")
            ) {
                throw new Error(
                    "Model input/output names do not match this classifier."
                );
            }

            showToast("AI model loaded successfully.");

        } catch (error) {

            session = null;
            labels = null;
            ort = null;

            throw error;

        } finally {

            loading = null;

        }

    })();

    return loading;
}


// ======================================
// IMAGE PREPROCESSING
// ======================================

function makeTensor(image) {

    const width = image.naturalWidth;
    const height = image.naturalHeight;

    const side = Math.min(width, height);

    if (!side) {
        throw new Error("The image could not be decoded.");
    }

    const canvas = document.createElement("canvas");

    canvas.width = MODEL_SIZE;
    canvas.height = MODEL_SIZE;

    const context = canvas.getContext("2d", {
        willReadFrequently: true
    });

    if (!context) {
        throw new Error("Could not prepare the image.");
    }

    // Centre crop and resize to 224 x 224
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


// ======================================
// AI DISEASE ANALYSIS
// ======================================

async function analyseImage() {

    const button = document.getElementById("analyseImageButton");

    const output = document.getElementById("diseaseResult");

    const crop = document.getElementById("diseaseCrop").value;

    if (!selectedFile) {
        showToast("Choose or capture a leaf photo first.");
        return;
    }

    if (!crop) {
        showToast("Please select the crop first.");
        return;
    }

    button.disabled = true;

    button.textContent = "Loading model and analysing…";

    try {

        await loadModel();

        const modelCrop =
            crop === "Maize" ? "Corn (Maize)" : crop;

        // Check whether the model supports this crop
        if (!labels.crops.includes(modelCrop)) {

            output.innerHTML = `
                <div class="result-placeholder">

                    <strong>Crop not supported by this model</strong>

                    <p>
                        This model does not support ${escapeHTML(crop)}.

                        Supported crops:
                        ${labels.crops.map(escapeHTML).join(", ")}.
                    </p>

                </div>
            `;

            return;
        }

        // Load selected image
        const image = new Image();

        image.src = imageURL;

        await new Promise((resolve, reject) => {

            image.onload = resolve;

            image.onerror = () => {
                reject(new Error("Could not open the selected image."));
            };

        });

        output.innerHTML = `
            <div class="result-placeholder">
                <strong>Analysing leaf image…</strong>
                <p>Running the model on this device.</p>
            </div>
        `;

        // Convert image into model tensor
        const tensor = makeTensor(image);

        // Run AI model
        const prediction = await session.run({
            pixels: tensor
        });

        const values = Array.from(
            prediction.probabilities.data
        );

        if (values.length !== labels.classes.length) {
            throw new Error(
                "Model output does not match labels.json."
            );
        }

        // Select predictions belonging to selected crop
        const top = values
            .map((probability, index) => ({
                probability,
                entry: labels.classes[index]
            }))
            .filter(item => item.entry.crop === modelCrop)
            .sort((a, b) => b.probability - a.probability)
            .slice(0, 3);

        if (!top.length) {
            throw new Error("No model classes found for this crop.");
        }

        const confidence = Math.round(
            top[0].probability * 100
        );

        const rows = top.map((item, index) => `
            <div class="result-line">
                <span>
                    ${index + 1}. ${escapeHTML(item.entry.label)}
                </span>

                <strong>
                    ${(item.probability * 100).toFixed(1)}%
                </strong>
            </div>
        `).join("");

        const note = confidence < 45
            ? "Low model score. The photo may be unclear or the symptoms may not match training examples."
            : "Highest-scoring class for this crop; this is not a confirmed field diagnosis.";

        output.innerHTML = `
            <div class="result-data">

                <h4>AI screening suggestions</h4>

                <div class="result-line">
                    <span>Selected crop</span>
                    <strong>${escapeHTML(crop)}</strong>
                </div>

                <div class="result-line">
                    <span>Top suggestion</span>
                    <strong>${escapeHTML(top[0].entry.condition)}</strong>
                </div>

                <div class="result-line">
                    <span>Top model score</span>
                    <strong>${confidence}%</strong>
                </div>

                <div class="result-advice">

                    <strong>Top 3 model classes</strong>

                    ${rows}

                    <br>

                    <strong>Interpretation</strong>

                    <br>

                    ${note}

                    <br><br>

                    <strong>Important:</strong>

                    Model scores are not confirmed disease probabilities.
                    This model may perform poorly on real field photographs.
                    Confirm with an agricultural officer or plant pathologist
                    before treatment.

                </div>

                <p class="small-note">
                    Processed in this browser.
                    Your image was not uploaded to a server.
                </p>

            </div>
        `;

        addActivity(
            "AI crop screening completed",
            `${crop}: ${top[0].entry.condition} (${confidence}% model score)`
        );

        showToast(
            "AI screening completed. Verify with an expert."
        );

    } catch (error) {

        console.error(error);

        output.innerHTML = `
            <div class="result-placeholder">

                <strong>AI analysis could not run</strong>

                <p>${escapeHTML(error.message || "Unknown model error")}</p>

                <p>
                    Check your connection and the model folder files.
                </p>

            </div>
        `;

        showToast("AI model error. Read the screening result.");

    } finally {

        button.disabled = !selectedFile;

        button.textContent = "Analyse leaf image →";

    }
}


// ======================================
// IMAGE UPLOAD AND CAMERA
// ======================================

function setupDiseaseUpload() {

    const gallery = document.getElementById("plantImage");

    const camera = document.getElementById("cameraImage");

    const preview = document.getElementById("imagePreview");

    const previewWrap = document.getElementById("imagePreviewWrap");

    const button = document.getElementById("analyseImageButton");

    const output = document.getElementById("diseaseResult");

    if (!gallery || !camera || !preview || !button || !output) {
        console.error("Disease detection HTML elements are missing.");
        return;
    }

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

        if (imageURL) {
            URL.revokeObjectURL(imageURL);
        }

        selectedFile = file;

        imageURL = URL.createObjectURL(file);

        preview.src = imageURL;

        previewWrap.classList.remove("hidden");

        button.disabled = false;

        output.innerHTML = `
            <div class="result-placeholder">
                <strong>Image selected</strong>
                <p>Choose the crop and tap Analyse leaf image.</p>
            </div>
        `;

        showToast("Image ready. Select the crop and start AI analysis.");
    }

    gallery.addEventListener("change", event => {
        chooseImage(event.target.files[0]);
    });

    camera.addEventListener("change", event => {
        chooseImage(event.target.files[0]);
    });

    document.getElementById("removeImage")?.addEventListener("click", () => {

        selectedFile = null;

        if (imageURL) {
            URL.revokeObjectURL(imageURL);
        }

        imageURL = null;

        preview.src = "";

        previewWrap.classList.add("hidden");

        gallery.value = "";

        camera.value = "";

        button.disabled = true;

        output.innerHTML = `
            <span class="large-result-icon">⌕</span>

            <strong>Waiting for a crop image</strong>

            <p>Choose a crop and add a photograph to continue.</p>
        `;

    });

    button.addEventListener("click", analyseImage);

    button.textContent = "Analyse leaf image →";
}


// ======================================
// CALENDAR
// ======================================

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

    document.getElementById("calendarForm")?.addEventListener("submit", event => {

        event.preventDefault();

        const title = document.getElementById("calendarActivity").value.trim();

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

    });
}


// ======================================
// ORGANIC FARMING TRACKER
// ======================================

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
                <strong>${item[0]}</strong>
                <small>${item[1]}</small>
            </span>

        </label>
    `).join("");

    grid.querySelectorAll("[data-tracker]").forEach(button => {

        button.addEventListener("change", () => {

            let activities = readStore(STORE.tracker);

            const index = Number(button.dataset.tracker);

            if (button.checked) {
                activities = [...new Set([...activities, index])];
            } else {
                activities = activities.filter(item => item !== index);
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


// ======================================
// REPORT HISTORY
// ======================================

function renderHistory() {

    const element = document.getElementById("historyList");

    if (!element) return;

    const activities = readStore(STORE.activities);

    if (!activities.length) {

        element.innerHTML = `
            <div class="empty-state">
                <strong>No saved activity</strong>
                <p>Your actions will be listed here.</p>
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

    document.getElementById("clearHistory")?.addEventListener("click", () => {

        if (!confirm("Clear activity history from this browser?")) {
            return;
        }

        writeStore(STORE.activities, []);

        renderHistory();

        renderActivity();

        updateStats();

        showToast("Activity history cleared.");

    });
}


// ======================================
// INITIALIZE WEBSITE
// ======================================

function init() {

    const today = document.getElementById("todayDate");

    if (today) {
        today.textContent = new Date().toLocaleDateString(
            undefined,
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

    document.getElementById("cropSearch")?.addEventListener("input", event => {
        renderCrops(event.target.value);
    });

    document.getElementById("weatherButton")?.addEventListener("click", () => {
        showToast("Live weather API is not connected yet.");
    });

    renderCrops();

    renderActivity();

    renderCalendar();

    renderTracker();

    updateStats();

}

document.addEventListener("DOMContentLoaded", init);
