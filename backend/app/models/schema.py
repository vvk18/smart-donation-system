from sqlalchemy import Column, Integer, String, Float, ForeignKey, DateTime, Enum, JSON
from sqlalchemy.orm import declarative_base, relationship
from datetime import datetime
import enum

Base = declarative_base()

class DonationStatus(enum.Enum):
    DRAFT = "draft"
    SUBMITTED = "submitted"
    MATCHED = "matched"
    COMPLETED = "completed"

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True)
    role = Column(String) # 'donor', 'ngo', 'admin'
    created_at = Column(DateTime, default=datetime.utcnow)

class Donation(Base):
    __tablename__ = "donations"
    id = Column(Integer, primary_key=True, index=True)
    donor_id = Column(Integer, ForeignKey("users.id"))
    status = Column(Enum(DonationStatus), default=DonationStatus.DRAFT)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    items = relationship("DonationItem", back_populates="donation")

class DonationItem(Base):
    __tablename__ = "donation_items"
    id = Column(Integer, primary_key=True, index=True)
    donation_id = Column(Integer, ForeignKey("donations.id"))
    category = Column(String) # Book, Cloth, Electronics, etc.
    quantity = Column(Integer, default=1)
    description = Column(String, nullable=True)
    ai_confidence = Column(Float, nullable=True) # Stored for analytics
    
    donation = relationship("Donation", back_populates="items")