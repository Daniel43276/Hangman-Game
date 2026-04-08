/**
 * @jest-environment jsdom
 */
const {
  playerSessionState,
  loginCurrentPlayer,
  prepareForNewGame,
  recordGameOutcome,
  initPlayerSession,
} = require("../../playerSession");

function createResponse({ ok, status, payload }) {
  return {
    ok,
    status,
    async json() {
      return payload;
    },
  };
}

describe("player session UI flow", () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="loginSection"></div>
      <input id="playerNameInput" />
      <p id="playerWelcome"></p>
      <p id="playerStats"></p>
      <p id="playerFeedback"></p>
    `;
    playerSessionState.currentPlayer = null;
    playerSessionState.isLoggedIn = false;
    playerSessionState.isOutcomeRecorded = false;
    global.fetch = jest.fn();
  });

  test("logs in an existing player via GET and hides login", async () => {
    document.getElementById("playerNameInput").value = "Ava";
    global.fetch.mockResolvedValueOnce(
      createResponse({
        ok: true,
        status: 200,
        payload: {
          player: { name: "Ava", wins: 3, losses: 1, winPercentage: 75 },
        },
      })
    );

    await loginCurrentPlayer();

    expect(global.fetch).toHaveBeenCalledWith("/api/players/Ava");
    expect(playerSessionState.isLoggedIn).toBe(true);
    expect(document.getElementById("loginSection").style.display).toBe("none");
    expect(document.getElementById("playerWelcome").textContent).toContain("Ava");
    expect(document.getElementById("playerStats").textContent).toContain("75.00%");
  });

  test("creates a new player when GET returns 404", async () => {
    document.getElementById("playerNameInput").value = "Kai";
    global.fetch
      .mockResolvedValueOnce(
        createResponse({
          ok: false,
          status: 404,
          payload: { error: "Player not found" },
        })
      )
      .mockResolvedValueOnce(
        createResponse({
          ok: true,
          status: 201,
          payload: {
            player: { name: "Kai", wins: 0, losses: 0, winPercentage: 0 },
          },
        })
      );

    await loginCurrentPlayer();

    expect(global.fetch).toHaveBeenNthCalledWith(1, "/api/players/Kai");
    expect(global.fetch).toHaveBeenNthCalledWith(
      2,
      "/api/players",
      expect.objectContaining({ method: "POST" })
    );
    expect(playerSessionState.currentPlayer).toEqual({
      name: "Kai",
      wins: 0,
      losses: 0,
      winPercentage: 0,
    });
  });

  test("updates local stats before PUT request on win", async () => {
    playerSessionState.currentPlayer = {
      name: "Mia",
      wins: 1,
      losses: 1,
      winPercentage: 50,
    };
    playerSessionState.isLoggedIn = true;
    prepareForNewGame();

    let localStatsAtPutTime = null;
    global.fetch.mockImplementation(async (url) => {
      if (url !== "/api/players/Mia") {
        throw new Error("Unexpected URL");
      }
      localStatsAtPutTime = { ...playerSessionState.currentPlayer };
      return createResponse({
        ok: true,
        status: 200,
        payload: {
          player: {
            name: "Mia",
            wins: localStatsAtPutTime.wins,
            losses: localStatsAtPutTime.losses,
            winPercentage: localStatsAtPutTime.winPercentage,
          },
        },
      });
    });

    await recordGameOutcome(true);

    expect(localStatsAtPutTime).toEqual({
      name: "Mia",
      wins: 2,
      losses: 1,
      winPercentage: 66.67,
    });
    expect(global.fetch).toHaveBeenCalledWith(
      "/api/players/Mia",
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({ wins: 2, losses: 1 }),
      })
    );
    expect(document.getElementById("playerStats").textContent).toContain("66.67%");
  });

  test("initialization wires enter-key login", async () => {
    document.getElementById("playerNameInput").value = "Noah";
    global.fetch.mockResolvedValueOnce(
      createResponse({
        ok: true,
        status: 200,
        payload: {
          player: { name: "Noah", wins: 0, losses: 0, winPercentage: 0 },
        },
      })
    );

    initPlayerSession();
    const enterEvent = new window.Event("keydown", {
      bubbles: true,
      cancelable: true,
    });
    Object.defineProperty(enterEvent, "key", { value: "Enter" });
    document.getElementById("playerNameInput").dispatchEvent(enterEvent);
    await new Promise((resolve) => setTimeout(resolve, 0));
    await Promise.resolve();

    expect(playerSessionState.isLoggedIn).toBe(true);
  });
});
