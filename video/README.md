# 紹介動画の作り方（video/）

アプリの紹介動画 `video/app_intro.mp4`（1920×1080・約3分・ナレーションと音楽付き）を、自動で作るための道具です。
アプリを直したあとに、同じ手順で作り直せます。

## しくみ

```
scenes.mjs（台本の元データ）
   ├─ make_script_md.mjs → script.md（人が読む台本）
   ├─ tts.mjs           → audio/*.wav・audio/timing.json（VOICEVOX でナレーションを作り、長さを測る）
   ├─ stage.html/js/css（撮影用のページ：まん中にスマホの大きさのアプリ、上に見出し・字幕・タップの印・枠）
   │    └─ record.mjs   → out/frames/*.jpg・out/timeline.json（新しいブラウザで stage を自動で動かして録画）
   └─ edit.mjs          → app_intro.mp4（ffmpeg でフレーム・ナレーション・音楽をまとめる）
```

- 各シーンの長さは、ナレーションの長さで決まります（話し終わるまで、次の操作に進みません）
- 撮影は毎回まっさらなブラウザで、サンプルデータを使います。ふだん使っているブラウザのデータには触れません
- ガチャの結果は、record.mjs の `SEED` で毎回同じになります（変えると別のキャラが出ます）
- 音量：ナレーション中の音楽はナレーションより約22LU小さく、ないところは約12LU小さく。最初はフェードイン、最後はフェードアウト。全体は -16 LUFS

## 必要な道具（はじめの1回だけ）

PowerShell で次を実行します（「このアプリがデバイスに変更を加えることを許可しますか？」が出たら「はい」）。

```
winget install --id OpenJS.NodeJS.LTS -e
winget install --id Gyan.FFmpeg.Essentials -e
winget install --id HiroshibaKazuyuki.VOICEVOX.CPU -e
```

入れたあと、PowerShell を開き直してから、このフォルダで：

```
cd video
npm install
```

録画には、パソコンに入っている Google Chrome を使います（Chrome がない場合は `npx playwright install chromium` を実行し、`$env:BROWSER_CHANNEL=""` にしてから撮影）。

## 作り直す手順

1. **VOICEVOX を起動する**（スタートメニューの VOICEVOX を開くか、`VOICEVOX\vv-engine\run.exe` を実行）。`http://127.0.0.1:50021` で待ち受けます
2. このフォルダで、順に実行します（まとめて `npm run all` でも可）

```
node make_script_md.mjs   # 台本 script.md を作る
node tts.mjs              # ナレーションを作る（読みを表示するので、まちがいがないか確かめる）
node record.mjs           # 撮影（約3分。画面には出ません）
node edit.mjs             # 編集して app_intro.mp4 を作る
```

## 直したいとき

| 直したいもの | 場所 |
|---|---|
| ナレーション・字幕の文、シーンの順番、使うサンプルデータ | `scenes.mjs` の `SCENES`（字幕は自動で20文字までに区切る） |
| 読みまちがい | `scenes.mjs` の各ステップの `say`（読みをひらがなで書く）。`node tts.mjs` の表示（カタカナ）で確かめる |
| 声・話す速さ | `scenes.mjs` の `VOICE`（キャラクター名・スタイル名・speedScale） |
| 見出しの時間・間 | `scenes.mjs` の `TIMING` |
| 画面での操作（どこを押すか・どこを囲むか） | `stage.js` の `ACTS` |
| 見た目（色・字体・字幕の大きさ） | `stage.css` |
| 音楽の音量・フェード・全体の音量 | `edit.mjs` の `MIX` |
| 音楽の曲 | `bgm/` に置いて、`edit.mjs` の `BGM` と `scenes.mjs` の `CREDITS`、`credits.md` を直す |

## アップロードしないもの

動画・音声・音楽・録画のフレームは大きいので、GitHub には上げません（ルートの `.gitignore`）：
`video/app_intro.mp4`、`video/out/`、`video/audio/`、`video/bgm/`、`video/node_modules/`

## クレジット

音楽と音声のクレジットは `credits.md` にまとめています。
