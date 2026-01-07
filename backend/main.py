from fastapi import FastAPI, Depends
from sqlalchemy.orm import Session

from database import engine, SessionLocal
from models import Base, Task

from datetime import datetime, timedelta
from models import PomodoroSession

from sqlalchemy import func

from fastapi.middleware.cors import CORSMiddleware

from datetime import datetime, timezone, timedelta

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# DB 初期化
Base.metadata.create_all(bind=engine)

# DB セッション取得用
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# --- API ---

@app.get("/")
def read_root():
    return {"message": "Pomodoro ToDo API is running!"}

# タスク一覧
@app.get("/tasks")
def get_tasks(db: Session = Depends(get_db)):
    return db.query(Task).all()

# タスク追加
@app.post("/tasks")
def create_task(title: str, db: Session = Depends(get_db)):
    task = Task(title=title)
    db.add(task)
    db.commit()
    db.refresh(task)
    return task

# タスク完了
@app.put("/tasks/{task_id}/done")
def done_task(task_id: int, db: Session = Depends(get_db)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        return {"error": "Task not found"}
    task.is_done = True
    db.commit()
    return task

# タスク削除
@app.delete("/tasks/{task_id}")
def delete_task(task_id: int, db: Session = Depends(get_db)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        return {"error": "Task not found"}

    db.delete(task)
    db.commit()
    return {"message": "Task deleted"}

# タスク編集
@app.put("/tasks/{task_id}")
def update_task(task_id: int, title: str, db: Session = Depends(get_db)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        return {"error": "Task not found"}

    task.title = title
    db.commit()
    return task

# タイマースタート
@app.post("/timer/start")
def start_timer(
    task_id: int,
    work_minutes: int,
    break_minutes: int,
    db: Session = Depends(get_db)
):
    # すでに動いているタイマーがあれば止める
    active = db.query(PomodoroSession).filter(
        PomodoroSession.is_active == True
    ).first()

    if active:
        active.is_active = False
        active.end_time = datetime.utcnow()

    session = PomodoroSession(
        task_id=task_id,
        work_minutes=work_minutes,
        break_minutes=break_minutes,
        start_time=datetime.utcnow(),
        is_active=True
    )

    db.add(session)
    db.commit()
    db.refresh(session)

    return session

# タイマー停止
from models import WorkLog

@app.post("/timer/stop")
def stop_timer(db: Session = Depends(get_db)):
    session = db.query(PomodoroSession).filter(
        PomodoroSession.is_active == True
    ).first()

    if not session:
        return {"message": "No active timer"}

    # 停止処理
    session.is_active = False
    session.end_time = datetime.utcnow()

    # 経過時間（分）を計算
    elapsed = session.end_time - session.start_time
    minutes = int(elapsed.total_seconds() / 60)

    # 作業ログを作成
    log = WorkLog(
        task_id=session.task_id,
        minutes_spent=minutes
    )

    db.add(log)
    db.commit()

    return {
        "session": session,
        "worked_minutes": minutes
    }

# タイマー状態
@app.get("/timer/status")
def timer_status(db: Session = Depends(get_db)):
    session = db.query(PomodoroSession).filter(
        PomodoroSession.is_active == True
    ).first()

    if not session:
        return {"active": False}

    return {
        "active": True,
        "task_id": session.task_id,
        "start_time": session.start_time,
        "work_minutes": session.work_minutes,
        "break_minutes": session.break_minutes
    }

@app.get("/tasks/{task_id}/time")
def get_task_time(task_id: int, db: Session = Depends(get_db)):
    total = db.query(func.sum(WorkLog.minutes_spent))\
              .filter(WorkLog.task_id == task_id)\
              .scalar()

    return {
        "task_id": task_id,
        "total_minutes": total or 0
    }

@app.get("/stats/today")
def stats_today(db: Session = Depends(get_db)):
    # JSTの「今日」を作り、UTCに直してDBを検索する
    jst = timezone(timedelta(hours=9))
    now_jst = datetime.now(jst)
    start_jst = now_jst.replace(hour=0, minute=0, second=0, microsecond=0)
    end_jst = start_jst + timedelta(days=1)

    # DBにはUTCのnaive datetimeで入っている想定（datetime.utcnow()）
    start_utc_naive = (start_jst.astimezone(timezone.utc)).replace(tzinfo=None)
    end_utc_naive = (end_jst.astimezone(timezone.utc)).replace(tzinfo=None)

    rows = (
        db.query(Task.title, func.sum(WorkLog.minutes_spent))
        .join(Task, Task.id == WorkLog.task_id)
        .filter(WorkLog.created_at >= start_utc_naive)
        .filter(WorkLog.created_at < end_utc_naive)
        .group_by(Task.title)
        .all()
    )

    return [{"title": title, "minutes": int(total or 0)} for title, total in rows]

@app.put("/tasks/{task_id}/undone")
def undone_task(task_id: int, db: Session = Depends(get_db)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        return {"error": "Task not found"}
    task.is_done = False
    db.commit()
    db.refresh(task)
    return task



