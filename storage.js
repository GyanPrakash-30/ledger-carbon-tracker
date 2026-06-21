/* ============================================================
   storage.js — persistence layer (localStorage)
   Keeps entries and settings across visits, client-side only.
   No data leaves the browser.
   ============================================================ */

const Storage = (() => {
  const ENTRIES_KEY = "ledger.entries.v1";
  const SETTINGS_KEY = "ledger.settings.v1";

  function safeParse(raw, fallback) {
    try {
      const v = JSON.parse(raw);
      return v == null ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }

  function getEntries() {
    return safeParse(localStorage.getItem(ENTRIES_KEY), []);
  }

  function saveEntries(entries) {
    localStorage.setItem(ENTRIES_KEY, JSON.stringify(entries));
  }

  function addEntry(entry) {
    const entries = getEntries();
    entries.push(entry);
    saveEntries(entries);
    return entries;
  }

  function deleteEntry(id) {
    const entries = getEntries().filter((e) => e.id !== id);
    saveEntries(entries);
    return entries;
  }

  function getSettings() {
    return safeParse(localStorage.getItem(SETTINGS_KEY), { grid: "IN" });
  }

  function saveSettings(settings) {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }

  function resetAll() {
    localStorage.removeItem(ENTRIES_KEY);
    localStorage.removeItem(SETTINGS_KEY);
  }

  return { getEntries, saveEntries, addEntry, deleteEntry, getSettings, saveSettings, resetAll };
})();
