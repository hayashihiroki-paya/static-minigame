# ゲーム別の技術・手法記録

ゲームごとに使った技術や手法、実装を通して分かったことを記録します。どのゲームで何を試したかを確認し、次の実装で学びを続けるための一覧です。

ロジックの自動テストには実装言語に合ったテストランナーを使います。JavaScriptはNode.js組み込みのテストランナー、Rustはcargo test、C#はdotnet testを使います。表では共通の前提を重ねて書かず、ゲームごとの特徴的な技術・手法を記録します。

## これまでのゲーム

「初期の学習記録」は、ゲームごとに新技術を試す方針が決まる前の実装です。当時の主な手法は記録しますが、意図的な技術試行としては扱いません。

| ゲーム | 区分 | 主な技術・手法 | 学習・結果 | 関連Issue |
| --- | --- | --- | --- | --- |
| [数字当て](../src/games/number-guess/) | 初期の学習記録 | HTML/CSS/JavaScript。ゲームルールを画面表示から分け、乱数関数と正解値を外から渡す。 | 条件分岐とゲーム状態の基礎を学び、乱数を固定して境界値や勝敗を再現できるテストにした。 | [#4](https://github.com/hayashihiroki-paya/static-minigame/issues/4) |
| [じゃんけん](../src/games/rock-paper-scissors/) | 初期の学習記録 | HTML/CSS/JavaScriptを継続。3種類の手の勝敗関係を表にし、乱数選択をテストで固定する。 | 9通りの勝敗、ラウンド結果、ページ内の累計スコアを扱った。 | [#8](https://github.com/hayashihiroki-paya/static-minigame/issues/8) |
| [神経衰弱](../src/games/memory-match/) | 初期の学習記録 | HTML/CSS/JavaScript。Fisher–Yates法でカードを混ぜ、不一致カードを一定時間後に戻す状態遷移を実装する。 | 乱数を固定したシャッフルの確認と、待機・一致・完了の状態管理を学んだ。 | [#12](https://github.com/hayashihiroki-paya/static-minigame/issues/12) |
| [マルバツゲーム](../src/games/tic-tac-toe/) | 初期の学習記録 | HTML/CSS/JavaScript。8通りの勝ち筋をデータとして列挙し、盤面状態から勝利・引き分けを判定する。 | 盤面を配列で表し、手番と終了状態を含むルールをテストから再現した。 | [#14](https://github.com/hayashihiroki-paya/static-minigame/issues/14) |
| [ライツアウト](../src/games/lights-out/) | 意図的な技術試行 | TypeScriptとVite。型検査とブラウザー向けビルドを行い、生成物を静的ファイルとして配信する。 | 型で盤面状態を表し、ビルド時の変換と実行時の静的配信を分けた。 | [#16](https://github.com/hayashihiroki-paya/static-minigame/issues/16) |
| [ブロック崩し](../src/games/breakout/) | 意図的な技術試行 | Canvas 2D APIとrequestAnimationFrame。固定時間刻みで状態を進め、衝突ルールを描画処理から分ける。 | Canvas座標での描画、フレーム更新、衝突判定を試し、時間と入力を固定したロジックテストを用意した。 | [#20](https://github.com/hayashihiroki-paya/static-minigame/issues/20) |
| [スネーク](../src/games/snake/) | 意図的な技術試行 | Svelte 5とVite。\`$state\`・\`$derived\`で盤面と表示を同期し、ゲームルールは通常のJavaScriptモジュールへ分ける。 | Svelteのリアクティブな状態管理とコンポーネントを試しつつ、ルールをUIから独立させてNode.jsの組み込みテストで決定的に確認できた。静的ビルドで配信するための構成も記録した。 | [#24](https://github.com/hayashihiroki-paya/static-minigame/issues/24) |
| [サイモンゲーム](../src/games/simon/) | 意図的な技術試行 | Web Audio API。AudioContext、OscillatorNode、GainNodeで短い音を合成し、音声処理をルールから分ける。 | AudioContextをユーザー操作後に開始する制約、音の合成と停止、消音・非対応時の扱いを試した。ゲームルールはNode.jsでテストし、音声APIがなくても視覚操作で遊べるようにした。 | [#26](https://github.com/hayashihiroki-paya/static-minigame/issues/26) |
| [2048](../src/games/2048/) | 意図的な技術試行 | 盤面の行・列を移動方向に並べ替え、空きを詰めて同じ値を一度だけ合成する状態更新アルゴリズム。 | 4方向を共通の座標処理で扱い、乱数を注入して移動後のタイル生成を決定的にテストできるようにした。 | [#34](https://github.com/hayashihiroki-paya/static-minigame/issues/34) |
| [反射神経テスト](../src/games/reaction-test/) | 意図的な技術試行 | `performance.now()`の単調増加時計と、注入可能な乱数・タイマーで待機と反応時間を管理する。 | 実際に合図を描画した時刻から反応時間を測り、待機キャンセル後の古いコールバックも世代番号で無効化する。固定時計・タイマーで非同期状態を再現可能にテストする。 | [#36](https://github.com/hayashihiroki-paya/static-minigame/issues/36) |
| [迷路脱出](../src/games/maze-escape/) | 意図的な技術試行 | スタックを使った反復型の深さ優先探索で、未訪問の隣室へ進み、行き止まりでは戻りながら迷路を生成する。 | 訪問済み管理とバックトラッキングを使い、全室がつながる迷路を作る。乱数を注入し、別の幅優先探索で接続性とゴール経路を検証する。 | [#38](https://github.com/hayashihiroki-paya/static-minigame/issues/38) |
| [8パズル](../src/games/sliding-puzzle/) | 意図的な技術試行 | A*探索とマンハッタン距離ヒューリスティックで、3×3盤面からゴールまでの最短手順を求める。候補管理には二分ヒープの優先度付きキューを使う。 | ゴールまでの距離を過大評価しないヒューリスティックを使い、探索順を選ぶ方法を試した。固定盤面で最短経路と一手ヒントをテストする。 | [#40](https://github.com/hayashihiroki-paya/static-minigame/issues/40) |
| [ノノグラム](../src/games/nonogram/) | 意図的な技術試行 | 5マスの行・列をビットマスクで表し、数字ヒントに合うパターンを列挙する。交差する行列で候補を照合して制約を伝播する。 | 小さな候補集合を段階的に絞る制約充足を試し、全候補が合意するマスだけをヒントに使う。入力による候補減少、矛盾、確定できるマスがない状態をテストする。 | [#42](https://github.com/hayashihiroki-paya/static-minigame/issues/42) |
| [リバーシ](../src/games/reversi/) | 意図的な技術試行 | 深さ制限付きミニマックス法とαβ枝刈り。石数・角・合法手数の評価と角を優先する手順を使い、探索量を抑える。 | 手番ごとに最大化・最小化を切り替え、パスを深さ消費なしで処理する。固定深さの探索、位置評価、決定的な同点処理をテストする。 | [#44](https://github.com/hayashihiroki-paya/static-minigame/issues/44) |
| [ライフゲーム](../src/games/game-of-life/) | 意図的な技術試行 | セルオートマトンのB3/S23規則と二重バッファ方式。8近傍から次世代の状態を計算し、現在の盤面を読み取り専用の入力として保つ。 | 全セルを一斉に更新するため、配列をその場で書き換える場合と違い走査順に結果が左右されない。安定するブロックと周期2のブリンカーで規則と世代更新を確かめる。 | [#46](https://github.com/hayashihiroki-paya/static-minigame/issues/46) |
| [もぐらたたき](../src/games/whack-a-mole/) | 意図的な技術試行 | ReactとJSX。`useState`で画面状態を管理し、`useEffect`で1秒タイマーを予約して、終了・リセット時の後片付けをする。Vite Reactプラグインで静的ファイルへ変換する。 | 画面の状態更新とゲームルールを分け、乱数選択を状態更新関数の外に置いて遷移を決定的に保つ。Reactの副作用とクリーンアップ、既存のSvelteとの状態管理の違いを試す。 | [#48](https://github.com/hayashihiroki-paya/static-minigame/issues/48) |
| [ハノイの塔](../src/games/hanoi-tower/) | 意図的な技術試行 | 再帰関数で「上のn-1枚を補助棒へ移す・一番大きい円盤を移す・上のn-1枚を目的棒へ移す」に分けて最短手順を生成する。 | 終了条件と3段階の再帰呼び出しから2^n - 1手になることを確かめた。盤面状態の更新と解法一覧を分け、生成した手順を合法手として再生するテストで検証する。 | [#50](https://github.com/hayashihiroki-paya/static-minigame/issues/50) |
| [さめがめ](../src/games/same-game/) | 意図的な技術試行 | Rustの盤面ルールをwasm-bindgenでWebAssemblyへ変換し、JavaScriptの画面から呼び出す。ViteでWASMとページを静的ファイルへまとめる。 | 別言語のロジックをブラウザーから利用する境界を試す。Rust単体テストに加えNode.jsから実際のWASM APIを呼び、隣接グループ探索、除去、盤面詰め、得点を確認する。 | [#52](https://github.com/hayashihiroki-paya/static-minigame/issues/52) |
| [倉庫パズル](../src/games/warehouse-puzzle/) | 意図的な技術試行 | 文字列で定義したステージを読み込み、成功した手の直前の状態を履歴の末尾に積む。 | 壁とゴールは固定し、プレイヤーと箱の位置を一組で復元する。全ステージの解答手順をテストで再生して、データと移動ルールを一緒に確認する。 | [#58](https://github.com/hayashihiroki-paya/static-minigame/issues/58) |
| [日本語タイピング](../src/games/typing-game/) | 意図的な技術試行 | 日本語IMEの変換イベントを追跡し、回答用のEnterと変換確定用のEnterを区別する。 | 変換中の入力は得点に反映せず、回答時刻で制限時間を判定する。変換イベントと30秒の境界をテストする。 | [#60](https://github.com/hayashihiroki-paya/static-minigame/issues/60) |
| [4レーンリズム](../src/games/rhythm-game/) | 意図的な技術試行 | Web Audioの時計に発音を予約し、同じ基準時刻からノーツの位置と入力の時刻差を計算する。 | 描画間隔が変わっても判定がずれないよう、経過時刻から毎回位置を求める。判定幅の境界と音の予約時刻を自動テストする。 | [#62](https://github.com/hayashihiroki-paya/static-minigame/issues/62) |
| [ミニゴルフ](../src/games/mini-golf/) | 意図的な技術試行 | 描画に使った時間を蓄積し、8msごとの固定ステップで反射と減速を計算する。 | 余った時間は次の描画まで持ち越し、画面の更新間隔が変わっても同じ順序で物理を進める。異なる更新間隔と全3ホールのクリア手順をテストする。 | [#64](https://github.com/hayashihiroki-paya/static-minigame/issues/64) |
| [空の足場](../src/games/side-scroll-action/) | 意図的な技術試行 | 足場を離れた時刻とジャンプを押した時刻を固定ステップの時計で記録し、それぞれ100msの猶予を設ける。 | 足場を離れた直後や着地直前の操作に応えつつ、消費済みの入力が空中で再発動しないことをテストする。 | [#66](https://github.com/hayashihiroki-paya/static-minigame/issues/66) |
| [タワーディフェンス](../src/games/tower-defense/) | 意図的な技術試行 | 出現時刻・耐久・速度をウェーブデータにし、進行ループで時刻に達した相手を出現させる。 | 出現間隔と難易度のデータを処理から独立させる。ルート上の距離で狙う順序を決め、出現時刻・射程・全ウェーブの配置手順を自動テストする。 | [#68](https://github.com/hayashihiroki-paya/static-minigame/issues/68) |
| [数独](../src/games/sudoku/) | 意図的な技術試行 | 解の一意性を調べる問題生成をWeb Workerで実行する。 | 解を2つ見つけた時点で探索を打ち切り、候補が一つのマスだけで解ける問題を採用する。画面は生成のやり直しを受け付け、古いWorkerを破棄する。 | [#70](https://github.com/hayashihiroki-paya/static-minigame/issues/70) |
| [マッチ3パズル](../src/games/match3/) | 意図的な技術試行 | 一次元配列の盤面を横・縦に走査して同時マッチを検出し、列の安定詰めと連鎖解決を行う。乱数関数を注入し、盤面生成と補充を再現可能にする。 | 色を消す前にマッチ集合を確定すると交差も同時に消せる。落下後に再走査して連鎖を見つけ、補充色が単独で新しいマッチを作らないことで処理を有限に保つ。 | [#72](https://github.com/hayashihiroki-paya/static-minigame/issues/72) |
| [卓球ゲーム](../src/games/pong/) | 意図的な技術試行 | Phaser 3.90.0。SceneのライフサイクルとArcade Physicsによる速度・衝突、Scene入力プラグインのキー・ポインター・タッチを使う。Viteでnpm依存を含む静的ファイルへバンドルし、Phaser本体はgzipで配布してブラウザーのDecompressionStreamで起動する。 | 毎フレームの更新と物理衝突をSceneへ任せ、得点・勝敗・CPU速度制限はNode.jsでテストできるJavaScript関数に分ける。静的ホストでサーバー設定に頼らず圧縮データを展開し、MITライセンスと依存ライブラリの表示を出力へ含める。 | [#74](https://github.com/hayashihiroki-paya/static-minigame/issues/74) |
| [四目並べ](../src/games/connect-four/) | 意図的な技術試行 | Vue 3 Composition API。単一ファイルコンポーネント、`ref`と`computed`によるリアクティブ状態、ディレクティブを使う。ViteのVueプラグインで静的ファイルへビルドする。 | ReactやSvelteと比べ、テンプレートとリアクティブ状態を一つのVueコンポーネントで扱う方法を試した。ルールをJavaScript関数として分けることで、盤面更新と4方向の勝利判定をNode.jsから確認できる。 | [#76](https://github.com/hayashihiroki-paya/static-minigame/issues/76) |
| [ペグ・ソリティア](../src/games/peg-solitaire/) | 意図的な技術試行 | C#と.NET 10のスタンドアロンBlazor WebAssembly。画面はRazorコンポーネントで表示し、ゲームルールを独立したC#クラスライブラリに分ける。テストにはxUnitを使う。 | 7×7配列と盤面位置の計算、合法手の検証、盤面の不変コピー、Blazorのイベントと状態更新を学ぶ。ブラウザー内で動く.NETアプリを静的ファイルとして公開し、相対ベースパスを使う。 | [#79](https://github.com/hayashihiroki-paya/static-minigame/issues/79) |
| [ブラックジャック](../src/games/blackjack/) | 意図的な技術試行 | C#/.NET 10とスタンドアロンBlazor WebAssemblyに加え、bUnit 2.15.2でRazorコンポーネントの描画とイベントをテストする。bUnitはMITライセンスで、テスト専用依存として使う。 | xUnitで手札合計やAの扱い、勝敗といったルールを確認し、bUnitでは画面のカード表示、ボタン操作後の状態、操作可否を確認する。固定順の山札をDIで注入して、UIテストの初期条件を再現可能にする。 | [#83](https://github.com/hayashihiroki-paya/static-minigame/issues/83) |
| [フリーセル](../src/games/freecell/) | 意図的な技術試行 | ブラウザー標準のWeb Components。Custom ElementとShadow DOMでゲームUI・スタイルを囲み、HTML/CSS/JavaScriptの静的配信で動かす。 | 外部UIランタイムなしでコンポーネントの初期化・破棄とスタイル分離を試す。カードの状態とルールをUIから独立させ、空きセル・空列の数から複数枚移動の上限を判定する。 | [#89](https://github.com/hayashihiroki-paya/static-minigame/issues/89) |
| [エアホッケー](../src/games/air-hockey/) | 意図的な技術試行 | Matter.js 0.20.0で剛体の衝突・反発を扱い、盤面はCanvas 2Dで描画する。Viteでゲーム単位の静的ファイルを作る。 | 自作物理・Phaserの物理機能と比べ、外部物理ライブラリに任せる範囲を試す。得点ルールと描画を分離し、Matter.jsをゲーム用バンドルに閉じ込めて初回表示への影響を抑える。 | [#91](https://github.com/hayashihiroki-paya/static-minigame/issues/91) |
| [海戦ゲーム](../src/games/battleship/) | 意図的な技術試行 | .NET 10のWebAssembly Browser App。Blazorを使わず、JavaScriptの`dotnet.js`からC#の`[JSExport]`メソッドを呼び、JSONスナップショットで画面状態を受け渡す。C#ルールをxUnitでテストし、静的配信には`dotnet publish`を使う。 | BlazorではRazorコンポーネントが担当する画面描画を、この方式では既存のHTML・CSS・JavaScriptに任せる。C#との境界を少ない呼び出しにし、1回の操作で盤面全体をJSONとして渡す。計測値と制約は下記に記録する。 | [#93](https://github.com/hayashihiroki-paya/static-minigame/issues/93) |
| [落ち物パズル](../src/games/falling-blocks/) | 意図的な技術試行 | Go 1.27.0の公式WebAssemblyツールチェーンと`syscall/js`。Goの標準テストで盤面ルールを確認し、JavaScriptのCanvas 2D描画へJSONスナップショットを渡す。ゲームページを開くまでGoランタイムとWASMを要求しない。 | `js.Func`でJavaScriptから呼べる関数を作り、Go側に参照を保持してGCによる回収を防ぐ。操作ごとに盤面状態をJSONとして返すため、JavaScriptはGoの可変メモリーを直接変更しない。落下時刻はフレーム数でなく経過ミリ秒で管理し、固定シードと時間入力を使ってゲームルールを再現可能にテストする。CIの配信量・起動時間・操作確認結果は下記に記録する。 | [#95](https://github.com/hayashihiroki-paya/static-minigame/issues/95) |

### 海戦ゲームでの計測結果

計測には.NET SDK 10.0.405、Chromium 156のヘッドレス実行、幅320px・高さ800pxのビューポート、キャッシュを使わないローカルPython HTTPサーバーを使用しました。HTTP圧縮は有効にしていません。

- ホーム画面の初期転送量は24,788 bytesでした（HTMLのナビゲーション応答19,350 bytes、その他の初期リソース5,438 bytes。各応答のヘッダーを含む）。`.NET`の`_framework`ファイル要求は0件でした。
- ホームからゲームを開いた後の転送量は4,768,429 bytesでした（ゲームHTMLのナビゲーション応答3,657 bytes、その他のリソース4,764,772 bytes。各応答のヘッダーを含む）。`.NET`ランタイムを含む`_framework`への要求は14件でした。
- ホームカードをクリックしてから、対局中の案内と両方の100マスが表示され操作可能になるまで804msでした。これはローカルの同一環境で一度計測した値で、公開環境の通信時間を表すものではありません。
- 発行ディレクトリ全体は8,124,868 bytes、51ファイルでした。この合計には未圧縮ファイルに加えて`.br`と`.gz`の圧縮済みファイルも含まれます。ローカルHTTPサーバーはそれらの圧縮済みファイルを配信していないため、転送量は未圧縮で測っています。
- ローカルの発行環境には`wasm-tools`ワークロードを導入できず、`dotnet publish`は最適化なしの警告を出しました。CIではワークロードを導入します。そのため、記載したサイズ・時間は最適化済みCI成果物の測定ではなく、今回のローカル静的ビルドの基準値です。

この方式は、ホーム画面を軽く保ちながらC#でルールを実行できる一方、.NETランタイムはゲームを開いた時点で初回ダウンロードされます。HTML・CSS・JavaScript側でフォーカス移動や読み上げ、描画も実装する必要があり、C#のUIコンポーネントを使うBlazorより表示層の責務がJavaScript側に残ります。

### 落ち物パズルでの計測結果

GitHub Actions run #130で、Headless Chrome 158、幅320px・高さ800px、キャッシュ無効のローカルHTTPサーバーを使って確認しました。サーバーはGitHub Pagesの`/static-minigame/`配下URLを再現し、HTTP圧縮は有効にしていません。転送量には各応答のヘッダーが含まれます。

- ホーム画面の初期転送量は25,324 bytesで、GoランタイムとWASMの要求は0件でした。
- ホームカードをクリックしてゲームが操作可能になるまで361.2msでした。ゲームページを開いてからの初期化印までは344.8msです。これはCIのローカル配信を一度測った値で、公開環境の通信時間を表しません。
- ゲームページの転送量は4,670,497 bytesで、GoランタイムとWASMはそれぞれ1回ずつ要求されました。ビルドしたWASMは4,635,644 bytes、`wasm_exec.js`は16,992 bytesです。HTML・CSS・JavaScript・WASM・ランタイム本体の合計は未圧縮で4,668,997 bytesでした。
- キーボードの左移動と回転、画面上ボタンでの下移動と再開、幅320pxでの横はみ出しなし、Canvasのアクセシブル名を確認しました。物理端末のタッチ操作は未確認です。
- 圧縮を使う公開環境では転送量が変わります。実際のPages配信やネットワーク速度での起動時間は、このローカルCI計測からは判断できません。

この構成では、初回のホーム表示にGoランタイムとWASMを含めず、ゲームを選んだ時だけ取得します。その代わり、選択後は約4.67MBの未圧縮資産を読み込んでからプレイを開始します。転送量を下げる場合は、静的ホスト側の圧縮や別の配布方法を実環境で測定して比較する必要があります。

## 今後の更新方法

- 新しいゲームの実装PRでは、この表にゲーム、主に試した技術・手法、学んだこと、関連Issueを追記します。
- 試行をしない場合は「新規試行なし」とし、既存技術を使う理由を記録します。
- 主な試行はゲームごとにひとつを目安にし、複数を組み合わせる場合は理由も残します。
- 実装後に分かった制約や次のゲームで活かせる点があれば、学習・結果の欄を具体的に更新します。
- 既存ゲームの技術移行は、新しいゲームの履歴と混ぜず、別Issue・PRで記録します。
