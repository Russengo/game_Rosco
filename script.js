const letters = "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ".split("");
let bank = {}, sessionQuestions = {}, solved = [], mistakes = [];
let index = 0, correct = 0, wrong = 0, playing = false, interval = null, timer = 120;

// Sonidos
const soundCorrect = new Audio('https://assets.mixkit.co/active_storage/sfx/2000/2000-preview.mp3');
const soundWrong = new Audio('https://assets.mixkit.co/active_storage/sfx/2003/2003-preview.mp3');

const rosco = document.getElementById("rosco");
const input = document.getElementById("answer");
const timeEl = document.getElementById("time");
const gamePanel = document.getElementById("game-panel");
const resultsEl = document.getElementById("results");

window.onload = () => {
    createRosco();
    fetch("data.json").then(res => res.json()).then(json => bank = json);
    showRanking();
};

window.onresize = () => createRosco();

function createRosco() {
    rosco.innerHTML = "";
    const size = rosco.offsetWidth;
    const radius = (size / 2) - 25;
    const centerX = size / 2;
    const centerY = size / 2;

    letters.forEach((l, i) => {
        const angle = (i / letters.length) * 2 * Math.PI - Math.PI / 2;
        const x = centerX + radius * Math.cos(angle);
        const y = centerY + radius * Math.sin(angle);
        const div = document.createElement("div");
        div.className = "letter";
        div.id = "l-" + (l === "Ñ" ? "Enie" : l);
        div.innerText = l;
        div.style.left = `${x}px`; div.style.top = `${y}px`;
        rosco.appendChild(div);
    });
    if(playing) syncRoscoColors();
}

function syncRoscoColors() {
    solved.forEach((s, i) => {
        if(!s) return;
        const l = letters[i];
        const div = document.getElementById("l-" + (l === "Ñ" ? "Enie" : l));
        const isError = mistakes.some(m => m.letter === l);
        div.classList.add(isError ? "wrong" : "correct");
    });
}

document.getElementById("start-btn").onclick = () => {
    if (Object.keys(bank).length === 0) return alert("Cargando base de datos...");
    letters.forEach(l => {
        const options = bank[l] || [{tipo: "empieza", q: "Sin datos", a: "error"}];
        sessionQuestions[l] = options[Math.floor(Math.random() * options.length)];
    });
    index = 0; correct = 0; wrong = 0; timer = 120; mistakes = [];
    solved = new Array(letters.length).fill(false);
    document.getElementById("setup-panel").classList.add("hidden");
    gamePanel.classList.remove("hidden");
    nextQuestion();
    startTimer();
    playing = true;
};

function startTimer() {
    clearInterval(interval);
    interval = setInterval(() => {
        timer--;
        timeEl.innerText = timer + "s";
        if (timer <= 0) finishGame("¡TIEMPO AGOTADO!");
    }, 1000);
}

function nextQuestion() {
    let count = 0;
    while(solved[index] && count < letters.length) {
        index = (index + 1) % letters.length;
        count++;
    }
    if (count === letters.length) return finishGame("¡COMPLETADO!");

    const letter = letters[index];
    const qData = sessionQuestions[letter];
    document.querySelectorAll(".letter").forEach(l => l.classList.remove("active"));
    document.getElementById("l-" + (letter === "Ñ" ? "Enie" : letter)).classList.add("active");
    document.getElementById("letter-indicator").innerText = `${qData.tipo.toUpperCase()} LA ${letter}`;
    document.getElementById("question").innerText = qData.q;
    input.value = ""; input.focus();
}

function processAnswer() {
    if (!playing) return;
    const letter = letters[index];
    const q = sessionQuestions[letter];
    const userAns = input.value.trim();
    if (userAns === "") return;

    const normalize = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const userNorm = normalize(userAns);
    
    let isCorrect = Array.isArray(q.a) ? q.a.some(opt => normalize(opt) === userNorm) : normalize(q.a) === userNorm;
    const div = document.getElementById("l-" + (letter === "Ñ" ? "Enie" : letter));

    if (isCorrect) {
        correct++; div.classList.add("correct"); soundCorrect.play();
    } else {
        wrong++; div.classList.add("wrong"); soundWrong.play();
        gamePanel.classList.add("shake"); setTimeout(() => gamePanel.classList.remove("shake"), 400);
        mistakes.push({ letter, question: q.q, correct: Array.isArray(q.a) ? q.a.join(" / ") : q.a, user: userAns });
    }
    solved[index] = true;
    index = (index + 1) % letters.length;
    nextQuestion();
}

document.getElementById("skip-btn").onclick = () => {
    document.getElementById("l-" + (letters[index] === "Ñ" ? "Enie" : letters[index])).classList.remove("active");
    index = (index + 1) % letters.length;
    nextQuestion();
};

input.addEventListener("keydown", e => { if(e.key === "Enter") processAnswer(); });

// --- RECONOCIMIENTO DE VOZ ---
const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
if (Speech) {
    const recog = new Speech();
    recog.lang = 'es-AR';
    document.getElementById("mic-btn").onclick = () => { recog.start(); document.getElementById("mic-btn").classList.add("listening"); };
    recog.onresult = (e) => {
        const text = e.results[0][0].transcript.toLowerCase();
        if(text.includes("pasapalabra")) document.getElementById("skip-btn").click();
        else { input.value = text; processAnswer(); }
    };
    recog.onspeechend = () => { recog.stop(); document.getElementById("mic-btn").classList.remove("listening"); };
}

function finishGame(reason) {
    playing = false; clearInterval(interval);
    gamePanel.classList.add("hidden"); resultsEl.classList.remove("hidden");
    if (correct === letters.length) confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 } });
    saveRanking(correct, 120 - timer);

    resultsEl.innerHTML = `
        <h2>${reason}</h2>
        <p style="font-size:1.5rem">✅ ${correct} | ❌ ${wrong}</p>
        <div class="mistakes-container">
            ${mistakes.map(m => `<div class="mistake-item"><b>${m.letter}:</b> "${m.user}" <br> Correcta: <span style="color:var(--success)">${m.correct}</span></div>`).join('')}
        </div>
        <button onclick="location.reload()">REINTENTAR</button>
    `;
}

function saveRanking(pts, time) {
    let rank = JSON.parse(localStorage.getItem('rosco_rank')) || [];
    rank.push({ pts, time });
    rank.sort((a, b) => b.pts - a.pts || a.time - b.time);
    localStorage.setItem('rosco_rank', JSON.stringify(rank.slice(0, 5)));
}

function showRanking() {
    let rank = JSON.parse(localStorage.getItem('rosco_rank')) || [];
    if(rank.length === 0) return;
    let html = `<div style="margin-top:20px; font-size:0.8rem"><b>Top Scores:</b><br>`;
    rank.forEach((r, i) => html += `#${i+1} - ${r.pts} pts (${r.time}s)<br>`);
    document.getElementById("ranking-container").innerHTML = html + `</div>`;
}