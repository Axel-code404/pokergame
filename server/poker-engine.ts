export type Suit = 'hearts' | 'diamonds' | 'clubs' | 'spades';
export type Rank = '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K' | 'A';
export type Card = `${Rank}${Suit}`;

const SUITS: Suit[] = ['hearts', 'diamonds', 'clubs', 'spades'];
const RANKS: Rank[] = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const RANK_VALUES: Record<Rank, number> = {
  '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10,
  'J': 11, 'Q': 12, 'K': 13, 'A': 14
};

export interface HandRank {
  rank: number;
  name: string;
  highCards: number[];
}

export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push(`${rank}${suit}` as Card);
    }
  }
  return deck;
}

export function shuffleDeck(deck: Card[]): Card[] {
  const shuffled = [...deck];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export function parseCard(card: string): { rank: Rank; suit: Suit; value: number } {
  let rank: Rank;
  let suit: Suit;
  
  if (card.length === 2) {
    rank = card[0] as Rank;
    suit = card.slice(1) as Suit;
  } else {
    rank = card.slice(0, 2) as Rank;
    suit = card.slice(2) as Suit;
  }
  
  const suitMap: Record<string, Suit> = {
    'h': 'hearts', 'hearts': 'hearts',
    'd': 'diamonds', 'diamonds': 'diamonds', 
    'c': 'clubs', 'clubs': 'clubs',
    's': 'spades', 'spades': 'spades'
  };
  
  suit = suitMap[suit] || suit;
  
  return { rank, suit, value: RANK_VALUES[rank] || 0 };
}

function getCombinations<T>(arr: T[], k: number): T[][] {
  const result: T[][] = [];
  
  function backtrack(start: number, current: T[]) {
    if (current.length === k) {
      result.push([...current]);
      return;
    }
    for (let i = start; i < arr.length; i++) {
      current.push(arr[i]);
      backtrack(i + 1, current);
      current.pop();
    }
  }
  
  backtrack(0, []);
  return result;
}

export function evaluateHand(cards: string[]): HandRank {
  if (cards.length < 5) {
    return { rank: 0, name: 'Invalid', highCards: [] };
  }
  
  const allCombinations = getCombinations(cards, 5);
  let bestHand: HandRank = { rank: 0, name: 'High Card', highCards: [] };
  
  for (const combo of allCombinations) {
    const hand = evaluateFiveCards(combo);
    if (hand.rank > bestHand.rank || 
        (hand.rank === bestHand.rank && compareHighCards(hand.highCards, bestHand.highCards) > 0)) {
      bestHand = hand;
    }
  }
  
  return bestHand;
}

function evaluateFiveCards(cards: string[]): HandRank {
  const parsed = cards.map(parseCard);
  const values = parsed.map(c => c.value).sort((a, b) => b - a);
  const suits = parsed.map(c => c.suit);
  
  const isFlush = suits.every(s => s === suits[0]);
  const isStraight = checkStraight(values);
  const isLowStraight = checkLowStraight(values);
  
  const valueCounts = new Map<number, number>();
  for (const v of values) {
    valueCounts.set(v, (valueCounts.get(v) || 0) + 1);
  }
  
  const counts = Array.from(valueCounts.entries()).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return b[0] - a[0];
  });
  
  if (isFlush && isStraight && values[0] === 14) {
    return { rank: 10, name: 'Royal Flush', highCards: values };
  }
  
  if (isFlush && (isStraight || isLowStraight)) {
    const highCards = isLowStraight ? [5, 4, 3, 2, 1] : values;
    return { rank: 9, name: 'Straight Flush', highCards };
  }
  
  if (counts[0][1] === 4) {
    return { rank: 8, name: 'Four of a Kind', highCards: [counts[0][0], counts[1][0]] };
  }
  
  if (counts[0][1] === 3 && counts[1][1] === 2) {
    return { rank: 7, name: 'Full House', highCards: [counts[0][0], counts[1][0]] };
  }
  
  if (isFlush) {
    return { rank: 6, name: 'Flush', highCards: values };
  }
  
  if (isStraight) {
    return { rank: 5, name: 'Straight', highCards: values };
  }
  
  if (isLowStraight) {
    return { rank: 5, name: 'Straight', highCards: [5, 4, 3, 2, 1] };
  }
  
  if (counts[0][1] === 3) {
    const kickers = counts.slice(1).map(c => c[0]).sort((a, b) => b - a);
    return { rank: 4, name: 'Three of a Kind', highCards: [counts[0][0], ...kickers] };
  }
  
  if (counts[0][1] === 2 && counts[1][1] === 2) {
    const pairs = [counts[0][0], counts[1][0]].sort((a, b) => b - a);
    return { rank: 3, name: 'Two Pair', highCards: [...pairs, counts[2][0]] };
  }
  
  if (counts[0][1] === 2) {
    const kickers = counts.slice(1).map(c => c[0]).sort((a, b) => b - a);
    return { rank: 2, name: 'One Pair', highCards: [counts[0][0], ...kickers] };
  }
  
  return { rank: 1, name: 'High Card', highCards: values };
}

function checkStraight(values: number[]): boolean {
  const sorted = [...new Set(values)].sort((a, b) => b - a);
  if (sorted.length < 5) return false;
  
  for (let i = 0; i < sorted.length - 4; i++) {
    let consecutive = true;
    for (let j = 0; j < 4; j++) {
      if (sorted[i + j] - sorted[i + j + 1] !== 1) {
        consecutive = false;
        break;
      }
    }
    if (consecutive) return true;
  }
  return false;
}

function checkLowStraight(values: number[]): boolean {
  const sorted = [...new Set(values)].sort((a, b) => a - b);
  return sorted.includes(14) && sorted.includes(2) && sorted.includes(3) && 
         sorted.includes(4) && sorted.includes(5);
}

function compareHighCards(a: number[], b: number[]): number {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

export function compareHands(hand1: HandRank, hand2: HandRank): number {
  if (hand1.rank !== hand2.rank) {
    return hand1.rank - hand2.rank;
  }
  return compareHighCards(hand1.highCards, hand2.highCards);
}

export function determineWinners(
  players: { id: string; cards: string[] }[],
  communityCards: string[]
): { id: string; hand: HandRank }[] {
  const results = players.map(player => ({
    id: player.id,
    hand: evaluateHand([...player.cards, ...communityCards])
  }));
  
  results.sort((a, b) => compareHands(b.hand, a.hand));
  
  const winners: { id: string; hand: HandRank }[] = [results[0]];
  for (let i = 1; i < results.length; i++) {
    if (compareHands(results[i].hand, results[0].hand) === 0) {
      winners.push(results[i]);
    } else {
      break;
    }
  }
  
  return winners;
}

export function getHandName(cards: string[], communityCards: string[]): string {
  const hand = evaluateHand([...cards, ...communityCards]);
  return hand.name;
}

export function dealCards(deck: Card[], count: number): { cards: Card[]; remainingDeck: Card[] } {
  return {
    cards: deck.slice(0, count),
    remainingDeck: deck.slice(count)
  };
}

export type BotDifficulty = 'easy' | 'medium' | 'hard';

export function getBotAction(
  difficulty: BotDifficulty,
  holeCards: string[],
  communityCards: string[],
  currentBet: number,
  playerBet: number,
  chips: number,
  pot: number
): { action: 'fold' | 'check' | 'call' | 'raise' | 'all_in'; amount?: number } {
  const callAmount = currentBet - playerBet;
  const canCheck = callAmount === 0;
  
  if (difficulty === 'easy') {
    const random = Math.random();
    if (canCheck) {
      return random < 0.7 ? { action: 'check' } : { action: 'raise', amount: currentBet + 20 };
    }
    if (random < 0.3) return { action: 'fold' };
    if (random < 0.8) return { action: 'call' };
    return { action: 'raise', amount: currentBet * 2 };
  }
  
  const handStrength = communityCards.length >= 3 
    ? evaluateHand([...holeCards, ...communityCards]).rank / 10
    : evaluatePreflop(holeCards);
  
  if (difficulty === 'medium') {
    if (canCheck) {
      if (handStrength > 0.6) return { action: 'raise', amount: pot * 0.5 + currentBet };
      return { action: 'check' };
    }
    
    const potOdds = callAmount / (pot + callAmount);
    if (handStrength > potOdds + 0.1) return { action: 'call' };
    if (handStrength > potOdds + 0.3) return { action: 'raise', amount: pot * 0.75 + currentBet };
    return { action: 'fold' };
  }
  
  if (canCheck) {
    if (handStrength > 0.7) {
      const raiseAmount = Math.min(pot * 0.75, chips);
      return { action: 'raise', amount: raiseAmount + currentBet };
    }
    if (handStrength > 0.4 && Math.random() < 0.3) {
      return { action: 'raise', amount: pot * 0.5 + currentBet };
    }
    return { action: 'check' };
  }
  
  const potOdds = callAmount / (pot + callAmount);
  const impliedOdds = handStrength * 1.2;
  
  if (impliedOdds > potOdds + 0.2) {
    if (handStrength > 0.8 && chips > callAmount * 3) {
      return { action: 'raise', amount: pot + currentBet };
    }
    return { action: 'call' };
  }
  
  if (impliedOdds > potOdds) {
    return Math.random() < 0.7 ? { action: 'call' } : { action: 'fold' };
  }
  
  return { action: 'fold' };
}

function evaluatePreflop(cards: string[]): number {
  if (cards.length < 2) return 0.2;
  
  const parsed = cards.map(parseCard);
  const v1 = parsed[0].value;
  const v2 = parsed[1].value;
  const suited = parsed[0].suit === parsed[1].suit;
  const gap = Math.abs(v1 - v2);
  
  let score = 0;
  
  if (v1 === v2) {
    score = 0.5 + (v1 / 14) * 0.5;
  } else {
    score = ((v1 + v2) / 28) * 0.4;
  }
  
  if (suited) score += 0.1;
  if (gap <= 2) score += 0.05;
  if (v1 >= 12 && v2 >= 12) score += 0.15;
  
  return Math.min(1, score);
}
