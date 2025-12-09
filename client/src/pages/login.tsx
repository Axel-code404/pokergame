import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SiDiscord } from "react-icons/si";
import { Loader2 } from "lucide-react";

export default function LoginPage() {
  const { login, isLoading, user, isAuthenticated } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (user?.isBanned) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="text-destructive">アカウントがBANされています</CardTitle>
            <CardDescription>
              あなたのアカウントは管理者によりBANされました。
              詳細については管理者にお問い合わせください。
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-2">
          <CardTitle className="text-3xl font-bold font-serif">Poker Online</CardTitle>
          <CardDescription>
            Discordアカウントでログインして、オンラインポーカーを楽しもう
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button
            onClick={login}
            className="w-full gap-2"
            size="lg"
            data-testid="button-discord-login"
          >
            <SiDiscord className="h-5 w-5" />
            Discordでログイン
          </Button>
          <p className="text-xs text-muted-foreground text-center">
            ログインすると10,000チップが付与されます
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
