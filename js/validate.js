/* Validation du dictionnaire de recettes (exécuté avec Node). */
const fs = require("fs");
const path = require("path");

const src = fs.readFileSync(path.join(__dirname, "..", "js", "recipes.js"), "utf8");

function validation() {
  function normalize(name) {
    return name.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  const errors = [];

  const keys = Object.keys(RECIPES);
  const seen = new Set();
  for (const key of keys) {
    const parts = key.split("|");
    if (parts.length !== 2) errors.push(`Clé invalide : "${key}"`);
    const [a, b] = parts;
    if (a > b) errors.push(`Clé non triée : "${key}" (attendu "${[a, b].sort().join("|")}")`);
    if (seen.has(key)) errors.push(`Clé dupliquée : "${key}"`);
    seen.add(key);
  }

  const baseNames = BASE_ELEMENTS.map(el => normalize(el.name));
  const allNames = new Set([...baseNames, ...keys.flatMap(k => k.split("|"))]);

  const known = new Set(baseNames);
  let changed = true;
  while (changed) {
    changed = false;
    for (const [key, result] of Object.entries(RECIPES)) {
      const [a, b] = key.split("|");
      if (known.has(a) && known.has(b) && !known.has(normalize(result))) {
        known.add(normalize(result));
        changed = true;
      }
    }
  }

  for (const name of allNames) {
    if (!known.has(name)) errors.push(`Élément injoignable depuis les bases : "${name}"`);
  }

  for (const [key, result] of Object.entries(RECIPES)) {
    if (EMOJIS[result] === undefined || EMOJIS[result] === "❓") {
      errors.push(`Emoji manquant pour : "${result}" (clé ${key})`);
    }
  }

  const duplicatesEmoji = {};
  for (const [name, e] of Object.entries(EMOJIS)) {
    if (e === "❓") continue;
    if (duplicatesEmoji[e]) errors.push(`Emoji ${e} partagé : "${duplicatesEmoji[e]}" et "${name}"`);
    duplicatesEmoji[e] = name;
  }

  console.log(`Recettes : ${keys.length}`);
  console.log(`Éléments atteignables : ${known.size} / total possible : ${keys.length + BASE_ELEMENTS.length}`);
  if (errors.length) {
    console.error("\nErreurs :");
    errors.forEach(e => console.error(" - " + e));
    process.exit(1);
  }
  console.log("✔ Dictionnaire valide : clés triées, tout est atteignable, emojis complets et uniques.");
}

eval(src + "\n(" + validation.toString() + ")();");
