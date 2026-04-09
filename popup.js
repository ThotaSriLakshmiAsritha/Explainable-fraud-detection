const statusText = document.getElementById("statusText");
const scoreValue = document.getElementById("scoreValue");
const explanationValue = document.getElementById("explanationValue");

function setStatus(message, isError = false) {
  statusText.textContent = message;
  statusText.classList.toggle("error", isError);
}

function renderResult(data) {
  scoreValue.textContent = data.risk_score || "--";

  explanationValue.textContent =
    `Risk Level: ${data.risk_level || "--"}\nReason: ${data.reason || "No reason provided."}`;
}

async function getActiveTabUrl() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const [tab] = tabs;

  if (!tab?.url) {
    throw new Error("Unable to read the active tab URL.");
  }

  return tab.url;
}

async function requestAnalysis() {
  setStatus("Analyzing URL...");

  try {
    const url = await getActiveTabUrl();

    const response = await fetch("http://127.0.0.1:5000/analyze-url", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ url })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(errorText || "Unable to analyze the URL.");
    }

    const data = await response.json();

    renderResult(data);
    setStatus("Analysis complete.");
  } catch (error) {
    renderResult({
      risk_score: "--",
      risk_level: "ERROR",
      reason: error.message
    });
    setStatus(error.message, true);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  requestAnalysis();
});
