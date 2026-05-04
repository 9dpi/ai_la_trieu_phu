// ============================================
// AI LÀ TRIỆU PHÚ — Game Engine
// ============================================

// ─── CONSTANTS ───
const PRIZE_LADDER = [
  { amount: 200000, display: '200.000đ' },
  { amount: 400000, display: '400.000đ' },
  { amount: 600000, display: '600.000đ' },
  { amount: 1000000, display: '1.000.000đ' },
  { amount: 2000000, display: '2.000.000đ' },
  { amount: 3000000, display: '3.000.000đ' },
  { amount: 6000000, display: '6.000.000đ' },
  { amount: 10000000, display: '10.000.000đ' },
  { amount: 14000000, display: '14.000.000đ' },
  { amount: 22000000, display: '22.000.000đ' },
  { amount: 30000000, display: '30.000.000đ' },
  { amount: 40000000, display: '40.000.000đ' },
  { amount: 60000000, display: '60.000.000đ' },
  { amount: 85000000, display: '85.000.000đ' },
  { amount: 150000000, display: '150.000.000đ' },
];
const SAFE_MILESTONES = [4, 9]; // câu 5 & 10 (0-indexed)
const TIMER_DURATION = [30, 30, 30, 30, 30, 45, 45, 45, 45, 45, 60, 60, 60, 60, 60];
const LETTERS = ['A', 'B', 'C', 'D'];

// ─── SOUND ENGINE (Web Audio API) ───
class SoundEngine {
  constructor() { this.ctx = null; this.enabled = true; this.bgOsc = null; this.bgGain = null; }

  init() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
  }

  _tone(freq, dur, type = 'sine', vol = 0.15) {
    if (!this.enabled || !this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(); o.stop(this.ctx.currentTime + dur);
  }

  playSelect() { this._tone(600, 0.15, 'sine', 0.12); }

  playCorrect() {
    [523, 659, 784].forEach((f, i) => setTimeout(() => this._tone(f, 0.25, 'sine', 0.15), i * 120));
  }

  playWrong() {
    [400, 300, 200].forEach((f, i) => setTimeout(() => this._tone(f, 0.3, 'sawtooth', 0.08), i * 150));
  }

  playTick() { this._tone(1000, 0.05, 'sine', 0.04); }

  playMilestone() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this._tone(f, 0.35, 'sine', 0.12), i * 100));
  }

  playLifeline() { this._tone(800, 0.1); setTimeout(() => this._tone(1000, 0.15), 120); }

  playGameOver() {
    [400, 350, 300, 250].forEach((f, i) => setTimeout(() => this._tone(f, 0.5, 'triangle', 0.1), i * 200));
  }

  playWin() {
    const notes = [523, 659, 784, 1047, 784, 1047, 1319];
    notes.forEach((f, i) => setTimeout(() => this._tone(f, 0.3, 'sine', 0.12), i * 130));
  }

  startBgMusic() {
    if (!this.enabled || !this.ctx || this.bgOsc) return;
    this.bgOsc = this.ctx.createOscillator();
    this.bgGain = this.ctx.createGain();
    this.bgOsc.type = 'sine'; this.bgOsc.frequency.value = 85;
    this.bgGain.gain.value = 0.03;
    this.bgOsc.connect(this.bgGain); this.bgGain.connect(this.ctx.destination);
    this.bgOsc.start();
    // subtle LFO
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.3; lfoGain.gain.value = 8;
    lfo.connect(lfoGain); lfoGain.connect(this.bgOsc.frequency);
    lfo.start();
    this._bgLfo = lfo;
  }

  stopBgMusic() {
    try { this.bgOsc?.stop(); this._bgLfo?.stop(); } catch {}
    this.bgOsc = null; this._bgLfo = null;
  }

  toggle() {
    this.enabled = !this.enabled;
    if (!this.enabled) this.stopBgMusic();
    else this.startBgMusic();
    return this.enabled;
  }
}

const sound = new SoundEngine();

// ─── GAME STATE ───
let state = {
  currentIndex: 0,
  questions: [],
  selectedAnswer: null,
  isLocked: false,
  lifelines: { '5050': false, phone: false, audience: false },
  timerInterval: null,
  timeLeft: 30,
  phoneInterval: null,
};

// ─── DOM REFS ───
const $ = id => document.getElementById(id);
const screens = { start: $('screen-start'), game: $('screen-game'), gameover: $('screen-gameover') };
const answerBtns = [0,1,2,3].map(i => $(`answer-${i}`));
const answerTexts = [0,1,2,3].map(i => $(`answer-text-${i}`));

// ─── HELPERS ───
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function formatMoney(n) {
  return n.toLocaleString('vi-VN') + 'đ';
}

function getSafePrize() {
  for (let i = SAFE_MILESTONES.length - 1; i >= 0; i--) {
    if (state.currentIndex > SAFE_MILESTONES[i]) return PRIZE_LADDER[SAFE_MILESTONES[i]].amount;
  }
  return 0;
}

// ─── SCREEN MANAGEMENT ───
function showScreen(name) {
  Object.values(screens).forEach(s => s.classList.remove('active'));
  screens[name].classList.add('active');
}

// ─── PARTICLES ───
function createParticles() {
  const container = $('particles');
  for (let i = 0; i < 40; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    const size = Math.random() * 4 + 2;
    p.style.cssText = `width:${size}px;height:${size}px;left:${Math.random()*100}%;animation-duration:${Math.random()*6+4}s;animation-delay:${Math.random()*6}s;`;
    container.appendChild(p);
  }
}

// ─── PRIZE LADDER ───
function renderPrizeLadder() {
  const el = $('prize-ladder');
  el.innerHTML = '';
  for (let i = PRIZE_LADDER.length - 1; i >= 0; i--) {
    const item = document.createElement('div');
    item.className = 'prize-item';
    item.id = `prize-${i}`;
    if (SAFE_MILESTONES.includes(i)) item.classList.add('milestone');
    item.innerHTML = `<span class="prize-num">${i + 1}</span><span class="prize-amount">${PRIZE_LADDER[i].display}</span>`;
    el.appendChild(item);
  }
}

function updatePrizeLadder() {
  for (let i = 0; i < PRIZE_LADDER.length; i++) {
    const el = $(`prize-${i}`);
    el.classList.remove('current', 'passed');
    if (i === state.currentIndex) el.classList.add('current');
    else if (i < state.currentIndex) el.classList.add('passed');
  }
}

// ─── PREPARE GAME ───
function prepareQuestions() {
  const easy = shuffle(QUESTIONS_DB.filter(q => q.level === 1)).slice(0, 5);
  const medium = shuffle(QUESTIONS_DB.filter(q => q.level === 2)).slice(0, 5);
  const hard = shuffle(QUESTIONS_DB.filter(q => q.level === 3)).slice(0, 5);
  state.questions = [...easy, ...medium, ...hard];
}

// ─── DISPLAY QUESTION ───
function displayQuestion() {
  const q = state.questions[state.currentIndex];
  $('question-number').textContent = `Câu hỏi ${state.currentIndex + 1} / 15`;
  $('question-text').textContent = q.question;

  // Shuffle options but track correct
  const indices = shuffle([0, 1, 2, 3]);
  q._shuffledCorrect = indices.indexOf(q.correct);

  answerBtns.forEach((btn, i) => {
    btn.className = 'answer-btn';
    btn.style.pointerEvents = 'auto';
    answerTexts[i].textContent = q.options[indices[i]];
  });

  state.selectedAnswer = null;
  state.isLocked = false;
  updatePrizeLadder();
  startTimer();
}

// ─── TIMER ───
function startTimer() {
  clearInterval(state.timerInterval);
  state.timeLeft = TIMER_DURATION[state.currentIndex];
  const total = state.timeLeft;
  const ring = $('timer-ring');
  const text = $('timer-text');
  const circumference = 2 * Math.PI * 45; // r=45

  function updateTimer() {
    text.textContent = state.timeLeft;
    const pct = state.timeLeft / total;
    ring.style.strokeDashoffset = circumference * (1 - pct);

    ring.classList.remove('warning', 'danger');
    text.classList.remove('warning', 'danger');
    if (state.timeLeft <= 5) { ring.classList.add('danger'); text.classList.add('danger'); }
    else if (state.timeLeft <= 10) { ring.classList.add('warning'); text.classList.add('warning'); }

    if (state.timeLeft <= 10 && state.timeLeft > 0) sound.playTick();
  }

  updateTimer();
  state.timerInterval = setInterval(() => {
    state.timeLeft--;
    updateTimer();
    if (state.timeLeft <= 0) {
      clearInterval(state.timerInterval);
      timeUp();
    }
  }, 1000);
}

function stopTimer() { clearInterval(state.timerInterval); }

function timeUp() {
  state.isLocked = true;
  answerBtns.forEach(b => b.classList.add('disabled'));
  const q = state.questions[state.currentIndex];
  answerBtns[q._shuffledCorrect].classList.add('correct');
  sound.playWrong();
  setTimeout(() => endGame(false), 2500);
}

// ─── ANSWER SELECTION ───
function selectAnswer(idx) {
  if (state.isLocked) return;
  state.isLocked = true;
  state.selectedAnswer = idx;
  stopTimer();
  sound.playSelect();

  answerBtns.forEach(b => b.classList.add('disabled'));
  answerBtns[idx].classList.add('selected');

  // Dramatic pause then reveal
  setTimeout(() => revealAnswer(idx), 2000);
}

function revealAnswer(idx) {
  const q = state.questions[state.currentIndex];
  const correctIdx = q._shuffledCorrect;

  answerBtns[correctIdx].classList.add('correct');

  if (idx === correctIdx) {
    sound.playCorrect();
    if (SAFE_MILESTONES.includes(state.currentIndex)) {
      setTimeout(() => sound.playMilestone(), 400);
    }
    setTimeout(() => {
      state.currentIndex++;
      if (state.currentIndex >= 15) {
        endGame(true); // WON!
      } else {
        displayQuestion();
      }
    }, 2000);
  } else {
    answerBtns[idx].classList.remove('selected');
    answerBtns[idx].classList.add('wrong');
    sound.playWrong();
    setTimeout(() => endGame(false), 2500);
  }
}

// ─── END GAME ───
function endGame(won) {
  stopTimer();
  sound.stopBgMusic();

  let prize, title, message, icon;
  if (won) {
    prize = PRIZE_LADDER[14].amount;
    title = '🎉 CHÚC MỪNG!';
    message = 'Bạn đã trả lời đúng tất cả 15 câu hỏi!';
    icon = '🏆';
    sound.playWin();
    spawnConfetti();
  } else {
    prize = getSafePrize();
    title = 'KẾT THÚC';
    message = prize > 0
      ? `Bạn dừng lại ở mốc an toàn`
      : 'Rất tiếc, bạn không vượt qua được!';
    icon = prize > 0 ? '💰' : '😢';
    sound.playGameOver();
  }

  $('gameover-icon').textContent = icon;
  $('gameover-title').textContent = title;
  $('gameover-message').textContent = message;
  $('gameover-prize').textContent = formatMoney(prize);

  showScreen('gameover');
}

// ─── STOP (voluntary) ───
function stopGame() {
  stopTimer();
  sound.stopBgMusic();
  const prize = state.currentIndex > 0 ? PRIZE_LADDER[state.currentIndex - 1].amount : 0;

  $('gameover-icon').textContent = '🤝';
  $('gameover-title').textContent = 'DỪNG CUỘC CHƠI';
  $('gameover-message').textContent = 'Bạn đã quyết định dừng lại và mang về';
  $('gameover-prize').textContent = formatMoney(prize);

  showScreen('gameover');
}

// ─── LIFELINES ───
function use5050() {
  if (state.lifelines['5050'] || state.isLocked) return;
  state.lifelines['5050'] = true;
  $('lifeline-5050').classList.add('used');
  sound.playLifeline();

  const q = state.questions[state.currentIndex];
  const correctIdx = q._shuffledCorrect;
  const wrongIndices = [0,1,2,3].filter(i => i !== correctIdx);
  const toHide = shuffle(wrongIndices).slice(0, 2);
  toHide.forEach(i => answerBtns[i].classList.add('hidden-5050'));
}

function usePhone() {
  if (state.lifelines.phone || state.isLocked) return;
  state.lifelines.phone = true;
  $('lifeline-phone').classList.add('used');
  sound.playLifeline();

  const q = state.questions[state.currentIndex];
  const correctLetter = LETTERS[q._shuffledCorrect];
  const isRight = Math.random() < 0.75;
  const suggestion = isRight ? correctLetter : LETTERS[shuffle([0,1,2,3].filter(i => i !== q._shuffledCorrect))[0]];

  const modal = $('modal-phone');
  modal.classList.add('active');

  const dialogues = [
    'Đang kết nối...',
    'A lô? Mình nghe đây!',
    `Hmm, để mình nghĩ xem...`,
    `Mình nghĩ đáp án là ${suggestion}. Mình khá chắc chắn ${isRight ? '!' : 'nhưng không chắc lắm...'}`,
  ];

  let step = 0; let countdown = 30;
  $('phone-dialogue').textContent = dialogues[0];
  $('phone-timer').textContent = countdown;

  clearInterval(state.phoneInterval);
  state.phoneInterval = setInterval(() => {
    countdown--;
    $('phone-timer').textContent = countdown;
    if (countdown === 25 && step < 1) { step = 1; $('phone-dialogue').textContent = dialogues[1]; }
    if (countdown === 20 && step < 2) { step = 2; $('phone-dialogue').textContent = dialogues[2]; }
    if (countdown === 14 && step < 3) { step = 3; $('phone-dialogue').textContent = dialogues[3]; }
    if (countdown <= 0) clearInterval(state.phoneInterval);
  }, 1000);
}

function useAudience() {
  if (state.lifelines.audience || state.isLocked) return;
  state.lifelines.audience = true;
  $('lifeline-audience').classList.add('used');
  sound.playLifeline();

  const q = state.questions[state.currentIndex];
  const correctIdx = q._shuffledCorrect;

  // Generate audience percentages — correct answer gets higher %
  let pcts = [0, 0, 0, 0];
  const correctPct = 40 + Math.floor(Math.random() * 25); // 40-64%
  pcts[correctIdx] = correctPct;
  let remaining = 100 - correctPct;
  const others = [0,1,2,3].filter(i => i !== correctIdx);
  others.forEach((idx, i) => {
    if (i === others.length - 1) { pcts[idx] = remaining; }
    else { const p = Math.floor(Math.random() * (remaining * 0.6)); pcts[idx] = p; remaining -= p; }
  });

  const chart = $('audience-chart');
  chart.innerHTML = '';
  LETTERS.forEach((letter, i) => {
    const row = document.createElement('div');
    row.className = 'audience-bar-row';
    row.innerHTML = `
      <span class="bar-label">${letter}</span>
      <div class="bar-track"><div class="bar-fill" style="width:0%">${pcts[i]}%</div></div>
    `;
    chart.appendChild(row);
  });

  $('modal-audience').classList.add('active');

  // Animate bars
  setTimeout(() => {
    chart.querySelectorAll('.bar-fill').forEach((bar, i) => { bar.style.width = pcts[i] + '%'; });
  }, 100);
}

// ─── CONFETTI ───
function spawnConfetti() {
  const container = $('confetti-container');
  container.innerHTML = '';
  const colors = ['#f5a623', '#ffd700', '#00d4ff', '#00e676', '#ff1744', '#ff9100', '#e040fb'];
  for (let i = 0; i < 80; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    const color = colors[Math.floor(Math.random() * colors.length)];
    const size = Math.random() * 8 + 6;
    piece.style.cssText = `
      left: ${Math.random() * 100}%;
      width: ${size}px; height: ${size * 0.6}px;
      background: ${color};
      border-radius: ${Math.random() > 0.5 ? '50%' : '2px'};
      animation-duration: ${Math.random() * 2 + 2}s;
      animation-delay: ${Math.random() * 1.5}s;
    `;
    container.appendChild(piece);
  }
}

// ─── START GAME ───
function startGame() {
  sound.init();
  sound.startBgMusic();

  state.currentIndex = 0;
  state.lifelines = { '5050': false, phone: false, audience: false };
  state.isLocked = false;
  state.selectedAnswer = null;

  ['lifeline-5050', 'lifeline-phone', 'lifeline-audience'].forEach(id => $(id).classList.remove('used'));

  prepareQuestions();
  renderPrizeLadder();
  showScreen('game');
  displayQuestion();
}

// ─── EVENT LISTENERS ───
$('btn-start').addEventListener('click', startGame);
$('btn-replay').addEventListener('click', startGame);
$('btn-stop').addEventListener('click', stopGame);

answerBtns.forEach((btn, i) => btn.addEventListener('click', () => selectAnswer(i)));

$('lifeline-5050').addEventListener('click', use5050);
$('lifeline-phone').addEventListener('click', usePhone);
$('lifeline-audience').addEventListener('click', useAudience);

$('close-audience').addEventListener('click', () => $('modal-audience').classList.remove('active'));
$('close-phone').addEventListener('click', () => {
  $('modal-phone').classList.remove('active');
  clearInterval(state.phoneInterval);
});

$('btn-sound').addEventListener('click', () => {
  const on = sound.toggle();
  $('btn-sound').textContent = on ? '🔊' : '🔇';
});

// ─── INIT ───
createParticles();
