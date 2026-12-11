using Battleship.Core;
using Xunit;

namespace Battleship.Tests;

/// <summary>
/// ゲーム画面やWebAssemblyランタイムを起動せず、配置・攻撃・勝敗をC#から再現して確認します。
/// </summary>
public sealed class BattleshipGameTests
{
    [Fact]
    public void StandardFleetContainsTheExpectedFiveShipLengths()
    {
        Assert.Equal([5, 4, 3, 3, 2], FleetPlacement.StandardFleet.Select(ship => ship.Length));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(1)]
    [InlineData(42)]
    [InlineData(2026)]
    public void RandomFleetFitsInsideTheBoardWithoutOverlap(int seed)
    {
        var fleet = FleetPlacement.CreateRandom(new SeededRandomSource(seed));
        var cells = fleet.SelectMany(ship => ship.GetCells()).ToArray();

        Assert.Equal(5, fleet.Count);
        Assert.All(cells, cell => Assert.True(cell.IsInsideBoard));
        Assert.Equal(cells.Length, cells.Distinct().Count());
        Assert.Equal([5, 4, 3, 3, 2], fleet.Select(ship => ship.Length).OrderDescending());
    }

    [Fact]
    public void SameSeedCreatesTheSameRandomFleet()
    {
        var first = FleetPlacement.CreateRandom(new SeededRandomSource(93));
        var second = FleetPlacement.CreateRandom(new SeededRandomSource(93));

        Assert.Equal(first, second);
    }

    [Fact]
    public void BoardRejectsAnOutOfBoundsShip()
    {
        var exception = Assert.Throws<ArgumentException>(
            () => new FleetBoard([new ShipPlacement("駆逐艦", 2, 9, 9, ShipOrientation.Horizontal)]));

        Assert.Contains("盤面", exception.Message);
    }

    [Fact]
    public void BoardRejectsOverlappingShips()
    {
        var ships = new[]
        {
            new ShipPlacement("艦A", 2, 0, 0, ShipOrientation.Horizontal),
            new ShipPlacement("艦B", 2, 0, 1, ShipOrientation.Vertical)
        };

        Assert.Throws<ArgumentException>(() => new FleetBoard(ships));
    }

    [Fact]
    public void AttackDistinguishesMissHitAndSunk()
    {
        var board = new FleetBoard([new ShipPlacement("駆逐艦", 2, 2, 3, ShipOrientation.Horizontal)]);

        Assert.Equal(AttackOutcome.Miss, board.Attack(new Cell(0, 0)).Outcome);
        Assert.Equal(AttackOutcome.Hit, board.Attack(new Cell(2, 3)).Outcome);
        var finalHit = board.Attack(new Cell(2, 4));

        Assert.Equal(AttackOutcome.Sunk, finalHit.Outcome);
        Assert.Equal("駆逐艦", finalHit.ShipName);
        Assert.True(board.AllShipsSunk);
        Assert.Equal(CellState.Sunk, board.GetCellState(new Cell(2, 3), revealUnhitShips: false));
        Assert.Equal(CellState.Sunk, board.GetCellState(new Cell(2, 4), revealUnhitShips: false));
    }

    [Fact]
    public void DuplicateAndOutOfBoundsAttacksDoNotChangeTheBoard()
    {
        var board = new FleetBoard([new ShipPlacement("駆逐艦", 2, 2, 3, ShipOrientation.Horizontal)]);
        var originalTargets = board.GetAvailableTargets().Count;

        Assert.Equal(AttackOutcome.Miss, board.Attack(new Cell(0, 0)).Outcome);
        Assert.Equal(AttackOutcome.Duplicate, board.Attack(new Cell(0, 0)).Outcome);
        Assert.Equal(AttackOutcome.OutOfBounds, board.Attack(new Cell(-1, 0)).Outcome);
        Assert.Equal(originalTargets - 1, board.GetAvailableTargets().Count);
    }

    [Fact]
    public void ValidPlayerShotIsFollowedByOneCpuShot()
    {
        var game = CreateSmallGame(
            playerFleet: [new ShipPlacement("自艦", 1, 9, 9, ShipOrientation.Horizontal)],
            cpuFleet: [new ShipPlacement("敵艦", 2, 8, 8, ShipOrientation.Horizontal)]);

        var turn = game.TakePlayerShot(new Cell(0, 0));

        Assert.Equal(AttackOutcome.Miss, turn.PlayerAttack.Outcome);
        Assert.NotNull(turn.CpuAttack);
        Assert.Equal(AttackOutcome.Miss, turn.CpuAttack!.Outcome);
        Assert.Equal(MatchStatus.Playing, turn.Status);
    }

    [Fact]
    public void DuplicatePlayerShotDoesNotGiveTheCpuAnotherTurn()
    {
        var game = CreateSmallGame(
            playerFleet: [new ShipPlacement("自艦", 1, 9, 9, ShipOrientation.Horizontal)],
            cpuFleet: [new ShipPlacement("敵艦", 2, 8, 8, ShipOrientation.Horizontal)]);

        game.TakePlayerShot(new Cell(0, 0));
        var duplicate = game.TakePlayerShot(new Cell(0, 0));

        Assert.Equal(AttackOutcome.Duplicate, duplicate.PlayerAttack.Outcome);
        Assert.Null(duplicate.CpuAttack);
        Assert.Equal(MatchStatus.Playing, duplicate.Status);
    }

    [Fact]
    public void CpuNeverAttacksTheSameCellTwice()
    {
        var game = new BattleshipGame(
            new SequenceRandomSource(0, 0),
            playerFleet: [new ShipPlacement("自艦", 1, 9, 9, ShipOrientation.Horizontal)],
            cpuFleet: [new ShipPlacement("敵艦", 2, 8, 8, ShipOrientation.Horizontal)]);

        var first = game.TakePlayerShot(new Cell(0, 0)).CpuAttack;
        var second = game.TakePlayerShot(new Cell(0, 1)).CpuAttack;

        Assert.NotNull(first);
        Assert.NotNull(second);
        Assert.NotEqual(first!.Cell, second!.Cell);
    }

    [Fact]
    public void PlayerWinsWhenTheLastEnemyShipSinksAndCpuDoesNotFireAgain()
    {
        var game = CreateSmallGame(
            playerFleet: [new ShipPlacement("自艦", 1, 9, 9, ShipOrientation.Horizontal)],
            cpuFleet: [new ShipPlacement("敵艦", 1, 0, 0, ShipOrientation.Horizontal)]);

        var winningTurn = game.TakePlayerShot(new Cell(0, 0));
        var afterGameOver = game.TakePlayerShot(new Cell(0, 1));

        Assert.Equal(AttackOutcome.Sunk, winningTurn.PlayerAttack.Outcome);
        Assert.Null(winningTurn.CpuAttack);
        Assert.Equal(MatchStatus.PlayerWon, winningTurn.Status);
        Assert.Equal(AttackOutcome.GameOver, afterGameOver.PlayerAttack.Outcome);
        Assert.Null(afterGameOver.CpuAttack);
    }

    [Fact]
    public void CpuWinsWhenThePlayersFleetIsSunk()
    {
        var game = new BattleshipGame(
            new SequenceRandomSource(0),
            playerFleet: [new ShipPlacement("自艦", 1, 0, 0, ShipOrientation.Horizontal)],
            cpuFleet: [new ShipPlacement("敵艦", 1, 9, 9, ShipOrientation.Horizontal)]);

        var turn = game.TakePlayerShot(new Cell(0, 1));

        Assert.NotNull(turn.CpuAttack);
        Assert.Equal(AttackOutcome.Sunk, turn.CpuAttack!.Outcome);
        Assert.Equal(MatchStatus.CpuWon, turn.Status);
    }

    private static BattleshipGame CreateSmallGame(
        IEnumerable<ShipPlacement> playerFleet,
        IEnumerable<ShipPlacement> cpuFleet)
    {
        return new BattleshipGame(new SequenceRandomSource(), playerFleet, cpuFleet);
    }
}
