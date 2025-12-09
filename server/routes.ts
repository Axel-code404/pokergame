import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { WebSocketServer, WebSocket } from "ws";
import type { User } from "@shared/schema";
import { startDiscordBot } from "./discord-bot";
import { createDeck, shuffleDeck, dealCards, evaluateHand, determineWinners, getBotAction, type Card, type BotDifficulty } from "./poker-engine";

const DISCORD_CLIENT_ID = process.env.DISCORD_CLIENT_ID!;
const DISCORD_CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET!;
const DISCORD_REDIRECT_URI = process.env.DISCORD_REDIRECT_URI 
  || (process.env.REPLIT_DEV_DOMAIN 
    ? `https://${process.env.REPLIT_DEV_DOMAIN}/api/auth/discord/callback`
    : "http://localhost:5000/api/auth/discord/callback");

interface AuthenticatedRequest extends Request {
  user?: User;
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.session?.userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  
  const user = await storage.getUser(req.session.userId);
  if (!user) {
    req.session.destroy(() => {});
    return res.status(401).json({ error: "User not found" });
  }
  
  if (user.isBanned) {
    return res.status(403).json({ error: "banned", message: "Your account has been banned" });
  }
  
  req.user = user;
  next();
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  app.get("/api/auth/discord", (req: Request, res: Response) => {
    const params = new URLSearchParams({
      client_id: DISCORD_CLIENT_ID,
      redirect_uri: DISCORD_REDIRECT_URI,
      response_type: "code",
      scope: "identify",
    });
    res.redirect(`https://discord.com/api/oauth2/authorize?${params}`);
  });

  app.get("/api/auth/discord/callback", async (req: Request, res: Response) => {
    const { code } = req.query;
    
    if (!code || typeof code !== "string") {
      return res.redirect("/?error=no_code");
    }

    try {
      const tokenResponse = await fetch("https://discord.com/api/oauth2/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: DISCORD_CLIENT_ID,
          client_secret: DISCORD_CLIENT_SECRET,
          grant_type: "authorization_code",
          code,
          redirect_uri: DISCORD_REDIRECT_URI,
        }),
      });

      if (!tokenResponse.ok) {
        console.error("Token exchange failed:", await tokenResponse.text());
        return res.redirect("/?error=token_failed");
      }

      const tokens = await tokenResponse.json() as { access_token: string };

      const userResponse = await fetch("https://discord.com/api/users/@me", {
        headers: { Authorization: `Bearer ${tokens.access_token}` },
      });

      if (!userResponse.ok) {
        return res.redirect("/?error=user_fetch_failed");
      }

      const discordUser = await userResponse.json() as {
        id: string;
        username: string;
        discriminator: string;
        avatar: string | null;
      };

      let user = await storage.getUserByDiscordId(discordUser.id);
      
      if (!user) {
        user = await storage.createUser({
          discordId: discordUser.id,
          username: discordUser.username,
          discriminator: discordUser.discriminator || "0",
          avatar: discordUser.avatar,
          balance: 10000,
          isBanned: false,
          isAdmin: false,
        });
      } else {
        user = await storage.updateUser(user.id, {
          username: discordUser.username,
          discriminator: discordUser.discriminator || "0",
          avatar: discordUser.avatar,
        }) || user;
      }

      req.session.userId = user.id;
      req.session.discordId = discordUser.id;
      req.session.accessToken = tokens.access_token;

      res.redirect("/");
    } catch (error) {
      console.error("OAuth error:", error);
      res.redirect("/?error=oauth_failed");
    }
  });

  app.get("/api/auth/me", async (req: AuthenticatedRequest, res: Response) => {
    if (!req.session?.userId) {
      return res.json({ user: null });
    }
    
    const user = await storage.getUser(req.session.userId);
    if (!user) {
      return res.json({ user: null });
    }
    
    res.json({ user });
  });

  app.post("/api/auth/logout", (req: Request, res: Response) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ error: "Logout failed" });
      }
      res.json({ success: true });
    });
  });

  app.get("/api/users", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user?.isAdmin) {
      return res.status(403).json({ error: "Forbidden" });
    }
    const users = await storage.getAllUsers();
    res.json(users);
  });

  app.get("/api/transactions", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const transactions = await storage.getTransactionsByUserId(req.user!.id);
    res.json(transactions);
  });

  app.post("/api/transactions/transfer", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const { receiverDiscordId, amount } = req.body;
    
    if (!receiverDiscordId || !amount) {
      return res.status(400).json({ error: "Missing receiverDiscordId or amount" });
    }
    
    const numAmount = parseInt(amount, 10);
    if (isNaN(numAmount) || numAmount <= 0) {
      return res.status(400).json({ error: "Invalid amount" });
    }
    
    const receiver = await storage.getUserByDiscordId(receiverDiscordId);
    if (!receiver) {
      return res.status(404).json({ error: "Receiver not found" });
    }
    
    if (receiver.id === req.user!.id) {
      return res.status(400).json({ error: "Cannot send to yourself" });
    }
    
    if (req.user!.balance < numAmount) {
      return res.status(400).json({ error: "Insufficient balance" });
    }
    
    await storage.updateUser(req.user!.id, { balance: req.user!.balance - numAmount });
    await storage.updateUser(receiver.id, { balance: receiver.balance + numAmount });
    
    await storage.createTransaction({
      type: "send",
      amount: numAmount,
      senderId: req.user!.id,
      receiverId: receiver.id,
      description: `Transfer to ${receiver.username}`,
    });
    
    res.json({ success: true });
  });

  app.get("/api/games", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const games = await storage.getActiveGames();
    res.json(games);
  });

  app.post("/api/games", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const { name, maxPlayers, smallBlind, bigBlind, minBuyIn, maxBuyIn, gameMode } = req.body;
    
    const game = await storage.createGame({
      name: name || `${req.user!.username}'s Table`,
      maxPlayers: maxPlayers || 6,
      smallBlind: smallBlind || 10,
      bigBlind: bigBlind || 20,
      minBuyIn: minBuyIn || 200,
      maxBuyIn: maxBuyIn || 2000,
      gameMode: gameMode || "multiplayer",
      status: "waiting",
      stage: "preflop",
      pot: 0,
      currentBet: 0,
      dealerPosition: 0,
      currentPlayerIndex: 0,
      communityCards: [],
      deck: [],
      createdById: req.user!.id,
    });
    
    res.json(game);
  });

  app.get("/api/games/:id", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const game = await storage.getGame(req.params.id);
    if (!game) {
      return res.status(404).json({ error: "Game not found" });
    }
    
    const players = await storage.getGamePlayers(game.id);
    res.json({ game, players });
  });

  app.post("/api/games/:id/join", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const { buyIn, seatPosition } = req.body;
    const game = await storage.getGame(req.params.id);
    
    if (!game) {
      return res.status(404).json({ error: "Game not found" });
    }
    
    if (game.status !== "waiting") {
      return res.status(400).json({ error: "Game already started" });
    }
    
    const existingPlayer = await storage.getGamePlayer(game.id, req.user!.id);
    if (existingPlayer) {
      return res.status(400).json({ error: "Already in game" });
    }
    
    const numBuyIn = parseInt(buyIn, 10);
    if (numBuyIn < game.minBuyIn || numBuyIn > game.maxBuyIn) {
      return res.status(400).json({ error: `Buy-in must be between ${game.minBuyIn} and ${game.maxBuyIn}` });
    }
    
    if (req.user!.balance < numBuyIn) {
      return res.status(400).json({ error: "Insufficient balance" });
    }
    
    const players = await storage.getGamePlayers(game.id);
    if (players.length >= game.maxPlayers) {
      return res.status(400).json({ error: "Game is full" });
    }
    
    const usedSeats = players.map(p => p.seatPosition);
    let seat = seatPosition;
    if (seat === undefined || usedSeats.includes(seat)) {
      for (let i = 0; i < game.maxPlayers; i++) {
        if (!usedSeats.includes(i)) {
          seat = i;
          break;
        }
      }
    }
    
    await storage.updateUser(req.user!.id, { balance: req.user!.balance - numBuyIn });
    
    const player = await storage.createGamePlayer({
      gameId: game.id,
      userId: req.user!.id,
      seatPosition: seat,
      chips: numBuyIn,
      currentBet: 0,
      cards: [],
      status: "waiting",
      isBot: false,
      hasActed: false,
    });
    
    await storage.createTransaction({
      type: "buy_in",
      amount: numBuyIn,
      senderId: req.user!.id,
      description: `Buy-in to ${game.name}`,
    });
    
    res.json(player);
  });

  app.post("/api/games/:id/leave", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const game = await storage.getGame(req.params.id);
    if (!game) {
      return res.status(404).json({ error: "Game not found" });
    }
    
    const player = await storage.getGamePlayer(game.id, req.user!.id);
    if (!player) {
      return res.status(400).json({ error: "Not in game" });
    }
    
    if (game.status === "playing" && player.status === "active") {
      return res.status(400).json({ error: "Cannot leave during active hand" });
    }
    
    if (player.chips > 0) {
      await storage.updateUser(req.user!.id, { balance: req.user!.balance + player.chips });
      await storage.createTransaction({
        type: "game_win",
        amount: player.chips,
        receiverId: req.user!.id,
        description: `Cash out from ${game.name}`,
      });
    }
    
    await storage.deleteGamePlayer(player.id);
    
    const remainingPlayers = await storage.getGamePlayers(game.id);
    if (remainingPlayers.length === 0) {
      await storage.deleteGame(game.id);
    }
    
    res.json({ success: true });
  });

  app.post("/api/games/:id/start", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const game = await storage.getGame(req.params.id);
    if (!game) {
      return res.status(404).json({ error: "Game not found" });
    }
    
    if (game.createdById !== req.user!.id) {
      return res.status(403).json({ error: "Only the creator can start the game" });
    }
    
    if (game.status !== "waiting") {
      return res.status(400).json({ error: "Game already started" });
    }
    
    let players = await storage.getGamePlayers(game.id);
    
    if (game.gameMode === "bot") {
      const botNames = ["Alice", "Bob", "Charlie", "Diana", "Edward"];
      const difficulties: BotDifficulty[] = ["easy", "medium", "hard"];
      const usedSeats = players.map(p => p.seatPosition);
      const humanCount = players.filter(p => !p.isBot).length;
      const botsNeeded = Math.max(1, Math.min(3, game.maxPlayers - players.length));
      
      for (let i = 0; i < botsNeeded && players.length < game.maxPlayers; i++) {
        let seat = 0;
        for (let s = 0; s < game.maxPlayers; s++) {
          if (!usedSeats.includes(s)) {
            seat = s;
            usedSeats.push(s);
            break;
          }
        }
        
        await storage.createGamePlayer({
          gameId: game.id,
          seatPosition: seat,
          chips: game.minBuyIn,
          currentBet: 0,
          cards: [],
          status: "waiting",
          isBot: true,
          botName: `Bot ${botNames[i % botNames.length]}`,
          botDifficulty: difficulties[i % difficulties.length],
          hasActed: false,
        });
      }
      
      players = await storage.getGamePlayers(game.id);
    }
    
    if (players.length < 2) {
      return res.status(400).json({ error: "Need at least 2 players" });
    }
    
    let deck = shuffleDeck(createDeck());
    
    for (const player of players) {
      const { cards, remainingDeck } = dealCards(deck, 2);
      deck = remainingDeck;
      await storage.updateGamePlayer(player.id, { 
        cards: cards as string[], 
        status: "active",
        hasActed: false,
        currentBet: 0 
      });
    }
    
    const sbIndex = (game.dealerPosition + 1) % players.length;
    const bbIndex = (game.dealerPosition + 2) % players.length;
    const sbPlayer = players.find(p => p.seatPosition === players[sbIndex]?.seatPosition);
    const bbPlayer = players.find(p => p.seatPosition === players[bbIndex]?.seatPosition);
    
    let pot = 0;
    if (sbPlayer) {
      const sbAmount = Math.min(game.smallBlind, sbPlayer.chips);
      await storage.updateGamePlayer(sbPlayer.id, { 
        chips: sbPlayer.chips - sbAmount, 
        currentBet: sbAmount 
      });
      pot += sbAmount;
    }
    if (bbPlayer) {
      const bbAmount = Math.min(game.bigBlind, bbPlayer.chips);
      await storage.updateGamePlayer(bbPlayer.id, { 
        chips: bbPlayer.chips - bbAmount, 
        currentBet: bbAmount 
      });
      pot += bbAmount;
    }
    
    const firstToAct = (game.dealerPosition + 3) % players.length;
    
    await storage.updateGame(game.id, {
      status: "playing",
      stage: "preflop",
      deck: deck as string[],
      communityCards: [],
      pot,
      currentBet: game.bigBlind,
      currentPlayerIndex: firstToAct,
    });
    
    res.json({ success: true });
    
    if (game.gameMode === "bot") {
      processBotTurns(game.id);
    }
  });

  app.post("/api/games/:id/action", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const { action, amount } = req.body;
    const game = await storage.getGame(req.params.id);
    
    if (!game) {
      return res.status(404).json({ error: "Game not found" });
    }
    
    if (game.status !== "playing") {
      return res.status(400).json({ error: "Game is not active" });
    }
    
    const players = await storage.getGamePlayers(game.id);
    const activePlayers = players.filter(p => p.status === "active" || p.status === "all_in");
    
    const currentPlayer = players[game.currentPlayerIndex];
    if (!currentPlayer || currentPlayer.userId !== req.user!.id) {
      return res.status(400).json({ error: "Not your turn" });
    }
    
    const callAmount = game.currentBet - currentPlayer.currentBet;
    let newBet = currentPlayer.currentBet;
    let newChips = currentPlayer.chips;
    let newPot = game.pot;
    let newCurrentBet = game.currentBet;
    let playerStatus = currentPlayer.status;
    
    switch (action) {
      case "fold":
        playerStatus = "folded";
        break;
        
      case "check":
        if (callAmount > 0) {
          return res.status(400).json({ error: "Cannot check, must call or fold" });
        }
        break;
        
      case "call":
        const actualCall = Math.min(callAmount, newChips);
        newChips -= actualCall;
        newBet += actualCall;
        newPot += actualCall;
        if (newChips === 0) playerStatus = "all_in";
        break;
        
      case "raise":
        const raiseAmount = amount || game.currentBet * 2;
        const totalToAdd = raiseAmount - currentPlayer.currentBet;
        if (totalToAdd > newChips) {
          return res.status(400).json({ error: "Not enough chips" });
        }
        newChips -= totalToAdd;
        newBet = raiseAmount;
        newPot += totalToAdd;
        newCurrentBet = raiseAmount;
        for (const p of players) {
          if (p.id !== currentPlayer.id && p.status === "active") {
            await storage.updateGamePlayer(p.id, { hasActed: false });
          }
        }
        break;
        
      case "all_in":
        newPot += newChips;
        newBet += newChips;
        if (newBet > newCurrentBet) {
          newCurrentBet = newBet;
          for (const p of players) {
            if (p.id !== currentPlayer.id && p.status === "active") {
              await storage.updateGamePlayer(p.id, { hasActed: false });
            }
          }
        }
        newChips = 0;
        playerStatus = "all_in";
        break;
        
      default:
        return res.status(400).json({ error: "Invalid action" });
    }
    
    await storage.updateGamePlayer(currentPlayer.id, {
      chips: newChips,
      currentBet: newBet,
      status: playerStatus,
      hasActed: true,
    });
    
    const updatedPlayers = await storage.getGamePlayers(game.id);
    const stillActive = updatedPlayers.filter(p => p.status === "active" || p.status === "all_in");
    const notFolded = updatedPlayers.filter(p => p.status !== "folded");
    
    if (notFolded.length === 1) {
      const winner = notFolded[0];
      await storage.updateGamePlayer(winner.id, { chips: winner.chips + newPot });
      await storage.updateGame(game.id, { status: "finished", pot: 0 });
      
      const winnerUser = await storage.getUser(winner.userId!);
      if (winnerUser) {
        await storage.updateUser(winnerUser.id, { balance: winnerUser.balance + newPot });
        await storage.createTransaction({
          type: "game_win",
          amount: newPot,
          receiverId: winnerUser.id,
          description: `Won pot in ${game.name}`,
        });
      }
      
      return res.json({ success: true, winner: winner.id });
    }
    
    const allActed = stillActive.every(p => p.hasActed || p.status === "all_in");
    const betsEqual = stillActive.filter(p => p.status === "active").every(p => p.currentBet === newCurrentBet);
    
    if (allActed && betsEqual) {
      for (const p of updatedPlayers) {
        await storage.updateGamePlayer(p.id, { currentBet: 0, hasActed: false });
      }
      
      let deck = game.deck as string[];
      let communityCards = game.communityCards as string[] || [];
      let nextStage = game.stage;
      
      if (game.stage === "preflop") {
        const { cards, remainingDeck } = dealCards(deck as Card[], 3);
        deck = remainingDeck;
        communityCards = cards;
        nextStage = "flop";
      } else if (game.stage === "flop") {
        const { cards, remainingDeck } = dealCards(deck as Card[], 1);
        deck = remainingDeck;
        communityCards = [...communityCards, ...cards];
        nextStage = "turn";
      } else if (game.stage === "turn") {
        const { cards, remainingDeck } = dealCards(deck as Card[], 1);
        deck = remainingDeck;
        communityCards = [...communityCards, ...cards];
        nextStage = "river";
      } else if (game.stage === "river") {
        nextStage = "showdown";
        
        const playersForShowdown = notFolded.map(p => ({
          id: p.id,
          cards: p.cards as string[]
        }));
        
        const winners = determineWinners(playersForShowdown, communityCards);
        const winShare = Math.floor(newPot / winners.length);
        
        for (const winner of winners) {
          const winnerPlayer = updatedPlayers.find(p => p.id === winner.id);
          if (winnerPlayer) {
            await storage.updateGamePlayer(winnerPlayer.id, { chips: winnerPlayer.chips + winShare });
            if (winnerPlayer.userId) {
              const winnerUser = await storage.getUser(winnerPlayer.userId);
              if (winnerUser) {
                await storage.updateUser(winnerUser.id, { balance: winnerUser.balance + winShare });
                await storage.createTransaction({
                  type: "game_win",
                  amount: winShare,
                  receiverId: winnerUser.id,
                  description: `Won pot in ${game.name} with ${winner.hand.name}`,
                });
              }
            }
          }
        }
        
        await storage.updateGame(game.id, {
          status: "finished",
          stage: "showdown",
          communityCards,
          pot: 0,
          currentBet: 0,
        });
        
        return res.json({ success: true, winners: winners.map(w => w.id) });
      }
      
      const firstActive = stillActive.find(p => p.status === "active");
      const firstActiveIndex = firstActive ? updatedPlayers.findIndex(p => p.id === firstActive.id) : 0;
      
      await storage.updateGame(game.id, {
        stage: nextStage,
        deck,
        communityCards,
        pot: newPot,
        currentBet: 0,
        currentPlayerIndex: firstActiveIndex,
      });
    } else {
      let nextIndex = (game.currentPlayerIndex + 1) % updatedPlayers.length;
      let attempts = 0;
      while (updatedPlayers[nextIndex]?.status !== "active" && attempts < updatedPlayers.length) {
        nextIndex = (nextIndex + 1) % updatedPlayers.length;
        attempts++;
      }
      
      await storage.updateGame(game.id, {
        pot: newPot,
        currentBet: newCurrentBet,
        currentPlayerIndex: nextIndex,
      });
    }
    
    res.json({ success: true });
    
    processBotTurns(game.id);
  });

  async function processBotTurns(gameId: string): Promise<void> {
    const maxIterations = 20;
    let iterations = 0;
    
    while (iterations < maxIterations) {
      iterations++;
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      const game = await storage.getGame(gameId);
      if (!game || game.status !== "playing") break;
      
      const players = await storage.getGamePlayers(game.id);
      const currentPlayer = players[game.currentPlayerIndex];
      
      if (!currentPlayer || !currentPlayer.isBot) break;
      if (currentPlayer.status !== "active") break;
      
      const botAction = getBotAction(
        (currentPlayer.botDifficulty as BotDifficulty) || "medium",
        currentPlayer.cards as string[],
        (game.communityCards as string[]) || [],
        game.currentBet,
        currentPlayer.currentBet,
        currentPlayer.chips,
        game.pot
      );
      
      const callAmount = game.currentBet - currentPlayer.currentBet;
      let newBet = currentPlayer.currentBet;
      let newChips = currentPlayer.chips;
      let newPot = game.pot;
      let newCurrentBet = game.currentBet;
      let playerStatus = currentPlayer.status;
      
      switch (botAction.action) {
        case "fold":
          playerStatus = "folded";
          break;
        case "check":
          break;
        case "call":
          const actualCall = Math.min(callAmount, newChips);
          newChips -= actualCall;
          newBet += actualCall;
          newPot += actualCall;
          if (newChips === 0) playerStatus = "all_in";
          break;
        case "raise":
          const raiseAmount = botAction.amount || game.currentBet * 2;
          const totalToAdd = Math.min(raiseAmount - currentPlayer.currentBet, newChips);
          newChips -= totalToAdd;
          newBet = currentPlayer.currentBet + totalToAdd;
          newPot += totalToAdd;
          if (newChips === 0) {
            playerStatus = "all_in";
          }
          if (newBet > newCurrentBet) {
            newCurrentBet = newBet;
            for (const p of players) {
              if (p.id !== currentPlayer.id && p.status === "active") {
                await storage.updateGamePlayer(p.id, { hasActed: false });
              }
            }
          }
          break;
        case "all_in":
          newPot += newChips;
          newBet += newChips;
          if (newBet > newCurrentBet) {
            newCurrentBet = newBet;
            for (const p of players) {
              if (p.id !== currentPlayer.id && p.status === "active") {
                await storage.updateGamePlayer(p.id, { hasActed: false });
              }
            }
          }
          newChips = 0;
          playerStatus = "all_in";
          break;
      }
      
      await storage.updateGamePlayer(currentPlayer.id, {
        chips: newChips,
        currentBet: newBet,
        status: playerStatus,
        hasActed: true,
      });
      
      const updatedPlayers = await storage.getGamePlayers(game.id);
      const stillActive = updatedPlayers.filter(p => p.status === "active" || p.status === "all_in");
      const notFolded = updatedPlayers.filter(p => p.status !== "folded");
      
      if (notFolded.length === 1) {
        const winner = notFolded[0];
        await storage.updateGamePlayer(winner.id, { chips: winner.chips + newPot });
        await storage.updateGame(game.id, { status: "finished", pot: 0 });
        
        if (winner.userId) {
          const winnerUser = await storage.getUser(winner.userId);
          if (winnerUser) {
            await storage.updateUser(winnerUser.id, { balance: winnerUser.balance + newPot });
            await storage.createTransaction({
              type: "game_win",
              amount: newPot,
              receiverId: winnerUser.id,
              description: `Won pot in ${game.name}`,
            });
          }
        }
        break;
      }
      
      const allActed = stillActive.every(p => p.hasActed || p.status === "all_in");
      const betsEqual = stillActive.filter(p => p.status === "active").every(p => p.currentBet === newCurrentBet);
      
      if (allActed && betsEqual) {
        for (const p of updatedPlayers) {
          await storage.updateGamePlayer(p.id, { currentBet: 0, hasActed: false });
        }
        
        let deck = game.deck as string[];
        let communityCards = game.communityCards as string[] || [];
        let nextStage = game.stage;
        
        if (game.stage === "preflop") {
          const { cards, remainingDeck } = dealCards(deck as Card[], 3);
          deck = remainingDeck;
          communityCards = cards;
          nextStage = "flop";
        } else if (game.stage === "flop") {
          const { cards, remainingDeck } = dealCards(deck as Card[], 1);
          deck = remainingDeck;
          communityCards = [...communityCards, ...cards];
          nextStage = "turn";
        } else if (game.stage === "turn") {
          const { cards, remainingDeck } = dealCards(deck as Card[], 1);
          deck = remainingDeck;
          communityCards = [...communityCards, ...cards];
          nextStage = "river";
        } else if (game.stage === "river") {
          nextStage = "showdown";
          
          const playersForShowdown = notFolded.map(p => ({
            id: p.id,
            cards: p.cards as string[]
          }));
          
          const winners = determineWinners(playersForShowdown, communityCards);
          const winShare = Math.floor(newPot / winners.length);
          
          for (const winner of winners) {
            const winnerPlayer = updatedPlayers.find(p => p.id === winner.id);
            if (winnerPlayer) {
              await storage.updateGamePlayer(winnerPlayer.id, { chips: winnerPlayer.chips + winShare });
              if (winnerPlayer.userId) {
                const winnerUser = await storage.getUser(winnerPlayer.userId);
                if (winnerUser) {
                  await storage.updateUser(winnerUser.id, { balance: winnerUser.balance + winShare });
                  await storage.createTransaction({
                    type: "game_win",
                    amount: winShare,
                    receiverId: winnerUser.id,
                    description: `Won pot in ${game.name} with ${winner.hand.name}`,
                  });
                }
              }
            }
          }
          
          await storage.updateGame(game.id, {
            status: "finished",
            stage: "showdown",
            communityCards,
            pot: 0,
            currentBet: 0,
          });
          break;
        }
        
        const firstActive = stillActive.find(p => p.status === "active");
        const firstActiveIndex = firstActive ? updatedPlayers.findIndex(p => p.id === firstActive.id) : 0;
        
        await storage.updateGame(game.id, {
          stage: nextStage,
          deck,
          communityCards,
          pot: newPot,
          currentBet: 0,
          currentPlayerIndex: firstActiveIndex,
        });
      } else {
        let nextIndex = (game.currentPlayerIndex + 1) % updatedPlayers.length;
        let attempts = 0;
        while (updatedPlayers[nextIndex]?.status !== "active" && attempts < updatedPlayers.length) {
          nextIndex = (nextIndex + 1) % updatedPlayers.length;
          attempts++;
        }
        
        await storage.updateGame(game.id, {
          pot: newPot,
          currentBet: newCurrentBet,
          currentPlayerIndex: nextIndex,
        });
      }
    }
  }

  startDiscordBot();

  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });
  const gameConnections = new Map<string, Set<WebSocket>>();

  wss.on("connection", (ws, req) => {
    const url = new URL(req.url || "", `http://${req.headers.host}`);
    const gameId = url.searchParams.get("gameId");
    
    if (gameId) {
      if (!gameConnections.has(gameId)) {
        gameConnections.set(gameId, new Set());
      }
      gameConnections.get(gameId)!.add(ws);
      
      ws.on("close", () => {
        gameConnections.get(gameId)?.delete(ws);
      });
    }
    
    ws.on("message", async (data) => {
      try {
        const message = JSON.parse(data.toString());
        
        if (message.type === "game_action" && gameId) {
          const connections = gameConnections.get(gameId);
          if (connections) {
            const broadcast = JSON.stringify(message);
            connections.forEach(client => {
              if (client.readyState === WebSocket.OPEN) {
                client.send(broadcast);
              }
            });
          }
        }
      } catch (e) {
        console.error("WebSocket message error:", e);
      }
    });
  });

  return httpServer;
}
