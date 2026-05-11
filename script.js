const input = document.querySelector("#passwordInput");
const toggleVisibility = document.querySelector("#toggleVisibility");
const toggleVisibilityText = toggleVisibility.querySelector("span");
const meterFill = document.querySelector("#meterFill");
const strengthLabel = document.querySelector("#strengthLabel");
const entropyValue = document.querySelector("#entropyValue");
const riskValue = document.querySelector("#riskValue");
const simulationText = document.querySelector("#simulationText");
const crackTime = document.querySelector("#crackTime");
const attackModel = document.querySelector("#attackModel");
const commonValue = document.querySelector("#commonValue");
const patternValue = document.querySelector("#patternValue");
const charsetValue = document.querySelector("#charsetValue");
const lengthValue = document.querySelector("#lengthValue");
const suggestionList = document.querySelector("#suggestionList");
const gridCells = [...document.querySelectorAll(".sim-grid span")];

const statusDots = {
  common: document.querySelector("#commonStatus"),
  pattern: document.querySelector("#patternStatus"),
  charset: document.querySelector("#charsetStatus"),
  length: document.querySelector("#lengthStatus"),
};

const commonPasswords = new Set([
  "123456", "123456789", "qwerty", "password", "12345", "qwerty123",
  "admin", "letmein", "welcome", "monkey", "dragon", "football",
  "iloveyou", "abc123", "password1", "111111", "123123", "sunshine",
  "princess", "login", "starwars", "passw0rd", "master", "hello",
]);

const keyboardRuns = [
  "qwertyuiop", "asdfghjkl", "zxcvbnm", "1234567890", "0987654321",
  "poiuytrewq", "lkjhgfdsa", "mnbvcxz",
];

const substitutions = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "@": "a",
  "$": "s",
  "!": "i",
};

function normalizePassword(password) {
  return password
    .toLowerCase()
    .split("")
    .map((character) => substitutions[character] || character)
    .join("");
}

function getCharacterPool(password) {
  let pool = 0;
  if (/[a-z]/.test(password)) pool += 26;
  if (/[A-Z]/.test(password)) pool += 26;
  if (/\d/.test(password)) pool += 10;
  if (/[^A-Za-z0-9]/.test(password)) pool += 33;
  return pool;
}

function detectPatterns(password) {
  const lower = password.toLowerCase();
  const normalized = normalizePassword(password);
  const issues = [];

  if (/(.)\1{2,}/.test(lower)) issues.push("repeated characters");
  if (/^\d+$/.test(password)) issues.push("numbers only");
  if (/^[a-zA-Z]+$/.test(password)) issues.push("letters only");
  if (/(19|20)\d{2}/.test(password)) issues.push("year included");
  if (/(.)\1{1,}(.)\2{1,}/.test(lower)) issues.push("chunk repetition");
  if (keyboardRuns.some((run) => run.includes(lower) || run.includes([...lower].reverse().join("")))) {
    issues.push("keyboard sequence");
  }
  if (commonPasswords.has(normalized)) issues.push("common password variant");
  if (/abc|bcd|cde|123|234|345|456|567|678|789/.test(lower)) issues.push("simple sequence");

  return [...new Set(issues)];
}

function estimateEntropy(password, pool, patternIssues, isCommon) {
  if (!password) return 0;

  let entropy = Math.log2(Math.max(pool, 1)) * password.length;

  if (isCommon) entropy = Math.min(entropy, 14);
  entropy -= patternIssues.length * 5;
  if (password.length < 8) entropy -= 8;
  if (password.length >= 16) entropy += 8;
  if (/\s/.test(password)) entropy += 4;

  return Math.max(0, entropy);
}

function formatCrackTime(seconds) {
  if (seconds < 1) return "Instantly";
  if (seconds >= 31557600 * 1_000_000_000) return "Over 1 billion years";

  const units = [
    ["year", 31557600],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
    ["second", 1],
  ];

  for (const [unit, value] of units) {
    if (seconds >= value) {
      const amount = seconds / value;
      const display = amount >= 100 ? Math.round(amount) : Number(amount.toFixed(1));
      return `${display} ${unit}${display === 1 ? "" : "s"}`;
    }
  }

  return "Instantly";
}

function getStrength(score) {
  if (score >= 85) return ["Excellent", "var(--green)"];
  if (score >= 68) return ["Strong", "var(--cyan)"];
  if (score >= 48) return ["Moderate", "var(--yellow)"];
  if (score >= 26) return ["Weak", "var(--orange)"];
  return ["Very weak", "var(--red)"];
}

function setDot(dot, state) {
  dot.className = `status-dot ${state}`;
}

function buildSuggestions(password, data) {
  if (!password) return ["Start typing to receive targeted password improvement ideas."];

  const suggestions = [];
  if (data.isCommon) suggestions.push("Avoid passwords found in common leak lists, even with small substitutions.");
  if (password.length < 14) suggestions.push("Use at least 14 characters; longer passphrases resist brute-force attacks better.");
  if (data.pool < 70) suggestions.push("Mix uppercase, lowercase, numbers, and symbols so each guess has a larger search space.");
  if (data.patternIssues.length) suggestions.push(`Remove predictable clues such as ${data.patternIssues.slice(0, 2).join(" and ")}.`);
  if (!/\s/.test(password) && password.length < 18) suggestions.push("Consider a memorable multi-word passphrase with separators.");
  if (data.score >= 80) suggestions.push("This is strong; keep it unique and store it in a password manager.");

  return suggestions.slice(0, 5);
}

function analyze(password) {
  const normalized = normalizePassword(password);
  const isCommon = commonPasswords.has(normalized);
  const pool = getCharacterPool(password);
  const patternIssues = detectPatterns(password);
  const entropy = estimateEntropy(password, pool, patternIssues, isCommon);
  const guesses = 2 ** entropy;
  const guessesPerSecond = 10_000_000_000;
  const seconds = guesses / guessesPerSecond / 2;
  const varietyCount = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((regex) => regex.test(password)).length;
  const score = Math.min(100, Math.round((entropy / 95) * 100));

  return { entropy, isCommon, patternIssues, pool, seconds, score, varietyCount };
}

function paintSimulation(score, isCommon, patternIssues) {
  const activeCells = Math.round((score / 100) * gridCells.length);
  const color = isCommon || patternIssues.length > 2 ? "var(--red)" : score > 70 ? "var(--green)" : score > 45 ? "var(--yellow)" : "var(--orange)";

  gridCells.forEach((cell, index) => {
    cell.classList.toggle("active", index < activeCells);
    cell.style.color = color;
  });
}

function render() {
  const password = input.value;
  const data = analyze(password);
  const [label, color] = getStrength(data.score);

  meterFill.style.width = `${data.score}%`;
  meterFill.style.background = color;
  strengthLabel.textContent = password ? label : "Waiting for input";
  entropyValue.textContent = `${Math.round(data.entropy)} bits`;
  lengthValue.textContent = `${password.length} character${password.length === 1 ? "" : "s"}`;
  crackTime.textContent = password ? formatCrackTime(data.seconds) : "Not available";
  attackModel.textContent = password
    ? "Estimate assumes a high-speed offline attack at 10 billion guesses per second."
    : "Offline fast-hash estimate appears here after analysis.";

  commonValue.textContent = !password ? "Unchecked" : data.isCommon ? "Found / risky" : "No direct match";
  patternValue.textContent = !password ? "Unchecked" : data.patternIssues.length ? data.patternIssues.join(", ") : "No obvious pattern";
  charsetValue.textContent = !password ? "Unchecked" : `${data.varietyCount} of 4 groups`;

  setDot(statusDots.common, !password ? "" : data.isCommon ? "bad" : "good");
  setDot(statusDots.pattern, !password ? "" : data.patternIssues.length > 1 ? "bad" : data.patternIssues.length ? "warn" : "good");
  setDot(statusDots.charset, !password ? "" : data.varietyCount >= 3 ? "good" : data.varietyCount === 2 ? "warn" : "bad");
  setDot(statusDots.length, !password ? "" : password.length >= 14 ? "good" : password.length >= 10 ? "warn" : "bad");

  const simulationRisk = !password ? "Idle" : data.isCommon ? "Critical" : data.score >= 70 ? "Low" : data.score >= 45 ? "Medium" : "High";
  riskValue.textContent = simulationRisk;
  simulationText.textContent = !password
    ? "Enter a password to see how it behaves against common cracking strategies."
    : data.isCommon
      ? "A leak-list attacker would try this early, so cracking is likely before brute force matters."
      : data.patternIssues.length
        ? "The simulator found shortcut patterns attackers commonly test before full brute force."
        : "No direct shortcut was found; cracking effort depends mostly on entropy and attack speed.";

  suggestionList.innerHTML = "";
  buildSuggestions(password, data).forEach((suggestion) => {
    const item = document.createElement("li");
    item.textContent = suggestion;
    suggestionList.append(item);
  });

  paintSimulation(password ? data.score : 0, data.isCommon, data.patternIssues);
}

toggleVisibility.addEventListener("click", () => {
  const isHidden = input.type === "password";
  input.type = isHidden ? "text" : "password";
  toggleVisibility.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
  toggleVisibility.setAttribute("title", isHidden ? "Hide password" : "Show password");
  toggleVisibilityText.textContent = isHidden ? "Hide" : "View";
});

input.addEventListener("input", render);
render();
