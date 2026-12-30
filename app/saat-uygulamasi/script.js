const clockElement = document.getElementById("clock");
const dateElement = document.getElementById("date");

function updateClock() {
  const now = new Date();
  clockElement.textContent = now.toLocaleTimeString("tr-TR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  });
  dateElement.textContent = now.toLocaleDateString("tr-TR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

updateClock();
window.setInterval(updateClock, 1000);

document.querySelectorAll(".tab-button").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".tab-button").forEach((item) => item.classList.remove("active"));
    document.querySelectorAll(".panel").forEach((panel) => panel.classList.remove("active"));
    button.classList.add("active");
    document.getElementById(button.dataset.tab).classList.add("active");
  });
});

let audioContext = null;
let ringInterval = null;
const stopSoundButton = document.getElementById("stopSound");

function prepareAudio() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  if (!audioContext) audioContext = new AudioContextClass();
  if (audioContext.state === "suspended") audioContext.resume();
}

function playTone(frequency, duration = 0.24) {
  if (!audioContext) return;

  const oscillator = audioContext.createOscillator();
  const volume = audioContext.createGain();
  const start = audioContext.currentTime;

  oscillator.type = "sine";
  oscillator.frequency.value = frequency;
  volume.gain.setValueAtTime(0.001, start);
  volume.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
  volume.gain.exponentialRampToValueAtTime(0.001, start + duration);

  oscillator.connect(volume);
  volume.connect(audioContext.destination);
  oscillator.start(start);
  oscillator.stop(start + duration);
}

function startRinging() {
  prepareAudio();
  stopSoundButton.hidden = false;
  if (ringInterval) return;

  playTone(880);
  ringInterval = window.setInterval(() => {
    playTone(880);
    window.setTimeout(() => playTone(660), 280);
  }, 720);
}

function stopRinging() {
  if (ringInterval) window.clearInterval(ringInterval);
  ringInterval = null;
  stopSoundButton.hidden = true;
}

stopSoundButton.addEventListener("click", stopRinging);

const alarmForm = document.getElementById("alarmForm");
const alarmTimeInput = document.getElementById("alarmTime");
const alarmLabelInput = document.getElementById("alarmLabel");
const alarmList = document.getElementById("alarmList");
const alarmStatus = document.getElementById("alarmStatus");
const alarms = [];
const firedAlarms = new Set();
let nextAlarmId = 1;

function renderAlarms() {
  alarmList.replaceChildren();

  if (alarms.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty-state";
    empty.textContent = "Henüz alarm eklenmedi.";
    alarmList.append(empty);
    return;
  }

  alarms.forEach((alarm) => {
    const item = document.createElement("li");
    item.className = "alarm-item";

    const details = document.createElement("div");
    const time = document.createElement("strong");
    time.className = "alarm-time";
    time.textContent = alarm.time;

    const name = document.createElement("span");
    name.className = "alarm-name";
    name.textContent = alarm.label;

    details.append(time, name);

    const actions = document.createElement("div");
    actions.className = "alarm-actions";

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = alarm.active ? "button enabled" : "button";
    toggle.textContent = alarm.active ? "AÇIK" : "KAPALI";
    toggle.setAttribute("aria-label", `${alarm.label} alarmını ${alarm.active ? "kapat" : "aç"}`);
    toggle.addEventListener("click", () => {
      alarm.active = !alarm.active;
      renderAlarms();
    });

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "button";
    remove.textContent = "Sil";
    remove.addEventListener("click", () => {
      const index = alarms.findIndex((entry) => entry.id === alarm.id);
      if (index !== -1) alarms.splice(index, 1);
      renderAlarms();
    });

    actions.append(toggle, remove);
    item.append(details, actions);
    alarmList.append(item);
  });
}

alarmForm.addEventListener("submit", (event) => {
  event.preventDefault();
  prepareAudio();

  alarms.push({
    id: nextAlarmId++,
    time: alarmTimeInput.value,
    label: alarmLabelInput.value.trim() || "Alarm",
    active: true
  });

  alarmStatus.textContent = "Alarm eklendi. Sayfa açık kalmalı.";
  alarmLabelInput.value = "";
  renderAlarms();
});

renderAlarms();

function checkAlarms() {
  const now = new Date();
  const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const dayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;

  alarms.forEach((alarm) => {
    const firedKey = `${dayKey}-${alarm.id}`;
    if (alarm.active && alarm.time === time && !firedAlarms.has(firedKey)) {
      firedAlarms.add(firedKey);
      alarmStatus.textContent = `${alarm.label} alarmı çalıyor.`;
      startRinging();
    }
  });
}

window.setInterval(checkAlarms, 1000);

const stopwatchDisplay = document.getElementById("stopwatchDisplay");
const stopwatchStartButton = document.getElementById("stopwatchStart");
const stopwatchLapButton = document.getElementById("stopwatchLap");
const stopwatchResetButton = document.getElementById("stopwatchReset");
const lapList = document.getElementById("lapList");

let stopwatchElapsed = 0;
let stopwatchStartedAt = 0;
let stopwatchInterval = null;
let lapCount = 0;

function formatStopwatch(milliseconds) {
  const totalHundredths = Math.floor(milliseconds / 10);
  const hundredths = totalHundredths % 100;
  const totalSeconds = Math.floor(totalHundredths / 100);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60) % 60;
  const hours = Math.floor(totalSeconds / 3600);

  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(hundredths).padStart(2, "0")}`;
}

function updateStopwatch() {
  stopwatchDisplay.textContent = formatStopwatch(stopwatchElapsed + performance.now() - stopwatchStartedAt);
}

stopwatchStartButton.addEventListener("click", () => {
  if (stopwatchInterval) {
    stopwatchElapsed += performance.now() - stopwatchStartedAt;
    window.clearInterval(stopwatchInterval);
    stopwatchInterval = null;
    stopwatchStartButton.textContent = "Devam et";
    stopwatchLapButton.disabled = true;
    updateStopwatch();
    return;
  }

  prepareAudio();
  stopwatchStartedAt = performance.now();
  stopwatchInterval = window.setInterval(updateStopwatch, 30);
  stopwatchStartButton.textContent = "Duraklat";
  stopwatchLapButton.disabled = false;
});

stopwatchLapButton.addEventListener("click", () => {
  if (!stopwatchInterval) return;
  const item = document.createElement("li");
  const label = document.createElement("span");
  label.textContent = `Tur ${++lapCount}`;
  const time = document.createElement("b");
  time.textContent = formatStopwatch(stopwatchElapsed + performance.now() - stopwatchStartedAt);
  item.append(label, time);
  lapList.prepend(item);
});

stopwatchResetButton.addEventListener("click", () => {
  if (stopwatchInterval) window.clearInterval(stopwatchInterval);
  stopwatchInterval = null;
  stopwatchElapsed = 0;
  lapCount = 0;
  lapList.replaceChildren();
  stopwatchDisplay.textContent = "00:00:00.00";
  stopwatchStartButton.textContent = "Başlat";
  stopwatchLapButton.disabled = true;
});

const timerMinutes = document.getElementById("timerMinutes");
const timerSeconds = document.getElementById("timerSeconds");
const timerDisplay = document.getElementById("timerDisplay");
const timerStartButton = document.getElementById("timerStart");
const timerResetButton = document.getElementById("timerReset");
const timerStatus = document.getElementById("timerStatus");

let timerRemaining = 5 * 60 * 1000;
let timerDeadline = 0;
let timerInterval = null;

function formatTimer(milliseconds) {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function updateTimer() {
  timerRemaining = Math.max(0, timerDeadline - performance.now());
  timerDisplay.textContent = formatTimer(timerRemaining);

  if (timerRemaining === 0) {
    window.clearInterval(timerInterval);
    timerInterval = null;
    timerStartButton.textContent = "Başlat";
    timerStatus.textContent = "Süre doldu!";
    startRinging();
  }
}

function readTimerInputs() {
  const minutes = Math.min(99, Math.max(0, Number(timerMinutes.value) || 0));
  const seconds = Math.min(59, Math.max(0, Number(timerSeconds.value) || 0));
  timerMinutes.value = String(minutes);
  timerSeconds.value = String(seconds);
  return (minutes * 60 + seconds) * 1000;
}

timerStartButton.addEventListener("click", () => {
  prepareAudio();

  if (timerInterval) {
    timerRemaining = Math.max(0, timerDeadline - performance.now());
    window.clearInterval(timerInterval);
    timerInterval = null;
    timerStartButton.textContent = "Devam et";
    timerStatus.textContent = "Duraklatıldı";
    return;
  }

  if (timerRemaining <= 0) timerRemaining = readTimerInputs();
  if (timerRemaining <= 0) {
    timerStatus.textContent = "Önce süre gir.";
    return;
  }

  timerDeadline = performance.now() + timerRemaining;
  timerInterval = window.setInterval(updateTimer, 100);
  timerStartButton.textContent = "Duraklat";
  timerStatus.textContent = "";
});

timerResetButton.addEventListener("click", () => {
  if (timerInterval) window.clearInterval(timerInterval);
  timerInterval = null;
  stopRinging();
  timerRemaining = readTimerInputs();
  timerDisplay.textContent = formatTimer(timerRemaining);
  timerStartButton.textContent = "Başlat";
  timerStatus.textContent = "";
});

[timerMinutes, timerSeconds].forEach((input) => {
  input.addEventListener("input", () => {
    if (!timerInterval) {
      timerRemaining = readTimerInputs();
      timerDisplay.textContent = formatTimer(timerRemaining);
    }
  });
});

timerDisplay.textContent = formatTimer(timerRemaining);