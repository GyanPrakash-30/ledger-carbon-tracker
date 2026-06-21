/* ============================================================
   data.js — emission factors, activity definitions, copy
   All factors are illustrative averages (kg CO2e). Sources noted
   in methodology text below for transparency, not precision.
   ============================================================ */

const GRIDS = [
  { id: "IN", label: "India (avg grid)", factor: 0.71 },
  { id: "US", label: "United States (avg grid)", factor: 0.37 },
  { id: "EU", label: "European Union (avg grid)", factor: 0.23 },
  { id: "UK", label: "United Kingdom", factor: 0.19 },
  { id: "CN", label: "China", factor: 0.55 },
  { id: "FR", label: "France (nuclear-heavy)", factor: 0.06 },
  { id: "AU", label: "Australia", factor: 0.66 },
  { id: "BR", label: "Brazil (hydro-heavy)", factor: 0.09 },
];

const CATEGORIES = [
  { id: "transport", label: "Transport", icon: "ti-car", color: "#378ADD", colorDark: "#0C447C" },
  { id: "food", label: "Food", icon: "ti-salad", color: "#639922", colorDark: "#27500A" },
  { id: "energy", label: "Energy", icon: "ti-bulb", color: "#BA7517", colorDark: "#633806" },
  { id: "shopping", label: "Shopping", icon: "ti-shopping-bag", color: "#993556", colorDark: "#4B1528" },
];

// perUnit is kg CO2e per 1 unit. unit/label drive the UI copy.
// energy/grid-dependent activities use gridFactor:true and are
// multiplied by the selected grid's factor instead of perUnit.
const ACTIVITIES = [
  { id: "car_petrol", cat: "transport", label: "Car (petrol)", icon: "ti-car", unit: "km", perUnit: 0.192 },
  { id: "car_ev", cat: "transport", label: "Car (electric)", icon: "ti-car", unit: "km", perUnit: 0.053 },
  { id: "bus", cat: "transport", label: "Bus", icon: "ti-bus", unit: "km", perUnit: 0.105 },
  { id: "train", cat: "transport", label: "Train / metro", icon: "ti-train", unit: "km", perUnit: 0.041 },
  { id: "bike_walk", cat: "transport", label: "Bike / walk", icon: "ti-walk", unit: "km", perUnit: 0 },
  { id: "flight_short", cat: "transport", label: "Short flight (<3h)", icon: "ti-plane", unit: "km", perUnit: 0.255 },
  { id: "flight_long", cat: "transport", label: "Long flight (>3h)", icon: "ti-plane-departure", unit: "km", perUnit: 0.195 },
  { id: "rideshare", cat: "transport", label: "Rideshare / taxi", icon: "ti-steering-wheel", unit: "km", perUnit: 0.21 },

  { id: "meal_beef", cat: "food", label: "Beef-heavy meal", icon: "ti-meat", unit: "meal", perUnit: 6.6 },
  { id: "meal_meat", cat: "food", label: "Chicken/pork meal", icon: "ti-soup", unit: "meal", perUnit: 2.5 },
  { id: "meal_veg", cat: "food", label: "Vegetarian meal", icon: "ti-salad", unit: "meal", perUnit: 1.7 },
  { id: "meal_vegan", cat: "food", label: "Vegan meal", icon: "ti-leaf", unit: "meal", perUnit: 1.1 },
  { id: "dairy", cat: "food", label: "Dairy serving", icon: "ti-bottle", unit: "serving", perUnit: 0.6 },
  { id: "food_delivery", cat: "food", label: "Food delivery order", icon: "ti-bike", unit: "order", perUnit: 1.2 },

  { id: "electricity", cat: "energy", label: "Electricity", icon: "ti-bolt", unit: "kWh", perUnit: null, gridFactor: true },
  { id: "lpg", cat: "energy", label: "Cooking gas (LPG)", icon: "ti-flame", unit: "kg", perUnit: 2.98 },
  { id: "ac_hours", cat: "energy", label: "Air conditioning", icon: "ti-snowflake", unit: "hour", perUnit: 0.85 },
  { id: "hot_water", cat: "energy", label: "Hot water (geyser)", icon: "ti-droplet", unit: "hour", perUnit: 1.4 },

  { id: "clothing", cat: "shopping", label: "New clothing item", icon: "ti-shirt", unit: "item", perUnit: 8.0 },
  { id: "electronics", cat: "shopping", label: "Electronics/gadget", icon: "ti-device-laptop", unit: "₹1,000 spent", perUnit: 4.2 },
  { id: "online_order", cat: "shopping", label: "Online package", icon: "ti-package", unit: "order", perUnit: 1.5 },
  { id: "general_goods", cat: "shopping", label: "General goods", icon: "ti-basket", unit: "₹1,000 spent", perUnit: 2.1 },
];

// National average weekly footprint, used as the burn-bar budget line.
// Rough divisor of commonly-cited annual per-capita figures / 52.
const COUNTRY_WEEKLY_AVG = {
  IN: 38,   // ~1.9 t/yr
  US: 290,  // ~15 t/yr
  EU: 130,  // ~6.8 t/yr
  UK: 100,  // ~5.2 t/yr
  CN: 145,  // ~7.6 t/yr
  FR: 80,   // ~4.2 t/yr
  AU: 300,  // ~15.4 t/yr
  BR: 45,   // ~2.3 t/yr
};

// Equivalence converters: kg CO2e -> human-relatable units
const EQUIVALENTS = [
  { id: "trees", icon: "ti-tree", label: "tree-years to offset", per: 21, suffix: "" },
  { id: "phones", icon: "ti-device-mobile", label: "smartphones charged", per: 0.0084, suffix: "" },
  { id: "km_driven", icon: "ti-road", label: "km of average driving", per: 0.192, suffix: "" },
  { id: "streaming", icon: "ti-device-tv", label: "hours of video streaming", per: 0.055, suffix: "" },
];

const METHODOLOGY_HTML = `
<p>Every figure in Ledger is an <strong>estimate</strong>, built from publicly cited average emission factors — not a measurement of your actual footprint. The goal is to make trade-offs visible and roughly comparable, not to be precise to the gram.</p>

<h3>Transport</h3>
<p>Per-km factors for petrol cars, buses, trains, and flights are based on commonly cited UK DEFRA / EPA-style averages for a single average occupant. Your actual vehicle, load factor, and route will vary this considerably — an EV in a coal-heavy grid can emit more than these flat factors suggest, since vehicle factors here don't dynamically apply your selected grid mix.</p>

<h3>Food</h3>
<p>Meal factors are coarse buckets (beef-heavy, other meat, vegetarian, vegan) drawn from lifecycle-assessment studies of average meal composition. A small beef garnish and a steak dinner are both "beef-heavy" here — the category is directional, not a nutrition-label-level estimate.</p>

<h3>Energy</h3>
<p>Electricity is calculated as <code>kWh × your selected grid's emission factor</code>, so switching the region selector changes this category's math immediately. Grid factors are rough national averages and can shift year to year as countries change their generation mix. Gas, AC, and water heating use flat appliance-average factors.</p>

<h3>Shopping</h3>
<p>Spend-based shopping estimates are the least precise category in this app — they're a proxy (emissions per unit currency spent in a category) rather than a product-specific lifecycle assessment. Treat the shopping number as a rough order-of-magnitude signal, not a precise figure.</p>

<h3>What this app does not account for</h3>
<ul>
<li>Embodied/manufacturing emissions of large one-off purchases (cars, appliances, renovations)</li>
<li>Air travel radiative forcing beyond direct CO₂</li>
<li>Carbon already offset through verified programs</li>
<li>Local or seasonal variation in grid mix</li>
</ul>

<p>If you need figures suitable for reporting, compliance, or research, use a dedicated lifecycle-assessment tool with sourced, audited factors.</p>
`;
