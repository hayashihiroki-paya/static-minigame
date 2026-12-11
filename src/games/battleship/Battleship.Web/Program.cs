using System.Runtime.InteropServices.JavaScript;
using System.Text.Json;
using System.Text.Json.Serialization;
using Battleship.Core;

/// <summary>
/// .NETランタイムはJavaScriptから開始します。アプリ側で継続処理を持たないためMainは空です。
/// </summary>
public static class Program
{
    public static void Main()
    {
    }
}

/// <summary>
/// JavaScriptへ公開する入口です。ゲームルール自体はBattleship.Coreへ置き、
/// ここではメソッド呼び出しとJSON形式の状態受け渡しだけを担当します。
/// </summary>
public static partial class BattleshipExports
{
    private static BattleshipGame? _game;
    private static string _message = "ゲームを準備しています。";

    [JSExport]
    public static string StartNewGame(int seed)
    {
        _game = new BattleshipGame(new SeededRandomSource(seed));
        _message = "新しい対局を開始しました。相手の盤面から攻撃先を選んでください。";
        return SerializeSnapshot();
    }

    [JSExport]
    public static string FireAt(int row, int column)
    {
        if (_game is null)
        {
            return StartNewGame(seed: 0);
        }

        var turn = _game.TakePlayerShot(new Cell(row, column));
        _message = CreateTurnMessage(turn);
        return SerializeSnapshot();
    }

    private static string SerializeSnapshot()
    {
        var game = _game!;
        var showEnemyShips = game.Status != MatchStatus.Playing;
        var snapshot = new GameSnapshot(
            GetStatusToken(game.Status),
            _message,
            game.PlayerFleet.RemainingShips,
            game.CpuFleet.RemainingShips,
            CreateBoard(game.PlayerFleet, revealShips: true),
            CreateBoard(game.CpuFleet, revealShips: showEnemyShips));

        // 盤面全体を一度の呼び出しで渡すと、JSとC#の境界を毎セル分往復せずに済みます。
        return JsonSerializer.Serialize(snapshot, BattleshipJsonContext.Default.GameSnapshot);
    }

    private static BoardCell[][] CreateBoard(FleetBoard board, bool revealShips)
    {
        return Enumerable.Range(0, FleetPlacement.BoardSize)
            .Select(row => Enumerable.Range(0, FleetPlacement.BoardSize)
                .Select(column =>
                {
                    var state = board.GetCellState(new Cell(row, column), revealShips);
                    return new BoardCell(
                        row,
                        column,
                        GetCellToken(state),
                        $"{row + 1}行{column + 1}列、{GetCellName(state)}");
                })
                .ToArray())
            .ToArray();
    }

    private static string CreateTurnMessage(TurnResult turn)
    {
        if (turn.PlayerAttack.Outcome is AttackOutcome.Duplicate)
        {
            return "そのマスはすでに攻撃済みです。別のマスを選んでください。CPUの手番は進みません。";
        }

        if (turn.PlayerAttack.Outcome is AttackOutcome.OutOfBounds)
        {
            return "盤面の範囲外は攻撃できません。盤面内のマスを選んでください。";
        }

        if (turn.PlayerAttack.Outcome is AttackOutcome.GameOver)
        {
            return "対局は終了しています。新しい対局を始めてください。";
        }

        var messages = new List<string>
        {
            FormatShot("あなた", turn.PlayerAttack)
        };

        if (turn.CpuAttack is not null)
        {
            messages.Add(FormatShot("CPU", turn.CpuAttack));
        }

        if (turn.Status == MatchStatus.PlayerWon)
        {
            messages.Add("敵艦隊をすべて撃沈しました。あなたの勝ちです！");
        }
        else if (turn.Status == MatchStatus.CpuWon)
        {
            messages.Add("自艦隊がすべて撃沈しました。CPUの勝ちです。");
        }
        else
        {
            messages.Add("あなたの番です。相手の未攻撃マスを選んでください。");
        }

        return string.Join(" ", messages);
    }

    private static string FormatShot(string actor, ShotRecord shot)
    {
        var coordinate = $"{shot.Cell.Row + 1}行{shot.Cell.Column + 1}列";
        var outcome = shot.Outcome switch
        {
            AttackOutcome.Miss => "外れ",
            AttackOutcome.Hit => "命中",
            AttackOutcome.Sunk => $"{shot.ShipName}を撃沈",
            _ => "攻撃できませんでした"
        };

        return $"{actor}の攻撃（{coordinate}）は{outcome}。";
    }

    private static string GetStatusToken(MatchStatus status) => status switch
    {
        MatchStatus.PlayerWon => "player-won",
        MatchStatus.CpuWon => "cpu-won",
        _ => "playing"
    };

    private static string GetCellToken(CellState state) => state switch
    {
        CellState.Ship => "ship",
        CellState.Miss => "miss",
        CellState.Hit => "hit",
        CellState.Sunk => "sunk",
        _ => "unknown"
    };

    private static string GetCellName(CellState state) => state switch
    {
        CellState.Ship => "自艦",
        CellState.Miss => "外れ",
        CellState.Hit => "命中",
        CellState.Sunk => "撃沈",
        _ => "未攻撃"
    };

}

internal sealed record GameSnapshot(
    string Status,
    string Message,
    int PlayerRemainingShips,
    int CpuRemainingShips,
    BoardCell[][] PlayerBoard,
    BoardCell[][] EnemyBoard);

internal sealed record BoardCell(int Row, int Column, string State, string Label);

/// <summary>
/// 発行時のトリミングで必要なJSON項目が削られないよう、シリアライズ情報をビルド時に生成します。
/// </summary>
[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(GameSnapshot))]
internal partial class BattleshipJsonContext : JsonSerializerContext
{
}
