"use strict";

/* ==========================================
   AGROSHIELD SMART ADVISORY ENGINE
   Crop + Soil + Pest + Organic Recommendations
========================================== */

const SOIL_KEY = "agroshield_soils_v1";
const HISTORY_KEY = "agroshield_advisory_history_v1";

const $ = id => document.getElementById(id);

function getSavedSoils() {
    try {
        const data = JSON.parse(localStorage.getItem(SOIL_KEY));
        return Array.isArray(data) ? data : [];
    } catch {
        return [];
    }
}

function getHistory() {
    try {
        const data = JSON.parse(localStorage.getItem(HISTORY_KEY));
        return Array.isArray(data) ? data : [];
    } catch {
        return [];
    }
}

function saveHistory(data) {
    try {
        localStorage.setItem(
            HISTORY_KEY,
            JSON.stringify(data.slice(0, 30))
        );
        return true;
    } catch {
        return false;
    }
}

function safe(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[char]));
}

function advisoryToast(message) {
    const toast = $("toast");

    if (!toast) return;

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(advisoryToast.timer);

    advisoryToast.timer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);
}


/* ==========================================
   CROP KNOWLEDGE DATABASE
========================================== */

const cropAdvice = {

    Tomato: {
        pests: [
            "Inspect leaves and shoots regularly for pest activity.",
            "Remove heavily affected plant material where appropriate.",
            "Use suitable insect-proof nursery practices.",
            "Encourage beneficial insects and monitor pest populations."
        ],
        disease: [
            "Use healthy seedlings and suitable varieties.",
            "Avoid overhead irrigation where it increases leaf wetness.",
            "Remove and manage infected plant debris appropriately.",
            "Improve air circulation and field sanitation."
        ],
        soil: "Use a soil-test-based nutrient plan. Maintain suitable drainage and organic matter."
    },

    Rice: {
        pests: [
            "Monitor fields regularly for insects and their natural enemies.",
            "Avoid excessive nitrogen application.",
            "Maintain recommended spacing and crop management.",
            "Use locally recommended integrated pest management practices."
        ],
        disease: [
            "Use healthy and locally recommended seed varieties.",
            "Avoid excessive nitrogen fertilisation.",
            "Maintain appropriate water management.",
            "Monitor for symptoms and seek local diagnosis."
        ],
        soil: "Use soil-test-based nutrient recommendations and suitable water management."
    },

    Maize: {
        pests: [
            "Inspect whorls, stems and leaves regularly.",
            "Look for early signs of caterpillar damage.",
            "Use locally recommended monitoring and biological control methods.",
            "Avoid unnecessary pesticide applications."
        ],
        disease: [
            "Use healthy seed and suitable resistant varieties.",
            "Rotate crops where practical.",
            "Remove heavily infected residues appropriately.",
            "Monitor leaf symptoms during crop development."
        ],
        soil: "Maintain soil organic matter and use balanced nutrients based on soil testing."
    },

    Chilli: {
        pests: [
            "Inspect leaf undersides and young shoots.",
            "Monitor for sucking pests and leaf curling.",
            "Use suitable physical barriers and field sanitation.",
            "Conserve beneficial insects."
        ],
        disease: [
            "Use healthy planting material.",
            "Avoid waterlogging.",
            "Remove severely infected plant parts appropriately.",
            "Monitor the crop and obtain confirmation before treatment."
        ],
        soil: "Maintain suitable drainage and use balanced, soil-test-based nutrients."
    },

    Cotton: {
        pests: [
            "Monitor crop stages for sucking pests and boll damage.",
            "Use field scouting and suitable pest monitoring tools.",
            "Protect beneficial insects.",
            "Follow locally recommended integrated pest management."
        ],
        disease: [
            "Use healthy seeds and suitable varieties.",
            "Remove and manage affected crop residues appropriately.",
            "Monitor for wilting and leaf symptoms.",
            "Consult local agricultural experts for serious outbreaks."
        ],
        soil: "Use soil-test-based fertiliser planning and maintain suitable soil moisture."
    },

    Potato: {
        pests: [
            "Inspect foliage and stems regularly.",
            "Use healthy seed tubers.",
            "Monitor for visible insect damage.",
            "Use crop rotation and appropriate field sanitation."
        ],
        disease: [
            "Use certified healthy seed tubers.",
            "Avoid excessive leaf wetness.",
            "Remove infected plant material appropriately.",
            "Seek confirmation of suspected blight or other disease."
        ],
        soil: "Maintain well-drained soil and use nutrient recommendations based on soil testing."
    },

    Groundnut: {
        pests: [
            "Inspect leaves and stems regularly.",
            "Monitor for visible insect damage.",
            "Use crop rotation and field sanitation.",
            "Conserve beneficial organisms."
        ],
        disease: [
            "Use healthy seed and suitable varieties.",
            "Maintain appropriate plant spacing.",
            "Remove affected crop residues appropriately.",
            "Monitor leaf symptoms regularly."
        ],
        soil: "Use suitable crop nutrition based on soil analysis and local recommendations."
    },

    Ragi: {
        pests: [
            "Inspect leaves and stems regularly.",
            "Monitor for visible pest activity.",
            "Maintain field sanitation.",
            "Use locally recommended crop management."
        ],
        disease: [
            "Use healthy seed.",
            "Rotate crops where suitable.",
            "Monitor for leaf and grain symptoms.",
            "Seek local diagnosis for serious disease symptoms."
        ],
        soil: "Maintain soil organic matter and use balanced nutrients based on soil testing."
    },

    Sugarcane: {
        pests: [
            "Inspect stalks and leaves for damage.",
            "Use healthy planting material.",
            "Monitor for borer-like damage.",
            "Consult local experts for pest identification."
        ],
        disease: [
            "Use healthy, disease-free planting material.",
            "Remove and manage infected material appropriately.",
            "Maintain suitable drainage.",
            "Monitor crop health regularly."
        ],
        soil: "Use soil-test-based nutrients and maintain suitable soil moisture."
    },

    Onion: {
        pests: [
            "Inspect leaves for thrips-like damage.",
            "Monitor leaf tips and young growth.",
            "Maintain field sanitation.",
            "Use suitable locally recommended pest monitoring."
        ],
        disease: [
            "Maintain appropriate spacing and drainage.",
            "Avoid prolonged leaf wetness.",
            "Use healthy planting material.",
            "Remove affected plant debris appropriately."
        ],
        soil: "Use balanced nutrient management based on soil analysis."
    },

    Coconut: {
        pests: [
            "Inspect fronds, crown and nuts periodically.",
            "Monitor for visible insect damage.",
            "Maintain plantation sanitation.",
            "Consult a local plantation specialist for serious symptoms."
        ],
        disease: [
            "Monitor the crown and trunk for unusual symptoms.",
            "Maintain suitable drainage.",
            "Use healthy planting material.",
            "Obtain expert diagnosis for serious palm problems."
        ],
        soil: "Maintain soil organic matter and follow crop-specific nutrient recommendations."
    },

    Arecanut: {
        pests: [
            "Inspect palms and leaf bases regularly.",
            "Monitor for visible pest damage.",
            "Maintain plantation sanitation.",
            "Seek local expert guidance for serious infestations."
        ],
        disease: [
            "Monitor palms for unusual symptoms.",
            "Maintain suitable drainage.",
            "Use healthy planting material.",
            "Seek expert confirmation before treatment."
        ],
        soil: "Use soil-test-based nutrition and suitable drainage management."
    },

    Other: {
        pests: [
            "Inspect the crop carefully and record visible pest symptoms.",
            "Identify the pest before selecting a control method.",
            "Use local agricultural extension guidance."
        ],
        disease: [
            "Record symptoms and photograph affected plants.",
            "Check whether symptoms are spreading.",
            "Seek crop-specific expert diagnosis."
        ],
        soil: "Use a laboratory soil report and crop-specific local recommendations."
    }
};


/* ==========================================
   ORGANIC ALTERNATIVE DATABASE
========================================== */

const organicAdvice = {

    pests: [
        {
            title: "Field monitoring",
            detail: "Inspect plants regularly and record pest numbers and damage."
        },
        {
            title: "Physical pest control",
            detail: "Where suitable, use hand removal, barriers and mechanical traps."
        },
        {
            title: "Beneficial organisms",
            detail: "Conserve natural enemies and use approved biological control agents where appropriate."
        },
        {
            title: "Field sanitation",
            detail: "Manage crop residues and weeds that may harbour pests."
        }
    ],

    soil: [
        {
            title: "Composting",
            detail: "Use properly matured compost to support soil organic matter."
        },
        {
            title: "Crop rotation",
            detail: "Rotate suitable crops to support soil health and interrupt some pest cycles."
        },
        {
            title: "Green manuring",
            detail: "Grow suitable green manure crops and incorporate them according to local recommendations."
        },
        {
            title: "Mulching",
            detail: "Use suitable organic mulch to help conserve soil moisture."
        }
    ],

    water: [
        {
            title: "Mulching",
            detail: "Apply suitable mulch to reduce evaporation."
        },
        {
            title: "Drip irrigation",
            detail: "Consider appropriately designed drip irrigation where suitable."
        },
        {
            title: "Rainwater harvesting",
            detail: "Collect and store rainwater where practical."
        },
        {
            title: "Soil moisture monitoring",
            detail: "Check soil moisture before irrigation."
        }
    ],

    disease: [
        {
            title: "Healthy planting material",
            detail: "Use clean seeds and disease-free planting material."
        },
        {
            title: "Crop rotation",
            detail: "Rotate crops where suitable to help interrupt disease cycles."
        },
        {
            title: "Field sanitation",
            detail: "Remove and manage diseased plant material appropriately."
        },
        {
            title: "Air circulation",
            detail: "Use suitable plant spacing and avoid unnecessary leaf wetness."
        }
    ],

    general: [
        {
            title: "Composting",
            detail: "Use mature compost to support soil health."
        },
        {
            title: "Crop diversity",
            detail: "Grow suitable crop combinations and practise crop rotation."
        },
        {
            title: "Water conservation",
            detail: "Use mulching and appropriate irrigation practices."
        },
        {
            title: "Beneficial biodiversity",
            detail: "Protect beneficial insects and organisms."
        }
    ]
};


/* ==========================================
   SOIL INTERPRETATION
========================================== */

function analyseSoilReport(soil) {

    if (!soil) {
        return {
            heading: "No soil report selected",
            notes: [
                "Save a soil report in Soil Analysis to receive soil-based recommendations.",
                "Do not apply fertiliser or soil amendments without suitable testing."
            ]
        };
    }

    const notes = [];

    const ph = Number(soil.ph);
    const carbon = Number(soil.carbon);

    if (Number.isFinite(ph)) {

        if (ph < 5.5) {
            notes.push(
                "Recorded pH is acidic. Confirm the result with a soil laboratory and obtain crop-specific advice before considering soil amendments."
            );
        } else if (ph > 7.5) {
            notes.push(
                "Recorded pH is alkaline. Some nutrients may become less available. Follow laboratory and local crop-specific guidance."
            );
        } else {
            notes.push(
                "Recorded pH is within a commonly suitable range for many crops. The ideal range varies by crop."
            );
        }
    }

    if (soil.carbon !== "" && soil.carbon !== undefined) {

        if (Number.isFinite(carbon)) {
            notes.push(
                `Recorded organic carbon: ${carbon}%. Interpret this using the laboratory's soil classification and units.`
            );
        }
    }

    if (soil.n || soil.p || soil.k) {
        notes.push(
            `Recorded NPK values: N ${soil.n || "not provided"}, P ${soil.p || "not provided"}, K ${soil.k || "not provided"}.`
        );

        notes.push(
            "NPK values cannot be classified reliably without units, extraction method and regional laboratory standards."
        );
    }

    if (soil.type) {
        notes.push(
            `Recorded soil type: ${soil.type}. Consider its drainage and water-holding properties when planning cultivation.`
        );
    }

    return {
        heading: soil.name || "Saved soil report",
        notes
    };
}


/* ==========================================
   LOAD SAVED SOIL REPORTS
========================================== */

function loadSoilOptions() {

    const select = $("advisorySoil");

    if (!select) return;

    const soils = getSavedSoils();

    select.innerHTML = `
        <option value="">Use latest available soil report</option>
        ${soils.map(soil => `
            <option value="${safe(soil.id)}">
                ${safe(soil.name || "Soil report")} - ${safe(
                    new Date(soil.date).toLocaleDateString()
                )}
            </option>
        `).join("")}
    `;
}


/* ==========================================
   GENERATE SMART ADVISORY
========================================== */

function generateAdvisory(event) {

    event.preventDefault();

    const crop = $("advisoryCrop")?.value;
    const problem = $("advisoryProblem")?.value;
    const preference = $("advisoryPreference")?.value;

    if (!crop || !problem) {
        advisoryToast("Select a crop and observed problem.");
        return;
    }

    const soils = getSavedSoils();

    const selectedId = $("advisorySoil")?.value;

    const soil = selectedId
        ? soils.find(item => String(item.id) === selectedId)
        : soils[0];

    const cropData = cropAdvice[crop] || cropAdvice.Other;

    const pestList = problem === "insects" ||
                     problem === "holes" ||
                     problem === "fruit-damage"
        ? cropData.pests
        : cropData.disease;

    const soilResult = analyseSoilReport(soil);

    let action = "";

    if (preference === "organic") {
        action = "Organic-first approach: prioritise prevention, monitoring and suitable biological or mechanical methods.";
    } else if (preference === "chemical") {
        action = "Chemical-control information: first confirm the pest or disease. Verify that any proposed product is officially registered for the crop and target organism.";
    } else {
        action = "Integrated approach: begin with field monitoring and prevention. Consider additional control only when justified.";
    }

    const historyItem = {
        id: Date.now(),
        crop,
        problem,
        preference,
        soilName: soil?.name || "No soil report",
        date: new Date().toISOString()
    };

    const history = getHistory();

    history.unshift(historyItem);

    saveHistory(history);

    renderAdvisoryResult({
        crop,
        problem,
        pestList,
        cropData,
        soilResult,
        action,
        soil
    });

    advisoryToast("Your farming advisory has been generated.");
}


/* ==========================================
   DISPLAY RESULTS
========================================== */

function renderAdvisoryResult(data) {

    const output = $("advisoryResult");

    if (!output) return;

    const problemLabels = {
        "leaf-spots": "Leaf spots or discolouration",
        yellowing: "Yellow leaves",
        wilting: "Plant wilting",
        insects: "Visible insects or pests",
        holes: "Holes or damaged leaves",
        "fruit-damage": "Fruit or stem damage",
        "poor-growth": "Poor plant growth",
        unknown: "General guidance"
    };

    const problemText = problemLabels[data.problem] || "General guidance";

    output.innerHTML = `

        <div class="advisory-output">

            <div class="advisory-success">
                <span>✓</span>
                <div>
                    <strong>Advisory generated</strong>
                    <p>Educational decision-support guidance</p>
                </div>
            </div>

            <h3>🌱 Farm details</h3>

            <div class="result-line">
                <span>Selected crop</span>
                <strong>${safe(data.crop)}</strong>
            </div>

            <div class="result-line">
                <span>Reported problem</span>
                <strong>${safe(problemText)}</strong>
            </div>

            <div class="result-line">
                <span>Soil report</span>
                <strong>${safe(data.soilResult.heading)}</strong>
            </div>

            <h3>🔎 Recommended field actions</h3>

            <ul class="advisory-list">
                ${data.pestList.map(item => `
                    <li>${safe(item)}</li>
                `).join("")}
            </ul>

            <div class="advisory-box">
                <h3>🌾 Soil-based guidance</h3>
                ${data.soilResult.notes.map(item => `
                    <p>• ${safe(item)}</p>
                `).join("")}

                <p><strong>Crop guidance:</strong>
                ${safe(data.cropData.soil)}</p>
            </div>

            <div class="advisory-box organic-box">
                <h3>🌿 Organic farming guidance</h3>
                <p>
                    Prioritise suitable crop rotation, compost,
                    field sanitation, moisture management and
                    beneficial organisms.
                </p>
            </div>

            <div class="advisory-box pesticide-box">
                <h3>🛡 Responsible pesticide guidance</h3>

                <p>${safe(data.action)}</p>

                <ul class="advisory-list">
                    <li>Confirm the actual pest or disease before treatment.</li>
                    <li>Check the current official registration for the crop and target organism.</li>
                    <li>Follow the approved product label, including protective equipment and re-entry and pre-harvest intervals.</li>
                    <li>Never mix products or change application rates without authorised label instructions.</li>
                    <li>Consult a qualified agricultural officer for crop-specific treatment decisions.</li>
                </ul>
            </div>

            <button class="button button-primary full-button"
                onclick="window.print()">
                Print / Save advisory
            </button>

            <p class="small-note">
                Generated ${new Date().toLocaleString()}.
                This is educational guidance, not a confirmed diagnosis
                or a pesticide prescription.
            </p>

        </div>
    `;
}


/* ==========================================
   ORGANIC RECOMMENDATION FINDER
========================================== */

function generateOrganic(event) {

    event.preventDefault();

    const crop = $("organicCrop")?.value;
    const concern = $("organicConcern")?.value;

    if (!crop || !concern) {
        advisoryToast("Select a crop and farming concern.");
        return;
    }

    const items = organicAdvice[concern] || organicAdvice.general;

    const output = $("organicResult");

    output.innerHTML = `

        <div class="organic-result-content">

            <div class="advisory-success">
                <span>✓</span>
                <div>
                    <strong>Organic alternatives found</strong>
                    <p>${safe(crop)} · ${safe(concern)}</p>
                </div>
            </div>

            <div class="organic-card-grid">

                ${items.map((item, index) => `
                    <article class="organic-recommendation">
                        <span>0${index + 1}</span>
                        <h3>${safe(item.title)}</h3>
                        <p>${safe(item.detail)}</p>
                    </article>
                `).join("")}

            </div>

            <div class="notice-strip">
                <span class="notice-symbol">✓</span>
                <div>
                    <strong>Practical advice</strong>
                    <p>Choose practices according to the crop, local climate, soil conditions and advice from agricultural experts.</p>
                </div>
            </div>

        </div>
    `;

    advisoryToast("Organic recommendations generated.");
}


/* ==========================================
   ADVISORY HISTORY
========================================== */

function renderAdvisoryHistory() {

    const history = getHistory();

    const output = $("advisoryHistory");

    if (!output) return;

    if (!history.length) {
        output.innerHTML = `
            <div class="empty-state">
                <strong>No advisory history</strong>
                <p>Your generated recommendations will appear here.</p>
            </div>
        `;
        return;
    }

    output.innerHTML = history.map(item => `
        <div class="list-row">
            <div>
                <strong>${safe(item.crop)}</strong>
                <small>
                    ${safe(item.problem)} ·
                    ${safe(item.soilName)} ·
                    ${new Date(item.date).toLocaleString()}
                </small>
            </div>
        </div>
    `).join("");
}


/* ==========================================
   INITIALISE MODULE
========================================== */

function initAdvisory() {

    loadSoilOptions();

    $("advisoryForm")?.addEventListener(
        "submit",
        generateAdvisory
    );

    $("organicForm")?.addEventListener(
        "submit",
        generateOrganic
    );

    document.querySelectorAll(
        '[data-page="pesticide"], [data-page="organic"]'
    ).forEach(button => {

        button.addEventListener("click", () => {
            loadSoilOptions();
            renderAdvisoryHistory();
        });

    });

    renderAdvisoryHistory();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAdvisory);
} else {
    initAdvisory();
      }
