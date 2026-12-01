using PegSolitaire.Core;
using Xunit;

namespace PegSolitaire.Tests;

/// <summary>
/// ゲーム画面を起動せず、盤面の状態変化と境界条件をテストします。
/// 外から乱数や時計を渡す必要がないルールなので、固定盤面を使って結果を再現できます。
/// </summary>
public class PegSolitaireRulesTests
{
    [Fact]
    public void InitialBoardHasThirtyTwoPegsAndOneEmptyCenter()
    {
        var board = PegSolitaireRules.CreateInitialBoard();

        Assert.Equal(49, board.Length);
        Assert.Equal(33, Enumerable.Range(0, board.Length).Count(PegSolitaireRules.IsPlayableCell));
        Assert.Equal(32, PegSolitaireRules.CountPegs(board));
        Assert.False(board[PegSolitaireRules.CenterCellIndex]);
        Assert.Equal(GameStatus.Playing, PegSolitaireRules.GetStatus(board));
    }

    [Fact]
    public void InitialBoardCreationReturnsAnIndependentCopy()
    {
        var firstBoard = PegSolitaireRules.CreateInitialBoard();
        firstBoard[0] = true;

        var secondBoard = PegSolitaireRules.CreateInitialBoard();

        Assert.False(secondBoard[0]);
        Assert.Equal(32, PegSolitaireRules.CountPegs(secondBoard));
    }

    [Theory]
    [InlineData(3, 3, 1, 3)]
    [InlineData(3, 3, 5, 3)]
    [InlineData(3, 3, 3, 1)]
    [InlineData(3, 3, 3, 5)]
    public void LegalMoveRemovesTheJumpedPegAndDoesNotMutateTheInput(
        int fromRow,
        int fromColumn,
        int toRow,
        int toColumn)
    {
        var board = BoardWithOnePossibleMove(fromRow, fromColumn, toRow, toColumn);
        var original = board.ToArray();
        var fromIndex = Index(fromRow, fromColumn);
        var toIndex = Index(toRow, toColumn);
        var jumpedIndex = Index((fromRow + toRow) / 2, (fromColumn + toColumn) / 2);

        var succeeded = PegSolitaireRules.TryMove(board, fromIndex, toIndex, out var nextBoard);

        Assert.True(succeeded);
        Assert.True(board.SequenceEqual(original));
        Assert.False(nextBoard[fromIndex]);
        Assert.False(nextBoard[jumpedIndex]);
        Assert.True(nextBoard[toIndex]);
        Assert.Equal(1, PegSolitaireRules.CountPegs(nextBoard));
    }

    [Fact]
    public void IllegalMoveKeepsTheOriginalBoardUnchanged()
    {
        var board = new bool[PegSolitaireRules.BoardCellCount];
        var fromIndex = Index(3, 3);
        var toIndex = Index(3, 1);
        board[fromIndex] = true;
        var original = board.ToArray();

        var succeeded = PegSolitaireRules.TryMove(board, fromIndex, toIndex, out var nextBoard);

        Assert.False(succeeded);
        Assert.True(board.SequenceEqual(original));
        Assert.True(nextBoard.SequenceEqual(original));
        Assert.NotSame(board, nextBoard);
    }

    [Theory]
    [InlineData(3, 1, 3, 2)]
    [InlineData(2, 2, 4, 4)]
    [InlineData(3, 1, 3, 4)]
    public void RejectsMovesThatAreNotTwoCellsStraight(
        int fromRow,
        int fromColumn,
        int toRow,
        int toColumn)
    {
        var board = new bool[PegSolitaireRules.BoardCellCount];
        var fromIndex = Index(fromRow, fromColumn);
        var toIndex = Index(toRow, toColumn);
        board[fromIndex] = true;

        Assert.False(PegSolitaireRules.IsLegalMove(board, fromIndex, toIndex));
    }

    [Fact]
    public void RejectsMoveWhenDestinationIsOccupied()
    {
        var board = BoardWithOnePossibleMove(3, 3, 3, 1);
        var fromIndex = Index(3, 3);
        var toIndex = Index(3, 1);
        board[toIndex] = true;

        Assert.False(PegSolitaireRules.IsLegalMove(board, fromIndex, toIndex));
    }

    [Fact]
    public void RejectsMoveWhenThereIsNoPegToJump()
    {
        var board = new bool[PegSolitaireRules.BoardCellCount];
        var fromIndex = Index(3, 3);
        var toIndex = Index(3, 1);
        board[fromIndex] = true;

        Assert.False(PegSolitaireRules.IsLegalMove(board, fromIndex, toIndex));
    }

    [Fact]
    public void ASinglePegInTheCenterIsAWonGame()
    {
        var board = new bool[PegSolitaireRules.BoardCellCount];
        board[PegSolitaireRules.CenterCellIndex] = true;

        Assert.Equal(GameStatus.Won, PegSolitaireRules.GetStatus(board));
    }

    [Fact]
    public void BoardWithPegsButNoLegalMovesIsStuck()
    {
        var board = new bool[PegSolitaireRules.BoardCellCount];
        board[Index(0, 2)] = true;
        board[Index(6, 4)] = true;

        Assert.False(PegSolitaireRules.HasLegalMove(board));
        Assert.Equal(GameStatus.Stuck, PegSolitaireRules.GetStatus(board));
    }

    [Fact]
    public void RejectsBoardsWithTheWrongNumberOfCells()
    {
        var exception = Assert.Throws<ArgumentException>(
            () => PegSolitaireRules.CountPegs(new bool[3]));

        Assert.Contains("49要素", exception.Message);
    }

    [Fact]
    public void RejectsPegsPlacedOutsideTheCrossShapedBoard()
    {
        var board = new bool[PegSolitaireRules.BoardCellCount];
        board[0] = true;

        Assert.Throws<ArgumentException>(() => PegSolitaireRules.CountPegs(board));
    }

    private static bool[] BoardWithOnePossibleMove(
        int fromRow,
        int fromColumn,
        int toRow,
        int toColumn)
    {
        var board = new bool[PegSolitaireRules.BoardCellCount];
        board[Index(fromRow, fromColumn)] = true;
        board[Index((fromRow + toRow) / 2, (fromColumn + toColumn) / 2)] = true;
        return board;
    }

    private static int Index(int row, int column)
    {
        return (row * PegSolitaireRules.BoardSize) + column;
    }
}
