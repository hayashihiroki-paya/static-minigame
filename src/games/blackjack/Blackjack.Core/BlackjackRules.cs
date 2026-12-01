namespace Blackjack.Core;

/// <summary>
/// ブラックジャックのカードと状態遷移を扱います。
/// 画面やBlazorに依存しないため、同じ規則をxUnitから直接確認できます。
/// </summary>
public static class BlackjackRules
{
    public const int TargetScore = 21;
    public const int DealerStandScore = 17;
    public const int StandardDeckSize = 52;

    /// <summary>各スートに13ランクを1枚ずつ持つ標準52枚を新しく作ります。</summary>
    public static IReadOnlyList<PlayingCard> CreateStandardDeck()
    {
        return Enum.GetValues<CardSuit>()
            .SelectMany(suit => Enum.GetValues<CardRank>().Select(rank => new PlayingCard(suit, rank)))
            .ToArray();
    }

    /// <summary>
    /// Fisher–Yates法で山札を混ぜたコピーを返します。
    /// i番目と0〜i番目のどれかを交換すると、各順列を等しい確率で選べます。
    /// </summary>
    public static IReadOnlyList<PlayingCard> CreateShuffledDeck(Random? random = null)
    {
        var deck = CreateStandardDeck().ToArray();
        var source = random ?? Random.Shared;

        for (var index = deck.Length - 1; index > 0; index--)
        {
            var swapIndex = source.Next(index + 1);
            (deck[index], deck[swapIndex]) = (deck[swapIndex], deck[index]);
        }

        return deck;
    }

    /// <summary>
    /// 配られた順番の山札からプレイヤーとディーラーへ交互に2枚ずつ配ります。
    /// 山札の順序を引数で受け取ることで、テストでは配札を再現できます。
    /// </summary>
    public static BlackjackRoundState StartRound(IReadOnlyList<PlayingCard> shuffledDeck)
    {
        ValidateDeck(shuffledDeck);

        var playerHand = new[] { shuffledDeck[0], shuffledDeck[2] };
        var dealerHand = new[] { shuffledDeck[1], shuffledDeck[3] };
        var remainingDeck = shuffledDeck.Skip(4).ToArray();

        var playerHasBlackjack = IsBlackjack(playerHand);
        var dealerHasBlackjack = IsBlackjack(dealerHand);
        var result = (playerHasBlackjack, dealerHasBlackjack) switch
        {
            (true, true) => BlackjackResult.BlackjackPush,
            (true, false) => BlackjackResult.PlayerBlackjack,
            (false, true) => BlackjackResult.DealerBlackjack,
            _ => BlackjackResult.InProgress,
        };

        return new BlackjackRoundState(playerHand, dealerHand, remainingDeck, result);
    }

    /// <summary>
    /// Aをまず1として合計し、21を超えない場合にだけ11として数え直します。
    /// Aが複数枚あっても、加点10を使えるのは最大1枚です。
    /// </summary>
    public static int CalculateHandValue(IReadOnlyCollection<PlayingCard> hand)
    {
        ArgumentNullException.ThrowIfNull(hand);

        var total = 0;
        var aceCount = 0;

        foreach (var card in hand)
        {
            total += card.HardValue;
            if (card.Rank == CardRank.Ace)
            {
                aceCount++;
            }
        }

        // Aを11として扱う加点は10点です。合計が21以下に収まる時だけ加えます。
        if (aceCount > 0 && total + 10 <= TargetScore)
        {
            total += 10;
        }

        return total;
    }

    /// <summary>プレイヤーが1枚引きます。21到達時は自動的にディーラーの手番へ進みます。</summary>
    public static BlackjackRoundState Hit(BlackjackRoundState state)
    {
        ArgumentNullException.ThrowIfNull(state);

        if (state.Result != BlackjackResult.InProgress || state.RemainingDeck.Count == 0)
        {
            return state;
        }

        var playerHand = state.PlayerHand.Append(state.RemainingDeck[0]).ToArray();
        var remainingDeck = state.RemainingDeck.Skip(1).ToArray();
        var updatedState = new BlackjackRoundState(
            playerHand,
            state.DealerHand,
            remainingDeck,
            BlackjackResult.InProgress);

        var playerTotal = CalculateHandValue(playerHand);
        if (playerTotal > TargetScore)
        {
            return updatedState with { Result = BlackjackResult.PlayerBust };
        }

        if (playerTotal == TargetScore)
        {
            // 21なら追加で引く必要がないため、スタンドと同じディーラー処理へ進めます。
            return PlayDealerTurn(updatedState);
        }

        return updatedState;
    }

    /// <summary>プレイヤーの手札を確定し、ディーラーが17以上になるまで引きます。</summary>
    public static BlackjackRoundState Stand(BlackjackRoundState state)
    {
        ArgumentNullException.ThrowIfNull(state);

        if (state.Result != BlackjackResult.InProgress)
        {
            return state;
        }

        return PlayDealerTurn(state);
    }

    private static BlackjackRoundState PlayDealerTurn(BlackjackRoundState state)
    {
        var dealerHand = state.DealerHand.ToList();
        var remainingDeck = state.RemainingDeck.ToList();

        // 引くたびにAを含む合計を再計算し、17に達したらそこで止めます。
        while (CalculateHandValue(dealerHand) < DealerStandScore && remainingDeck.Count > 0)
        {
            dealerHand.Add(remainingDeck[0]);
            remainingDeck.RemoveAt(0);
        }

        var playerTotal = CalculateHandValue(state.PlayerHand);
        var dealerTotal = CalculateHandValue(dealerHand);
        var result = dealerTotal > TargetScore
            ? BlackjackResult.PlayerWon
            : playerTotal > dealerTotal
                ? BlackjackResult.PlayerWon
                : playerTotal < dealerTotal
                    ? BlackjackResult.DealerWon
                    : BlackjackResult.Push;

        return new BlackjackRoundState(state.PlayerHand, dealerHand.ToArray(), remainingDeck.ToArray(), result);
    }

    private static bool IsBlackjack(IReadOnlyCollection<PlayingCard> hand)
    {
        return hand.Count == 2 && CalculateHandValue(hand) == TargetScore;
    }

    private static void ValidateDeck(IReadOnlyList<PlayingCard> deck)
    {
        ArgumentNullException.ThrowIfNull(deck);

        // 52枚がすべて異なり、定義済みのスートとランクでできていることを確認します。
        var isStandardDeck = deck.Count == StandardDeckSize
            && deck.Distinct().Count() == StandardDeckSize
            && deck.All(card => Enum.IsDefined(card.Suit) && Enum.IsDefined(card.Rank));

        if (!isStandardDeck)
        {
            throw new ArgumentException("山札は重複のない標準52枚である必要があります。", nameof(deck));
        }
    }
}
