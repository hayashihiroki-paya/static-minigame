using Bunit;
using PegSolitaire.Web;
using Xunit;

namespace PegSolitaire.Tests;

/// <summary>
/// bUnitで画面コンポーネントを描画し、ユーザー操作から表示更新までを検証します。
/// ルール単体テストだけでは検出できない、Razorのイベント登録と状態再描画を確かめます。
/// </summary>
public sealed class PegSolitaireComponentTests : BunitContext
{
    [Fact]
    public void SelectingPegUpdatesTheSelectionAndAccessibleMessage()
    {
        var cut = Render<App>();

        cut.Find("button[aria-label='4行2列、ペグ']").Click();

        Assert.Contains("4行2列のペグを選びました", cut.Find("#game-status").TextContent);
        Assert.Contains("hole--selected", cut.Find("button[aria-label='4行2列、ペグ、選択中']").ClassName);
    }

    [Fact]
    public void LegalMoveRemovesTwoPegsAndClearsTheSelection()
    {
        var cut = Render<App>();

        // 英国式の初期盤面では、4行2列から中央の空き穴へ飛ぶ手が合法です。
        // 出発マス、飛び越すペグ、到着穴の3マスが変わり、ペグ数が1つ減ります。
        cut.Find("button[aria-label='4行2列、ペグ']").Click();
        cut.Find("button[aria-label='4行4列、空き穴']").Click();

        Assert.Equal(31, cut.FindAll("button.hole--occupied").Count);
        Assert.Contains("ペグは残り31個です", cut.Find("#game-status").TextContent);
        Assert.Empty(cut.FindAll("button.hole--selected"));
    }

    [Fact]
    public void RestartButtonRestoresTheInitialBoardAndMessage()
    {
        var cut = Render<App>();
        cut.Find("button[aria-label='4行2列、ペグ']").Click();

        cut.Find(".restart-button").Click();

        Assert.Equal(32, cut.FindAll("button.hole--occupied").Count);
        Assert.Empty(cut.FindAll("button.hole--selected"));
        Assert.Equal("新しい盤面です。移動させるペグを選んでください。", cut.Find("#game-status").TextContent.Trim());
    }
}
