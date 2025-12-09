import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { Transaction } from "@shared/schema";
import { ArrowUpRight, ArrowDownLeft, Gift, Minus, Trophy, XCircle, Coins } from "lucide-react";
import { format } from "date-fns";

const typeConfig: Record<string, { label: string; icon: any; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  send: { label: "送金", icon: ArrowUpRight, variant: "destructive" },
  receive: { label: "受取", icon: ArrowDownLeft, variant: "default" },
  admin_grant: { label: "付与", icon: Gift, variant: "default" },
  admin_deduct: { label: "減額", icon: Minus, variant: "destructive" },
  game_win: { label: "勝利", icon: Trophy, variant: "default" },
  game_loss: { label: "敗北", icon: XCircle, variant: "destructive" },
  buy_in: { label: "バイイン", icon: Coins, variant: "secondary" },
};

export default function HistoryPage() {
  const { data: transactions, isLoading } = useQuery<Transaction[]>({
    queryKey: ["/api/transactions"],
  });

  return (
    <div className="p-4 space-y-6">
      <div>
        <h1 className="text-2xl font-bold font-serif" data-testid="text-history-title">取引履歴</h1>
        <p className="text-muted-foreground">送金、受取、ゲーム結果の履歴</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>履歴一覧</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-16" />
              ))}
            </div>
          ) : transactions && transactions.length > 0 ? (
            <ScrollArea className="h-[500px]">
              <div className="space-y-3">
                {transactions.map((tx) => {
                  const config = typeConfig[tx.type] || { label: tx.type, icon: Coins, variant: "outline" as const };
                  const Icon = config.icon;
                  const isPositive = ["receive", "admin_grant", "game_win"].includes(tx.type);

                  return (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between p-3 rounded-md bg-muted/50"
                      data-testid={`row-transaction-${tx.id}`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-full ${isPositive ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <Badge variant={config.variant} size="sm">{config.label}</Badge>
                          </div>
                          {tx.description && (
                            <p className="text-sm text-muted-foreground mt-1">{tx.description}</p>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <p className={`font-semibold ${isPositive ? "text-primary" : "text-destructive"}`}>
                          {isPositive ? "+" : "-"}{tx.amount.toLocaleString()}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(tx.createdAt), "MM/dd HH:mm")}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              まだ取引履歴がありません
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
