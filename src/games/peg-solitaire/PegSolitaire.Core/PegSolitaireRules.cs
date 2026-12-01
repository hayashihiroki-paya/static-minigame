namespace PegSolitaire.Core;

/// <summary>
/// 盤面の座標や石の状態だけを扱うルールです。
/// 画面表示と分離すると、ブラウザーを起動せずにC#のテストから規則を確かめられます。
/// </summary>
public static class PegSolitaireRules
{
    /// <summary>英国式盤面は7行7列の格子として扱います。</summary>
    public const int BoardSize = 7;

    /// <summary>盤面配列は穴のない場所も含む49要素で表します。</summary>
    public const int BoardCellCount = BoardSize * BoardSize;

    /// <summary>行と列がどちらも3の中央穴の一次元配列上の位置です。</summary>
    public const int CenterCellIndex = 3 * BoardSize + 3;

    // ペグは縦か横にだけ飛び越えられるため、斜め方向は候補に含めません。
    private static readonly (int Row, int Column)[] MoveDirections =
    [
        (-1, 0),
        (1, 0),
        (0, -1),
        (0, 1),
    ];

    /// <summary>
    /// 指定位置が英国式盤面の33個の穴のひとつかを返します。
    /// 7×7全体から四隅の2×2領域を取り除くと、十字型の33穴になります。
    /// </summary>
    public static bool IsPlayableCell(int cellIndex)
    {
        if (cellIndex < 0 || cellIndex >= BoardCellCount)
        {
            return false;
        }

        var row = cellIndex / BoardSize;
        var column = cellIndex % BoardSize;

        // 中央の3行または中央の3列に入るマスだけが十字の一部です。
        return (row >= 2 && row <= 4) || (column >= 2 && column <= 4);
    }

    /// <summary>
    /// 中央だけを空けた初期盤面を、新しい配列として作ります。
    /// 毎回新しい配列を返すので、やり直し時に前の対局の状態が残りません。
    /// </summary>
    public static bool[] CreateInitialBoard()
    {
        var board = new bool[BoardCellCount];

        for (var cellIndex = 0; cellIndex < BoardCellCount; cellIndex++)
        {
            board[cellIndex] = IsPlayableCell(cellIndex);
        }

        // 初期状態は32個のペグがあり、中央の穴だけが空いています。
        board[CenterCellIndex] = false;
        return board;
    }

    /// <summary>
    /// fromからtoへペグを移せるか判定します。
    /// 「2マス先へ直進」「間の穴にペグ」「移動先が空き」の条件をすべて確認します。
    /// </summary>
    public static bool IsLegalMove(IReadOnlyList<bool> board, int fromIndex, int toIndex)
    {
        ValidateBoard(board);

        if (!IsPlayableCell(fromIndex) || !IsPlayableCell(toIndex))
        {
            return false;
        }

        if (!board[fromIndex] || board[toIndex])
        {
            return false;
        }

        var fromRow = fromIndex / BoardSize;
        var fromColumn = fromIndex % BoardSize;
        var toRow = toIndex / BoardSize;
        var toColumn = toIndex % BoardSize;
        var rowDifference = toRow - fromRow;
        var columnDifference = toColumn - fromColumn;

        // 斜め移動と1マス・3マス移動を除き、縦横2マスだけを許可します。
        var isTwoCellStraightMove =
            (Math.Abs(rowDifference) == 2 && columnDifference == 0)
            || (Math.Abs(columnDifference) == 2 && rowDifference == 0);

        if (!isTwoCellStraightMove)
        {
            return false;
        }

        var jumpedRow = fromRow + rowDifference / 2;
        var jumpedColumn = fromColumn + columnDifference / 2;
        var jumpedIndex = ToIndex(jumpedRow, jumpedColumn);

        // 中間の穴にペグがある場合にだけ、それを飛び越えて取り除けます。
        return board[jumpedIndex];
    }

    /// <summary>
    /// 合法な移動を新しい盤面へ適用します。
    /// 入力配列は変更しないため、画面やテストで移動前の状態も比較できます。
    /// </summary>
    public static bool TryMove(
        IReadOnlyList<bool> board,
        int fromIndex,
        int toIndex,
        out bool[] nextBoard)
    {
        ValidateBoard(board);

        // 不正な入力でも盤面を壊さないよう、元の状態を複製して返します。
        nextBoard = board.ToArray();

        if (!IsLegalMove(board, fromIndex, toIndex))
        {
            return false;
        }

        var jumpedRow = ((fromIndex / BoardSize) + (toIndex / BoardSize)) / 2;
        var jumpedColumn = ((fromIndex % BoardSize) + (toIndex % BoardSize)) / 2;
        var jumpedIndex = ToIndex(jumpedRow, jumpedColumn);

        // 移動元と飛び越えたペグを空にし、移動先へひとつのペグを置きます。
        nextBoard[fromIndex] = false;
        nextBoard[jumpedIndex] = false;
        nextBoard[toIndex] = true;
        return true;
    }

    /// <summary>盤面に残っているペグの数を数えます。</summary>
    public static int CountPegs(IReadOnlyList<bool> board)
    {
        ValidateBoard(board);
        return board.Count(occupied => occupied);
    }

    /// <summary>
    /// 盤面に少なくともひとつ合法手があるかを返します。
    /// 各ペグから上下左右2マス先を調べ、ルール判定を再利用します。
    /// </summary>
    public static bool HasLegalMove(IReadOnlyList<bool> board)
    {
        ValidateBoard(board);

        for (var fromIndex = 0; fromIndex < BoardCellCount; fromIndex++)
        {
            if (!board[fromIndex] || !IsPlayableCell(fromIndex))
            {
                continue;
            }

            var row = fromIndex / BoardSize;
            var column = fromIndex % BoardSize;

            foreach (var direction in MoveDirections)
            {
                var targetRow = row + (direction.Row * 2);
                var targetColumn = column + (direction.Column * 2);

                if (targetRow < 0 || targetRow >= BoardSize
                    || targetColumn < 0 || targetColumn >= BoardSize)
                {
                    continue;
                }

                var toIndex = ToIndex(targetRow, targetColumn);
                if (IsLegalMove(board, fromIndex, toIndex))
                {
                    return true;
                }
            }
        }

        return false;
    }

    /// <summary>
    /// 勝利・手詰まり・進行中を判定します。
    /// 中央に1個残す勝利条件を、手詰まり判定より先に確認します。
    /// </summary>
    public static GameStatus GetStatus(IReadOnlyList<bool> board)
    {
        ValidateBoard(board);

        if (CountPegs(board) == 1 && board[CenterCellIndex])
        {
            return GameStatus.Won;
        }

        return HasLegalMove(board) ? GameStatus.Playing : GameStatus.Stuck;
    }

    /// <summary>行と列を、盤面配列で使う一次元の位置へ変換します。</summary>
    private static int ToIndex(int row, int column)
    {
        return (row * BoardSize) + column;
    }

    /// <summary>
    /// 公開メソッドへ渡された盤面の形を確認します。
    /// 配列長や穴のない位置へのペグ配置が誤っているとき、曖昧な結果を返さず通知します。
    /// </summary>
    private static void ValidateBoard(IReadOnlyList<bool> board)
    {
        ArgumentNullException.ThrowIfNull(board);

        if (board.Count != BoardCellCount)
        {
            throw new ArgumentException("盤面は7×7の49要素で指定してください。", nameof(board));
        }

        for (var cellIndex = 0; cellIndex < BoardCellCount; cellIndex++)
        {
            if (board[cellIndex] && !IsPlayableCell(cellIndex))
            {
                throw new ArgumentException("穴のない位置にはペグを置けません。", nameof(board));
            }
        }
    }
}

/// <summary>ペグ・ソリティアの対局状態を表します。</summary>
public enum GameStatus
{
    /// <summary>合法手があり、対局を続けられます。</summary>
    Playing,

    /// <summary>中央の穴にペグをひとつだけ残しました。</summary>
    Won,

    /// <summary>合法手がなく、勝利条件も満たしていません。</summary>
    Stuck,
}
