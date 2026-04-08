const request = require("supertest");
const { createApp } = require("../../server/app");
const { MemoryPlayerStore } = require("../../server/playerStore");

describe("players API", () => {
  test("GET /api/players/:name returns an existing player", async () => {
    const store = new MemoryPlayerStore([{ name: "Sam", wins: 3, losses: 2 }]);
    const app = createApp(store);

    const response = await request(app).get("/api/players/Sam");

    expect(response.status).toBe(200);
    expect(response.body.player).toEqual({
      name: "Sam",
      wins: 3,
      losses: 2,
      winPercentage: 60,
    });
  });

  test("GET /api/players/:name returns 404 when player does not exist", async () => {
    const store = new MemoryPlayerStore();
    const app = createApp(store);

    const response = await request(app).get("/api/players/Unknown");

    expect(response.status).toBe(404);
    expect(response.body.error).toBe("Player not found");
  });

  test("POST /api/players creates a player when they do not exist", async () => {
    const store = new MemoryPlayerStore();
    const app = createApp(store);

    const response = await request(app)
      .post("/api/players")
      .send({ name: "Taylor" });

    expect(response.status).toBe(201);
    expect(response.body.player).toEqual({
      name: "Taylor",
      wins: 0,
      losses: 0,
      winPercentage: 0,
    });
  });

  test("POST /api/players returns existing player when found", async () => {
    const store = new MemoryPlayerStore([{ name: "Taylor", wins: 5, losses: 5 }]);
    const app = createApp(store);

    const response = await request(app)
      .post("/api/players")
      .send({ name: "Taylor" });

    expect(response.status).toBe(200);
    expect(response.body.player).toEqual({
      name: "Taylor",
      wins: 5,
      losses: 5,
      winPercentage: 50,
    });
  });

  test("PUT /api/players/:name updates wins and losses", async () => {
    const store = new MemoryPlayerStore([{ name: "Alex", wins: 1, losses: 1 }]);
    const app = createApp(store);

    const response = await request(app)
      .put("/api/players/Alex")
      .send({ wins: 4, losses: 2 });

    expect(response.status).toBe(200);
    expect(response.body.player).toEqual({
      name: "Alex",
      wins: 4,
      losses: 2,
      winPercentage: 66.67,
    });
  });

  test("PUT /api/players/:name validates non-negative integer stats", async () => {
    const store = new MemoryPlayerStore([{ name: "Chris", wins: 2, losses: 1 }]);
    const app = createApp(store);

    const response = await request(app)
      .put("/api/players/Chris")
      .send({ wins: 2.4, losses: -1 });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe(
      "Wins and losses must be non-negative integers"
    );
  });
});
