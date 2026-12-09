
from fastapi import FastAPI, UploadFile, File, HTTPException
from document_processing.pdf_reader import extract_text_from_pdf
import shutil
import os
import uuid

app = FastAPI(
    title="BimaMitra AI Service",
    description="AI-powered insurance policy assistance",
    version="1.0.0"
)

UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)


@app.get("/")
def home():
    return {
        "message": "BimaMitra AI Service is running!"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "BimaMitra AI"
    }


@app.post("/extract-pdf")
async def extract_pdf(file: UploadFile = File(...)):

    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=400,
            detail="Only PDF files are allowed."
        )

    file_path = os.path.join(
        UPLOAD_DIR,
        f"{uuid.uuid4()}.pdf"
    )

    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        pages = extract_text_from_pdf(file_path)

        if not any(page["text"] for page in pages):
            raise HTTPException(
                status_code=422,
                detail="No readable text found in the PDF. It may be scanned."
            )

        return {
            "filename": file.filename,
            "total_pages": len(pages),
            "pages": pages
        }

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"PDF processing failed: {str(error)}"
        )

    finally:
        if os.path.exists(file_path):
            os.remove(file_path)
        await file.close()
