import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

export default function RulesPage() {
  return (
    <div className="p-4 space-y-6">
      <div>
        <h1 className="text-2xl font-bold font-serif" data-testid="text-rules-title">ポーカールール</h1>
        <p className="text-muted-foreground">テキサスホールデムの基本ルール</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>ゲームの流れ</CardTitle>
        </CardHeader>
        <CardContent>
          <Accordion type="single" collapsible className="w-full">
            <AccordionItem value="basics">
              <AccordionTrigger>基本ルール</AccordionTrigger>
              <AccordionContent className="space-y-2 text-muted-foreground">
                <p>テキサスホールデムは、2枚の手札と5枚のコミュニティカードを使って最強の5枚の役を作るゲームです。</p>
                <p>各プレイヤーは2枚の手札を受け取り、ベッティングラウンドを経て5枚のコミュニティカードが公開されます。</p>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="betting">
              <AccordionTrigger>ベッティングラウンド</AccordionTrigger>
              <AccordionContent className="space-y-2 text-muted-foreground">
                <p><strong>プリフロップ:</strong> 手札が配られた後の最初のベッティング</p>
                <p><strong>フロップ:</strong> 3枚のコミュニティカードが公開された後</p>
                <p><strong>ターン:</strong> 4枚目のコミュニティカードが公開された後</p>
                <p><strong>リバー:</strong> 5枚目のコミュニティカードが公開された後</p>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="actions">
              <AccordionTrigger>アクション</AccordionTrigger>
              <AccordionContent className="space-y-2 text-muted-foreground">
                <p><strong>チェック:</strong> 現在のベットが0の場合、パスする</p>
                <p><strong>コール:</strong> 現在のベット額と同額を賭ける</p>
                <p><strong>レイズ:</strong> ベット額を上げる</p>
                <p><strong>フォールド:</strong> 手札を捨ててゲームから降りる</p>
                <p><strong>オールイン:</strong> 持っているチップを全額賭ける</p>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="hands">
              <AccordionTrigger>役の強さ（強い順）</AccordionTrigger>
              <AccordionContent className="space-y-2 text-muted-foreground">
                <p><strong>ロイヤルフラッシュ:</strong> A-K-Q-J-10の同じスート</p>
                <p><strong>ストレートフラッシュ:</strong> 連続した5枚の同じスート</p>
                <p><strong>フォーカード:</strong> 同じランク4枚</p>
                <p><strong>フルハウス:</strong> スリーカード + ワンペア</p>
                <p><strong>フラッシュ:</strong> 同じスート5枚</p>
                <p><strong>ストレート:</strong> 連続した5枚</p>
                <p><strong>スリーカード:</strong> 同じランク3枚</p>
                <p><strong>ツーペア:</strong> 2つのペア</p>
                <p><strong>ワンペア:</strong> 同じランク2枚</p>
                <p><strong>ハイカード:</strong> 役なし（最も高いカードで勝負）</p>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="blinds">
              <AccordionTrigger>ブラインド</AccordionTrigger>
              <AccordionContent className="space-y-2 text-muted-foreground">
                <p><strong>スモールブラインド (SB):</strong> ディーラーの左隣のプレイヤーが強制的に支払う小さなベット</p>
                <p><strong>ビッグブラインド (BB):</strong> SBの左隣のプレイヤーが強制的に支払う大きなベット（通常SBの2倍）</p>
                <p>ブラインドはゲームにアクションを促すために存在します。</p>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </CardContent>
      </Card>
    </div>
  );
}
