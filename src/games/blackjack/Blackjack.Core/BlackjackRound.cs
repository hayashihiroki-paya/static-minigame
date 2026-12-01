namespace Blackjack.Core;

/// <summary>ラウンドの結果。ディーラーの手番はスタンド後に一度に処理します。</summary>
public enum BlackjackResult
{
    InProgress,
    PlayerWon,
    DealerWon,
    Push,
    PlayerBust,
    PlayerBlackjack,
    DealerBlackjack,
    BlackjackPush,
}

/// <summary>
/// 1ラウンドの全状態です。ルール関数は入力状態を書き換えず、新しい状態を返します。
/// 配列は内部でのみ作成し、移動のたびに必要な手札を複製します。
/// </summary>
public sealed record BlackjackRoundState(
    IReadOnlyList<PlayingCard> PlayerHand,
    IReadOnlyList<PlayingCard> DealerHand,
    IReadOnlyList<PlayingCard> RemainingDeck,
    BlackjackResult Result);
