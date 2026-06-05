// =========================================================
//  GLOBAL STATE
// =========================================================
let currentDist = "uniform";
let currentParams = {};
let uploadedValues = [];

// =========================================================
//  C8 — LABEL UPDATES
// =========================================================
function updateLabels() {
    currentDist = document.getElementById("distribution").value;

    const label1 = document.getElementById("label1");
    const label2 = document.getElementById("label2");
    const label3 = document.getElementById("label3");
    const param3Container = document.getElementById("param3Container");

    if (currentDist === "uniform") {
        param3Container.style.display = "none";
        label1.textContent = "Lower Bound (a)";
        label2.textContent = "Upper Bound (b)";
    } else if (currentDist === "normal") {
        param3Container.style.display = "none";
        label1.textContent = "Mean (μ)";
        label2.textContent = "Standard Deviation (σ)";
    } else if (currentDist === "triangular") {
        param3Container.style.display = "inline";
        label1.textContent = "Minimum (a)";
        label2.textContent = "Maximum (b)";
        label3.textContent = "Mode (c)";
    } else if (currentDist === "linear") {
        param3Container.style.display = "none";
        label1.textContent = "Minimum (a)";
        label2.textContent = "Maximum (b)";
    } else if (currentDist === "piecewise") {
        param3Container.style.display = "none";
        label1.textContent = "Minimum (a)";
        label2.textContent = "Maximum (b)";
    }
}

function toggleBounds() {
    const type = document.getElementById("probType").value;
    const upperContainer = document.getElementById("upperContainer");
    const lowerLabel = document.getElementById("lowerLabel");

    if (type === "between") {
        upperContainer.style.display = "inline";
        lowerLabel.textContent = "Lower Bound a";
    } else {
        upperContainer.style.display = "none";
        lowerLabel.textContent = "Point a";
    }
}

// =========================================================
//  C8 — PDF GENERATION
//  Returns arrays {x, y} for the full PDF curve
// =========================================================
function getPDF(dist, params) {
    let x = [];
    let y = [];

    if (dist === "uniform") {
        const { a, b } = params;
        const h = 1 / (b - a);
        for (let i = a - 2; i <= b + 2; i += 0.05) {
            x.push(i);
            y.push(i >= a && i <= b ? h : 0);
        }

    } else if (dist === "normal") {
        const { mu, sigma } = params;
        for (let i = mu - 4 * sigma; i <= mu + 4 * sigma; i += sigma / 50) {
            x.push(i);
            const pdf = (1 / (sigma * Math.sqrt(2 * Math.PI))) *
                Math.exp(-0.5 * Math.pow((i - mu) / sigma, 2));
            y.push(pdf);
        }

    } else if (dist === "triangular") {
        const { a, b, c } = params;
        for (let i = a - 0.5; i <= b + 0.5; i += 0.02) {
            x.push(i);
            let pdf = 0;
            if (i >= a && i <= c) {
                pdf = (2 * (i - a)) / ((b - a) * (c - a));
            } else if (i > c && i <= b) {
                pdf = (2 * (b - i)) / ((b - a) * (b - c));
            }
            y.push(pdf);
        }

    } else if (dist === "linear") {
        // Increasing linear: f(x) = 2(x-a)/(b-a)^2
        const { a, b } = params;
        for (let i = a - 0.5; i <= b + 0.5; i += 0.02) {
            x.push(i);
            let pdf = 0;
            if (i >= a && i <= b) {
                pdf = (2 * (i - a)) / Math.pow(b - a, 2);
            }
            y.push(pdf);
        }

    } else if (dist === "piecewise") {
        // Two pieces: first half has density k1, second half k2
        // Area must = 1: k1*(mid-a) + k2*(b-mid) = 1
        // We use k1=1/3 per unit, k2=2/3 per unit scaled to interval
        const { a, b } = params;
        const mid = (a + b) / 2;
        const len = b - a;
        // k1*(len/2) + k2*(len/2) = 1  →  choose k2 = 3*k1  →  k1 = 1/(2*len), k2 = 3/(2*len)
        const k1 = 1 / (2 * len);
        const k2 = 3 / (2 * len);
        for (let i = a - 0.5; i <= b + 0.5; i += 0.02) {
            x.push(i);
            let pdf = 0;
            if (i >= a && i < mid) pdf = k1;
            else if (i >= mid && i <= b) pdf = k2;
            y.push(pdf);
        }
    }

    return { x, y };
}

// =========================================================
//  C8 — READ PARAMS FROM FORM
// =========================================================
function readParams() {
    const dist = document.getElementById("distribution").value;
    const p1 = Number(document.getElementById("param1").value);
    const p2 = Number(document.getElementById("param2").value);
    const p3 = Number(document.getElementById("param3").value);

    if (dist === "uniform") return { a: p1, b: p2 };
    if (dist === "normal")   return { mu: p1, sigma: p2 };
    if (dist === "triangular") return { a: p1, b: p2, c: p3 };
    if (dist === "linear")   return { a: p1, b: p2 };
    if (dist === "piecewise") return { a: p1, b: p2 };
}

// =========================================================
//  C8 — DRAW GRAPH
// =========================================================
function drawGraph() {
    currentDist = document.getElementById("distribution").value;
    currentParams = readParams();

    const { x, y } = getPDF(currentDist, currentParams);

    Plotly.newPlot("graph",
        [{
            x, y,
            mode: "lines",
            line: { color: "#d63384", width: 3 },
            name: "PDF"
        }],
        {
            title: currentDist.charAt(0).toUpperCase() + currentDist.slice(1) + " Distribution — PDF",
            xaxis: { title: "x" },
            yaxis: { title: "Probability Density", rangemode: "tozero" },
            plot_bgcolor: "#fff",
            paper_bgcolor: "#fff"
        }
    );
}

// =========================================================
//  C8 — NUMERICAL INTEGRATION (trapezoid rule)
// =========================================================
function integratePDF(dist, params, lo, hi) {
    const step = (hi - lo) / 2000;
    let sum = 0;
    const pdfVal = (xVal) => {
        const { y } = getPDF(dist, { ...params });
        // Re-evaluate inline for speed
        return pdfAtPoint(dist, params, xVal);
    };

    for (let xi = lo; xi <= hi; xi += step) {
        sum += pdfAtPoint(dist, params, xi) * step;
    }
    return Math.min(1, Math.max(0, sum));
}

function pdfAtPoint(dist, params, xi) {
    if (dist === "uniform") {
        const { a, b } = params;
        return xi >= a && xi <= b ? 1 / (b - a) : 0;
    }
    if (dist === "normal") {
        const { mu, sigma } = params;
        return (1 / (sigma * Math.sqrt(2 * Math.PI))) *
            Math.exp(-0.5 * Math.pow((xi - mu) / sigma, 2));
    }
    if (dist === "triangular") {
        const { a, b, c } = params;
        if (xi < a || xi > b) return 0;
        if (xi <= c) return (2 * (xi - a)) / ((b - a) * (c - a));
        return (2 * (b - xi)) / ((b - a) * (b - c));
    }
    if (dist === "linear") {
        const { a, b } = params;
        if (xi < a || xi > b) return 0;
        return (2 * (xi - a)) / Math.pow(b - a, 2);
    }
    if (dist === "piecewise") {
        const { a, b } = params;
        const mid = (a + b) / 2;
        const len = b - a;
        const k1 = 1 / (2 * len);
        const k2 = 3 / (2 * len);
        if (xi >= a && xi < mid) return k1;
        if (xi >= mid && xi <= b) return k2;
        return 0;
    }
    return 0;
}

// Analytic CDF (for uniform & normal, faster & exact)
function cdf(dist, params, xi) {
    if (dist === "uniform") {
        const { a, b } = params;
        if (xi <= a) return 0;
        if (xi >= b) return 1;
        return (xi - a) / (b - a);
    }
    if (dist === "normal") {
        const { mu, sigma } = params;
        return normalCDF((xi - mu) / sigma);
    }
    // For others, use numerical integration
    const lo = distMin(dist, params);
    return integratePDF(dist, params, lo, xi);
}

function distMin(dist, params) {
    if (dist === "uniform" || dist === "triangular" || dist === "linear" || dist === "piecewise")
        return params.a !== undefined ? params.a - 5 : 0;
    if (dist === "normal") return params.mu - 6 * params.sigma;
    return 0;
}

// Standard normal CDF (Hart approximation)
function normalCDF(z) {
    const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741;
    const a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
    const sign = z < 0 ? -1 : 1;
    z = Math.abs(z);
    const t = 1 / (1 + p * z);
    const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-z * z);
    return 0.5 * (1 + sign * y);
}

// =========================================================
//  C8 — CALCULATE & SHADE PROBABILITY
// =========================================================
function calculateProbability() {
    // Always redraw clean graph first
    drawGraph();

    currentDist = document.getElementById("distribution").value;
    currentParams = readParams();

    const type  = document.getElementById("probType").value;
    const lower = Number(document.getElementById("lowerBound").value);
    const upper = Number(document.getElementById("upperBound").value);

    let prob = 0;
    let shadeXlo, shadeXhi, label;

    const { x: allX } = getPDF(currentDist, currentParams);
    const xMin = Math.min(...allX);
    const xMax = Math.max(...allX);

    if (type === "below") {
        shadeXlo = xMin;
        shadeXhi = lower;
        prob = cdf(currentDist, currentParams, lower);
        label = `P(X < ${lower})`;
    } else if (type === "above") {
        shadeXlo = lower;
        shadeXhi = xMax;
        prob = 1 - cdf(currentDist, currentParams, lower);
        label = `P(X > ${lower})`;
    } else {
        shadeXlo = lower;
        shadeXhi = upper;
        prob = cdf(currentDist, currentParams, upper) - cdf(currentDist, currentParams, lower);
        label = `P(${lower} < X < ${upper})`;
    }

    // Build shaded trace
    const step = (shadeXhi - shadeXlo) / 500;
    const sx = [], sy = [];
    for (let xi = shadeXlo; xi <= shadeXhi + step; xi += step) {
        sx.push(xi);
        sy.push(pdfAtPoint(currentDist, currentParams, xi));
    }

    Plotly.addTraces("graph", [{
        x: sx,
        y: sy,
        fill: "tozeroy",
        type: "scatter",
        mode: "lines",
        line: { color: "#ff66a3", width: 0 },
        fillcolor: "rgba(255,102,163,0.35)",
        name: label
    }]);

    prob = Math.min(1, Math.max(0, prob));
    document.getElementById("result").innerHTML =
        `${label} = <strong>${prob.toFixed(6)}</strong>`;
}

// =========================================================
//  C9 — LOAD CSV
// =========================================================
function loadCSV() {
    const file = document.getElementById("csvFile").files[0];
    if (!file) { alert("Please select a CSV file."); return; }

    const reader = new FileReader();
    reader.onload = function (event) {
        const text = event.target.result;
        const rows = text.split(/\r?\n/);
        uploadedValues = [];

        for (let i = 0; i < rows.length; i++) {
            const num = parseFloat(rows[i].trim());
            if (!isNaN(num)) uploadedValues.push(num);
        }

        if (uploadedValues.length === 0) {
            alert("No numeric values found in file.");
            return;
        }

        const stats = computeStats(uploadedValues);

        document.getElementById("datasetInfo").innerHTML = `
            <div class="stats-box">
                <strong>Dataset loaded:</strong> ${uploadedValues.length} observations<br>
                <strong>Min:</strong> ${stats.min.toFixed(4)} &nbsp;
                <strong>Max:</strong> ${stats.max.toFixed(4)}<br>
                <strong>Mean (μ):</strong> ${stats.mean.toFixed(4)}<br>
                <strong>Std Dev (σ):</strong> ${stats.std.toFixed(4)}
            </div>
        `;

        // Draw basic histogram
        Plotly.newPlot("histogram",
            [{ x: uploadedValues, type: "histogram", name: "Data",
               marker: { color: "rgba(214,51,132,0.55)", line: { color: "#d63384", width: 1 } },
               autobinx: true }],
            {
                title: "Dataset Histogram",
                xaxis: { title: "Value" },
                yaxis: { title: "Frequency" },
                plot_bgcolor: "#fff",
                paper_bgcolor: "#fff"
            }
        );

        document.getElementById("fitInfo").innerHTML = "";
        document.getElementById("fitInterpretation").innerHTML = "";
    };

    reader.readAsText(file);
}

// =========================================================
//  C9 — STATISTICS HELPERS
// =========================================================
function computeStats(values) {
    const n = values.length;
    const sorted = [...values].sort((a, b) => a - b);
    const min = sorted[0];
    const max = sorted[n - 1];
    const sum = values.reduce((s, v) => s + v, 0);
    const mean = sum / n;
    const variance = values.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / n;
    const std = Math.sqrt(variance);
    return { n, min, max, mean, std, sorted };
}

// =========================================================
//  C9 — FIT DISTRIBUTION & OVERLAY PDF
// =========================================================
function fitDistribution() {
    if (uploadedValues.length === 0) {
        alert("Please load a dataset first.");
        return;
    }

    const fitDist = document.getElementById("fitDist").value;
    const stats   = computeStats(uploadedValues);
    let params    = {};
    let paramText = "";

    // ---- Parameter estimation ----
    if (fitDist === "normal") {
        params = { mu: stats.mean, sigma: stats.std };
        paramText = `μ̂ = ${stats.mean.toFixed(4)}, σ̂ = ${stats.std.toFixed(4)}`;

    } else if (fitDist === "uniform") {
        params = { a: stats.min, b: stats.max };
        paramText = `â = ${stats.min.toFixed(4)}, b̂ = ${stats.max.toFixed(4)}`;

    } else if (fitDist === "triangular") {
        // MOM: mean = (a+b+c)/3  →  c = 3*mean - a - b
        const a = stats.min;
        const b = stats.max;
        let c = 3 * stats.mean - a - b;
        c = Math.max(a, Math.min(b, c)); // clamp to [a, b]
        params = { a, b, c };
        paramText = `â = ${a.toFixed(4)}, b̂ = ${b.toFixed(4)}, ĉ = ${c.toFixed(4)}`;

    } else if (fitDist === "linear") {
        // Increasing linear on [a, b]: mean = (a + 2b) / 3  →  use min/max
        params = { a: stats.min, b: stats.max };
        paramText = `â = ${stats.min.toFixed(4)}, b̂ = ${stats.max.toFixed(4)}`;

    } else if (fitDist === "piecewise") {
        params = { a: stats.min, b: stats.max };
        const mid = (stats.min + stats.max) / 2;
        const len = stats.max - stats.min;
        paramText = `â = ${stats.min.toFixed(4)}, b̂ = ${stats.max.toFixed(4)},
            midpoint = ${mid.toFixed(4)},
            k₁ = ${(1/(2*len)).toFixed(4)}, k₂ = ${(3/(2*len)).toFixed(4)}`;
    }

    // ---- Build fitted PDF trace (density-scaled to match histogram) ----
    const { x: pdfX, y: pdfY } = getPDF(fitDist, params);

    // Scale factor: histogram shows counts, PDF shows density
    // Plotly autobins — estimate bin width
    const n = uploadedValues.length;
    const range = stats.max - stats.min;
    const nBins = Math.ceil(Math.sqrt(n));
    const binWidth = range / nBins;
    const scale = n * binWidth; // converts density → expected count

    const scaledY = pdfY.map(v => v * scale);

    // ---- Overlay on histogram ----
    Plotly.newPlot("histogram",
        [
            {
                x: uploadedValues,
                type: "histogram",
                name: "Data",
                marker: { color: "rgba(214,51,132,0.45)", line: { color: "#d63384", width: 1 } },
                nbinsx: nBins
            },
            {
                x: pdfX,
                y: scaledY,
                mode: "lines",
                name: fitDist.charAt(0).toUpperCase() + fitDist.slice(1) + " fit",
                line: { color: "#ff8800", width: 3 }
            }
        ],
        {
            title: "Histogram with Fitted PDF — " + fitDist.charAt(0).toUpperCase() + fitDist.slice(1),
            xaxis: { title: "Value" },
            yaxis: { title: "Count / Scaled Density" },
            plot_bgcolor: "#fff",
            paper_bgcolor: "#fff",
            legend: { x: 0.75, y: 0.95 }
        }
    );

    // ---- Show estimated parameters ----
    document.getElementById("fitInfo").innerHTML = `
        <div class="stats-box">
            <strong>Fitted distribution:</strong> ${fitDist}<br>
            <strong>Estimated parameters:</strong> ${paramText}
        </div>
    `;

    // ---- Probabilities from fitted model ----
    const mu  = fitDist === "normal" ? params.mu   : stats.mean;
    const sig = fitDist === "normal" ? params.sigma : stats.std;

    const pCenter = cdf(fitDist, params, mu + sig)  - cdf(fitDist, params, mu - sig);
    const pTails  = cdf(fitDist, params, mu - 2*sig) +
                    (1 - cdf(fitDist, params, mu + 2*sig));

    // ---- Interpretation ----
    let interpretation = "";

    if (fitDist === "normal") {
        interpretation = "The normal distribution is appropriate if the data is roughly symmetric and bell-shaped around the mean. Check that the histogram peak aligns with the fitted curve.";
    } else if (fitDist === "uniform") {
        interpretation = "The uniform distribution assumes equal probability across the entire range. It fits well if the histogram bars are roughly the same height throughout.";
    } else if (fitDist === "triangular") {
        interpretation = "The triangular distribution is appropriate if the data has a clear peak (mode) between the minimum and maximum. Verify the curve peak matches the histogram peak.";
    } else if (fitDist === "linear") {
        interpretation = "The increasing linear distribution assumes the data becomes more likely as values increase toward the maximum. Check that the histogram bars generally rise to the right.";
    } else if (fitDist === "piecewise") {
        interpretation = "The piecewise uniform distribution assigns different densities to each half of the range. It fits well if the histogram shows two clearly different density levels.";
    }

    document.getElementById("fitInterpretation").innerHTML = `
        <div class="interp-box">
            <strong>Probability calculations from fitted model:</strong><br>
            P(μ − σ &lt; X &lt; μ + σ) = <strong>${pCenter.toFixed(6)}</strong><br>
            P(X &lt; μ − 2σ  or  X &gt; μ + 2σ) = <strong>${pTails.toFixed(6)}</strong><br><br>
            <strong>Interpretation:</strong> ${interpretation}
        </div>
    `;
}

// =========================================================
//  INIT
// =========================================================
updateLabels();
toggleBounds();
drawGraph();
