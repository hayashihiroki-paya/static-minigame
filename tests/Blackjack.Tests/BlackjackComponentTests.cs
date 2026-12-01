using Blackjack.Core;
using Blackjack.Web;
using Bunit;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Blackjack.Tests;

/// <summary>
/// bUnitでBlazorコンポーネントを描画し、クリック後の画面変化をブラウザーなしで確認します。
/// 固定順の山札を注入するため、初期手札の違いでテスト結果が揺れません。
/// </summary>
public sealed class BlackjackComponentTests : BunitContext
{
    public BlackjackComponentTests()
    {
        Services.AddSingleton<IDeckProvider>(new FixedDeckProvider(CreateOrdinaryDeck()));
    }

    [Fact]
    public void ShowsTwoCardsAndKeepsTheDealersSecondCardHiddenAtStart()
    {
        var cut = Render<App>();

        Assert.Equal(2, cut.FindAll("[data-testid='player-card']").Count);
        Assert.Equal(2, cut.FindAll("[data-testid='dealer-card']").Count);
        Assert.Contains("裏向き", cut.Find("[data-testid='dealer-card'][aria-label='ディーラーの裏向きのカード']").GetAttribute("aria-label"));
        Assert.Equal("合計: 17", cut.Find("[data-testid='player-total']").TextContent);
        Assert.Equal("合計: 不明", cut.Find("[data-testid='dealer-total']").TextContent);
        Assert.False(cut.Find("[data-testid='hit']").HasAttribute("disabled"));
    }

    [Fact]
    public void HitButtonAddsACardAndKeepsTheDealersCardHidden()
    {
        var cut = Render<App>();

        cut.Find("[data-testid='hit']").Click();

        Assert.Equal(3, cut.FindAll("[data-testid='player-card']").Count);
        Assert.Equal("合計: 19", cut.Find("[data-testid='player-total']").TextContent);
        Assert.Equal(2, cut.FindAll("[data-testid='dealer-card']").Count);
        Assert.Single(cut.FindAll("[data-testid='dealer-card'][aria-label='ディーラーの裏向きのカード']"));
    }

    [Fact]
    public void StandButtonRevealsTheDealerHandAndShowsTheResult()
    {
        var cut = Render<App>();

        cut.Find("[data-testid='stand']").Click();

        Assert.Empty(cut.FindAll("[data-testid='dealer-card'][aria-label='ディーラーの裏向きのカード']"));
        Assert.Equal("合計: 17", cut.Find("[data-testid='dealer-total']").TextContent);
        Assert.Contains("引き分け", cut.Find("[data-testid='result']").TextContent);
        Assert.True(cut.Find("[data-testid='hit']").HasAttribute("disabled"));
        Assert.True(cut.Find("[data-testid='stand']").HasAttribute("disabled"));
    }

    [Fact]
    public void RestartButtonStartsANewRoundAfterAResult()
    {
        var cut = Render<App>();
        cut.Find("[data-testid='stand']").Click();

        cut.Find("[data-testid='restart']").Click();

        Assert.Equal(2, cut.FindAll("[data-testid='player-card']").Count);
        Assert.Equal("合計: 17", cut.Find("[data-testid='player-total']").TextContent);
        Assert.Single(cut.FindAll("[data-testid='dealer-card'][aria-label='ディーラーの裏向きのカード']"));
        Assert.False(cut.Find("[data-testid='hit']").HasAttribute("disabled"));
    }

    [Fact]
    public void InitialBlackjackShowsItsResultAndDisablesTurnActions()
    {
        using var context = new BunitContext();
        context.Services.AddSingleton<IDeckProvider>(new FixedDeckProvider(DeckWith(
            Card(CardRank.Ace, CardSuit.Spades),
            Card(CardRank.Nine, CardSuit.Clubs),
            Card(CardRank.King, CardSuit.Hearts),
            Card(CardRank.Seven, CardSuit.Diamonds))));

        var cut = context.Render<App>();

        Assert.Contains("ブラックジャック", cut.Find("[data-testid='result']").TextContent);
        Assert.Empty(cut.FindAll("[data-testid='dealer-card'][aria-label='ディーラーの裏向きのカード']"));
        Assert.True(cut.Find("[data-testid='hit']").HasAttribute("disabled"));
    }

    private static PlayingCard[] CreateOrdinaryDeck()
    {
        // 17対15の初期手札と、引いた時・ディーラーの手番で必要なカードを固定します。
        return DeckWith(
            Card(CardRank.Ten, CardSuit.Spades),
            Card(CardRank.Six, CardSuit.Clubs),
            Card(CardRank.Seven, CardSuit.Hearts),
            Card(CardRank.Nine, CardSuit.Diamonds),
            Card(CardRank.Two, CardSuit.Spades));
    }

    private static PlayingCard[] DeckWith(params PlayingCard[] firstCards)
    {
        return firstCards
            .Concat(BlackjackRules.CreateStandardDeck().Where(card => !firstCards.Contains(card)))
            .ToArray();
    }

    private static PlayingCard Card(CardRank rank, CardSuit suit)
    {
        return new PlayingCard(suit, rank);
    }

    private sealed class FixedDeckProvider(IReadOnlyList<PlayingCard> deck) : IDeckProvider
    {
        public IReadOnlyList<PlayingCard> CreateShuffledDeck() => deck;
    }

}
