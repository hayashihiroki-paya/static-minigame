using Blackjack.Core;
using Blackjack.Web;
using Microsoft.AspNetCore.Components.Web;
using Microsoft.AspNetCore.Components.WebAssembly.Hosting;

// Blazor WebAssemblyはブラウザー内の.NETランタイムでゲームを実行します。
// Webサーバー上のAPIやデータベースを使わず、公開物は静的ファイルだけです。
var builder = WebAssemblyHostBuilder.CreateDefault(args);
builder.RootComponents.Add<App>("#app");
builder.RootComponents.Add<HeadOutlet>("head::after");

// 山札を作る処理を注入し、画面テストでは固定順の山札に差し替えられるようにします。
builder.Services.AddScoped<IDeckProvider, ShuffledDeckProvider>();

await builder.Build().RunAsync();
