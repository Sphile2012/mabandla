from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI(title="Job Platform AI Service")


class TextPayload(BaseModel):
    text: str = ""
    job_description: str = ""
    cv_text: str = ""


@app.get("/health")
def health():
    return {"status": "healthy"}


@app.post("/parse-cv")
def parse_cv(payload: TextPayload):
    return {
        "education": [],
        "qualifications": [],
        "skills": [],
        "experience": [],
        "needsUserReview": True,
        "message": "Extraction requires a document parser and configured AI provider.",
    }


@app.post("/extract-skills")
def extract_skills(payload: TextPayload):
    common = ["Python", "JavaScript", "React", "SQL", "Communication", "Git"]
    text = payload.text.lower()
    return {"skills": [skill for skill in common if skill.lower() in text]}


@app.post("/ats-analysis")
def ats_analysis(payload: TextPayload):
    text = payload.cv_text or payload.text
    return {
        "score": 72 if len(text) < 500 else 84,
        "checks": [
            "Use standard CV section headings",
            "Keep the primary document text machine-readable",
            "Only include job keywords supported by real experience",
        ],
        "unknownInformationNotPenalized": True,
    }


@app.post("/job-compatibility")
def job_compatibility(payload: TextPayload):
    cv = (payload.cv_text or payload.text).lower()
    job = payload.job_description.lower()
    skills = ["python", "javascript", "react", "sql", "git"]
    matches = [skill for skill in skills if skill in cv and skill in job]
    return {
        "essentialMatches": matches,
        "missingConfirmedRequirements": [],
        "unknownInformation": "Not penalized",
        "explanationRequired": True,
    }


@app.post("/career-recommendations")
def career_recommendations(payload: TextPayload):
    return {
        "recommendations": [
            "Frontend Developer",
            "IT Support Specialist",
            "Junior QA / Test Analyst",
        ],
        "basis": "Transferable skills only; no qualifications are inferred.",
    }
