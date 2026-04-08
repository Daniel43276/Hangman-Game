const express = require("express");
const { createPlayerStore, normalizeName } = require("./playerStore");

function isNonNegativeInteger(value) {
  return Number.isInteger(value) && value >= 0;
}

function formatPlayer(player) {
  const wins = Number(player.wins || 0);
  const losses = Number(player.losses || 0);
  const total = wins + losses;
  const winPercentage = total === 0 ? 0 : (wins / total) * 100;

  return {
    name: player.name,
    wins,
    losses,
    winPercentage: Number(winPercentage.toFixed(2)),
  };
}

function createApp(store = createPlayerStore()) {
  const app = express();
  app.use(express.json());
  app.use(express.static(process.cwd()));

  app.get("/api/players/:name", async (req, res) => {
    const normalizedName = normalizeName(req.params.name);
    if (!normalizedName) {
      return res.status(400).json({ error: "Player name is required" });
    }

    try {
      const player = await store.getPlayer(normalizedName);
      if (!player) {
        return res.status(404).json({ error: "Player not found" });
      }
      return res.status(200).json({ player: formatPlayer(player) });
    } catch (error) {
      return res.status(500).json({ error: "Unable to fetch player" });
    }
  });

  app.post("/api/players", async (req, res) => {
    const normalizedName = normalizeName(req.body && req.body.name);
    if (!normalizedName) {
      return res.status(400).json({ error: "Player name is required" });
    }

    try {
      const existing = await store.getPlayer(normalizedName);
      if (existing) {
        return res.status(200).json({ player: formatPlayer(existing) });
      }

      const player = await store.createPlayer(normalizedName);
      return res.status(201).json({ player: formatPlayer(player) });
    } catch (error) {
      return res.status(500).json({ error: "Unable to create player" });
    }
  });

  app.put("/api/players/:name", async (req, res) => {
    const normalizedName = normalizeName(req.params.name);
    const wins = Number(req.body && req.body.wins);
    const losses = Number(req.body && req.body.losses);

    if (!normalizedName) {
      return res.status(400).json({ error: "Player name is required" });
    }
    if (!isNonNegativeInteger(wins) || !isNonNegativeInteger(losses)) {
      return res
        .status(400)
        .json({ error: "Wins and losses must be non-negative integers" });
    }

    try {
      const player = await store.updatePlayerStats(normalizedName, wins, losses);
      if (!player) {
        return res.status(404).json({ error: "Player not found" });
      }
      return res.status(200).json({ player: formatPlayer(player) });
    } catch (error) {
      return res.status(500).json({ error: "Unable to update player stats" });
    }
  });

  return app;
}

module.exports = {
  createApp,
  formatPlayer,
};
