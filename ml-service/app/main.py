from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.schemas.architecture import Architecture, CodeGenerationResult, ValidationResult
from app.services.codegen import generate_code_files
from app.services.validator import validate_architecture

app = FastAPI(title="NLP Architecture ML Service", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "service": "ml-service", "version": app.version}


@app.post("/validate", response_model=ValidationResult)
def validate_endpoint(architecture: Architecture) -> ValidationResult:
    return validate_architecture(architecture)


@app.post("/generate", response_model=CodeGenerationResult)
def generate_endpoint(architecture: Architecture) -> CodeGenerationResult:
    return generate_code_files(architecture)
