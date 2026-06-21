/* ============================================================
   app.js — application logic
   ============================================================ */

(() => {
  let entries = Storage.getEntries();
  let settings = Storage.getSettings();
  let selectedCategory = CATEGORIES[0].id;
  let selectedActivity = ACTIVITIES.find((a) => a.cat === selectedCategory).id;
  let donutChart, trendChart;

  // ---------- helpers ----------
  function uid() {
    return Math.random().toString(36).slice(2) + Date.now().toString(36);
  }

  function startOfWeek(d) {
    const date = new Date(d);
    const day = date.getDay(); // 0 = Sun
    const diff = (day === 0 ? -6 : 1) - day; // ISO week, Monday start
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() + diff);
    return date;
  }

  function weekKey(d) {
    return startOfWeek(d).toISOString().slice(0, 10);
  }

  function fmtNum(n, decimals = 1) {
    if (!isFinite(n)) return "0";
    const rounded = Math.round(n * Math.pow(10, decimals)) / Math.pow(10, decimals);
    return rounded.toLocaleString(undefined, { maximumFractionDigits: decimals });
  }

  function fmtDateRange(start) {
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    const opts = { month: "short", day: "numeric" };
    return `${start.toLocaleDateString(undefined, opts)} – ${end.toLocaleDateString(undefined, opts)}`;
  }

  function gridFactorFor(id) {
    const g = GRIDS.find((g) => g.id === id) || GRIDS[0];
    return g.factor;
  }

  function kgForEntry(activity, amount, gridId) {
    if (activity.gridFactor) {
      return amount * gridFactorFor(gridId);
    }
    return amount * activity.perUnit;
  }

  function showToast(msg, icon = "ti-check") {
    const toast = document.getElementById("toast");
    toast.innerHTML = `<i class="ti ${icon}" aria-hidden="true"></i><span>${msg}</span>`;
    toast.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toast.classList.remove("show"), 2400);
  }

  // ---------- setup: grid selector ----------
  function populateGridSelect() {
    const sel = document.getElementById("gridSelect");
    sel.innerHTML = GRIDS.map(
      (g) => `<option value="${g.id}" ${g.id === settings.grid ? "selected" : ""}>${g.label}</option>`
    ).join("");
    sel.addEventListener("change", () => {
      settings.grid = sel.value;
      Storage.saveSettings(settings);
      renderAll();
      showToast("Grid region updated", "ti-bolt");
    });
  }

  // ---------- setup: category chips ----------
  function renderCategoryChips() {
    const wrap = document.getElementById("categoryChips");
    wrap.innerHTML = CATEGORIES.map(
      (c) => `
      <button type="button" class="chip" role="tab" aria-selected="${c.id === selectedCategory}" data-cat="${c.id}">
        <i class="ti ${c.icon}" aria-hidden="true"></i>${c.label}
      </button>`
    ).join("");

    wrap.querySelectorAll(".chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedCategory = btn.dataset.cat;
        const firstInCat = ACTIVITIES.find((a) => a.cat === selectedCategory);
        selectedActivity = firstInCat.id;
        renderCategoryChips();
        renderActivityGrid();
      });
    });
  }

  // ---------- setup: activity grid ----------
  function renderActivityGrid() {
    const grid = document.getElementById("activityGrid");
    const acts = ACTIVITIES.filter((a) => a.cat === selectedCategory);
    grid.innerHTML = acts
      .map(
        (a) => `
      <button type="button" class="activity-card" role="radio" aria-checked="${a.id === selectedActivity}" data-act="${a.id}">
        <i class="ti ${a.icon}" aria-hidden="true"></i>
        <span>${a.label}</span>
      </button>`
      )
      .join("");

    grid.querySelectorAll(".activity-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedActivity = btn.dataset.act;
        renderActivityGrid();
        updateAmountUnit();
      });
    });

    updateAmountUnit();
  }

  function updateAmountUnit() {
    const activity = ACTIVITIES.find((a) => a.id === selectedActivity);
    document.getElementById("amountUnit").textContent = activity.unit;
    const label = document.getElementById("amountLabel");
    label.textContent = `Amount in ${activity.unit}`;
    document.getElementById("amountInput").setAttribute("aria-label", `Amount in ${activity.unit}`);

    let hint;
    if (activity.gridFactor) {
      const g = GRIDS.find((g) => g.id === settings.grid);
      hint = `Calculated using ${g.label}'s grid factor (${g.factor} kg CO₂e/kWh). Change region above.`;
    } else if (activity.perUnit === 0) {
      hint = "Zero-emission activity — logged for tracking, not counted toward your total.";
    } else {
      hint = `≈ ${fmtNum(activity.perUnit, 3)} kg CO₂e per ${activity.unit}.`;
    }
    document.getElementById("formHint").textContent = hint;
  }

  // ---------- form submit ----------
  function setupForm() {
    document.getElementById("logForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const amountInput = document.getElementById("amountInput");
      const amount = parseFloat(amountInput.value);
      if (!amount || amount < 0) {
        amountInput.focus();
        return;
      }
      const activity = ACTIVITIES.find((a) => a.id === selectedActivity);
      const kg = kgForEntry(activity, amount, settings.grid);

      entries = Storage.addEntry({
        id: uid(),
        activityId: activity.id,
        cat: activity.cat,
        amount,
        unit: activity.unit,
        kg,
        gridIdAtLog: activity.gridFactor ? settings.grid : null,
        ts: Date.now(),
      });

      amountInput.value = "";
      renderAll();
      showToast(`Logged ${fmtNum(amount, 2)} ${activity.unit} of ${activity.label.toLowerCase()}`);
      amountInput.focus();
    });
  }

  // ---------- data shaping ----------
  function currentWeekEntries() {
    const key = weekKey(new Date());
    return entries.filter((e) => weekKey(new Date(e.ts)) === key);
  }

  function totalsByCategory(weekEntries) {
    const t = {};
    CATEGORIES.forEach((c) => (t[c.id] = 0));
    weekEntries.forEach((e) => {
      t[e.cat] = (t[e.cat] || 0) + e.kg;
    });
    return t;
  }

  function last8WeeksTotals() {
    const map = {};
    entries.forEach((e) => {
      const k = weekKey(new Date(e.ts));
      map[k] = (map[k] || 0) + e.kg;
    });
    const weeks = [];
    const cursor = startOfWeek(new Date());
    for (let i = 7; i >= 0; i--) {
      const d = new Date(cursor);
      d.setDate(d.getDate() - i * 7);
      const k = d.toISOString().slice(0, 10);
      weeks.push({ key: k, date: d, kg: map[k] || 0 });
    }
    return weeks;
  }

  // ---------- hero / burn bar ----------
  function renderHero(weekEntries) {
    const total = weekEntries.reduce((s, e) => s + e.kg, 0);
    const budget = COUNTRY_WEEKLY_AVG[settings.grid] || COUNTRY_WEEKLY_AVG.IN;
    const pct = budget > 0 ? (total / budget) * 100 : 0;

    document.getElementById("weekRange").textContent = fmtDateRange(startOfWeek(new Date()));
    document.getElementById("heroTotal").textContent = fmtNum(total, total < 10 ? 2 : 0);

    const fill = document.getElementById("burnFill");
    const fillPct = Math.min(pct, 130);
    fill.style.width = Math.min(fillPct, 100) + "%";
    fill.style.background = pct > 100 ? "#E24B4A" : pct > 75 ? "#FAC775" : "#639922";

    document.getElementById("burnBudgetLabel").textContent = `country avg ${fmtNum(budget, 0)} kg/wk`;

    const sub = document.getElementById("heroSub");
    if (weekEntries.length === 0) {
      sub.textContent = "Log your first activity below to open this week's ledger.";
    } else if (pct < 100) {
      sub.textContent = `You're at ${fmtNum(pct, 0)}% of the typical weekly footprint for this region — ${fmtNum(
        budget - total,
        0
      )} kg of headroom left this week.`;
    } else {
      sub.textContent = `You're ${fmtNum(pct - 100, 0)}% over the typical weekly footprint for this region this week.`;
    }
  }

  // ---------- entries list ----------
  function renderEntriesList(weekEntries) {
    const panel = document.getElementById("entriesPanel");
    const list = document.getElementById("entriesList");

    if (weekEntries.length === 0) {
      panel.hidden = true;
      return;
    }
    panel.hidden = false;

    const sorted = [...weekEntries].sort((a, b) => b.ts - a.ts);
    list.innerHTML = sorted
      .map((e) => {
        const activity = ACTIVITIES.find((a) => a.id === e.activityId);
        const cat = CATEGORIES.find((c) => c.id === e.cat);
        const date = new Date(e.ts);
        const dateLabel = date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
        return `
        <li class="entry-row">
          <span class="entry-icon" style="background:${cat.color}22;"><i class="ti ${activity.icon}" style="color:${cat.color};" aria-hidden="true"></i></span>
          <span class="entry-main">
            <span class="entry-label">${activity.label}</span>
            <span class="entry-meta">${fmtNum(e.amount, 2)} ${e.unit} · ${dateLabel}</span>
          </span>
          <span class="entry-kg">${fmtNum(e.kg, 1)} kg</span>
          <button class="entry-delete" data-id="${e.id}" aria-label="Delete this entry">
            <i class="ti ti-x" aria-hidden="true"></i>
          </button>
        </li>`;
      })
      .join("");

    list.querySelectorAll(".entry-delete").forEach((btn) => {
      btn.addEventListener("click", () => {
        entries = Storage.deleteEntry(btn.dataset.id);
        renderAll();
        showToast("Entry removed", "ti-trash");
      });
    });
  }

  // ---------- breakdown donut ----------
  function renderBreakdown(weekEntries) {
    const totals = totalsByCategory(weekEntries);
    const total = Object.values(totals).reduce((a, b) => a + b, 0);
    document.getElementById("chartCenterValue").textContent = fmtNum(total, total < 10 ? 1 : 0);

    const labels = CATEGORIES.map((c) => c.label);
    const data = CATEGORIES.map((c) => Math.round(totals[c.id] * 10) / 10);
    const colors = CATEGORIES.map((c) => c.color);
    const hasData = total > 0;

    const ctx = document.getElementById("breakdownChart");
    const chartData = hasData ? data : CATEGORIES.map(() => 1);
    const chartColors = hasData ? colors : CATEGORIES.map(() => "#E4DFD0");

    if (donutChart) {
      donutChart.data.labels = labels;
      donutChart.data.datasets[0].data = chartData;
      donutChart.data.datasets[0].backgroundColor = chartColors;
      donutChart.update();
    } else {
      donutChart = new Chart(ctx, {
        type: "doughnut",
        data: { labels, datasets: [{ data: chartData, backgroundColor: chartColors, borderWidth: 0 }] },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: "72%",
          plugins: { legend: { display: false }, tooltip: { enabled: hasData } },
        },
      });
    }

    const list = document.getElementById("categoryList");
    list.innerHTML = CATEGORIES.map((c) => {
      const kg = totals[c.id];
      const pct = total > 0 ? Math.round((kg / total) * 100) : 0;
      return `
        <li class="category-row">
          <span class="category-dot" style="background:${c.color};"></span>
          <span class="category-name">${c.label}</span>
          <span class="category-pct">${pct}%</span>
          <span class="category-kg">${fmtNum(kg, 1)} kg</span>
        </li>`;
    }).join("");
  }

  // ---------- trend chart ----------
  function renderTrend() {
    const weeks = last8WeeksTotals();
    const labels = weeks.map((w) => w.date.toLocaleDateString(undefined, { month: "short", day: "numeric" }));
    const data = weeks.map((w) => Math.round(w.kg * 10) / 10);
    const budget = COUNTRY_WEEKLY_AVG[settings.grid] || COUNTRY_WEEKLY_AVG.IN;

    const ctx = document.getElementById("trendChart");
    if (trendChart) {
      trendChart.data.labels = labels;
      trendChart.data.datasets[0].data = data;
      trendChart.data.datasets[1].data = labels.map(() => budget);
      trendChart.update();
    } else {
      trendChart = new Chart(ctx, {
        type: "line",
        data: {
          labels,
          datasets: [
            {
              label: "Weekly total",
              data,
              borderColor: "#3B6D11",
              backgroundColor: "rgba(59,109,17,0.08)",
              fill: true,
              tension: 0.3,
              pointRadius: 3,
              pointBackgroundColor: "#3B6D11",
            },
            {
              label: "Country avg",
              data: labels.map(() => budget),
              borderColor: "#A6A395",
              borderDash: [4, 4],
              pointRadius: 0,
              fill: false,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { beginAtZero: true, ticks: { font: { size: 11 }, color: "#A6A395" }, grid: { color: "#E4DFD0" } },
            x: { ticks: { font: { size: 11 }, color: "#A6A395" }, grid: { display: false } },
          },
        },
      });
    }
  }

  // ---------- recommendation engine ----------
  function renderActions(weekEntries) {
    const totals = totalsByCategory(weekEntries);
    const list = document.getElementById("actionsList");
    const candidates = [];

    if (totals.transport > 15) {
      candidates.push({
        icon: "ti-bus",
        title: "Swap two car trips for bus or train this week",
        detail: "Halves the emissions of those trips outright.",
        impact: 0.192 * 10 * 0.5, // ~2 trips x 10km saved at ~half the factor
        effort: 1,
      });
    }
    if (totals.food > 10) {
      candidates.push({
        icon: "ti-salad",
        title: "Replace two beef-heavy meals with vegetarian",
        detail: "Meat-heavy meals carry the largest per-meal footprint in your log.",
        impact: (6.6 - 1.7) * 2,
        effort: 1,
      });
    }
    if (totals.energy > 8) {
      candidates.push({
        icon: "ti-bulb",
        title: "Trim home energy use by about 15%",
        detail: "Shorter AC runtime or lower water-heater use, spread across the week.",
        impact: totals.energy * 0.15,
        effort: 2,
      });
    }
    if (totals.shopping > 8) {
      candidates.push({
        icon: "ti-shopping-bag",
        title: "Delay one non-essential purchase this week",
        detail: "Shopping is your most uncertain category — fewer orders lowers it directly.",
        impact: totals.shopping * 0.3,
        effort: 1,
      });
    }
    // always-available fallback options so the list never reads empty
    candidates.push({
      icon: "ti-walk",
      title: "Walk or cycle trips under 3 km",
      detail: "Short car trips are disproportionately inefficient per km.",
      impact: 0.192 * 3 * 3,
      effort: 1,
    });
    candidates.push({
      icon: "ti-plane",
      title: "Skip one short-haul flight this month",
      detail: "A single short flight can outweigh weeks of smaller changes.",
      impact: (0.255 * 800) / 4,
      effort: 3,
    });

    candidates.sort((a, b) => b.impact / b.effort - a.impact / a.effort);
    const top3 = candidates.slice(0, 3);

    list.innerHTML = top3
      .map(
        (a, i) => `
      <li class="action-item">
        <span class="action-rank">${i + 1}</span>
        <span class="action-icon"><i class="ti ${a.icon}" aria-hidden="true"></i></span>
        <span class="action-text"><strong>${a.title}</strong>${a.detail}</span>
        <span class="action-impact">−${fmtNum(a.impact, 0)} kg/wk</span>
      </li>`
      )
      .join("");
  }

  // ---------- equivalents ----------
  function renderEquivalents(weekEntries) {
    const total = weekEntries.reduce((s, e) => s + e.kg, 0);
    const grid = document.getElementById("equivGrid");
    grid.innerHTML = EQUIVALENTS.map((eq) => {
      const value = total / eq.per;
      return `
        <div class="equiv-card">
          <i class="ti ${eq.icon}" aria-hidden="true"></i>
          <span class="equiv-value">${fmtNum(value, value < 10 ? 1 : 0)}</span>
          <span class="equiv-label">${eq.label}</span>
        </div>`;
    }).join("");
  }

  // ---------- methodology dialog ----------
  function setupDialog() {
    const dialog = document.getElementById("methodologyDialog");
    document.getElementById("methodologyBody").innerHTML = METHODOLOGY_HTML;
    document.getElementById("methodologyBtn").addEventListener("click", () => dialog.showModal());
    document.getElementById("closeMethodology").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog) dialog.close();
    });
  }

  function setupReset() {
    document.getElementById("resetBtn").addEventListener("click", () => {
      if (!confirm("This clears every logged entry on this device. This can't be undone. Continue?")) return;
      Storage.resetAll();
      entries = [];
      settings = Storage.getSettings();
      renderAll();
      showToast("All data cleared", "ti-trash");
    });
  }

  // ---------- master render ----------
  // Each render step is isolated: if Chart.js fails to load (CDN blocked,
  // offline, ad-blocker), the numeric/list panels still render correctly
  // instead of the whole page going blank from one thrown error.
  function safeRender(fn, label) {
    try {
      fn();
    } catch (err) {
      console.error(`Render step failed (${label}):`, err);
    }
  }

  function renderAll() {
    const weekEntries = currentWeekEntries();
    safeRender(() => renderHero(weekEntries), "hero");
    safeRender(() => renderEntriesList(weekEntries), "entries");
    safeRender(() => renderBreakdown(weekEntries), "breakdown");
    safeRender(() => renderTrend(), "trend");
    safeRender(() => renderActions(weekEntries), "actions");
    safeRender(() => renderEquivalents(weekEntries), "equivalents");
  }

  // ---------- init ----------
  function init() {
    populateGridSelect();
    renderCategoryChips();
    renderActivityGrid();
    setupForm();
    setupDialog();
    setupReset();
    renderAll();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
