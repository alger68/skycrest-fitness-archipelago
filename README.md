# 天際健身群島 (Skycrest Fitness Archipelago)

一款專為手機與桌面設計的 3D 浮空島嶼好友運動打卡、實拍互動與解謎冒險小遊戲。  
**零外部 npm 依賴**、無需打包工具，只要 **Node.js 20+** 即可啟動，支援本機 JSON、Supabase 雲端資料庫永久儲存，以及一鍵部署到 Render！

## 核心特色

- **3D 天際群島與探索**：4 座浮空島嶼隨團隊能量逐步解鎖（`0 / 150 / 400 / 800`），支援白晝／夕陽／星光三種天空氛圍、滑翔探索與發光水晶收集。
- **同伴進度、卡關互助與照片牆**：即時查看朋友本週運動分鐘數、連勝天數，自動偵測 72 小時卡關狀態或手動求救，一鍵送鼓勵（`+5` 能量）；實拍運動照支援自動加上運動浮水印、按讚（🔥💪❤️）與留言鼓勵（`+2` 能量）。
- **島嶼解密關卡與朋友互相出題**：內建 4 大主題解謎關卡（`晨曦之門`、`燃脂吊橋`、`星塵山巔`、`天際聖殿`），透過真實運動拍照打卡（`+2` 線索）與探索水晶（`+1` 線索）收集提示，並支援隊友自由新增自訂謎題關卡！
- **開箱即玩示範房**：首次啟動自動建立 `DEMO01` 示範房（阿明、小美、卡關中的阿豪），離線時亦自動切換至瀏覽器 `localStorage` 模式。

---

## 本機啟動與手機連線（同 Wi-Fi）

1. 確認已安裝 **Node.js 20 以上**：
   ```bash
   node -v
   ```
2. 啟動伺服器（免 `npm install`）：
   ```bash
   npm start
   ```
   預設監聽 `0.0.0.0:3000`（可用 `PORT=8080 npm start` 自訂連接埠）。
3. **電腦開啟**：`http://localhost:3000`
4. **手機同 Wi-Fi 連線**：
   - macOS 查詢區網 IP：`ipconfig getifaddr en0`（例如 `192.168.1.25`）
   - 手機瀏覽器開啟 `http://192.168.1.25:3000`，點擊分享戰報即可將 `?room=CODE` 傳給朋友！

---

## 一鍵部署到 Render + 1 分鐘設定 Supabase 永久雲端儲存

Render 免費方案重啟時會清空本機磁碟，若想永久保存好友的打卡照片、留言與自訂謎題，只需 1 分鐘接上免費 [Supabase](https://supabase.com/)：

1. **建立 Supabase 資料表**：在 Supabase Dashboard → **SQL Editor** 執行以下 SQL：
   ```sql
   create table if not exists public.skycrest_rooms (
     code text primary key,
     data jsonb not null,
     updated_at timestamptz not null default now()
   );
   ```
2. **部署到 Render**：
   - 將專案推送到 GitHub，在 [Render](https://render.com/) 選擇 **New + → Blueprint** 並連結儲存庫（自動讀取 [`render.yaml`](./render.yaml)）。
   - 在 Render Service 的 **Environment** 填入兩個環境變數（取自 Supabase → Settings → API）：
     - `SUPABASE_URL`：`https://<your-project>.supabase.co`
     - `SUPABASE_SERVICE_ROLE_KEY`：你的 `service_role` key
3. 確認 `GET /api/health` 回傳 `{"ok":true,"storage":"supabase+disk"}` 即完成雲端同步！
4. 未設定 Supabase 時，伺服器會自動安全落回本機 `DATA_FILE`（預設 `data/rooms.json`），並可隨時透過 `GET /api/rooms/:code/export` 下載完整 JSON 備份。

---

## 執行自動化測試

```bash
npm test
```

## REST API 一覽

| Method | Path | 說明 |
| --- | --- | --- |
| `GET` | `/api/health` | 健康檢查與目前儲存模式 (`disk` / `supabase+disk`) |
| `POST` | `/api/rooms` | 建立新房間 |
| `GET` | `/api/rooms/:code` | 取得完整房間狀態（含成員、照片打卡、互動留言、解密進度） |
| `GET` | `/api/rooms/:code/export` | 下載完整房間 JSON 備份快照 |
| `POST` | `/api/rooms/:code/join` | 加入房間或更新成員資料 |
| `POST` | `/api/rooms/:code/workouts` | 記錄運動（含選用 `photoDataUrl`，附照片 `+25` 能量與 `+2` 線索） |
| `POST` | `/api/rooms/:code/workouts/:workoutId/react` | 對運動打卡按讚（切換 emoji）或留言（`+2` 團隊能量） |
| `POST` | `/api/rooms/:code/stuck` | 切換手動卡關狀態與原因 |
| `POST` | `/api/rooms/:code/cheers` | 送出鼓勵給同伴（`+5` 團隊士氣能量） |
| `POST` | `/api/rooms/:code/relics` | 收集 3D 水晶遺物（冪等，`+1` 線索、`+10` 能量） |
| `POST` | `/api/rooms/:code/mysteries/custom` | 建立朋友自訂解密關卡（從第 5 關起編號） |
| `POST` | `/api/rooms/:code/mysteries/:chapterId/solve` | 提交密碼解開內建或自訂關卡（答對 `+80` 能量） |
