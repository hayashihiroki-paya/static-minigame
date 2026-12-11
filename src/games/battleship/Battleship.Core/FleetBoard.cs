namespace Battleship.Core;

public enum CellState
{
    Unknown,
    Ship,
    Miss,
    Hit,
    Sunk
}

public enum AttackOutcome
{
    Miss,
    Hit,
    Sunk,
    Duplicate,
    OutOfBounds,
    GameOver
}

public sealed record AttackResult(AttackOutcome Outcome, string? ShipName = null)
{
    public bool WasApplied => Outcome is AttackOutcome.Miss or AttackOutcome.Hit or AttackOutcome.Sunk;
}

/// <summary>
/// 1陣営分の艦隊、命中状態、攻撃済みマスを管理します。
/// 盤面とUIを分けることで、クリック操作なしに攻撃ルールをテストできます。
/// </summary>
public sealed class FleetBoard
{
    private readonly bool[,] _attacked = new bool[FleetPlacement.BoardSize, FleetPlacement.BoardSize];
    private readonly List<ShipState> _ships;
    private readonly Dictionary<Cell, ShipState> _shipAtCell = [];

    public FleetBoard(IEnumerable<ShipPlacement> placements)
    {
        ArgumentNullException.ThrowIfNull(placements);

        var definitions = placements.ToArray();
        if (definitions.Length == 0)
        {
            throw new ArgumentException("艦隊には1隻以上必要です。", nameof(placements));
        }

        if (definitions.Any(placement => string.IsNullOrWhiteSpace(placement.Name)))
        {
            throw new ArgumentException("艦名は空にできません。", nameof(placements));
        }

        if (definitions.Select(placement => placement.Name).Distinct(StringComparer.Ordinal).Count() != definitions.Length)
        {
            throw new ArgumentException("艦名は重複できません。", nameof(placements));
        }

        _ships = [];
        foreach (var placement in definitions)
        {
            if (placement.Length <= 0 || !Enum.IsDefined(placement.Orientation))
            {
                throw new ArgumentException("艦の長さまたは向きが不正です。", nameof(placements));
            }

            var cells = placement.GetCells().ToArray();
            if (cells.Length != placement.Length || cells.Any(cell => !cell.IsInsideBoard))
            {
                throw new ArgumentException($"{placement.Name}が盤面の外に出ています。", nameof(placements));
            }

            var ship = new ShipState(placement);
            foreach (var cell in cells)
            {
                if (!_shipAtCell.TryAdd(cell, ship))
                {
                    throw new ArgumentException($"{cell.Row + 1}行{cell.Column + 1}列で艦が重なっています。", nameof(placements));
                }
            }

            _ships.Add(ship);
        }

        Placements = Array.AsReadOnly(definitions);
    }

    public IReadOnlyList<ShipPlacement> Placements { get; }

    public int RemainingShips => _ships.Count(ship => !ship.IsSunk);

    public bool AllShipsSunk => _ships.All(ship => ship.IsSunk);

    public AttackResult Attack(Cell cell)
    {
        if (!cell.IsInsideBoard)
        {
            return new AttackResult(AttackOutcome.OutOfBounds);
        }

        if (_attacked[cell.Row, cell.Column])
        {
            return new AttackResult(AttackOutcome.Duplicate);
        }

        _attacked[cell.Row, cell.Column] = true;
        if (!_shipAtCell.TryGetValue(cell, out var ship))
        {
            return new AttackResult(AttackOutcome.Miss);
        }

        ship.RegisterHit(cell);
        return new AttackResult(
            ship.IsSunk ? AttackOutcome.Sunk : AttackOutcome.Hit,
            ship.Placement.Name);
    }

    public CellState GetCellState(Cell cell, bool revealUnhitShips)
    {
        if (!cell.IsInsideBoard)
        {
            throw new ArgumentOutOfRangeException(nameof(cell), "盤面の外側は表示できません。");
        }

        if (_shipAtCell.TryGetValue(cell, out var ship))
        {
            if (ship.IsSunk)
            {
                // 艦が沈んだ後は、全マスを「撃沈」に揃えて見落としを防ぎます。
                return CellState.Sunk;
            }

            if (_attacked[cell.Row, cell.Column])
            {
                return CellState.Hit;
            }

            if (revealUnhitShips)
            {
                return CellState.Ship;
            }
        }

        return _attacked[cell.Row, cell.Column] ? CellState.Miss : CellState.Unknown;
    }

    public IReadOnlyList<Cell> GetAvailableTargets()
    {
        var available = new List<Cell>();
        for (var row = 0; row < FleetPlacement.BoardSize; row++)
        {
            for (var column = 0; column < FleetPlacement.BoardSize; column++)
            {
                if (!_attacked[row, column])
                {
                    available.Add(new Cell(row, column));
                }
            }
        }

        return available;
    }

    private sealed class ShipState(ShipPlacement placement)
    {
        private readonly HashSet<Cell> _hits = [];

        public ShipPlacement Placement { get; } = placement;

        public bool IsSunk => _hits.Count == Placement.Length;

        public void RegisterHit(Cell cell) => _hits.Add(cell);
    }
}
