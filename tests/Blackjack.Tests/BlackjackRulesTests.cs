using Blackjack.Core;
using Xunit;

namespace Blackjack.Tests;

/// <summary>固定順のカードを使い、画面なしでブラックジャックのルールを確認します。</summary>
public class BlackjackRulesTests
{
    [Fact]
    public void StandardDeckContainsFiftyTwoUniqueCards()
    {
        var deck = BlackjackRules.CreateStandardDeck();

        Assert.Equal(BlackjackRules.StandardDeckSize, deck.Count);
        Assert.Equal(BlackjackRules.StandardDeckSize, deck.Distinct().Count());
    }

    [Fact]
    public void ShuffleReturnsTheSameCardsWithoutChangingTheOriginalDeck()
    {
        var original = BlackjackRules.CreateStandardDeck().ToArray();

        var shuffled = BlackjackRules.CreateShuffledDeck(new Random(1234));

        Assert.Equal(original.Length, shuffled.Count);
        Assert.Equal(original.OrderBy(card => card.Suit).ThenBy(card => card.Rank),
            shuffled.OrderBy(card => card.Suit).ThenBy(card => card.Rank));
        Assert.Equal(original, BlackjackRules.CreateStandardDeck());
    }

    [Fact]
    public void InitialDealAlternatesCardsBetweenPlayerAndDealer()
    {
        var deck = DeckWith(
            Card(CardRank.Ten, CardSuit.Spades),
            Card(CardRank.Six, CardSuit.Clubs),
            Card(CardRank.Seven, CardSuit.Hearts),
            Card(CardRank.Nine, CardSuit.Diamonds));

        var state = BlackjackRules.StartRound(deck);

        Assert.Equal(new[] { deck[0], deck[2] }, state.PlayerHand);
        Assert.Equal(new[] { deck[1], deck[3] }, state.DealerHand);
        Assert.Equal(48, state.RemainingDeck.Count);
        Assert.Equal(BlackjackResult.InProgress, state.Result);
    }

    [Fact]
    public void AceIsElevenWhenItFitsAndOneWhenElevenWouldBust()
    {
        Assert.Equal(20, BlackjackRules.CalculateHandValue(new[]
        {
            Card(CardRank.Ace, CardSuit.Clubs),
            Card(CardRank.Nine, CardSuit.Diamonds),
        }));

        Assert.Equal(15, BlackjackRules.CalculateHandValue(new[]
        {
            Card(CardRank.Ace, CardSuit.Clubs),
            Card(CardRank.Nine, CardSuit.Diamonds),
            Card(CardRank.Five, CardSuit.Hearts),
        }));

        Assert.Equal(21, BlackjackRules.CalculateHandValue(new[]
        {
            Card(CardRank.Ace, CardSuit.Clubs),
            Card(CardRank.Ace, CardSuit.Diamonds),
            Card(CardRank.Nine, CardSuit.Hearts),
        }));
    }

    [Fact]
    public void PlayerBlackjackWinsWhenDealerDoesNotHaveBlackjack()
    {
        var state = BlackjackRules.StartRound(DeckWith(
            Card(CardRank.Ace, CardSuit.Spades),
            Card(CardRank.Nine, CardSuit.Clubs),
            Card(CardRank.King, CardSuit.Hearts),
            Card(CardRank.Seven, CardSuit.Diamonds)));

        Assert.Equal(BlackjackResult.PlayerBlackjack, state.Result);
    }

    [Fact]
    public void DealerBlackjackWinsWhenPlayerDoesNotHaveBlackjack()
    {
        var state = BlackjackRules.StartRound(DeckWith(
            Card(CardRank.Nine, CardSuit.Spades),
            Card(CardRank.Ace, CardSuit.Clubs),
            Card(CardRank.Seven, CardSuit.Hearts),
            Card(CardRank.King, CardSuit.Diamonds)));

        Assert.Equal(BlackjackResult.DealerBlackjack, state.Result);
    }

    [Fact]
    public void TwoBlackjacksAreATie()
    {
        var state = BlackjackRules.StartRound(DeckWith(
            Card(CardRank.Ace, CardSuit.Spades),
            Card(CardRank.Ace, CardSuit.Clubs),
            Card(CardRank.King, CardSuit.Hearts),
            Card(CardRank.King, CardSuit.Diamonds)));

        Assert.Equal(BlackjackResult.BlackjackPush, state.Result);
    }

    [Fact]
    public void HitDrawsOneCardAndKeepsThePreviousStateUnchanged()
    {
        var initial = BlackjackRules.StartRound(DeckWith(
            Card(CardRank.Ten, CardSuit.Spades),
            Card(CardRank.Six, CardSuit.Clubs),
            Card(CardRank.Seven, CardSuit.Hearts),
            Card(CardRank.Nine, CardSuit.Diamonds),
            Card(CardRank.Two, CardSuit.Spades)));

        var next = BlackjackRules.Hit(initial);

        Assert.Equal(2, initial.PlayerHand.Count);
        Assert.Equal(48, initial.RemainingDeck.Count);
        Assert.Equal(3, next.PlayerHand.Count);
        Assert.Equal(19, BlackjackRules.CalculateHandValue(next.PlayerHand));
        Assert.Equal(47, next.RemainingDeck.Count);
        Assert.Equal(BlackjackResult.InProgress, next.Result);
    }

    [Fact]
    public void HitPastTwentyOneEndsTheRoundAsABust()
    {
        var initial = BlackjackRules.StartRound(DeckWith(
            Card(CardRank.Ten, CardSuit.Spades),
            Card(CardRank.Six, CardSuit.Clubs),
            Card(CardRank.Nine, CardSuit.Hearts),
            Card(CardRank.Nine, CardSuit.Diamonds),
            Card(CardRank.Five, CardSuit.Spades)));

        var next = BlackjackRules.Hit(initial);

        Assert.Equal(BlackjackResult.PlayerBust, next.Result);
        Assert.Equal(24, BlackjackRules.CalculateHandValue(next.PlayerHand));
        Assert.Equal(2, next.DealerHand.Count);
    }

    [Fact]
    public void ReachingTwentyOneFinishesTheDealerTurnAutomatically()
    {
        var initial = BlackjackRules.StartRound(DeckWith(
            Card(CardRank.Ten, CardSuit.Spades),
            Card(CardRank.Six, CardSuit.Clubs),
            Card(CardRank.Seven, CardSuit.Hearts),
            Card(CardRank.Nine, CardSuit.Diamonds),
            Card(CardRank.Four, CardSuit.Spades),
            Card(CardRank.Two, CardSuit.Clubs)));

        var next = BlackjackRules.Hit(initial);

        Assert.Equal(21, BlackjackRules.CalculateHandValue(next.PlayerHand));
        Assert.Equal(17, BlackjackRules.CalculateHandValue(next.DealerHand));
        Assert.Equal(BlackjackResult.PlayerWon, next.Result);
    }

    [Fact]
    public void DealerDrawsBelowSeventeenAndStopsAtSeventeen()
    {
        var initial = BlackjackRules.StartRound(DeckWith(
            Card(CardRank.Ten, CardSuit.Spades),
            Card(CardRank.Six, CardSuit.Clubs),
            Card(CardRank.Seven, CardSuit.Hearts),
            Card(CardRank.Nine, CardSuit.Diamonds),
            Card(CardRank.Two, CardSuit.Spades),
            Card(CardRank.Four, CardSuit.Clubs)));

        var finished = BlackjackRules.Stand(initial);

        Assert.Equal(3, finished.DealerHand.Count);
        Assert.Equal(17, BlackjackRules.CalculateHandValue(finished.DealerHand));
        Assert.Equal(BlackjackResult.Push, finished.Result);
    }

    [Fact]
    public void DealerBustLetsThePlayerWin()
    {
        var initial = BlackjackRules.StartRound(DeckWith(
            Card(CardRank.Ten, CardSuit.Spades),
            Card(CardRank.Six, CardSuit.Clubs),
            Card(CardRank.Nine, CardSuit.Hearts),
            Card(CardRank.Nine, CardSuit.Diamonds),
            Card(CardRank.Ten, CardSuit.Clubs)));

        var finished = BlackjackRules.Stand(initial);

        Assert.Equal(25, BlackjackRules.CalculateHandValue(finished.DealerHand));
        Assert.Equal(BlackjackResult.PlayerWon, finished.Result);
    }

    [Fact]
    public void StandComparesTheFinalHandValues()
    {
        var initial = BlackjackRules.StartRound(DeckWith(
            Card(CardRank.Ten, CardSuit.Spades),
            Card(CardRank.Ten, CardSuit.Clubs),
            Card(CardRank.Five, CardSuit.Hearts),
            Card(CardRank.Eight, CardSuit.Diamonds)));

        var finished = BlackjackRules.Stand(initial);

        Assert.Equal(15, BlackjackRules.CalculateHandValue(finished.PlayerHand));
        Assert.Equal(18, BlackjackRules.CalculateHandValue(finished.DealerHand));
        Assert.Equal(BlackjackResult.DealerWon, finished.Result);
    }

    [Fact]
    public void CannotTakeActionsAfterRoundHasEnded()
    {
        var initial = BlackjackRules.StartRound(DeckWith(
            Card(CardRank.Ace, CardSuit.Spades),
            Card(CardRank.Nine, CardSuit.Clubs),
            Card(CardRank.King, CardSuit.Hearts),
            Card(CardRank.Seven, CardSuit.Diamonds)));

        Assert.Same(initial, BlackjackRules.Hit(initial));
        Assert.Same(initial, BlackjackRules.Stand(initial));
    }

    [Fact]
    public void RejectsADeckThatIsNotAStandardSetOfFiftyTwoCards()
    {
        var exception = Assert.Throws<ArgumentException>(
            () => BlackjackRules.StartRound(new[] { Card(CardRank.Ace, CardSuit.Spades) }));

        Assert.Contains("52枚", exception.Message);
    }

    private static PlayingCard Card(CardRank rank, CardSuit suit)
    {
        return new PlayingCard(suit, rank);
    }

    private static PlayingCard[] DeckWith(params PlayingCard[] firstCards)
    {
        return firstCards
            .Concat(BlackjackRules.CreateStandardDeck().Where(card => !firstCards.Contains(card)))
            .ToArray();
    }
}
