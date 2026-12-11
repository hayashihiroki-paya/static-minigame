using Battleship.Core;

namespace Battleship.Tests;

/// <summary>
/// 用意した値を順に返すテスト用乱数です。返す値は上限に合わせて範囲内へ収めます。
/// </summary>
internal sealed class SequenceRandomSource(params int[] values) : IRandomSource
{
    private readonly Queue<int> _values = new(values);

    public int Next(int exclusiveMax)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(exclusiveMax);
        return Math.Abs(_values.Count == 0 ? 0 : _values.Dequeue()) % exclusiveMax;
    }
}
