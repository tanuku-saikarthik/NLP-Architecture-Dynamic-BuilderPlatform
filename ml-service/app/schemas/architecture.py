from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class Block(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    type: Literal[
        "transformer",
        "sequence_model",
        "attention_pooling",
        "regularization",
        "output_head",
    ]
    name: str
    params: Dict[str, Any] = Field(default_factory=dict)
    enabled: bool = True

    @field_validator("id", "name")
    @classmethod
    def validate_strings(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("must be a non-empty string")
        if len(normalized) > 160:
            raise ValueError("must be <= 160 characters")
        return normalized


class Architecture(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str
    description: Optional[str] = ""
    task_type: Literal["classification", "sequence_labeling"] = "classification"
    blocks: List[Block]

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("name cannot be empty")
        if len(normalized) > 160:
            raise ValueError("name must be <= 160 characters")
        return normalized

    @field_validator("description")
    @classmethod
    def validate_description(cls, value: Optional[str]) -> str:
        if value is None:
            return ""
        normalized = value.strip()
        if len(normalized) > 4000:
            raise ValueError("description must be <= 4000 characters")
        return normalized

    @model_validator(mode="after")
    def validate_block_uniqueness(self) -> "Architecture":
        block_ids = [block.id for block in self.blocks]
        if len(block_ids) != len(set(block_ids)):
            raise ValueError("block IDs must be unique")
        if len(block_ids) > 32:
            raise ValueError("maximum of 32 blocks is supported")
        return self


class ValidationIssue(BaseModel):
    model_config = ConfigDict(extra="forbid")

    level: Literal["error", "warning"]
    message: str
    block_id: Optional[str] = None


class SanityCheck(BaseModel):
    model_config = ConfigDict(extra="forbid")

    level: Literal["ok", "warning", "strong_concern"]
    title: str
    explanation: str
    reasoning: str
    suggestion: Optional[str] = None
    block_id: Optional[str] = None


class ValidationResult(BaseModel):
    model_config = ConfigDict(extra="forbid")

    valid: bool
    errors: List[ValidationIssue]
    warnings: List[ValidationIssue]
    inferred: Dict[str, Any]
    sanity_checks: List[SanityCheck]


class CodeGenerationResult(BaseModel):
    model_config = ConfigDict(extra="forbid")

    files: Dict[str, str]
