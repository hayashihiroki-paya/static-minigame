namespace Battleship.Core;

public enum MatchStatus
{
    Playing,
    PlayerWon,
    CpuWon
}

public sealed record ShotRecord(Cell Cell, AttackOutcome Outcome, string? ShipName = null);

public sealed record TurnResult(
    ShotRecord PlayerAttack,
    ShotRecord? CpuAttack,
    MatchStatus Status);

/// <summary>
/// 2つの艦隊を1対局として進行させます。
/// UIはこのクラスに攻撃を依頼し、返された結果だけを表示します。
/// </summary>
public sealed class BattleshipGame
{
    private readonly IRandomSource _random;

    public BattleshipGame(
        IRandomSource random,
        IEnumerable<ShipPlacement>? playerFleet = null,
        IEnumerable<ShipPlacement>? cpuFleet = null)
    {
        ArgumentNullException.ThrowIfNull(random);
        _random = random;

        // 実際のゲームでは標準艦隊をランダム配置し、テストでは小さな固定艦隊を渡せます。
        PlayerFleet = new FleetBoard(playerFleet ?? FleetPlacement.CreateRandom(random));
        CpuFleet = new FleetBoard(cpuFleet ?? FleetPlacement.CreateRandom(random));
    }

    public FleetBoard PlayerFleet { get; }

    public FleetBoard CpuFleet { get; }

    public MatchStatus Status { get; private set; } = MatchStatus.Playing;

    public TurnResult TakePlayerShot(Cell cell)
    {
        if (Status != MatchStatus.Playing)
        {
            return new TurnResult(
                new ShotRecord(cell, AttackOutcome.GameOver),
                null,
                Status);
        }

        var playerResult = CpuFleet.Attack(cell);
        var playerShot = new ShotRecord(cell, playerResult.Outcome, playerResult.ShipName);
        if (!playerResult.WasApplied)
        {
            // 重複や盤外の攻撃は手番を進めません。CPUは有効な攻撃の後だけ応答します。
            return new TurnResult(playerShot, null, Status);
        }

        if (CpuFleet.AllShipsSunk)
        {
            Status = MatchStatus.PlayerWon;
            return new TurnResult(playerShot, null, Status);
        }

        var targets = PlayerFleet.GetAvailableTargets();
        if (targets.Count == 0)
        {
            throw new InvalidOperationException("CPUが攻撃できるマスがありません。");
        }

        // 攻撃済みマスの一覧から選ぶので、CPUの手を一意に再現でき、同じ場所を撃ちません。
        var cpuTarget = targets[_random.Next(targets.Count)];
        var cpuResult = PlayerFleet.Attack(cpuTarget);
        var cpuShot = new ShotRecord(cpuTarget, cpuResult.Outcome, cpuResult.ShipName);

        if (PlayerFleet.AllShipsSunk)
        {
            Status = MatchStatus.CpuWon;
        }

        return new TurnResult(playerShot, cpuShot, Status);
    }
}
