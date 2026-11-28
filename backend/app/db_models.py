from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, Boolean, Float, Text
from sqlalchemy.orm import relationship
from datetime import datetime
from .database import Base

class NGO(Base):
    __tablename__ = "ngos"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    registration_number = Column(String, unique=True, index=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    donors = relationship("Donor", back_populates="ngo")
    items = relationship("DonationItem", back_populates="ngo")
    demands = relationship("DemandRecord", back_populates="ngo")

class Donor(Base):
    __tablename__ = "donors"
    id = Column(Integer, primary_key=True, index=True)
    ngo_id = Column(Integer, ForeignKey("ngos.id"), index=True)
    name = Column(String)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    ngo = relationship("NGO", back_populates="donors")
    submissions = relationship("DonationItem", back_populates="donor")

class DonationItem(Base):
    __tablename__ = "donation_items"
    id = Column(Integer, primary_key=True, index=True)
    ngo_id = Column(Integer, ForeignKey("ngos.id"), index=True)
    donor_id = Column(Integer, ForeignKey("donors.id"))
    category = Column(String, index=True)
    quantity = Column(Integer)
    description = Column(String)
    item_embedding = Column(Text, nullable=True)
    status = Column(String, default="Pending")
    created_at = Column(DateTime, default=datetime.utcnow)

    ngo = relationship("NGO", back_populates="items")
    donor = relationship("Donor", back_populates="submissions")

class DemandRecord(Base):
    __tablename__ = "demand_records"
    id = Column(Integer, primary_key=True, index=True)
    ngo_id = Column(Integer, ForeignKey("ngos.id"), index=True)
    category = Column(String, index=True)
    required_quantity = Column(Integer)
    priority_level = Column(String, default="Normal")
    expiry_date = Column(DateTime, nullable=True)
    demand_embedding = Column(Text, nullable=True)
    is_fulfilled = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    ngo = relationship("NGO", back_populates="demands")

class MatchNotification(Base):
    __tablename__ = "match_notifications"
    id = Column(Integer, primary_key=True, index=True)
    ngo_id = Column(Integer, ForeignKey("ngos.id"), index=True)
    donation_item_id = Column(Integer, ForeignKey("donation_items.id"))
    demand_id = Column(Integer, ForeignKey("demand_records.id"))
    match_score = Column(Float)
    transparency_reason = Column(Text)
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(150), unique=True, index=True, nullable=False)
    password_hash = Column(String(256), nullable=False)
    role = Column(String(20), nullable=False, default="donor")  # 'donor', 'ngo', 'admin'
    ngo_id = Column(Integer, ForeignKey("ngos.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)