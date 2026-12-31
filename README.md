# 宛名シール印刷

Googleスプレッドシートの住所録を読み込み、A4の宛名シールに印刷するWebアプリです。Google Apps Scriptで動きます。はがきに印刷する [hagaki-print](https://github.com/yuduy/hagaki-print) の、宛名シール版です。

**ツールを開く: https://script.google.com/macros/s/AKfycbxCcGxsijfRfNgEC6NT-i0nrGfHmUdCbBafm-GytOkFEUb3KG_oOt9X1UHGhlA3H75KgA/exec**

Googleアカウントでログインして使います。初めて開いたときは、アクセスの許可が必要です。

- シールのどの面に誰の宛名を印刷するかを、A4の図の上で選べます。ドラッグでも配置できます。
- はがした面を「使用済み」にしておくと、使いかけのシートの残りだけに印刷できます。
- 使う人それぞれの権限で動き、読めるのは、その人がこのツールで作ったスプレッドシートだけです。
- 覚えるのは、連携中のファイルのIDと名前、印刷の設定、使用済みの面、宛名の配置だけです。配置は、名前から計算した符号で覚えます。名前と住所そのものは保存しません。

## 対応しているシール

| シール | 面数 | 1面の大きさ | 余白（上／左） |
|---|---|---|---|
| ダイソー ラベルシール 普通紙 名刺サイズ（No.146） | 10面 | 91×55mm | 11mm／14mm |

余白は、面が用紙の中央に並ぶものとして計算した値です。初めて使うときは「シールの枠線を目安に付ける」で普通紙に試し刷りし、シールと重ねて確かめてください。ずれは「位置の微調整」で直せます。

シールを増やすときは、`app.js` の `LABELS` に1行足します。いまは、左右2列のシールだけに対応しています。

## 住所の書き方

| 宛先 | 書き方 |
|---|---|
| 個人 | 「姓」「名」に書く。会社名と部署役職は、名前の上に小さく入る |
| 会社・チーム | 「姓」「名」を空にし、「会社名」「部署役職」に書く。部署は次の行に右揃えで、「御中」を付けて入る |

シートの列は hagaki-print と同じなので、行をコピーして貼り付けられます。「差出人No」は、このツールでは使いません。

## 構成

| ファイル | 内容 |
|---|---|
| `index.html` `app.css` `app.js` | 画面 |
| `gas/Code.js` `gas/appsscript.json` | Apps Scriptのサーバー側と設定 |
| `tools/build.py` | 画面を1つにまとめ、`gas/index.html` を作る |

`index.html` をブラウザで開くと、見本データで動きます。

郵便番号と住所の食い違いは、日本郵便の郵便番号データで調べます。データは hagaki-print の `zip.txt` を読み込むので、更新もそちらで行います。

## 公開の手順

Node.jsが必要です。最初に1回だけ、[Apps Scriptの設定](https://script.google.com/home/usersettings)で「Google Apps Script API」をオンにし、公式ツールのclaspでログインして公開します。

```sh
npx @google/clasp@3.4.1 login
npx @google/clasp@3.4.1 create-script --type standalone --title "宛名シール印刷" --rootDir gas
git checkout gas/appsscript.json
python3 tools/build.py
npx @google/clasp@3.4.1 push --force
npx @google/clasp@3.4.1 create-deployment
```

画面やコードを直したら、デプロイID（ツールのURLの `/s/` と `/exec` の間）を使って反映します。同じIDを更新するので、URLは変わりません。

```sh
python3 tools/build.py
npx @google/clasp@3.4.1 push --force
npx @google/clasp@3.4.1 update-deployment <デプロイID>
```

## 個人情報

住所録や印刷用PDFなどの個人情報は、このリポジトリに入れないでください。
