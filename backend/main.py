from fastapi import FastAPI, Depends, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List
import random
import string
import json
from datetime import datetime

import models
import schemas
import auth
from database import SessionLocal, engine

# Create tables
models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="PartyOut API")

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Dependency
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def generate_invite_code():
    return ''.join(random.choices(string.ascii_uppercase + string.digits, k=8))

# ========== AUTH ENDPOINTS ==========

@app.post("/api/register", response_model=schemas.User)
def register(user: schemas.UserCreate, db: Session = Depends(get_db)):
    # Check if user exists
    db_user = db.query(models.User).filter(
        (models.User.username == user.username) | (models.User.email == user.email)
    ).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Username or email already registered")
    
    # Create new user
    hashed_password = auth.get_password_hash(user.password)
    db_user = models.User(
        username=user.username,
        email=user.email,
        full_name=user.full_name,
        phone=user.phone,
        password_hash=hashed_password
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

@app.post("/api/login", response_model=schemas.Token)
def login(user_data: schemas.UserLogin, db: Session = Depends(get_db)):
    user = auth.authenticate_user(db, user_data.username, user_data.password)
    if not user:
        raise HTTPException(status_code=401, detail="Incorrect username or password")
    
    access_token = auth.create_access_token(data={"sub": user.username})
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user_id": user.id,
        "username": user.username
    }

@app.get("/api/users/me", response_model=schemas.User)
def get_current_user_info(current_user: models.User = Depends(auth.get_current_user)):
    return current_user

# ========== GROUP ENDPOINTS ==========

@app.post("/api/groups", response_model=schemas.Group)
def create_group(
    group: schemas.GroupCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    # Generate invite code
    invite_code = generate_invite_code()
    while db.query(models.Group).filter(models.Group.invite_code == invite_code).first():
        invite_code = generate_invite_code()
    
    # Create group
    db_group = models.Group(
        **group.dict(),
        creator_id=current_user.id,
        invite_code=invite_code
    )
    db.add(db_group)
    db.commit()
    db.refresh(db_group)
    
    # Add creator as admin member
    db_member = models.GroupMember(
        group_id=db_group.id,
        user_id=current_user.id,
        role="admin"
    )
    db.add(db_member)
    db.commit()
    
    return db_group

@app.get("/api/groups", response_model=List[schemas.Group])
def get_my_groups(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    memberships = db.query(models.GroupMember).filter(
        models.GroupMember.user_id == current_user.id
    ).all()
    
    groups = []
    for membership in memberships:
        group = membership.group
        # Get members
        members = []
        for member in group.members:
            members.append({
                "id": member.user.id,
                "username": member.user.username,
                "full_name": member.user.full_name,
                "role": member.role,
                "joined_at": member.joined_at
            })
        
        groups.append({
            "id": group.id,
            "name": group.name,
            "description": group.description,
            "invite_code": group.invite_code,
            "creator_id": group.creator_id,
            "created_at": group.created_at,
            "members": members
        })
    
    return groups

@app.post("/api/groups/join/{invite_code}")
def join_group(
    invite_code: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    group = db.query(models.Group).filter(models.Group.invite_code == invite_code).first()
    if not group:
        raise HTTPException(status_code=404, detail="Invalid invite code")
    
    # Check if already a member
    existing = db.query(models.GroupMember).filter(
        models.GroupMember.group_id == group.id,
        models.GroupMember.user_id == current_user.id
    ).first()
    
    if existing:
        raise HTTPException(status_code=400, detail="Already a member")
    
    # Add member
    db_member = models.GroupMember(
        group_id=group.id,
        user_id=current_user.id,
        role="member"
    )
    db.add(db_member)
    db.commit()
    
    return {"message": "Joined group successfully"}

@app.delete("/api/groups/{group_id}")
def delete_group(
    group_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    group = db.query(models.Group).filter(models.Group.id == group_id).first()
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")

    if group.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only the group creator can delete this group")

    try:
        plan_ids = [
            row[0]
            for row in db.query(models.Plan.id).filter(models.Plan.group_id == group_id).all()
        ]

        if plan_ids:
            suggestion_ids = [
                row[0]
                for row in db.query(models.PlaceSuggestion.id)
                .filter(models.PlaceSuggestion.plan_id.in_(plan_ids))
                .all()
            ]

            if suggestion_ids:
                db.query(models.Vote).filter(models.Vote.suggestion_id.in_(suggestion_ids)).delete(
                    synchronize_session=False
                )

            db.query(models.Vote).filter(models.Vote.plan_id.in_(plan_ids)).delete(
                synchronize_session=False
            )
            db.query(models.Message).filter(models.Message.plan_id.in_(plan_ids)).delete(
                synchronize_session=False
            )

            expense_ids = [
                row[0]
                for row in db.query(models.Expense.id).filter(models.Expense.plan_id.in_(plan_ids)).all()
            ]
            if expense_ids:
                db.query(models.ExpenseSplit).filter(models.ExpenseSplit.expense_id.in_(expense_ids)).delete(
                    synchronize_session=False
                )

            db.query(models.Expense).filter(models.Expense.plan_id.in_(plan_ids)).delete(
                synchronize_session=False
            )
            db.query(models.PlaceSuggestion).filter(models.PlaceSuggestion.plan_id.in_(plan_ids)).delete(
                synchronize_session=False
            )
            db.query(models.Plan).filter(models.Plan.id.in_(plan_ids)).delete(synchronize_session=False)

        db.query(models.GroupMember).filter(models.GroupMember.group_id == group_id).delete(
            synchronize_session=False
        )
        db.query(models.Group).filter(models.Group.id == group_id).delete(synchronize_session=False)
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(status_code=500, detail="Could not delete group")

    return {"message": "Group deleted successfully"}

# ========== PLAN ENDPOINTS ==========

@app.post("/api/plans", response_model=schemas.Plan)
def create_plan(
    plan: schemas.PlanCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    # Check if user is member of group
    is_member = db.query(models.GroupMember).filter(
        models.GroupMember.group_id == plan.group_id,
        models.GroupMember.user_id == current_user.id
    ).first()
    
    if not is_member:
        raise HTTPException(status_code=403, detail="Not a member of this group")
    
    db_plan = models.Plan(
        **plan.dict(),
        creator_id=current_user.id,
        status="voting"
    )
    db.add(db_plan)
    db.commit()
    db.refresh(db_plan)
    
    return db_plan

@app.get("/api/groups/{group_id}/plans")
def get_group_plans(
    group_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    plans = db.query(models.Plan).filter(
        models.Plan.group_id == group_id
    ).order_by(models.Plan.created_at.desc()).all()
    
    result = []
    for plan in plans:
        suggestions = []
        for s in plan.place_suggestions:
            vote_count = len(s.votes)
            suggestions.append({
                "id": s.id,
                "place_name": s.place_name,
                "place_address": s.place_address,
                "place_photo": s.place_photo,
                "place_rating": s.place_rating,
                "suggested_by": s.suggested_by,
                "vote_count": vote_count
            })
        
        result.append({
            "id": plan.id,
            "title": plan.title,
            "description": plan.description,
            "group_id": plan.group_id,
            "creator_id": plan.creator_id,
            "status": plan.status,
            "planned_date": plan.planned_date,
            "created_at": plan.created_at,
            "place_suggestions": suggestions,
            "place_name": plan.place_name,
            "place_address": plan.place_address
        })
    
    return result

@app.get("/api/plans/{plan_id}")
def get_plan(
    plan_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    plan = db.query(models.Plan).filter(models.Plan.id == plan_id).first()
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found")

    is_member = db.query(models.GroupMember).filter(
        models.GroupMember.group_id == plan.group_id,
        models.GroupMember.user_id == current_user.id
    ).first()
    if not is_member:
        raise HTTPException(status_code=403, detail="Not a member of this group")

    suggestions = []
    for s in plan.place_suggestions:
        suggestions.append({
            "id": s.id,
            "place_name": s.place_name,
            "place_address": s.place_address,
            "place_photo": s.place_photo,
            "place_rating": s.place_rating,
            "suggested_by": s.suggested_by,
            "vote_count": len(s.votes)
        })

    return {
        "id": plan.id,
        "title": plan.title,
        "description": plan.description,
        "group_id": plan.group_id,
        "creator_id": plan.creator_id,
        "status": plan.status,
        "planned_date": plan.planned_date,
        "created_at": plan.created_at,
        "place_suggestions": suggestions,
        "place_name": plan.place_name,
        "place_address": plan.place_address
    }

@app.get("/api/plans/{plan_id}/messages")
def get_plan_messages(
    plan_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    # Ensure the user can access this plan's group chat
    plan = db.query(models.Plan).filter(models.Plan.id == plan_id).first()
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found")

    is_member = db.query(models.GroupMember).filter(
        models.GroupMember.group_id == plan.group_id,
        models.GroupMember.user_id == current_user.id
    ).first()
    if not is_member:
        raise HTTPException(status_code=403, detail="Not a member of this group")

    messages = (
        db.query(models.Message, models.User.username)
        .join(models.User, models.User.id == models.Message.user_id)
        .filter(models.Message.plan_id == plan_id)
        .order_by(models.Message.created_at.asc())
        .all()
    )

    return [
        {
            "id": message.id,
            "type": "chat",
            "plan_id": message.plan_id,
            "user_id": message.user_id,
            "username": username,
            "message": message.message,
            "timestamp": message.created_at.isoformat()
        }
        for message, username in messages
    ]

@app.post("/api/plans/{plan_id}/suggest")
def suggest_place(
    plan_id: int,
    suggestion: schemas.PlaceSuggestionBase,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    plan = db.query(models.Plan).filter(models.Plan.id == plan_id).first()
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found")
    
    db_suggestion = models.PlaceSuggestion(
        **suggestion.dict(),
        plan_id=plan_id,
        suggested_by=current_user.id
    )
    db.add(db_suggestion)
    db.commit()
    
    return {"message": "Place suggested"}

@app.post("/api/plans/{plan_id}/vote")
def vote_place(
    plan_id: int,
    suggestion_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    # Check if already voted
    existing = db.query(models.Vote).filter(
        models.Vote.plan_id == plan_id,
        models.Vote.user_id == current_user.id
    ).first()
    
    if existing:
        # Update vote
        existing.suggestion_id = suggestion_id
    else:
        # Create new vote
        db_vote = models.Vote(
            plan_id=plan_id,
            suggestion_id=suggestion_id,
            user_id=current_user.id
        )
        db.add(db_vote)
    
    db.commit()
    
    # Get vote counts
    suggestions = db.query(models.PlaceSuggestion).filter(
        models.PlaceSuggestion.plan_id == plan_id
    ).all()
    
    results = []
    for s in suggestions:
        vote_count = db.query(models.Vote).filter(
            models.Vote.suggestion_id == s.id
        ).count()
        results.append({
            "suggestion_id": s.id,
            "place_name": s.place_name,
            "votes": vote_count
        })
    
    return results

@app.post("/api/plans/{plan_id}/confirm")
def confirm_plan(
    plan_id: int,
    place_name: str,
    place_address: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    plan = db.query(models.Plan).filter(models.Plan.id == plan_id).first()
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found")
    
    plan.status = "confirmed"
    plan.place_name = place_name
    plan.place_address = place_address
    db.commit()
    
    return {"message": "Plan confirmed"}

# ========== CHAT WEBSOCKET ==========

# Add this import at the top
import json
from fastapi import WebSocket, WebSocketDisconnect

# Update the ConnectionManager class
class ConnectionManager:
    def __init__(self):
        self.active_connections: dict[int, list[WebSocket]] = {}  # plan_id -> list of websockets
        self.user_names: dict[int, dict[int, str]] = {}  # plan_id -> {user_id: username}

    async def connect(self, websocket: WebSocket, plan_id: int, user_id: int, username: str):
        await websocket.accept()
        if plan_id not in self.active_connections:
            self.active_connections[plan_id] = []
            self.user_names[plan_id] = {}
        
        self.active_connections[plan_id].append(websocket)
        self.user_names[plan_id][user_id] = username
        
        # Send join message to all
        await self.broadcast(
            {
                "type": "system",
                "message": f"{username} joined the chat",
                "timestamp": datetime.utcnow().isoformat()
            },
            plan_id
        )

    def disconnect(self, websocket: WebSocket, plan_id: int, user_id: int):
        if plan_id in self.active_connections:
            if websocket in self.active_connections[plan_id]:
                self.active_connections[plan_id].remove(websocket)
            
            # Send leave message if user still exists
            if plan_id in self.user_names and user_id in self.user_names[plan_id]:
                username = self.user_names[plan_id][user_id]
                del self.user_names[plan_id][user_id]
                
                # This would need to be awaited - we'll handle it separately
                # For now, we'll just remove the user

    async def broadcast(self, message: dict, plan_id: int):
        if plan_id in self.active_connections:
            disconnected = []
            for connection in self.active_connections[plan_id]:
                try:
                    await connection.send_json(message)
                except:
                    disconnected.append(connection)
            
            # Clean up disconnected connections
            for conn in disconnected:
                if conn in self.active_connections[plan_id]:
                    self.active_connections[plan_id].remove(conn)

manager = ConnectionManager()

@app.websocket("/ws/plan/{plan_id}/{user_id}")
async def websocket_endpoint(
    websocket: WebSocket, 
    plan_id: int, 
    user_id: int,
    db: Session = Depends(get_db)
):
    # Get username from database
    user = db.query(models.User).filter(models.User.id == user_id).first()
    username = user.username if user else f"User-{user_id}"
    
    await manager.connect(websocket, plan_id, user_id, username)
    
    try:
        while True:
            # Receive message from client
            data = await websocket.receive_text()
            
            # Parse the message
            try:
                message_data = json.loads(data)
                message_text = message_data.get("message", data)
            except:
                message_text = data
            
            # Create message object
            db_message = models.Message(
                plan_id=plan_id,
                user_id=user_id,
                message=message_text
            )
            db.add(db_message)
            db.commit()
            db.refresh(db_message)

            chat_message = {
                "id": db_message.id,
                "type": "chat",
                "plan_id": plan_id,
                "user_id": user_id,
                "username": username,
                "message": message_text,
                "timestamp": db_message.created_at.isoformat()
            }
            
            # Broadcast to all connected clients
            await manager.broadcast(chat_message, plan_id)
            
    except WebSocketDisconnect:
        manager.disconnect(websocket, plan_id, user_id)
        # Notify others that user left
        await manager.broadcast(
            {
                "type": "system",
                "message": f"{username} left the chat",
                "timestamp": datetime.utcnow().isoformat()
            },
            plan_id
        )

# ========== EXPENSE ENDPOINTS ==========

@app.post("/api/expenses")
def add_expense(
    expense: schemas.ExpenseCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    plan = db.query(models.Plan).filter(models.Plan.id == expense.plan_id).first()
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found")

    is_member = db.query(models.GroupMember).filter(
        models.GroupMember.group_id == plan.group_id,
        models.GroupMember.user_id == current_user.id
    ).first()
    if not is_member:
        raise HTTPException(status_code=403, detail="Not a member of this group")

    db_expense = models.Expense(
        plan_id=expense.plan_id,
        paid_by=current_user.id,
        title=expense.title,
        amount=expense.amount,
        split_type=expense.split_type
    )
    db.add(db_expense)
    db.commit()
    db.refresh(db_expense)
    
    # Add splits
    for split in expense.splits:
        db_split = models.ExpenseSplit(
            expense_id=db_expense.id,
            user_id=split.user_id,
            amount=split.amount
        )
        db.add(db_split)
    
    db.commit()
    
    return {"message": "Expense added"}

@app.get("/api/plans/{plan_id}/expenses")
def get_expenses(
    plan_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    plan = db.query(models.Plan).filter(models.Plan.id == plan_id).first()
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found")

    is_member = db.query(models.GroupMember).filter(
        models.GroupMember.group_id == plan.group_id,
        models.GroupMember.user_id == current_user.id
    ).first()
    if not is_member:
        raise HTTPException(status_code=403, detail="Not a member of this group")

    expenses = db.query(models.Expense).filter(
        models.Expense.plan_id == plan_id
    ).all()
    
    result = []
    for exp in expenses:
        payer = db.query(models.User).filter(models.User.id == exp.paid_by).first()
        splits = []
        for s in exp.splits:
            user = db.query(models.User).filter(models.User.id == s.user_id).first()
            splits.append({
                "user_id": s.user_id,
                "username": user.username,
                "amount": s.amount,
                "paid": s.paid
            })
        
        result.append({
            "id": exp.id,
            "title": exp.title,
            "amount": exp.amount,
            "paid_by": exp.paid_by,
            "paid_by_name": payer.username,
            "split_type": exp.split_type,
            "created_at": exp.created_at,
            "splits": splits
        })
    
    return result

@app.get("/")
def root():
    return {"message": "PartyOut API is running", "status": "ready to party! 🎉"}
