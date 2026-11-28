from fastapi import APIRouter, UploadFile, File, HTTPException
from app.services.ai_service import ai_service

router = APIRouter()

@router.post("/predict")
async def detect_items(file: UploadFile = File(...)):
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")
    
    try:
        contents = await file.read()
        results = ai_service.predict(contents, conf_threshold=0.45)
        return results
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/classes")
def get_supported_classes():
    return {"classes": list(ai_service.classes.values())}