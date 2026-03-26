from pydantic import BaseModel, EmailStr
from datetime import datetime
from typing import List, Optional

# User schemas
class UserBase(BaseModel):
    username: str
    email: EmailStr
    full_name: Optional[str] = None
    phone: Optional[str] = None

class UserCreate(UserBase):
    password: str

class UserLogin(BaseModel):
    username: str
    password: str

class User(UserBase):
    id: int
    avatar: Optional[str] = None
    created_at: datetime
    
    class Config:
        from_attributes = True

# Token schemas - ADD THIS SECTION
class Token(BaseModel):
    access_token: str
    token_type: str
    user_id: int
    username: str

class TokenData(BaseModel):
    username: Optional[str] = None

# Group schemas
class GroupBase(BaseModel):
    name: str
    description: Optional[str] = None

class GroupCreate(GroupBase):
    pass

class GroupMemberSchema(BaseModel):
    id: int
    username: str
    full_name: Optional[str]
    role: str
    joined_at: datetime
    
    class Config:
        from_attributes = True

class Group(GroupBase):
    id: int
    invite_code: str
    creator_id: int
    created_at: datetime
    members: List[GroupMemberSchema] = []
    
    class Config:
        from_attributes = True

# Place suggestion schemas
class PlaceSuggestionBase(BaseModel):
    place_name: str
    place_address: str
    place_lat: Optional[float] = None
    place_lng: Optional[float] = None
    place_photo: Optional[str] = None
    place_rating: Optional[float] = None
    place_price_level: Optional[int] = None

class PlaceSuggestionCreate(PlaceSuggestionBase):
    plan_id: int

class PlaceSuggestion(PlaceSuggestionBase):
    id: int
    plan_id: int
    suggested_by: int
    created_at: datetime
    
    class Config:
        from_attributes = True

# Plan schemas
class PlanBase(BaseModel):
    title: str
    description: Optional[str] = None
    planned_date: Optional[datetime] = None

class PlanCreate(PlanBase):
    group_id: int

class Plan(PlanBase):
    id: int
    group_id: int
    creator_id: int
    status: str
    created_at: datetime
    place_name: Optional[str] = None
    place_address: Optional[str] = None
    place_suggestions: List[PlaceSuggestion] = []
    
    class Config:
        from_attributes = True

# Vote schemas
class VoteCreate(BaseModel):
    plan_id: int
    suggestion_id: int

# Message schemas
class MessageCreate(BaseModel):
    plan_id: int
    message: str

class Message(MessageCreate):
    id: int
    user_id: int
    username: str
    created_at: datetime
    
    class Config:
        from_attributes = True

# Expense schemas
class ExpenseSplitCreate(BaseModel):
    user_id: int
    amount: float

class ExpenseCreate(BaseModel):
    plan_id: int
    title: str
    amount: float
    split_type: str = "equal"
    splits: List[ExpenseSplitCreate]

class Expense(BaseModel):
    id: int
    plan_id: int
    paid_by: int
    paid_by_name: str
    title: str
    amount: float
    split_type: str
    created_at: datetime
    
    class Config:
        from_attributes = True