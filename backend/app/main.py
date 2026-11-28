from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api import auth, detection, donations, ngo
from app.database import engine, Base
from app import db_models  # Tables (NGO, Donor, DonationItem, DemandRecord, MatchNotification) create karne ke liye

# Startup par PostgreSQL mein saari tables automatically create hongi
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Smart Donation Management AI API")

# Frontend (Next.js) ko Backend se connect karne ke liye CORS setup
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Production mein yahan apna frontend URL (e.g., "http://localhost:3000") daal sakte hain
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Saare API Routers register karein
app.include_router(detection.router, prefix="/api/detection", tags=["AI Detection"])
app.include_router(donations.router, prefix="/api/donations", tags=["Donations"])
app.include_router(ngo.router,  tags=["NGO & Demands"])
app.include_router(auth.router)
from app.api import enhanced_features
app.include_router(enhanced_features.router)
from app.api import auth, detection, donations, ngo, admin
from app.api import workflow
app.include_router(workflow.router)
# ...
app.include_router(admin.router)

@app.get("/")
def root():
    return {"status": "running", "message": "Smart Donation AI API is live!"}