import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { LobbyGame } from "@shared/schema";
import { Plus, Users, Bot, Coins } from "lucide-react";

export default function LobbyPage() {
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [selectedGame, setSelectedGame] = useState<LobbyGame | null>(null);
  const [buyInAmount, setBuyInAmount] = useState("");

  const [newGame, setNewGame] = useState({
    name: "",
    maxPlayers: "6",
    smallBlind: "10",
    bigBlind: "20",
    minBuyIn: "200",
    maxBuyIn: "2000",
    gameMode: "multiplayer",
  });

  const { data: games, isLoading } = useQuery<LobbyGame[]>({
    queryKey: ["/api/games"],
  });

  const createGameMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/games", {
        name: newGame.name || `${user?.username}'s Table`,
        maxPlayers: parseInt(newGame.maxPlayers),
        smallBlind: parseInt(newGame.smallBlind),
        bigBlind: parseInt(newGame.bigBlind),
        minBuyIn: parseInt(newGame.minBuyIn),
        maxBuyIn: parseInt(newGame.maxBuyIn),
        gameMode: newGame.gameMode,
      });
      return res.json();
    },
    onSuccess: async (game: any) => {
      setCreateOpen(false);
      queryClient.invalidateQueries({ queryKey: ["/api/games"] });
      setSelectedGame({
        id: game.id,
        name: game.name,
        status: game.status,
        gameMode: game.gameMode,
        maxPlayers: game.maxPlayers,
        currentPlayers: 0,
        smallBlind: game.smallBlind,
        bigBlind: game.bigBlind,
        minBuyIn: game.minBuyIn,
        maxBuyIn: game.maxBuyIn,
      });
      setBuyInAmount(game.minBuyIn.toString());
      setJoinOpen(true);
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const joinGameMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/games/${selectedGame?.id}/join`, {
        buyIn: parseInt(buyInAmount),
      });
      return res.json();
    },
    onSuccess: async () => {
      setJoinOpen(false);
      await refreshUser();
      queryClient.invalidateQueries({ queryKey: ["/api/games"] });
      setLocation(`/game/${selectedGame?.id}`);
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const handleJoinClick = (game: LobbyGame) => {
    setSelectedGame(game);
    setBuyInAmount(game.minBuyIn.toString());
    setJoinOpen(true);
  };

  return (
    <div className="p-4 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold font-serif" data-testid="text-lobby-title">Game Lobby</h1>
          <p className="text-muted-foreground">テーブルを選んで参加しよう</p>
        </div>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-create-game">
              <Plus className="w-4 h-4 mr-2" />
              テーブル作成
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>新しいテーブルを作成</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="name">テーブル名</Label>
                <Input
                  id="name"
                  placeholder={`${user?.username}'s Table`}
                  value={newGame.name}
                  onChange={(e) => setNewGame({ ...newGame, name: e.target.value })}
                  data-testid="input-table-name"
                />
              </div>
              <div>
                <Label htmlFor="gameMode">ゲームモード</Label>
                <Select value={newGame.gameMode} onValueChange={(v) => setNewGame({ ...newGame, gameMode: v })}>
                  <SelectTrigger data-testid="select-game-mode">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="multiplayer">マルチプレイヤー</SelectItem>
                    <SelectItem value="bot">BOT対戦</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="smallBlind">SB</Label>
                  <Input
                    id="smallBlind"
                    type="number"
                    value={newGame.smallBlind}
                    onChange={(e) => setNewGame({ ...newGame, smallBlind: e.target.value })}
                    data-testid="input-small-blind"
                  />
                </div>
                <div>
                  <Label htmlFor="bigBlind">BB</Label>
                  <Input
                    id="bigBlind"
                    type="number"
                    value={newGame.bigBlind}
                    onChange={(e) => setNewGame({ ...newGame, bigBlind: e.target.value })}
                    data-testid="input-big-blind"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="minBuyIn">最小バイイン</Label>
                  <Input
                    id="minBuyIn"
                    type="number"
                    value={newGame.minBuyIn}
                    onChange={(e) => setNewGame({ ...newGame, minBuyIn: e.target.value })}
                    data-testid="input-min-buyin"
                  />
                </div>
                <div>
                  <Label htmlFor="maxBuyIn">最大バイイン</Label>
                  <Input
                    id="maxBuyIn"
                    type="number"
                    value={newGame.maxBuyIn}
                    onChange={(e) => setNewGame({ ...newGame, maxBuyIn: e.target.value })}
                    data-testid="input-max-buyin"
                  />
                </div>
              </div>
              <Button
                onClick={() => createGameMutation.mutate()}
                disabled={createGameMutation.isPending}
                className="w-full"
                data-testid="button-confirm-create"
              >
                作成
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Dialog open={joinOpen} onOpenChange={setJoinOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>テーブルに参加</DialogTitle>
          </DialogHeader>
          {selectedGame && (
            <div className="space-y-4">
              <div className="text-sm text-muted-foreground">
                <p>テーブル: {selectedGame.name}</p>
                <p>ブラインド: {selectedGame.smallBlind}/{selectedGame.bigBlind}</p>
                <p>バイイン: {selectedGame.minBuyIn} - {selectedGame.maxBuyIn}</p>
                <p>あなたの残高: {user?.balance?.toLocaleString()}</p>
              </div>
              <div>
                <Label htmlFor="buyIn">バイイン金額</Label>
                <Input
                  id="buyIn"
                  type="number"
                  min={selectedGame.minBuyIn}
                  max={Math.min(selectedGame.maxBuyIn, user?.balance || 0)}
                  value={buyInAmount}
                  onChange={(e) => setBuyInAmount(e.target.value)}
                  data-testid="input-buyin-amount"
                />
              </div>
              <Button
                onClick={() => joinGameMutation.mutate()}
                disabled={joinGameMutation.isPending}
                className="w-full"
                data-testid="button-confirm-join"
              >
                参加する
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : games && games.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {games.map((game) => (
            <Card key={game.id} className="hover-elevate cursor-pointer" onClick={() => handleJoinClick(game)} data-testid={`card-game-${game.id}`}>
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
                <CardTitle className="text-lg">{game.name}</CardTitle>
                <Badge variant={game.gameMode === "bot" ? "secondary" : "default"} size="sm">
                  {game.gameMode === "bot" ? <Bot className="w-3 h-3 mr-1" /> : <Users className="w-3 h-3 mr-1" />}
                  {game.gameMode === "bot" ? "BOT" : "PvP"}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">プレイヤー</span>
                  <span>{game.currentPlayers}/{game.maxPlayers}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">ブラインド</span>
                  <span>{game.smallBlind}/{game.bigBlind}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">バイイン</span>
                  <span className="flex items-center gap-1">
                    <Coins className="w-3 h-3" />
                    {game.minBuyIn} - {game.maxBuyIn}
                  </span>
                </div>
                <Badge variant={game.status === "waiting" ? "outline" : "secondary"} size="sm">
                  {game.status === "waiting" ? "待機中" : "プレイ中"}
                </Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <p className="text-muted-foreground mb-4">現在アクティブなテーブルはありません</p>
            <Button onClick={() => setCreateOpen(true)} data-testid="button-create-first-game">
              <Plus className="w-4 h-4 mr-2" />
              最初のテーブルを作成
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
