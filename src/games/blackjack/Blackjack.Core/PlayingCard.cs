namespace Blackjack.Core;

/// <summary>標準的なトランプの4種類のスートです。</summary>
public enum CardSuit
{
    Clubs,
    Diamonds,
    Hearts,
    Spades,
}

/// <summary>ジョーカーを含まない、標準52枚のカードのランクです。</summary>
public enum CardRank
{
    Two = 2,
    Three,
    Four,
    Five,
    Six,
    Seven,
    Eight,
    Nine,
    Ten,
    Jack,
    Queen,
    King,
    Ace,
}

/// <summary>
/// 1枚のカードをスートとランクの組で表します。
/// record structにすると、テストでカードを値として比較しやすくなります。
/// </summary>
public readonly record struct PlayingCard(CardSuit Suit, CardRank Rank)
{
    /// <summary>絵札は10、Aは計算時の基準値1として扱います。</summary>
    public int HardValue => Rank switch
    {
        CardRank.Ace => 1,
        CardRank.Jack or CardRank.Queen or CardRank.King => 10,
        _ => (int)Rank,
    };

    public string RankLabel => Rank switch
    {
        CardRank.Ace => "A",
        CardRank.Jack => "J",
        CardRank.Queen => "Q",
        CardRank.King => "K",
        _ => ((int)Rank).ToString(),
    };

    public string SuitSymbol => Suit switch
    {
        CardSuit.Clubs => "♣",
        CardSuit.Diamonds => "♦",
        CardSuit.Hearts => "♥",
        CardSuit.Spades => "♠",
        _ => "?",
    };

    public string SuitName => Suit switch
    {
        CardSuit.Clubs => "クラブ",
        CardSuit.Diamonds => "ダイヤ",
        CardSuit.Hearts => "ハート",
        CardSuit.Spades => "スペード",
        _ => "不明なスート",
    };

    /// <summary>記号だけに頼らないカード名を読み上げソフトへ渡します。</summary>
    public string AccessibleName => $"{SuitName}の{RankLabel}";

    /// <summary>赤色だけで識別しない表示を保ちつつ、赤スートの装飾に使います。</summary>
    public bool IsRed => Suit is CardSuit.Diamonds or CardSuit.Hearts;
}
