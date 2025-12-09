import { eq, desc, and, or, sql } from "drizzle-orm";
import { db } from "./db";
import {
  users,
  transactions,
  games,
  gamePlayers,
  allowedRoles,
  settings,
  type User,
  type InsertUser,
  type Transaction,
  type InsertTransaction,
  type Game,
  type InsertGame,
  type GamePlayer,
  type InsertGamePlayer,
  type AllowedRole,
  type InsertAllowedRole,
  type LobbyGame,
} from "@shared/schema";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByDiscordId(discordId: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, data: Partial<User>): Promise<User | undefined>;
  getAllUsers(): Promise<User[]>;
  
  createTransaction(transaction: InsertTransaction): Promise<Transaction>;
  getTransactionsByUserId(userId: string): Promise<Transaction[]>;
  
  createGame(game: InsertGame): Promise<Game>;
  getGame(id: string): Promise<Game | undefined>;
  updateGame(id: string, data: Partial<Game>): Promise<Game | undefined>;
  deleteGame(id: string): Promise<void>;
  getActiveGames(): Promise<LobbyGame[]>;
  
  createGamePlayer(player: InsertGamePlayer): Promise<GamePlayer>;
  getGamePlayers(gameId: string): Promise<(GamePlayer & { user?: User })[]>;
  getGamePlayer(gameId: string, odUserId: string): Promise<GamePlayer | undefined>;
  updateGamePlayer(id: string, data: Partial<GamePlayer>): Promise<GamePlayer | undefined>;
  deleteGamePlayer(id: string): Promise<void>;
  deleteGamePlayersByGameId(gameId: string): Promise<void>;
  
  getAllowedRoles(guildId: string): Promise<AllowedRole[]>;
  addAllowedRole(role: InsertAllowedRole): Promise<AllowedRole>;
  removeAllowedRole(roleId: string): Promise<void>;
  isRoleAllowed(roleId: string): Promise<boolean>;
  
  getSetting(key: string): Promise<string | undefined>;
  setSetting(key: string, value: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByDiscordId(discordId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.discordId, discordId));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async updateUser(id: string, data: Partial<User>): Promise<User | undefined> {
    const [user] = await db.update(users).set(data).where(eq(users.id, id)).returning();
    return user;
  }

  async getAllUsers(): Promise<User[]> {
    return db.select().from(users);
  }

  async createTransaction(transaction: InsertTransaction): Promise<Transaction> {
    const [tx] = await db.insert(transactions).values(transaction).returning();
    return tx;
  }

  async getTransactionsByUserId(userId: string): Promise<Transaction[]> {
    return db.select().from(transactions)
      .where(or(
        eq(transactions.senderId, userId),
        eq(transactions.receiverId, userId)
      ))
      .orderBy(desc(transactions.createdAt));
  }

  async createGame(game: InsertGame): Promise<Game> {
    const [newGame] = await db.insert(games).values(game).returning();
    return newGame;
  }

  async getGame(id: string): Promise<Game | undefined> {
    const [game] = await db.select().from(games).where(eq(games.id, id));
    return game;
  }

  async updateGame(id: string, data: Partial<Game>): Promise<Game | undefined> {
    const [game] = await db.update(games).set(data).where(eq(games.id, id)).returning();
    return game;
  }

  async deleteGame(id: string): Promise<void> {
    await db.delete(games).where(eq(games.id, id));
  }

  async getActiveGames(): Promise<LobbyGame[]> {
    const activeGames = await db.select().from(games)
      .where(or(eq(games.status, "waiting"), eq(games.status, "playing")));
    
    const lobbyGames: LobbyGame[] = await Promise.all(
      activeGames.map(async (game) => {
        const players = await db.select().from(gamePlayers)
          .where(eq(gamePlayers.gameId, game.id));
        return {
          id: game.id,
          name: game.name,
          status: game.status,
          gameMode: game.gameMode,
          maxPlayers: game.maxPlayers,
          currentPlayers: players.length,
          smallBlind: game.smallBlind,
          bigBlind: game.bigBlind,
          minBuyIn: game.minBuyIn,
          maxBuyIn: game.maxBuyIn,
        };
      })
    );
    return lobbyGames;
  }

  async createGamePlayer(player: InsertGamePlayer): Promise<GamePlayer> {
    const [newPlayer] = await db.insert(gamePlayers).values(player).returning();
    return newPlayer;
  }

  async getGamePlayers(gameId: string): Promise<(GamePlayer & { user?: User })[]> {
    const players = await db.select().from(gamePlayers)
      .where(eq(gamePlayers.gameId, gameId))
      .orderBy(gamePlayers.seatPosition);
    
    const playersWithUsers = await Promise.all(
      players.map(async (player) => {
        if (player.userId) {
          const [user] = await db.select().from(users).where(eq(users.id, player.userId));
          return { ...player, user };
        }
        return player;
      })
    );
    return playersWithUsers;
  }

  async getGamePlayer(gameId: string, odUserId: string): Promise<GamePlayer | undefined> {
    const [player] = await db.select().from(gamePlayers)
      .where(and(eq(gamePlayers.gameId, gameId), eq(gamePlayers.userId, odUserId)));
    return player;
  }

  async updateGamePlayer(id: string, data: Partial<GamePlayer>): Promise<GamePlayer | undefined> {
    const [player] = await db.update(gamePlayers).set(data).where(eq(gamePlayers.id, id)).returning();
    return player;
  }

  async deleteGamePlayer(id: string): Promise<void> {
    await db.delete(gamePlayers).where(eq(gamePlayers.id, id));
  }

  async deleteGamePlayersByGameId(gameId: string): Promise<void> {
    await db.delete(gamePlayers).where(eq(gamePlayers.gameId, gameId));
  }

  async getAllowedRoles(guildId: string): Promise<AllowedRole[]> {
    return db.select().from(allowedRoles).where(eq(allowedRoles.guildId, guildId));
  }

  async addAllowedRole(role: InsertAllowedRole): Promise<AllowedRole> {
    const [newRole] = await db.insert(allowedRoles).values(role)
      .onConflictDoUpdate({
        target: allowedRoles.roleId,
        set: { roleName: role.roleName },
      })
      .returning();
    return newRole;
  }

  async removeAllowedRole(roleId: string): Promise<void> {
    await db.delete(allowedRoles).where(eq(allowedRoles.roleId, roleId));
  }

  async isRoleAllowed(roleId: string): Promise<boolean> {
    const [role] = await db.select().from(allowedRoles).where(eq(allowedRoles.roleId, roleId));
    return !!role;
  }

  async getSetting(key: string): Promise<string | undefined> {
    const [setting] = await db.select().from(settings).where(eq(settings.key, key));
    return setting?.value;
  }

  async setSetting(key: string, value: string): Promise<void> {
    await db.insert(settings).values({ key, value })
      .onConflictDoUpdate({
        target: settings.key,
        set: { value },
      });
  }
}

export const storage = new DatabaseStorage();
