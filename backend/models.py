from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, Float, Text, JSON
from sqlalchemy.orm import relationship
from datetime import datetime
from database import Base

class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    full_name = Column(String)
    phone = Column(String)
    avatar = Column(String)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    groups_created = relationship("Group", back_populates="creator")
    group_memberships = relationship("GroupMember", back_populates="user")
    plans_created = relationship("Plan", back_populates="creator")
    votes = relationship("Vote", back_populates="user")
    messages = relationship("Message", back_populates="user")
    expenses_paid = relationship("Expense", foreign_keys="Expense.paid_by", back_populates="payer")
    expense_splits = relationship("ExpenseSplit", back_populates="user")

class Group(Base):
    __tablename__ = "groups"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    description = Column(Text)
    invite_code = Column(String, unique=True, index=True)
    creator_id = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime, default=datetime.utcnow)
    
    creator = relationship("User", back_populates="groups_created")
    members = relationship("GroupMember", back_populates="group")
    plans = relationship("Plan", back_populates="group")

class GroupMember(Base):
    __tablename__ = "group_members"
    
    id = Column(Integer, primary_key=True, index=True)
    group_id = Column(Integer, ForeignKey("groups.id"))
    user_id = Column(Integer, ForeignKey("users.id"))
    role = Column(String, default="member")  # admin, member
    joined_at = Column(DateTime, default=datetime.utcnow)
    
    group = relationship("Group", back_populates="members")
    user = relationship("User", back_populates="group_memberships")

class Plan(Base):
    __tablename__ = "plans"
    
    id = Column(Integer, primary_key=True, index=True)
    group_id = Column(Integer, ForeignKey("groups.id"))
    creator_id = Column(Integer, ForeignKey("users.id"))
    title = Column(String, nullable=False)
    description = Column(Text)
    place_name = Column(String)
    place_address = Column(String)
    place_lat = Column(Float)
    place_lng = Column(Float)
    place_photo = Column(String)
    planned_date = Column(DateTime)
    status = Column(String, default="voting")  # voting, confirmed, completed, cancelled
    created_at = Column(DateTime, default=datetime.utcnow)
    
    group = relationship("Group", back_populates="plans")
    creator = relationship("User", back_populates="plans_created")
    place_suggestions = relationship("PlaceSuggestion", back_populates="plan")
    votes = relationship("Vote", back_populates="plan")
    messages = relationship("Message", back_populates="plan")
    expenses = relationship("Expense", back_populates="plan")

class PlaceSuggestion(Base):
    __tablename__ = "place_suggestions"
    
    id = Column(Integer, primary_key=True, index=True)
    plan_id = Column(Integer, ForeignKey("plans.id"))
    suggested_by = Column(Integer, ForeignKey("users.id"))
    place_name = Column(String, nullable=False)
    place_address = Column(String)
    place_lat = Column(Float)
    place_lng = Column(Float)
    place_photo = Column(String)
    place_rating = Column(Float)
    place_price_level = Column(Integer)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    plan = relationship("Plan", back_populates="place_suggestions")
    suggester = relationship("User", foreign_keys=[suggested_by])
    votes = relationship("Vote", back_populates="suggestion")

class Vote(Base):
    __tablename__ = "votes"
    
    id = Column(Integer, primary_key=True, index=True)
    plan_id = Column(Integer, ForeignKey("plans.id"))
    suggestion_id = Column(Integer, ForeignKey("place_suggestions.id"))
    user_id = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime, default=datetime.utcnow)
    
    plan = relationship("Plan", back_populates="votes")
    suggestion = relationship("PlaceSuggestion", back_populates="votes")
    user = relationship("User", back_populates="votes")

class Message(Base):
    __tablename__ = "messages"
    
    id = Column(Integer, primary_key=True, index=True)
    plan_id = Column(Integer, ForeignKey("plans.id"))
    user_id = Column(Integer, ForeignKey("users.id"))
    message = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    plan = relationship("Plan", back_populates="messages")
    user = relationship("User", back_populates="messages")

class Expense(Base):
    __tablename__ = "expenses"
    
    id = Column(Integer, primary_key=True, index=True)
    plan_id = Column(Integer, ForeignKey("plans.id"))
    paid_by = Column(Integer, ForeignKey("users.id"))
    title = Column(String, nullable=False)
    amount = Column(Float, nullable=False)
    split_type = Column(String, default="equal")  # equal, custom
    created_at = Column(DateTime, default=datetime.utcnow)
    
    plan = relationship("Plan", back_populates="expenses")
    payer = relationship("User", foreign_keys=[paid_by], back_populates="expenses_paid")
    splits = relationship("ExpenseSplit", back_populates="expense")

class ExpenseSplit(Base):
    __tablename__ = "expense_splits"
    
    id = Column(Integer, primary_key=True, index=True)
    expense_id = Column(Integer, ForeignKey("expenses.id"))
    user_id = Column(Integer, ForeignKey("users.id"))
    amount = Column(Float, nullable=False)
    paid = Column(Boolean, default=False)
    
    expense = relationship("Expense", back_populates="splits")
    user = relationship("User", back_populates="expense_splits")