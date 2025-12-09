import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  discordId: text("discord_id").notNull().unique(),
  username: text("username").notNull(),
  discriminator: text("discriminator"),
  avatar: text("avatar"),
  balance: integer("balance").notNull().default(10000),
  isBanned: boolean("is_banned").notNull().default(false),
  isAdmin: boolean("is_admin").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const usersRelations = relations(users, ({ many }) => ({
  sentTransactions: many(transactions, { relationName: "sender" }),
  receivedTransactions: many(transactions, { relationName: "receiver" }),
  gamePlayers: many(gamePlayers),
}));

export const transactions = pgTable("transactions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  type: text("type").notNull(), // 'send', 'receive', 'admin_grant', 'admin_deduct', 'game_win', 'game_loss', 'buy_in'
  amount: integer("amount").notNull(),
  senderId: varchar("sender_id").references(() => users.id),
  receiverId: varchar("receiver_id").references(() => users.id),
  adminId: varchar("admin_id").references(() => users.id),
  description: text("description"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const transactionsRelations = relations(transactions, ({ one }) => ({
  sender: one(users, {
    fields: [transactions.senderId],
    references: [users.id],
    relationName: "sender",
  }),
  receiver: one(users, {
    fields: [transactions.receiverId],
    references: [users.id],
    relationName: "receiver",
  }),
  admin: one(users, {
    fields: [transactions.adminId],
    references: [users.id],
  }),
}));

export const games = pgTable("games", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  status: text("status").notNull().default("waiting"), // 'waiting', 'playing', 'finished'
  gameMode: text("game_mode").notNull().default("multiplayer"), // 'multiplayer', 'bot'
  maxPlayers: integer("max_players").notNull().default(6),
  smallBlind: integer("small_blind").notNull().default(10),
  bigBlind: integer("big_blind").notNull().default(20),
  minBuyIn: integer("min_buy_in").notNull().default(200),
  maxBuyIn: integer("max_buy_in").notNull().default(2000),
  pot: integer("pot").notNull().default(0),
  currentBet: integer("current_bet").notNull().default(0),
  dealerPosition: integer("dealer_position").notNull().default(0),
  currentPlayerIndex: integer("current_player_index").notNull().default(0),
  communityCards: jsonb("community_cards").$type<string[]>().default([]),
  deck: jsonb("deck").$type<string[]>().default([]),
  stage: text("stage").notNull().default("preflop"), // 'preflop', 'flop', 'turn', 'river', 'showdown'
  createdAt: timestamp("created_at").notNull().defaultNow(),
  createdById: varchar("created_by_id").references(() => users.id),
});

export const gamesRelations = relations(games, ({ one, many }) => ({
  createdBy: one(users, {
    fields: [games.createdById],
    references: [users.id],
  }),
  players: many(gamePlayers),
}));

export const gamePlayers = pgTable("game_players", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  gameId: varchar("game_id").notNull().references(() => games.id),
  userId: varchar("user_id").references(() => users.id),
  seatPosition: integer("seat_position").notNull(),
  chips: integer("chips").notNull().default(0),
  currentBet: integer("current_bet").notNull().default(0),
  cards: jsonb("cards").$type<string[]>().default([]),
  status: text("status").notNull().default("waiting"), // 'waiting', 'active', 'folded', 'all_in', 'left'
  isBot: boolean("is_bot").notNull().default(false),
  botName: text("bot_name"),
  botDifficulty: text("bot_difficulty"), // 'easy', 'medium', 'hard'
  hasActed: boolean("has_acted").notNull().default(false),
});

export const gamePlayersRelations = relations(gamePlayers, ({ one }) => ({
  game: one(games, {
    fields: [gamePlayers.gameId],
    references: [games.id],
  }),
  user: one(users, {
    fields: [gamePlayers.userId],
    references: [users.id],
  }),
}));

export const settings = pgTable("settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  key: text("key").notNull().unique(),
  value: text("value").notNull(),
});

export const allowedRoles = pgTable("allowed_roles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  roleId: text("role_id").notNull().unique(),
  roleName: text("role_name").notNull(),
  guildId: text("guild_id").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
});

export const insertTransactionSchema = createInsertSchema(transactions).omit({
  id: true,
  createdAt: true,
});

export const insertGameSchema = createInsertSchema(games).omit({
  id: true,
  createdAt: true,
});

export const insertGamePlayerSchema = createInsertSchema(gamePlayers).omit({
  id: true,
});

export const insertAllowedRoleSchema = createInsertSchema(allowedRoles).omit({
  id: true,
  createdAt: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type InsertTransaction = z.infer<typeof insertTransactionSchema>;
export type Transaction = typeof transactions.$inferSelect;
export type InsertGame = z.infer<typeof insertGameSchema>;
export type Game = typeof games.$inferSelect;
export type InsertGamePlayer = z.infer<typeof insertGamePlayerSchema>;
export type GamePlayer = typeof gamePlayers.$inferSelect;
export type AllowedRole = typeof allowedRoles.$inferSelect;
export type InsertAllowedRole = z.infer<typeof insertAllowedRoleSchema>;

export type Card = string;
export type HandRank = {
  rank: number;
  name: string;
  cards: Card[];
};

export type GameState = {
  game: Game;
  players: (GamePlayer & { user?: User })[];
  currentPlayer?: GamePlayer & { user?: User };
  isMyTurn: boolean;
  myCards: Card[];
  communityCards: Card[];
  pot: number;
  currentBet: number;
  minRaise: number;
  maxRaise: number;
  canCheck: boolean;
  canCall: boolean;
  canRaise: boolean;
  canFold: boolean;
  canAllIn: boolean;
  callAmount: number;
};

export type LobbyGame = {
  id: string;
  name: string;
  status: string;
  gameMode: string;
  maxPlayers: number;
  currentPlayers: number;
  smallBlind: number;
  bigBlind: number;
  minBuyIn: number;
  maxBuyIn: number;
};
