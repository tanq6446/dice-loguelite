const state = {
  round: 1,
  coins: 0,
  quota: 100,
  maxRolls: 3,
  rollsLeft: 3,
  baseMult: 1,
  hifumiReverse: false,
  pinzoroBonus: 0,
  menashiBonus: 0,
  // 各目(1〜6)の出やすさ重み（初期はすべて1）
  faceWeights: [0, 1, 1, 1, 1, 1, 1],
  relics: [],
  rerollCost: 15,
  startPicksLeft: 3,
};

// ショップ・初期選択に並ぶ能力一覧（1〜6すべての細工サイコロを含む）
const SHOP_POOL = [
  {
    id: "mult_up",
    name: "金のどんぶり",
    desc: "全役の獲得倍率 +0.5倍",
    cost: 45,
    apply: () => {
      state.baseMult += 0.5;
      addRelic("金のどんぶり");
    },
  },
  {
    id: "extra_roll",
    name: "もう一投",
    desc: "1ラウンドの投擲回数 +1",
    cost: 60,
    apply: () => {
      state.maxRolls += 1;
      addRelic("もう一投");
    },
  },
  {
    id: "hifumi_reverse",
    name: "ヒフミ返し",
    desc: "ヒフミ(1-2-3)が +150コインの役に変わる",
    cost: 50,
    once: true,
    apply: () => {
      state.hifumiReverse = true;
      addRelic("ヒフミ返し");
    },
  },
  {
    id: "pinzoro_boost",
    name: "ピンゾロの極意",
    desc: "ピンゾロ(1-1-1)の基礎点 +300",
    cost: 55,
    apply: () => {
      state.pinzoroBonus += 300;
      addRelic("ピンゾロの極意");
    },
  },
  {
    id: "menashi_bonus",
    name: "残念賞",
    desc: "役なし(目なし)でも +30コイン",
    cost: 35,
    apply: () => {
      state.menashiBonus += 30;
      addRelic("残念賞");
    },
  },
  // 1〜6すべての目の確率アップ能力
  ...[1, 2, 3, 4, 5, 6].map((face) => ({
    id: `weighted_${face}`,
    name: `細工サイコロ(${face})`,
    desc: `「${face}」の目が出やすくなる（重ねがけ可）`,
    cost: face === 1 ? 80 : 65,
    apply: () => {
      state.faceWeights[face] += 1.2;
      addRelic(`細工サイコロ(${face})`);
    },
  })),
];

// サイコロの目の配置マップ（3x3グリッド）
const PIP_MAP = {
  1: [5],
  2: [1, 9],
  3: [1, 5, 9],
  4: [1, 3, 7, 9],
  5: [1, 3, 5, 7, 9],
  6: [1, 3, 4, 6, 7, 9],
};

// DOM要素
let roundEl, coinsEl, coinsHudItemEl, quotaEl, rollsEl;
let handNameEl, handDetailEl, earnedBannerEl, earnedAmountEl;
let activeRelicsEl, bowlEl, faceOddsListEl, oddsListEl;
let startSelectScreen, startItemsEl, selectRemainingEl;
let playScreen, shopScreen, gameoverScreen;
let rollBtn, nextRoundBtn, shopItemsEl, paidQuotaEl, shopCoinsEl;
let rerollBtn, startNextBtn, gameoverMsgEl, restartBtn;
let diceEls = [];

function init() {
  roundEl = document.getElementById("round-display");
  coinsEl = document.getElementById("coins-display");
  coinsHudItemEl = document.getElementById("coins-hud-item");
  quotaEl = document.getElementById("quota-display");
  rollsEl = document.getElementById("rolls-display");
  handNameEl = document.getElementById("hand-name");
  handDetailEl = document.getElementById("hand-detail");
  earnedBannerEl = document.getElementById("earned-banner");
  earnedAmountEl = document.getElementById("earned-amount");
  activeRelicsEl = document.getElementById("active-relics");
  bowlEl = document.querySelector(".bowl");
  faceOddsListEl = document.getElementById("face-odds-list");
  oddsListEl = document.getElementById("odds-list");

  startSelectScreen = document.getElementById("start-select-screen");
  startItemsEl = document.getElementById("start-items");
  selectRemainingEl = document.getElementById("select-remaining");

  playScreen = document.getElementById("play-screen");
  shopScreen = document.getElementById("shop-screen");
  gameoverScreen = document.getElementById("gameover-screen");

  rollBtn = document.getElementById("roll-btn");
  nextRoundBtn = document.getElementById("next-round-btn");
  shopItemsEl = document.getElementById("shop-items");
  paidQuotaEl = document.getElementById("paid-quota");
  shopCoinsEl = document.getElementById("shop-coins");
  rerollBtn = document.getElementById("reroll-btn");
  startNextBtn = document.getElementById("start-next-btn");
  gameoverMsgEl = document.getElementById("gameover-msg");
  restartBtn = document.getElementById("restart-btn");

  diceEls = [
    document.getElementById("die-0"),
    document.getElementById("die-1"),
    document.getElementById("die-2"),
  ];

  rollBtn.addEventListener("click", handleRoll);
  nextRoundBtn.addEventListener("click", openShopOrGameOver);
  rerollBtn.addEventListener("click", () => {
    if (state.coins < state.rerollCost) return;
    state.coins -= state.rerollCost;
    shopCoinsEl.textContent = state.coins;
    renderShopItems();
    updateHUD();
  });
  startNextBtn.addEventListener("click", startNextRound);
  restartBtn.addEventListener("click", restartGame);

  renderDie(diceEls[0], 1);
  renderDie(diceEls[1], 2);
  renderDie(diceEls[2], 3);
  renderRelics();
  renderAllOdds();
  updateHUD();
  renderStartSelect();
}

// 初期能力カードを選んだ時の豪華なエフェクト
function triggerPickEffect(card) {
  card.classList.remove("picked-fx");
  void card.offsetWidth;
  card.classList.add("picked-fx");

  // 光の波紋リング
  const ring = document.createElement("div");
  ring.className = "burst-ring";
  card.appendChild(ring);
  setTimeout(() => ring.remove(), 650);

  // キラキラのパーティクルを四方に弾けさせる
  const count = 14;
  for (let i = 0; i < count; i++) {
    const spark = document.createElement("div");
    spark.className = "spark-particle";
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
    const dist = 55 + Math.random() * 65;
    spark.style.setProperty("--tx", `${Math.cos(angle) * dist}px`);
    spark.style.setProperty("--ty", `${Math.sin(angle) * dist}px`);
    card.appendChild(spark);
    setTimeout(() => spark.remove(), 680);
  }
}

// 初期能力の選択画面を描画する
function renderStartSelect() {
  state.startPicksLeft = 3;
  selectRemainingEl.textContent = state.startPicksLeft;

  startSelectScreen.classList.remove("hidden");
  playScreen.classList.add("hidden");
  shopScreen.classList.add("hidden");
  gameoverScreen.classList.add("hidden");

  startItemsEl.innerHTML = "";
  SHOP_POOL.forEach((item) => {
    const card = document.createElement("div");
    card.className = "shop-card";
    card.innerHTML = `
      <div>
        <h3>${item.name}</h3>
        <p>${item.desc}</p>
      </div>
      <button class="btn primary price-btn" type="button">選ぶ</button>
    `;

    const pickBtn = card.querySelector("button");
    pickBtn.addEventListener("click", () => {
      if (state.startPicksLeft <= 0) return;

      item.apply();
      state.startPicksLeft -= 1;
      selectRemainingEl.textContent = state.startPicksLeft;

      // 選んだエフェクトを発火
      triggerPickEffect(card);

      if (item.once) {
        pickBtn.disabled = true;
        pickBtn.textContent = "選択済み";
      }

      if (state.startPicksLeft === 0) {
        // 全ボタンをロックし、エフェクトの余韻のあとプレイ画面へ
        startItemsEl.querySelectorAll("button").forEach((b) => (b.disabled = true));
        setTimeout(() => {
          state.rollsLeft = state.maxRolls;
          startSelectScreen.classList.add("hidden");
          playScreen.classList.remove("hidden");
          nextRoundBtn.classList.add("hidden");
          rollBtn.disabled = false;

          handNameEl.textContent = "ゲームスタート！";
          handNameEl.style.color = "#e5a93c";
          updateEarnedBanner(0, false);
          handDetailEl.textContent = `初期能力：${state.relics.join(" / ")}`;
          updateHUD();
        }, 450);
      }
    });

    startItemsEl.appendChild(card);
  });
}

function addRelic(name) {
  state.relics.push(name);
  renderRelics();
  renderAllOdds();
}

function renderRelics() {
  if (state.relics.length === 0) {
    activeRelicsEl.textContent = "なし";
    return;
  }
  activeRelicsEl.innerHTML = state.relics
    .map((r) => `<span class="tag">${r}</span>`)
    .join("");
}

function renderDie(el, value) {
  const positions = PIP_MAP[value] || [5];
  el.innerHTML = positions
    .map((pos) => `<span class="pip pos-${pos}${value === 1 ? " red" : ""}"></span>`)
    .join("");
}

function updateHUD() {
  roundEl.textContent = state.round;
  coinsEl.textContent = state.coins;
  quotaEl.textContent = state.quota;
  rollsEl.textContent = state.rollsLeft;
}

// 獲得コインバナーの更新（ひと目で分かるように大きく強調）
function updateEarnedBanner(earned, animate = true) {
  earnedBannerEl.classList.remove("gain", "loss", "pop");
  if (earned > 0) {
    earnedAmountEl.textContent = `+${earned} コイン`;
    earnedBannerEl.classList.add("gain");
  } else if (earned < 0) {
    earnedAmountEl.textContent = `${earned} コイン`;
    earnedBannerEl.classList.add("loss");
  } else {
    earnedAmountEl.textContent = `±0 コイン`;
  }
  if (animate) {
    void earnedBannerEl.offsetWidth;
    earnedBannerEl.classList.add("pop");
  }
}

// 各目の重みから正確な確率（合計1.0）を計算
function getFaceProbabilities() {
  let total = 0;
  for (let f = 1; f <= 6; f++) total += state.faceWeights[f];
  const probs = [0];
  for (let f = 1; f <= 6; f++) probs.push(state.faceWeights[f] / total);
  return probs;
}

// 重み付きサイコロを1個振る
function rollSingleDie() {
  const probs = getFaceProbabilities();
  const r = Math.random();
  let acc = 0;
  for (let f = 1; f <= 6; f++) {
    acc += probs[f];
    if (r <= acc) return f;
  }
  return 6;
}

// 右側パネル：各目の確率 ＋ 役の確率をリアルタイム描画
function renderAllOdds() {
  const probs = getFaceProbabilities();

  let faceHtml = "";
  for (let face = 1; face <= 6; face++) {
    const pct = probs[face] * 100;
    const barWidth = Math.min(100, (pct / 45) * 100);
    faceHtml += `
      <div class="face-odds-row">
        <span class="face-badge${face === 1 ? " pin" : ""}">${face}</span>
        <div class="bar-track">
          <div class="bar-fill" style="width: ${barWidth.toFixed(1)}%"></div>
        </div>
        <span class="face-pct">${pct.toFixed(1)}%</span>
      </div>
    `;
  }
  faceOddsListEl.innerHTML = faceHtml;

  const totals = {
    pinzoro: 0,
    zorome: 0,
    shigoro: 0,
    normal: 0,
    hifumi: 0,
    menashi: 0,
  };

  for (let i = 1; i <= 6; i++) {
    for (let j = 1; j <= 6; j++) {
      for (let k = 1; k <= 6; k++) {
        const p = probs[i] * probs[j] * probs[k];
        const [a, b, c] = [i, j, k].sort((x, y) => x - y);

        if (a === 1 && b === 1 && c === 1) totals.pinzoro += p;
        else if (a === b && b === c) totals.zorome += p;
        else if (a === 4 && b === 5 && c === 6) totals.shigoro += p;
        else if (a === 1 && b === 2 && c === 3) totals.hifumi += p;
        else if (a === b || b === c) totals.normal += p;
        else totals.menashi += p;
      }
    }
  }

  const fmt = (v) => `${(v * 100).toFixed(2)}%`;
  const items = [
    ["ピンゾロ", fmt(totals.pinzoro)],
    ["ゾロ目(2-6)", fmt(totals.zorome)],
    ["シゴロ", fmt(totals.shigoro)],
    ["通常の目", fmt(totals.normal)],
    [state.hifumiReverse ? "ヒフミ返し" : "ヒフミ", fmt(totals.hifumi)],
    ["目なし", fmt(totals.menashi)],
  ];

  oddsListEl.innerHTML = items
    .map(([label, pct]) => `<div class="odds-item"><span>${label}</span><strong>${pct}</strong></div>`)
    .join("");
}

// 豪華なコイン取得エフェクト
function triggerCoinEffect(earned, color) {
  const scoreText = `${earned >= 0 ? "+" : ""}${earned} コイン`;
  const el = document.createElement("div");
  el.className = "floating-score";
  el.textContent = scoreText;
  el.style.color = color;
  bowlEl.appendChild(el);
  setTimeout(() => el.remove(), 1150);

  if (earned <= 0) return;

  if (coinsHudItemEl) {
    coinsHudItemEl.classList.remove("coin-pop");
    void coinsHudItemEl.offsetWidth;
    coinsHudItemEl.classList.add("coin-pop");
  }

  const ring = document.createElement("div");
  ring.className = "burst-ring";
  bowlEl.appendChild(ring);
  setTimeout(() => ring.remove(), 700);

  const count = earned >= 200 ? 22 : earned >= 100 ? 14 : 8;
  for (let i = 0; i < count; i++) {
    const coin = document.createElement("div");
    coin.className = "coin-particle";
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
    const dist = 70 + Math.random() * (earned >= 150 ? 130 : 85);
    coin.style.setProperty("--tx", `${Math.cos(angle) * dist}px`);
    coin.style.setProperty("--ty", `${Math.sin(angle) * dist - 20}px`);
    coin.style.animationDelay = `${Math.random() * 0.08}s`;
    bowlEl.appendChild(coin);
    setTimeout(() => coin.remove(), 950);
  }
}

function evaluateHand(dice) {
  const sorted = [...dice].sort((a, b) => a - b);
  const [a, b, c] = sorted;

  if (a === 1 && b === 1 && c === 1) {
    const base = 300 + state.pinzoroBonus;
    return { name: "ピンゾロ！", base, color: "#ff5c5c" };
  }
  if (a === b && b === c) {
    return { name: `${a}のゾロ目！`, base: 150 + a * 20, color: "#ffd56b" };
  }
  if (a === 4 && b === 5 && c === 6) {
    return { name: "シゴロ！", base: 120, color: "#52c47c" };
  }
  if (a === 1 && b === 2 && c === 3) {
    if (state.hifumiReverse) {
      return { name: "ヒフミ返し！", base: 150, color: "#64b5f6" };
    }
    return { name: "ヒフミ…", base: -20, color: "#e05252" };
  }
  if (a === b || b === c) {
    const eye = a === b ? c : a;
    return { name: `${eye}の目`, base: eye * 15, color: "#f5efe6" };
  }
  return {
    name: state.menashiBonus > 0 ? "目なし（残念賞）" : "目なし",
    base: state.menashiBonus,
    color: "#b8aa98",
  };
}

function handleRoll() {
  if (state.rollsLeft <= 0) return;

  rollBtn.disabled = true;
  diceEls.forEach((el) => el.classList.add("rolling"));

  const spinTimer = setInterval(() => {
    diceEls.forEach((el) => {
      renderDie(el, Math.floor(Math.random() * 6) + 1);
    });
  }, 60);

  setTimeout(() => {
    clearInterval(spinTimer);

    const dice = [rollSingleDie(), rollSingleDie(), rollSingleDie()];
    diceEls.forEach((el, i) => {
      renderDie(el, dice[i]);
      el.classList.remove("rolling");
    });

    const result = evaluateHand(dice);
    const earned = Math.round(result.base * state.baseMult);
    state.coins = Math.max(0, state.coins + earned);
    state.rollsLeft -= 1;

    handNameEl.textContent = result.name;
    handNameEl.style.color = result.color;
    updateEarnedBanner(earned, true);
    handDetailEl.textContent = `内訳：基礎 ${result.base} × 倍率 ${state.baseMult.toFixed(1)}`;

    triggerCoinEffect(earned, result.color);

    if (earned >= 100) {
      bowlEl.classList.remove("glow-good");
      playScreen.classList.remove("shake");
      void bowlEl.offsetWidth;
      bowlEl.classList.add("glow-good");
      playScreen.classList.add("shake");
    }

    updateHUD();

    if (state.rollsLeft === 0) {
      nextRoundBtn.classList.remove("hidden");
    } else {
      rollBtn.disabled = false;
    }
  }, 420);
}

function openShopOrGameOver() {
  if (state.coins < state.quota) {
    playScreen.classList.add("hidden");
    gameoverScreen.classList.remove("hidden");
    gameoverMsgEl.textContent = `ラウンド ${state.round} のノルマ（${state.quota}）に届きませんでした（所持 ${state.coins}）。`;
    return;
  }

  state.coins -= state.quota;
  paidQuotaEl.textContent = state.quota;
  shopCoinsEl.textContent = state.coins;
  rerollBtn.textContent = `品揃えを入れ替え (${state.rerollCost})`;

  playScreen.classList.add("hidden");
  shopScreen.classList.remove("hidden");
  renderShopItems();
  updateHUD();
}

function renderShopItems() {
  const candidates = SHOP_POOL.filter(
    (item) => !(item.once && state.relics.includes(item.name))
  );
  const shuffled = [...candidates].sort(() => Math.random() - 0.5).slice(0, 3);

  shopItemsEl.innerHTML = "";
  shuffled.forEach((item) => {
    const card = document.createElement("div");
    card.className = "shop-card";
    card.innerHTML = `
      <div>
        <h3>${item.name}</h3>
        <p>${item.desc}</p>
      </div>
      <button class="btn primary price-btn" type="button">${item.cost} コインで購入</button>
    `;

    const buyBtn = card.querySelector("button");
    buyBtn.disabled = state.coins < item.cost;

    buyBtn.addEventListener("click", () => {
      if (state.coins < item.cost) return;
      state.coins -= item.cost;
      item.apply();
      triggerPickEffect(card);
      buyBtn.disabled = true;
      buyBtn.textContent = "購入済み";
      shopCoinsEl.textContent = state.coins;
      updateHUD();
      refreshBuyButtons();
    });

    card.dataset.cost = item.cost;
    shopItemsEl.appendChild(card);
  });
}

function refreshBuyButtons() {
  const cards = shopItemsEl.querySelectorAll(".shop-card");
  cards.forEach((card) => {
    const btn = card.querySelector("button");
    if (btn.textContent === "購入済み") return;
    btn.disabled = state.coins < Number(card.dataset.cost);
  });
}

function startNextRound() {
  state.round += 1;
  state.quota = Math.round(state.quota * 1.6 + 30);
  state.rollsLeft = state.maxRolls;

  shopScreen.classList.add("hidden");
  playScreen.classList.remove("hidden");
  nextRoundBtn.classList.add("hidden");
  rollBtn.disabled = false;

  handNameEl.textContent = `ラウンド ${state.round} 開始！`;
  handNameEl.style.color = "#f5efe6";
  updateEarnedBanner(0, false);
  handDetailEl.textContent = `次のノルマは ${state.quota} コイン`;
  updateHUD();
}

function restartGame() {
  state.round = 1;
  state.coins = 0;
  state.quota = 100;
  state.maxRolls = 3;
  state.rollsLeft = 3;
  state.baseMult = 1;
  state.hifumiReverse = false;
  state.pinzoroBonus = 0;
  state.menashiBonus = 0;
  state.faceWeights = [0, 1, 1, 1, 1, 1, 1];
  state.relics = [];

  renderRelics();
  renderAllOdds();
  updateHUD();
  renderStartSelect();
}

document.addEventListener("DOMContentLoaded", init);
