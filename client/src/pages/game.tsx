import { useEffect, useState, useCallback } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Game, GamePlayer, User } from "@shared/schema";
import { Coins, LogOut, Play, Users } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

type PlayerWithUser = GamePlayer & { user?: User };

interface GameData {
  game: Game;
  players: PlayerWithUser[];
}

const SEAT_POSITIONS = [
  { top: "85%", left: "50%", transform: "translateX(-50%)" },
  { top: "70%", left: "10%" },
  { top: "30%", left: "5%" },
  { top: "5%", left: "25%" },
  { top: "5%", left: "75%", transform: "translateX(-100%)" },
  { top: "30%", left: "95%", transform: "translateX(-100%)" },
  { top: "70%", left: "90%", transform: "translateX(-100%)" },
];

const CARD_SUITS: Record<string, { symbol: string; color: string; style?: React.CSSProperties }> = {
  hearts: { symbol: "\u2665", color: "", style: { color: "#ef4444" } },
  diamonds: { symbol: "\u2666", color: "", style: { color: "#ef4444" } },
  clubs: { symbol: "\u2663", color: "", style: { color: "#000000" } },
  spades: { symbol: "\u2660", color: "", style: { color: "#000000" } },
};

function parseCard(card: string): { rank: string; suit: string } {
  if (card.startsWith("10")) {
    return { rank: "10", suit: card.slice(2) };
  }
  return { rank: card[0], suit: card.slice(1) };
}

function PlayingCard({ card, faceDown = false, small = false }: { card?: string; faceDown?: boolean; small?: boolean }) {
  const size = small ? "w-10 h-14" : "w-14 h-20";
  
  if (faceDown || !card) {
    return (
      <motion.div
        initial={{ rotateY: 180, scale: 0.8 }}
        animate={{ rotateY: 0, scale: 1 }}
        className={`${size} rounded-md bg-gradient-to-br from-blue-600 to-blue-800 border-2 border-blue-400 shadow-lg flex items-center justify-center`}
      >
        <div className="w-6 h-8 rounded border border-blue-300 bg-blue-500/30" />
      </motion.div>
    );
  }
  
  const { rank, suit } = parseCard(card);
  const isRed = suit === "hearts" || suit === "diamonds";
  const cardColor = isRed ? "#dc2626" : "#171717";
  
  return (
    <motion.div
      initial={{ rotateY: -180, scale: 0.8 }}
      animate={{ rotateY: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 200 }}
      className={`${size} rounded-md border shadow-lg flex flex-col items-center justify-center p-1`}
      style={{ backgroundColor: "#ffffff" }}
    >
      <span 
        className={`font-bold ${small ? "text-sm" : "text-lg"}`} 
        style={{ color: cardColor }}
      >
        {rank}
      </span>
      <span 
        className={small ? "text-lg" : "text-2xl"} 
        style={{ color: cardColor }}
      >
        {CARD_SUITS[suit]?.symbol || "?"}
      </span>
    </motion.div>
  );
}

function PlayerSeat({ 
  player, 
  position, 
  isCurrentPlayer, 
  isDealer,
  showCards 
}: { 
  player?: PlayerWithUser; 
  position: number; 
  isCurrentPlayer: boolean;
  isDealer: boolean;
  showCards: boolean;
}) {
  const posStyle = SEAT_POSITIONS[position] || SEAT_POSITIONS[0];
  
  const getAvatarUrl = (user?: User) => {
    if (user?.avatar && user?.discordId) {
      return `https://cdn.discordapp.com/avatars/${user.discordId}/${user.avatar}.png`;
    }
    return undefined;
  };
  
  if (!player) {
    return (
      <div 
        className="absolute w-24 opacity-50"
        style={posStyle}
      >
        <div className="flex flex-col items-center gap-1 p-2 rounded-lg border-2 border-dashed border-muted-foreground/30">
          <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
            <Users className="w-5 h-5 text-muted-foreground" />
          </div>
          <span className="text-xs text-muted-foreground">Empty</span>
        </div>
      </div>
    );
  }
  
  return (
    <motion.div 
      className={`absolute w-28 ${isCurrentPlayer ? "z-10" : ""}`}
      style={posStyle}
      animate={isCurrentPlayer ? { scale: [1, 1.05, 1] } : {}}
      transition={{ repeat: Infinity, duration: 2 }}
    >
      <div className={`flex flex-col items-center gap-1 p-2 rounded-lg ${
        isCurrentPlayer ? "ring-2 ring-primary shadow-lg bg-primary/10" : "bg-background/80"
      } ${player.status === "folded" ? "opacity-50" : ""}`}>
        <div className="relative">
          <Avatar className="h-10 w-10 border-2 border-background">
            <AvatarImage src={getAvatarUrl(player.user)} />
            <AvatarFallback>{player.isBot ? "B" : player.user?.username?.[0]?.toUpperCase()}</AvatarFallback>
          </Avatar>
          {isDealer && (
            <Badge className="absolute -top-1 -right-1 h-5 w-5 p-0 flex items-center justify-center text-xs" variant="secondary">
              D
            </Badge>
          )}
        </div>
        <span className="text-xs font-medium truncate w-full text-center">
          {player.isBot ? player.botName : player.user?.username}
        </span>
        <div className="flex items-center gap-1 text-xs">
          <Coins className="w-3 h-3" />
          <span>{player.chips.toLocaleString()}</span>
        </div>
        {player.currentBet > 0 && (
          <Badge variant="outline" size="sm" className="text-xs">
            Bet: {player.currentBet}
          </Badge>
        )}
        {player.status === "folded" && (
          <Badge variant="destructive" size="sm">Folded</Badge>
        )}
        {player.status === "all_in" && (
          <Badge variant="default" size="sm">All-in</Badge>
        )}
        
        {player.cards && player.cards.length > 0 && (
          <div className="flex gap-1 mt-1">
            {player.cards.map((card, i) => (
              <PlayingCard key={i} card={showCards ? card : undefined} faceDown={!showCards} small />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

export default function GamePage() {
  const { id } = useParams<{ id: string }>();
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [raiseAmount, setRaiseAmount] = useState(0);
  const [ws, setWs] = useState<WebSocket | null>(null);

  const { data, isLoading, isFetching, refetch } = useQuery<GameData>({
    queryKey: ["/api/games", id],
    refetchInterval: 3000,
    staleTime: 1000,
  });

  const game = data?.game;
  const players = data?.players || [];
  const hasData = !!data;
  const myPlayer = players.find(p => p.userId === user?.id);
  const isMyTurn = game?.status === "playing" && 
    players[game.currentPlayerIndex]?.userId === user?.id;

  useEffect(() => {
    if (!id) return;
    
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws?gameId=${id}`;
    const socket = new WebSocket(wsUrl);
    
    socket.onopen = () => console.log("WebSocket connected");
    socket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.type === "game_update") {
        refetch();
      }
    };
    socket.onclose = () => console.log("WebSocket disconnected");
    
    setWs(socket);
    return () => socket.close();
  }, [id, refetch]);

  const sendAction = useCallback((action: string, amount?: number) => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ 
        type: "game_action", 
        action, 
        amount,
        playerId: myPlayer?.id 
      }));
    }
  }, [ws, myPlayer]);

  const leaveGameMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/games/${id}/leave`);
    },
    onSuccess: async () => {
      await refreshUser();
      queryClient.invalidateQueries({ queryKey: ["/api/games"] });
      setLocation("/");
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const startGameMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/games/${id}/start`);
    },
    onSuccess: () => {
      refetch();
      sendAction("game_started");
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const actionMutation = useMutation({
    mutationFn: async ({ action, amount }: { action: string; amount?: number }) => {
      return apiRequest("POST", `/api/games/${id}/action`, { action, amount });
    },
    onSuccess: () => {
      refetch();
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const handleAction = (action: string, amount?: number) => {
    actionMutation.mutate({ action, amount });
    sendAction(action, amount);
  };

  if (isLoading && !hasData) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <Skeleton className="w-full h-[600px] max-w-4xl mx-4" />
      </div>
    );
  }

  if (!game && !isFetching) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <Card className="p-8 text-center">
          <p className="text-muted-foreground mb-4">Game not found</p>
          <Button onClick={() => setLocation("/")} data-testid="button-back-lobby">
            Back to Lobby
          </Button>
        </Card>
      </div>
    );
  }

  if (!game) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <Skeleton className="w-full h-[600px] max-w-4xl mx-4" />
      </div>
    );
  }

  const callAmount = game.currentBet - (myPlayer?.currentBet || 0);
  const canCheck = callAmount === 0;
  const minRaise = game.currentBet + game.bigBlind;
  const maxRaise = myPlayer?.chips || 0;

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-xl font-bold font-serif" data-testid="text-game-title">{game.name}</h1>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Badge variant={game.status === "waiting" ? "outline" : "default"} size="sm">
                {game.status === "waiting" ? "Waiting" : game.status === "playing" ? game.stage : "Finished"}
              </Badge>
              <span>Blinds: {game.smallBlind}/{game.bigBlind}</span>
            </div>
          </div>
          <Button 
            variant="outline" 
            onClick={() => leaveGameMutation.mutate()}
            disabled={leaveGameMutation.isPending}
            data-testid="button-leave-game"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Leave
          </Button>
        </div>

        <Card className="relative overflow-hidden">
          <CardContent className="p-0">
            <div 
              className="relative w-full bg-gradient-to-b from-green-800 to-green-900 rounded-lg"
              style={{ paddingBottom: "60%" }}
            >
              <div 
                className="absolute inset-8 rounded-[100px] border-4 border-green-600 bg-green-700/50 shadow-inner"
                style={{ boxShadow: "inset 0 4px 20px rgba(0,0,0,0.3)" }}
              />
              
              <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-center">
                <div className="flex items-center justify-center gap-1 text-white mb-2">
                  <Coins className="w-5 h-5 text-yellow-400" />
                  <span className="text-2xl font-bold font-serif">{game.pot.toLocaleString()}</span>
                </div>
                
                <div className="flex gap-2 justify-center">
                  <AnimatePresence>
                    {game.communityCards?.map((card, i) => (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.2 }}
                      >
                        <PlayingCard card={card} />
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </div>

              {Array.from({ length: 7 }).map((_, i) => {
                const player = players.find(p => p.seatPosition === i);
                return (
                  <PlayerSeat
                    key={i}
                    player={player}
                    position={i}
                    isCurrentPlayer={game.status === "playing" && players[game.currentPlayerIndex]?.seatPosition === i}
                    isDealer={game.dealerPosition === i}
                    showCards={player?.userId === user?.id || game.stage === "showdown"}
                  />
                );
              })}
            </div>
          </CardContent>
        </Card>

        {myPlayer && (
          <Card>
            <CardContent className="p-4">
              {game.status === "waiting" ? (
                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <div className="text-sm text-muted-foreground">
                    Waiting for players... ({players.length}/{game.maxPlayers})
                  </div>
                  {players.length >= 2 && game.createdById === user?.id && (
                    <Button 
                      onClick={() => startGameMutation.mutate()}
                      disabled={startGameMutation.isPending}
                      data-testid="button-start-game"
                    >
                      <Play className="w-4 h-4 mr-2" />
                      Start Game
                    </Button>
                  )}
                </div>
              ) : game.status === "playing" && isMyTurn ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-muted-foreground">Your turn</span>
                    <span>|</span>
                    <span>Chips: {myPlayer.chips.toLocaleString()}</span>
                    <span>|</span>
                    <span>To call: {callAmount}</span>
                  </div>
                  
                  {!canCheck && callAmount < myPlayer.chips && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span>Raise to:</span>
                        <span>{raiseAmount || minRaise}</span>
                      </div>
                      <Slider
                        value={[raiseAmount || minRaise]}
                        onValueChange={([v]) => setRaiseAmount(v)}
                        min={minRaise}
                        max={maxRaise}
                        step={game.bigBlind}
                        className="w-full"
                      />
                    </div>
                  )}
                  
                  <div className="flex gap-2 flex-wrap">
                    <Button 
                      variant="destructive" 
                      onClick={() => handleAction("fold")}
                      disabled={actionMutation.isPending}
                      data-testid="button-fold"
                    >
                      Fold
                    </Button>
                    {canCheck ? (
                      <Button 
                        variant="outline" 
                        onClick={() => handleAction("check")}
                        disabled={actionMutation.isPending}
                        data-testid="button-check"
                      >
                        Check
                      </Button>
                    ) : (
                      <Button 
                        variant="outline" 
                        onClick={() => handleAction("call")}
                        disabled={actionMutation.isPending || callAmount > myPlayer.chips}
                        data-testid="button-call"
                      >
                        Call {callAmount}
                      </Button>
                    )}
                    <Button 
                      onClick={() => handleAction("raise", raiseAmount || minRaise)}
                      disabled={actionMutation.isPending || minRaise > myPlayer.chips}
                      data-testid="button-raise"
                    >
                      Raise to {raiseAmount || minRaise}
                    </Button>
                    <Button 
                      variant="secondary"
                      onClick={() => handleAction("all_in")}
                      disabled={actionMutation.isPending}
                      data-testid="button-allin"
                    >
                      All-in {myPlayer.chips}
                    </Button>
                  </div>
                </div>
              ) : game.status === "playing" ? (
                <div className="text-center text-muted-foreground">
                  Waiting for {players[game.currentPlayerIndex]?.user?.username || "other player"}'s action...
                </div>
              ) : (
                <div className="text-center">
                  <p className="text-lg font-semibold">Game Over</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
