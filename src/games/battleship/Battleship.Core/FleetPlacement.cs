namespace Battleship.Core;

/// <summary>
/// 10×10盤面と標準艦隊のランダム配置を担当します。
/// </summary>
public static class FleetPlacement
{
    public const int BoardSize = 10;

    private static readonly IReadOnlyList<ShipSpecification> StandardFleetValue =
        Array.AsReadOnly(
        [
            new ShipSpecification("空母", 5),
            new ShipSpecification("戦艦", 4),
            new ShipSpecification("巡洋艦A", 3),
            new ShipSpecification("巡洋艦B", 3),
            new ShipSpecification("駆逐艦", 2)
        ]);

    public static IReadOnlyList<ShipSpecification> StandardFleet => StandardFleetValue;

    /// <summary>
    /// 候補を乱数順に試し、後続の艦が置けない場合は一つ前の選択へ戻ります。
    /// 単純に重なった配置を何度も引き直す方式と異なり、必ず配置可能な組み合わせを探せます。
    /// </summary>
    public static IReadOnlyList<ShipPlacement> CreateRandom(IRandomSource random)
    {
        ArgumentNullException.ThrowIfNull(random);

        var placements = new List<ShipPlacement>(StandardFleet.Count);
        var occupied = new HashSet<Cell>();
        if (!PlaceNextShip(0, placements, occupied, random))
        {
            throw new InvalidOperationException("標準艦隊を盤面に配置できませんでした。");
        }

        // 呼び出し側からコレクションを書き換えて、盤面の内部状態が壊れないよう読み取り専用で返します。
        return placements.AsReadOnly();
    }

    private static bool PlaceNextShip(
        int shipIndex,
        List<ShipPlacement> placements,
        HashSet<Cell> occupied,
        IRandomSource random)
    {
        if (shipIndex == StandardFleet.Count)
        {
            return true;
        }

        var ship = StandardFleet[shipIndex];
        var candidates = GetCandidates(ship).ToList();
        Shuffle(candidates, random);

        foreach (var candidate in candidates)
        {
            var cells = candidate.GetCells().ToArray();
            if (cells.Any(occupied.Contains))
            {
                continue;
            }

            placements.Add(candidate);
            foreach (var cell in cells)
            {
                occupied.Add(cell);
            }

            if (PlaceNextShip(shipIndex + 1, placements, occupied, random))
            {
                return true;
            }

            // 後の艦が配置できなかった時だけ、試した配置を取り消して別候補へ進みます。
            placements.RemoveAt(placements.Count - 1);
            foreach (var cell in cells)
            {
                occupied.Remove(cell);
            }
        }

        return false;
    }

    private static IEnumerable<ShipPlacement> GetCandidates(ShipSpecification ship)
    {
        for (var row = 0; row < BoardSize; row++)
        {
            for (var column = 0; column <= BoardSize - ship.Length; column++)
            {
                yield return new ShipPlacement(
                    ship.Name,
                    ship.Length,
                    row,
                    column,
                    ShipOrientation.Horizontal);
            }
        }

        for (var row = 0; row <= BoardSize - ship.Length; row++)
        {
            for (var column = 0; column < BoardSize; column++)
            {
                yield return new ShipPlacement(
                    ship.Name,
                    ship.Length,
                    row,
                    column,
                    ShipOrientation.Vertical);
            }
        }
    }

    private static void Shuffle<T>(IList<T> items, IRandomSource random)
    {
        // Fisher–Yates法で候補の順序を混ぜます。乱数源を注入しているためテストでは順序を固定できます。
        for (var index = items.Count - 1; index > 0; index--)
        {
            var swapIndex = random.Next(index + 1);
            (items[index], items[swapIndex]) = (items[swapIndex], items[index]);
        }
    }
}
