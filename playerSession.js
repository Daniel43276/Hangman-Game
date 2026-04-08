const playerSessionState = {
  currentPlayer: null,
  isLoggedIn: false,
  isOutcomeRecorded: false,
};

function normalizePlayerName(name) {
  return String(name || "").trim();
}

function computeWinPercentage(wins, losses) {
  const totalGames = Number(wins) + Number(losses);
  if (totalGames <= 0) {
    return 0;
  }
  return Number(((Number(wins) / totalGames) * 100).toFixed(2));
}

function getElement(id) {
  if (typeof document === "undefined") {
    return null;
  }
  return document.getElementById(id);
}

function setFeedback(message, isError) {
  const feedbackEl = getElement("playerFeedback");
  if (!feedbackEl) {
    return;
  }
  feedbackEl.textContent = message || "";
  feedbackEl.style.color = isError ? "#b10000" : "#147b14";
}

function applyPlayerToState(player) {
  playerSessionState.currentPlayer = {
    name: player.name,
    wins: Number(player.wins || 0),
    losses: Number(player.losses || 0),
    winPercentage:
      player.winPercentage !== undefined
        ? Number(player.winPercentage)
        : computeWinPercentage(player.wins, player.losses),
  };
}

function renderPlayerSession() {
  const loginSectionEl = getElement("loginSection");
  const welcomeEl = getElement("playerWelcome");
  const statsEl = getElement("playerStats");

  if (loginSectionEl) {
    loginSectionEl.style.display = playerSessionState.isLoggedIn ? "none" : "flex";
  }

  if (!playerSessionState.isLoggedIn || !playerSessionState.currentPlayer) {
    if (welcomeEl) {
      welcomeEl.textContent = "";
    }
    if (statsEl) {
      statsEl.textContent = "";
    }
    return;
  }

  const currentPlayer = playerSessionState.currentPlayer;
  if (welcomeEl) {
    welcomeEl.textContent = `Logged in as ${currentPlayer.name}`;
  }
  if (statsEl) {
    statsEl.textContent = `${currentPlayer.name}: ${currentPlayer.wins} wins, ${currentPlayer.losses} losses (${currentPlayer.winPercentage.toFixed(
      2
    )}% win rate)`;
  }
}

async function parseApiResponse(response) {
  let payload = {};
  try {
    payload = await response.json();
  } catch (error) {
    payload = {};
  }

  if (!response.ok) {
    const apiError = new Error(payload.error || "Request failed");
    apiError.status = response.status;
    throw apiError;
  }
  return payload;
}

async function fetchPlayer(name) {
  const response = await fetch(`/api/players/${encodeURIComponent(name)}`);
  const payload = await parseApiResponse(response);
  return payload.player;
}

async function createPlayer(name) {
  const response = await fetch("/api/players", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ name }),
  });
  const payload = await parseApiResponse(response);
  return payload.player;
}

async function putPlayerStats(player) {
  const response = await fetch(`/api/players/${encodeURIComponent(player.name)}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      wins: Number(player.wins),
      losses: Number(player.losses),
    }),
  });
  const payload = await parseApiResponse(response);
  return payload.player;
}

async function loginCurrentPlayer() {
  const inputEl = getElement("playerNameInput");
  const name = normalizePlayerName(inputEl ? inputEl.value : "");

  if (!name) {
    setFeedback("Enter a player name before logging in.", true);
    return null;
  }

  setFeedback("Checking player profile...", false);

  try {
    let player;
    try {
      player = await fetchPlayer(name);
      setFeedback(`Welcome back, ${player.name}!`, false);
    } catch (error) {
      if (error.status !== 404) {
        throw error;
      }
      player = await createPlayer(name);
      setFeedback(`Created player ${player.name}.`, false);
    }

    applyPlayerToState(player);
    playerSessionState.isLoggedIn = true;
    playerSessionState.isOutcomeRecorded = false;
    renderPlayerSession();
    return playerSessionState.currentPlayer;
  } catch (error) {
    setFeedback(error.message || "Unable to login right now.", true);
    return null;
  }
}

function prepareForNewGame() {
  playerSessionState.isOutcomeRecorded = false;
}

async function recordGameOutcome(didWin) {
  if (
    !playerSessionState.isLoggedIn ||
    !playerSessionState.currentPlayer ||
    playerSessionState.isOutcomeRecorded
  ) {
    return;
  }

  playerSessionState.isOutcomeRecorded = true;

  const nextPlayer = {
    ...playerSessionState.currentPlayer,
    wins: playerSessionState.currentPlayer.wins + (didWin ? 1 : 0),
    losses: playerSessionState.currentPlayer.losses + (didWin ? 0 : 1),
  };
  nextPlayer.winPercentage = computeWinPercentage(nextPlayer.wins, nextPlayer.losses);

  applyPlayerToState(nextPlayer);
  renderPlayerSession();

  try {
    const persistedPlayer = await putPlayerStats(nextPlayer);
    applyPlayerToState(persistedPlayer);
    renderPlayerSession();
  } catch (error) {
    setFeedback("Unable to sync stats to API.", true);
  }
}

function initPlayerSession() {
  renderPlayerSession();
  const playerNameInputEl = getElement("playerNameInput");
  if (!playerNameInputEl) {
    return;
  }

  playerNameInputEl.addEventListener("keydown", async (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      await loginCurrentPlayer();
    }
  });
}

if (typeof window !== "undefined") {
  window.loginCurrentPlayer = loginCurrentPlayer;
  window.recordGameOutcome = recordGameOutcome;
  window.prepareForNewGame = prepareForNewGame;
  window.initPlayerSession = initPlayerSession;
}

if (typeof module !== "undefined") {
  module.exports = {
    playerSessionState,
    normalizePlayerName,
    computeWinPercentage,
    renderPlayerSession,
    loginCurrentPlayer,
    prepareForNewGame,
    recordGameOutcome,
    initPlayerSession,
  };
}
