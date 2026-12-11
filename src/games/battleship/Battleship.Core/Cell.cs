namespace Battleship.Core;

/// <summary>
/// 盤面の位置を0始まりの行・列で表します。
/// 表示上の「1行1列」とロジック上の「(0, 0)」をここで区別します。
/// </summary>
public readonly record struct Cell(int Row, int Column)
{
    public bool IsInsideBoard =>
        Row >= 0 && Row < FleetPlacement.BoardSize &&
        Column >= 0 && Column < FleetPlacement.BoardSize;
}

public enum ShipOrientation
{
    Horizontal,
    Vertical
}

public sealed record ShipSpecification(string Name, int Length);

/// <summary>
/// 艦の左端（横向き）または上端（縦向き）を基点として、長さと向きを持つ配置です。
/// </summary>
public sealed record ShipPlacement(
    string Name,
    int Length,
    int Row,
    int Column,
    ShipOrientation Orientation)
{
    public IEnumerable<Cell> GetCells()
    {
        for (var offset = 0; offset < Length; offset++)
        {
            yield return Orientation == ShipOrientation.Horizontal
                ? new Cell(Row, Column + offset)
                : new Cell(Row + offset, Column);
        }
    }
}
