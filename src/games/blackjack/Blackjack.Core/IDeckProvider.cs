namespace Blackjack.Core;

/// <summary>
/// ラウンド開始時の山札を渡す境界です。
/// 画面テストでは固定順の山札を注入し、ランダムな初期手札で結果が揺れるのを防ぎます。
/// </summary>
public interface IDeckProvider
{
    IReadOnlyList<PlayingCard> CreateShuffledDeck();
}
