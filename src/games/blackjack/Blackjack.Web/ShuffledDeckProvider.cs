using Blackjack.Core;

namespace Blackjack.Web;

/// <summary>利用者向けのラウンドに、毎回シャッフルした山札を渡します。</summary>
public sealed class ShuffledDeckProvider : IDeckProvider
{
    public IReadOnlyList<PlayingCard> CreateShuffledDeck()
    {
        return BlackjackRules.CreateShuffledDeck();
    }
}
