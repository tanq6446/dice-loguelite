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
  weightedSix: false,
  relics: [],
  rerollCost: 15,
};

// ショップに並ぶアイテム一覧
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
  {
    id: "weighted_six",
    name: "細工サイコロ(6)",
    desc: "「6」が出やすくなる（確率アップ）",
    cost: 70,
    once: true,
    apply: () => {
      state.weightedSix = true;
      addRelic("細工サイコロ(6)");
    },
  },
];

// DOM要素
const roundEl = document.getElementById("round-display");
const coinsEl = document.getElementById("coins-display");
const quotaEl = document.getElementById("quota-display");
const rollsEl = document.getElementById("rolls-display");
const handNameEl = document.getElementById("hand-name");
const handDetailEl = document.getElementById("hand-detail");
const activeRelicsEl = document.getElementById("active-relics");

const playScreen = document.getElementById("play-screen");
const shopScreen = document.getElementById("shop-screen");
const gameoverScreen = document.getElementById("gameover-screen");

const rollBtn = document.getElementById("roll-btn");
const nextRoundBtn = document.getElementById("next-round-btn");
const shopItemsEl = document.getElementById("shop-items");
const paidQuotaEl = document.getElementById("paid-quota");
const shopCoinsEl = document.getElementById("shop-coins");
const rerollBtn = document.getElementById("reroll-btn");
const startNextBtn = document.getElementById("start-next-btn");
const gameoverMsgEl = document.getElementById("gameover-msg");
const restartBtn = document.getElementById("restart-btn");

const diceEls = [
  document.getElementById("die-0"),
  document.getElementById("die-1"),
  document.getElementById("die-2"),
];

function addRelic(name) {
  state.relics.push(name);
  renderRelics();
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

function updateHUD() {
  roundEl.textContent = state.round;
  coinsEl.textContent = state.coins;
  quotaEl.textContent = state.quota;
  rollsEl.textContent = state.rollsLeft;
}

function rollSingleDie() {
  if (state.weightedSix && Math.random() < 0.32) {
    return 6;
  }
  return Math.floor(Math.random() * 6) + 1;
}

function evaluateHand(dice) {
  const sorted = [...dice].sort((a, b) => a - b);
  const [a, b, c] = sorted;

  // ピンゾロ
  if (a === 1 && b === 1 && c === 1) {
    const base = 300 + state.pinzoroBonus;
    return { name: "ピンゾロ！", base, color: "#ff5c5c" };
  }
  // ゾロ目
  if (a === b && b === c) {
    return { name: `${a}のゾロ目！`, base: 150 + a * 20, color: "#e5a93c" };
  }
  // シゴロ
  if (a === 4 && b === 5 && c === 6) {
    return { name: "シゴロ！", base: 120, color: "#52c47c" };
  }
  // ヒフミ
  if (a === 1 && b === 2 && c === 3) {
    if (state.hifumiReverse) {
      return { name: "ヒフミ返し！", base: 150, color: "#64b5f6" };
    }
    return { name: "ヒフミ…", base: -20, color: "#e05252" };
  }
  // 通常の目（2つ同じ）
  if (a === b || b === c) {
    const eye = a === b ? c : a;
    return { name: `${eye}の目`, base: eye * 15, color: "#f5efe6" };
  }
  // 目なし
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

  setTimeout(() => {
    const dice = [rollSingleDie(), rollSingleDie(), rollSingleDie()];
    diceEls.forEach((el, i) => {
      el.textContent = dice[i];
      el.classList.remove("rolling");
      el.classList.toggle("pin", dice[i] === 1);
    });

    const result = evaluateHand(dice);
    const earned = Math.round(result.base * state.baseMult);
    state.coins = Math.max(0, state.coins + earned);
    state.rollsLeft -= 1;

    handNameEl.textContent = result.name;
    handNameEl.style.color = result.color;
    handDetailEl.textContent = `基礎 ${result.base} × 倍率 ${state.baseMult.toFixed(1)} = ${earned >= 0 ? "+" : ""}${earned} コイン`;

    updateHUD();

    if (state.rollsLeft === 0) {
      nextRoundBtn.classList.remove("hidden");
    } else {
      rollBtn.disabled = false;
    }
  }, 180);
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
      <button class="btn primary price-btn">${item.cost} コインで購入</button>
    `;

    const buyBtn = card.querySelector("button");
    buyBtn.disabled = state.coins < item.cost;

    buyBtn.addEventListener("click", () => {
      if (state.coins < item.cost) return;
      state.coins -= item.cost;
      item.apply();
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
  state.weightedSix = false;
  state.relics = [];

  gameoverScreen.classList.add("hidden");
  playScreen.classList.remove("hidden");
  nextRoundBtn.classList.add("hidden");
  rollBtn.disabled = false;

  handNameEl.textContent = "サイコロを振ろう！";
  handNameEl.style.color = "#f5efe6";
  handDetailEl.textContent = "1ラウンドに決められた回数だけ振ってノルマを目指せ";
  renderRelics();
  updateHUD();
}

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

updateHUD();
renderRelics();
