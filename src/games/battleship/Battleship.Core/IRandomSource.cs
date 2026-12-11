namespace Battleship.Core;

/// <summary>
/// 乱数をインターフェースで受け取ることで、配置やCPUの選択をテスト時に再現できます。
/// </summary>
public interface IRandomSource
{
    int Next(int exclusiveMax);
}

/// <summary>
/// 実際の対局に使うシード付き乱数です。シードを同じにすれば同じ配置とCPU手順になります。
/// </summary>
public sealed class SeededRandomSource(int seed) : IRandomSource
{
    private readonly Random _random = new(seed);

    public int Next(int exclusiveMax)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(exclusiveMax);
        return _random.Next(exclusiveMax);
    }
}
