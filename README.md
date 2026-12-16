# static-minigame

学びながら遊べる、静的なミニゲーム集を作るリポジトリです。まずは小さく作り、ゲームのルールを読みやすく保ちます。

## 開発環境

- Node.js 24
- npm
- Go 1.27.0（落ち物パズルのルールテスト・WebAssemblyビルド用）
- .NET 10 SDK（C#ゲームのテスト・ビルド用）

海戦ゲームのWebAssembly発行を最適化する.NETツールを一度だけ導入します。

    dotnet workload install wasm-tools

品質チェックに必要な環境を整えます。

    npm ci

ライツアウトのTypeScriptソースをブラウザー向けの静的ファイルへ変換する場合は、次を実行します。

    npm run build

Svelteを使ったスネークをブラウザー向けの静的ファイルへ変換する場合は、次を実行します。

    npm run build:snake

C#/.NETのペグ・ソリティアをテスト・静的ビルドする場合は、次を実行します。

    dotnet test tests/PegSolitaire.Tests/PegSolitaire.Tests.csproj
    npm run build:peg-solitaire

C#/.NETとbUnitのブラックジャックは、ゲームルールのテストとBlazorコンポーネントのテストを分けて実行できます。

    dotnet test tests/Blackjack.Tests/Blackjack.Tests.csproj
    npm run build:blackjack

C#/.NET WebAssembly Browser Appを使う海戦ゲームは、Blazorコンポーネントを使わず、JavaScriptからC#のゲームロジックを呼び出します。

    dotnet test tests/Battleship.Tests/Battleship.Tests.csproj
    npm run build:battleship

Goの落ち物パズルは、ルールを標準テストランナーで検証し、Go公式ツールチェーンからWebAssemblyと実行ランタイムを静的ファイルへ出力します。

    go test ./...
    npm run build:falling-blocks

生成物は `dist/games/lights-out/`、`dist/games/snake/`、`dist/games/peg-solitaire/`、`dist/games/blackjack/`、`dist/games/battleship/`、`dist/games/falling-blocks/` に置き、ホーム画面から静的ファイルとして開きます。海戦ゲームと落ち物パズルは専用ゲームページに入った時にだけ各WebAssemblyランタイムを読み込みます。bUnit 2.15.2はMITライセンスのBlazorコンポーネントテストライブラリで、ブラックジャックのテストプロジェクトだけが参照します。

ブラウザーでの確認は、リポジトリのルートでローカルHTTPサーバーを起動します。

    python3 -m http.server 8000

ブラウザーで http://localhost:8000 を開きます。

## 品質チェック

Pull Requestにする前に、次のコマンドを実行します。

    npm run check

このコマンドはJavaScriptの構文、TypeScriptの型検査、Node.js組み込みの自動テストを確認します。Rustの既存テストは `cargo test --manifest-path src/games/same-game/Cargo.toml --locked`、Goのテストは `go test ./...`（`src/games/falling-blocks/` で実行）、C#ゲームのテストは各ゲームの `dotnet test` プロジェクトで実行し、GitHub Actionsでも確認します。静的ビルドは `npm run build`、`npm run build:snake`、各WebAssemblyゲームの `npm run build:<game-id>` などで確認し、GitHub Actionsでも実行します。

## GitHubの初回設定

CIの成功をマージの必須条件にするには、GitHubの Settings → Branches で main のブランチ保護ルールを追加し、Pull Request経由の変更と Quality / quality の成功を必須にします。この設定がない場合、CIは結果を表示しますが、失敗した変更のマージを防ぎません。

## GitHub Pagesへの公開

`.github/workflows/ci.yml` はPull Requestではテストと全ゲームの静的ビルドを行い、mainへのpushでは成功後にGitHub Pagesへデプロイします。Pages用の成果物にはルートの `index.html`、ソースから直接配信する `src/`、ビルド済みゲームを含む `dist/` をまとめます。Rustと.NETの中間生成物は公開用ファイルに含めません。

Pull Requestのビルドは本番Pagesを更新しません。生成物はActionsのPages artifactとして渡すため、`.NET`ゲームの公開用ファイルをGitへ直接コミットする必要はありません。初回の設定、またはデプロイ時に公開元の設定を求められた場合は、GitHubの Settings → Pages → Build and deployment → Source を「GitHub Actions」にします。

## 開発の約束

- すべての作業はGitHub Issueで管理します。変更を始める前にIssueを作り、目的と完了条件を記載します。
- Issueには着手時、主な進捗や判断、完了時の作業ログを残します。
- 動作の変更には自動テストを追加します。バグ修正には再発防止テストを追加します。
- 変更はIssueに紐づくPull Requestで提案し、CIが成功してから完了とします。
- AI作業の詳しいルールは AGENTS.md、Issueの入力項目は .github/ISSUE_TEMPLATE/ を参照します。

## ゲームを追加するとき

ゲームの仕様と完了条件をIssueに書きます。各ゲームの実装は src/games/<game-id>/ にまとめ、ルールや状態を扱うロジックには言語に合った自動テストを用意します。JavaScriptはNode.js組み込みの `node --test`、Rustは `cargo test`、C#/.NETは `dotnet test` を使います。ほかの言語やフレームワークの場合は、Issueで選定理由と標準的なテスト方法を説明します。テストと静的ビルドは必要なSDK・ツールを含めてCIでも実行します。既存の `npm run check` も引き続き必須です。操作方法、開始・終了条件、やり直し方法も利用者に分かるようにします。

画面を確認するときは、キーボード操作、タッチ操作、狭い画面での表示も確認項目に含めます。

新しいゲームでは、可能な範囲で毎回ひとつ、新しい技術または手法を試します。言語やフレームワークに限らず、描画方法、状態管理、アルゴリズム、テスト手法なども試行の対象にできます。ゲームの目的に合うものを選び、無理に新しい要素を加える必要はありません。

ゲームごとのIssueには、試す技術・手法、選ぶ理由、学びたいこと、変更範囲、確認方法を書きます。一度に試す主な新要素はひとつを目安にし、複数を組み合わせる場合は理由も記録します。既存ゲームを新技術へ移行する作業は、新しいゲームの試行と分けて別Issueで扱います。

試行にあたっても、静的サイトとしての配信、キーボードやタッチでの操作、自動テスト、CIの方針を保ちます。新しい依存関係やビルド工程を導入する場合は必要性をIssueで説明し、ビルドをCIでも確認します。PRまたはIssueの完了ログには、実際に試したこと、分かったこと、問題点や次回に活かすことを日本語で残します。

試した技術・手法の履歴は [ゲーム別の技術・手法記録](docs/technology-log.md) にまとめます。新しいゲームの実装PRでは、採用した要素と結果を一覧へ追記します。試行しない場合は、その理由も記録します。
