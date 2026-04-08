const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  UpdateCommand,
} = require("@aws-sdk/lib-dynamodb");

const DEFAULT_TABLE_NAME = process.env.PLAYERS_TABLE || "players";
const PK_PREFIX = "PLAYER#";

function normalizeName(name) {
  return String(name || "").trim();
}

function keyForName(name) {
  return `${PK_PREFIX}${normalizeName(name).toLowerCase()}`;
}

class MemoryPlayerStore {
  constructor(seed = []) {
    this.playersByName = new Map();
    seed.forEach((player) => {
      this.playersByName.set(player.name.toLowerCase(), { ...player });
    });
  }

  async getPlayer(name) {
    const normalizedName = normalizeName(name);
    if (!normalizedName) {
      return null;
    }
    const player = this.playersByName.get(normalizedName.toLowerCase());
    return player ? { ...player } : null;
  }

  async createPlayer(name) {
    const normalizedName = normalizeName(name);
    const existing = await this.getPlayer(normalizedName);
    if (existing) {
      return existing;
    }

    const player = {
      name: normalizedName,
      wins: 0,
      losses: 0,
    };
    this.playersByName.set(normalizedName.toLowerCase(), player);
    return { ...player };
  }

  async updatePlayerStats(name, wins, losses) {
    const normalizedName = normalizeName(name);
    const current = await this.getPlayer(normalizedName);
    if (!current) {
      return null;
    }

    const updated = {
      ...current,
      wins: Number(wins),
      losses: Number(losses),
    };
    this.playersByName.set(normalizedName.toLowerCase(), updated);
    return { ...updated };
  }
}

class DynamoPlayerStore {
  constructor({ tableName = DEFAULT_TABLE_NAME, client } = {}) {
    this.tableName = tableName;
    const rawClient = client || new DynamoDBClient({});
    this.docClient = DynamoDBDocumentClient.from(rawClient);
  }

  async getPlayer(name) {
    const normalizedName = normalizeName(name);
    if (!normalizedName) {
      return null;
    }

    const result = await this.docClient.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { pk: keyForName(normalizedName) },
      })
    );
    if (!result.Item) {
      return null;
    }
    return {
      name: result.Item.name,
      wins: Number(result.Item.wins || 0),
      losses: Number(result.Item.losses || 0),
    };
  }

  async createPlayer(name) {
    const normalizedName = normalizeName(name);
    const existing = await this.getPlayer(normalizedName);
    if (existing) {
      return existing;
    }

    const player = {
      pk: keyForName(normalizedName),
      name: normalizedName,
      wins: 0,
      losses: 0,
    };

    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: player,
      })
    );

    return {
      name: player.name,
      wins: player.wins,
      losses: player.losses,
    };
  }

  async updatePlayerStats(name, wins, losses) {
    const normalizedName = normalizeName(name);
    const exists = await this.getPlayer(normalizedName);
    if (!exists) {
      return null;
    }

    const result = await this.docClient.send(
      new UpdateCommand({
        TableName: this.tableName,
        Key: { pk: keyForName(normalizedName) },
        UpdateExpression: "SET wins = :wins, losses = :losses",
        ExpressionAttributeValues: {
          ":wins": Number(wins),
          ":losses": Number(losses),
        },
        ReturnValues: "ALL_NEW",
      })
    );

    return {
      name: result.Attributes.name,
      wins: Number(result.Attributes.wins || 0),
      losses: Number(result.Attributes.losses || 0),
    };
  }
}

function createPlayerStore() {
  const useMemoryStore =
    process.env.NODE_ENV === "test" || process.env.USE_MEMORY_STORE === "true";

  if (useMemoryStore) {
    return new MemoryPlayerStore();
  }
  return new DynamoPlayerStore();
}

module.exports = {
  MemoryPlayerStore,
  DynamoPlayerStore,
  createPlayerStore,
  normalizeName,
};
