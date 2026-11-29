// VueのcreateAppが、単一ファイルコンポーネントの状態とテンプレートをページへ結び付けます。
import { createApp } from "vue";
import ConnectFourApp from "./ConnectFourApp.vue";
import "./style.css";

createApp(ConnectFourApp).mount("#connect-four-app");
