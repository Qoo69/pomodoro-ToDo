# Pomodoro ToDo (FastAPI + Vanilla JS)

## Screenshot

![Pomodoro ToDo Screenshot](docs/screenshot.png)


タスク管理（未完了 / 完了済み）とポモドーロタイマーを組み合わせたWebアプリです。  
タスクごとに作業時間を記録し、「今日の実績」をDB集計して表示します。

## Features
- タスク追加 / 一覧表示 / 完了 / 復活 / 削除
- タスク選択してポモドーロ開始（作業・休憩時間は可変）
- タスク別 合計作業時間の表示
- 今日の実績（DB集計）の表示

## Tech Stack
- Backend: FastAPI, SQLAlchemy, SQLite
- Frontend: HTML / CSS / JavaScript (Vanilla)
- Dev: Uvicorn, Python venv

## Setup (Windows)

### 1) Backend (FastAPI)
PowerShellで以下を実行します。

```powershell
cd backend
py -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload
```

起動後、APIドキュメント: http://127.0.0.1:8000/docs

### 2) Frontend (http.server)
別のPowerShellを開いて以下を実行します。

```powershell
cd frontend
py -m http.server 5500
```

ブラウザで開く: http://127.0.0.1:5500/

## How to Use
1. フロント画面でタスクを追加
2. タスク一覧からタスクをクリックして選択
3. 作業時間・休憩時間を設定してスタート
4. 今日の実績に作業時間が反映されます

## API (main endpoints)
- `GET /tasks`
- `POST /tasks`
- `PUT /tasks/{task_id}`
- `PUT /tasks/{task_id}/done`
- `PUT /tasks/{task_id}/undone`
- `DELETE /tasks/{task_id}`
- `POST /timer/start`
- `POST /timer/stop`
- `GET /tasks/{task_id}/time`
- `GET /stats/today`

## Notes
- フロントは `file://` 直開きではなく、`py -m http.server` で開く想定です（CORS/挙動の安定化のため）。