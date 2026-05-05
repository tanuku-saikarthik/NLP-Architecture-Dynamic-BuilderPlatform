from typing import Any, Dict, List, Optional

from app.schemas.architecture import Architecture, Block, SanityCheck, ValidationIssue, ValidationResult


STAGE_ORDER = [
    "transformer",
    "sequence_model",
    "attention_pooling",
    "regularization",
    "output_head",
]

SUPPORTED_NAMES = {
    "transformer": {"bert-base-uncased", "roberta-base", "distilbert-base-uncased"},
    "sequence_model": {"LSTM", "GRU", "BiLSTM"},
    "attention_pooling": {"Self-Attention", "Pooling"},
    "regularization": {"Dropout"},
    "output_head": {"FCN", "CRF"},
}

EXPECTED_PARAMS = {
    ("transformer", "bert-base-uncased"): {"max_seq_length", "fine_tune", "unfreeze_last_n_layers"},
    ("transformer", "roberta-base"): {"max_seq_length", "fine_tune", "unfreeze_last_n_layers"},
    ("transformer", "distilbert-base-uncased"): {"max_seq_length", "fine_tune", "unfreeze_last_n_layers"},
    ("sequence_model", "LSTM"): {"hidden_size", "num_layers", "bidirectional", "dropout"},
    ("sequence_model", "GRU"): {"hidden_size", "num_layers", "bidirectional", "dropout"},
    ("sequence_model", "BiLSTM"): {"hidden_size", "num_layers", "bidirectional", "dropout"},
    ("attention_pooling", "Self-Attention"): {"num_heads"},
    ("attention_pooling", "Pooling"): {"mode"},
    ("regularization", "Dropout"): {"rate"},
    ("output_head", "FCN"): {"task", "num_classes", "num_outputs"},
    ("output_head", "CRF"): {"num_tags"},
}

TRANSFORMER_HIDDEN = {
    "bert-base-uncased": 768,
    "roberta-base": 768,
    "distilbert-base-uncased": 768,
}

TRANSFORMER_LAYERS = {
    "bert-base-uncased": 12,
    "roberta-base": 12,
    "distilbert-base-uncased": 6,
}


def _issue(level: str, message: str, block_id: Optional[str] = None) -> ValidationIssue:
    return ValidationIssue(level=level, message=message, block_id=block_id)


def _sanity(
    level: str,
    title: str,
    explanation: str,
    reasoning: str,
    suggestion: Optional[str] = None,
    block_id: Optional[str] = None,
) -> SanityCheck:
    return SanityCheck(
        level=level,
        title=title,
        explanation=explanation,
        reasoning=reasoning,
        suggestion=suggestion,
        block_id=block_id,
    )


def _as_int(value: Any, default: int) -> int:
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


def _as_float(value: Any, default: float) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def _as_bool(value: Any, default: bool) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        lowered = value.strip().lower()
        if lowered in {"true", "1", "yes"}:
            return True
        if lowered in {"false", "0", "no"}:
            return False
    return default


def _enabled_blocks(architecture: Architecture) -> List[Block]:
    return [block for block in architecture.blocks if block.enabled]


def _warn_unknown_params(block: Block, warnings: List[ValidationIssue]) -> None:
    expected = EXPECTED_PARAMS.get((block.type, block.name), set())
    unknown = sorted(set((block.params or {}).keys()) - expected)
    if unknown:
        warnings.append(
            _issue(
                "warning",
                f"Unknown parameter(s) for {block.type}:{block.name}: {', '.join(unknown)}. They will be ignored.",
                block.id,
            )
        )


def _build_sanity_checks(
    architecture: Architecture, blocks: List[Block], inferred: Dict[str, Any], formal_valid: bool
) -> List[SanityCheck]:
    checks: List[SanityCheck] = []

    transformer = next((b for b in blocks if b.type == "transformer"), None)
    sequence_model = next((b for b in blocks if b.type == "sequence_model"), None)
    attention_pooling = next((b for b in blocks if b.type == "attention_pooling"), None)
    regularization = next((b for b in blocks if b.type == "regularization"), None)
    output_head = next((b for b in blocks if b.type == "output_head"), None)

    if not formal_valid:
        checks.append(
            _sanity(
                "strong_concern",
                "Formal Validation Failed",
                "The architecture violates structural constraints and should be corrected first.",
                "Constraint violations can invalidate experiments and make comparison against baselines unreliable.",
                "Resolve hard validation errors before interpreting model quality.",
            )
        )
        return checks

    if transformer:
        max_seq_length = _as_int(transformer.params.get("max_seq_length", 128), 128)
        fine_tune = _as_bool(transformer.params.get("fine_tune", True), True)

        if max_seq_length >= 512 and fine_tune and sequence_model:
            hidden_size = _as_int(sequence_model.params.get("hidden_size", 256), 256)
            num_layers = _as_int(sequence_model.params.get("num_layers", 1), 1)
            if hidden_size >= 512 or num_layers >= 3:
                checks.append(
                    _sanity(
                        "strong_concern",
                        "Potential Over-Parameterization",
                        f"Long context ({max_seq_length}) combined with a heavy recurrent head "
                        f"(hidden_size={hidden_size}, layers={num_layers}) can be expensive and unstable.",
                        "This setup substantially increases memory/computation and may overfit medium-sized NLP datasets.",
                        "Start with smaller recurrent width/layers or shorter sequence length for ablations.",
                        sequence_model.id,
                    )
                )

    if sequence_model:
        hidden_size = _as_int(sequence_model.params.get("hidden_size", 256), 256)
        bidirectional = _as_bool(sequence_model.params.get("bidirectional", False), False)
        effective_dim = hidden_size * (2 if bidirectional or sequence_model.name == "BiLSTM" else 1)
        if effective_dim > 1024:
            checks.append(
                _sanity(
                    "warning",
                    "Large Recurrent Representation",
                    f"Sequence model outputs {effective_dim} features per token, which may be larger than needed.",
                    "Very wide recurrent states can reduce training efficiency without proportional gains.",
                    "Test a narrower hidden size baseline before scaling up.",
                    sequence_model.id,
                )
            )

    if regularization and regularization.name == "Dropout":
        rate = _as_float(regularization.params.get("rate", 0.1), 0.1)
        if rate <= 0.01:
            checks.append(
                _sanity(
                    "warning",
                    "Weak Effective Regularization",
                    f"Dropout rate is {rate}, which is close to no regularization.",
                    "Near-zero dropout often behaves similarly to removing the block and may not improve generalization.",
                    "Use ~0.1 to 0.3 for baseline experiments unless strong evidence suggests otherwise.",
                    regularization.id,
                )
            )

    if attention_pooling and attention_pooling.name == "Pooling":
        mode = str(attention_pooling.params.get("mode", "mean")).lower()
        if output_head and output_head.name == "FCN" and mode == "cls" and sequence_model:
            checks.append(
                _sanity(
                    "warning",
                    "Potentially Redundant Sequence Modeling",
                    "Using recurrent sequence modeling followed by CLS pooling can underuse token-level recurrence.",
                    "CLS pooling mostly emphasizes a single token position, reducing benefit from richer recurrent context.",
                    "Try mean/max pooling or remove the recurrent block for a cleaner ablation.",
                    attention_pooling.id,
                )
            )

    if output_head and output_head.name == "CRF" and architecture.task_type != "sequence_labeling":
        checks.append(
            _sanity(
                "strong_concern",
                "Task-Head Mismatch",
                "CRF head is active while task type is not sequence labeling.",
                "CRF is structured for token-level sequence dependencies, not sentence-level objectives.",
                "Switch task_type to sequence_labeling or replace CRF with FCN.",
                output_head.id,
            )
        )

    if architecture.task_type == "sequence_labeling" and not sequence_model and not attention_pooling:
        checks.append(
            _sanity(
                "warning",
                "Weak Inductive Bias for Sequence Labeling",
                "The architecture relies only on transformer outputs before the CRF head.",
                "While viable, token-level tasks often benefit from additional sequence refinement or attention adaptation.",
                "Consider adding BiLSTM or Self-Attention as an ablation branch.",
            )
        )

    disabled_count = len([block for block in architecture.blocks if not block.enabled])
    if disabled_count > 0:
        checks.append(
            _sanity(
                "ok",
                "Ablation Mode Active",
                f"{disabled_count} block(s) are disabled and excluded from validation/code generation.",
                "Keeping disabled modules visible supports controlled ablation studies and reproducible iteration.",
            )
        )

    if not checks:
        checks.append(
            _sanity(
                "ok",
                "Architecture Looks Coherent",
                "No strong research concerns were detected for the current active pipeline.",
                "The model structure is internally consistent with common NLP experimentation practice.",
            )
        )

    return checks


def validate_architecture(architecture: Architecture) -> ValidationResult:
    errors: List[ValidationIssue] = []
    warnings: List[ValidationIssue] = []
    active_blocks = _enabled_blocks(architecture)

    inferred: Dict[str, Any] = {
        "tensor_flow": [],
        "ordered_blocks": [f"{b.type}:{b.name}:{'enabled' if b.enabled else 'disabled'}" for b in architecture.blocks],
        "active_block_count": len(active_blocks),
    }

    if not architecture.blocks:
        errors.append(_issue("error", "Architecture must contain at least one block."))
        sanity_checks = _build_sanity_checks(architecture, active_blocks, inferred, formal_valid=False)
        return ValidationResult(
            valid=False,
            errors=errors,
            warnings=warnings,
            inferred=inferred,
            sanity_checks=sanity_checks,
        )

    if not active_blocks:
        errors.append(_issue("error", "All blocks are disabled. Enable at least one valid pipeline."))
        sanity_checks = _build_sanity_checks(architecture, active_blocks, inferred, formal_valid=False)
        return ValidationResult(
            valid=False,
            errors=errors,
            warnings=warnings,
            inferred=inferred,
            sanity_checks=sanity_checks,
        )

    seen_stage = set()
    stage_indices: List[int] = []
    output_head_count = 0

    for block in active_blocks:
        if block.type not in STAGE_ORDER:
            errors.append(_issue("error", f"Unsupported block type: {block.type}", block.id))
            continue

        if block.type in seen_stage:
            errors.append(
                _issue(
                    "error",
                    f"Stage '{block.type}' can appear at most once in an active pipeline.",
                    block.id,
                )
            )

        seen_stage.add(block.type)
        stage_idx = STAGE_ORDER.index(block.type)
        stage_indices.append(stage_idx)

        supported_for_type = SUPPORTED_NAMES.get(block.type, set())
        if block.name not in supported_for_type:
            errors.append(
                _issue(
                    "error",
                    f"Unsupported block '{block.name}' for stage '{block.type}'.",
                    block.id,
                )
            )

        if block.type == "output_head":
            output_head_count += 1

    for i in range(1, len(stage_indices)):
        if stage_indices[i] < stage_indices[i - 1]:
            errors.append(
                _issue(
                    "error",
                    "Invalid block order. Expected: Transformer -> Sequence(optional) -> "
                    "Attention/Pooling(optional) -> Regularization(optional) -> Output Head.",
                    active_blocks[i].id,
                )
            )

    if active_blocks[0].type != "transformer":
        errors.append(_issue("error", "Pipeline must start with a Transformer Encoder.", active_blocks[0].id))

    if active_blocks[-1].type != "output_head":
        errors.append(_issue("error", "Pipeline must end with an Output Head.", active_blocks[-1].id))

    if output_head_count == 0:
        errors.append(_issue("error", "Missing output head block (FCN or CRF)."))
    if output_head_count > 1:
        errors.append(_issue("error", "Exactly one output head is allowed."))

    hidden_dim: Optional[int] = None
    has_sequence_output = False
    is_pooled = False
    has_crf_head = False

    for block in active_blocks:
        params = block.params or {}
        _warn_unknown_params(block, warnings)

        if block.type == "transformer":
            hidden_dim = TRANSFORMER_HIDDEN.get(block.name)
            if hidden_dim is None:
                errors.append(_issue("error", f"Unknown transformer model '{block.name}'.", block.id))
                continue

            max_seq_length = _as_int(params.get("max_seq_length", 128), 128)
            fine_tune = _as_bool(params.get("fine_tune", True), True)
            unfreeze_last_n_layers = _as_int(params.get("unfreeze_last_n_layers", 0), 0)

            if max_seq_length <= 0:
                errors.append(_issue("error", "max_seq_length must be > 0.", block.id))
            if max_seq_length > 4096:
                errors.append(_issue("error", "max_seq_length must be <= 4096.", block.id))
            if max_seq_length > 2048:
                warnings.append(
                    _issue(
                        "warning",
                        "Very long max_seq_length may cause high memory usage and unstable training.",
                        block.id,
                    )
                )
            if unfreeze_last_n_layers < 0:
                errors.append(_issue("error", "unfreeze_last_n_layers cannot be negative.", block.id))

            layer_count = TRANSFORMER_LAYERS.get(block.name, 0)
            if unfreeze_last_n_layers > layer_count:
                warnings.append(
                    _issue(
                        "warning",
                        f"unfreeze_last_n_layers ({unfreeze_last_n_layers}) exceeds {block.name} layer count ({layer_count}).",
                        block.id,
                    )
                )

            if not fine_tune and unfreeze_last_n_layers > 0:
                warnings.append(
                    _issue(
                        "warning",
                        "fine_tune is false, so unfreeze_last_n_layers will not have effect.",
                        block.id,
                    )
                )

            has_sequence_output = True
            is_pooled = False

            inferred["transformer_hidden_dim"] = hidden_dim
            inferred["tensor_flow"].append(
                {
                    "block_id": block.id,
                    "block_name": block.name,
                    "shape": f"(batch, seq_len={max_seq_length}, hidden_dim={hidden_dim})",
                }
            )

        elif block.type == "sequence_model":
            if hidden_dim is None:
                errors.append(_issue("error", "Sequence model requires a transformer output first.", block.id))
                continue

            hidden_size = _as_int(params.get("hidden_size", 256), 256)
            num_layers = _as_int(params.get("num_layers", 1), 1)
            default_bidirectional = block.name == "BiLSTM"
            bidirectional = _as_bool(params.get("bidirectional", default_bidirectional), default_bidirectional)
            dropout = _as_float(params.get("dropout", 0.1), 0.1)

            if block.name == "BiLSTM" and not bidirectional:
                warnings.append(
                    _issue(
                        "warning",
                        "BiLSTM selected with bidirectional=false. Treating as bidirectional=true.",
                        block.id,
                    )
                )
                bidirectional = True

            if hidden_size <= 0:
                errors.append(_issue("error", "hidden_size must be > 0.", block.id))
            if num_layers <= 0:
                errors.append(_issue("error", "num_layers must be > 0.", block.id))
            if not 0.0 <= dropout < 1.0:
                errors.append(_issue("error", "dropout must be in [0, 1).", block.id))
            if num_layers == 1 and dropout > 0:
                warnings.append(
                    _issue(
                        "warning",
                        "RNN dropout has no effect when num_layers=1 in PyTorch.",
                        block.id,
                    )
                )

            inferred["rnn_input_size"] = hidden_dim
            hidden_dim = hidden_size * (2 if bidirectional else 1)
            inferred["rnn_output_size"] = hidden_dim

            has_sequence_output = True
            is_pooled = False
            inferred["tensor_flow"].append(
                {
                    "block_id": block.id,
                    "block_name": block.name,
                    "shape": f"(batch, seq_len, hidden_dim={hidden_dim})",
                }
            )

        elif block.type == "attention_pooling":
            if hidden_dim is None:
                errors.append(_issue("error", "Attention/Pooling requires tensor input from previous stage.", block.id))
                continue

            if block.name == "Self-Attention":
                num_heads = _as_int(params.get("num_heads", 8), 8)
                if num_heads <= 0:
                    errors.append(_issue("error", "num_heads must be > 0.", block.id))
                elif hidden_dim % num_heads != 0:
                    warnings.append(
                        _issue(
                            "warning",
                            f"hidden_dim={hidden_dim} is not divisible by num_heads={num_heads}; attention may fail.",
                            block.id,
                        )
                    )

                has_sequence_output = True
                is_pooled = False
                inferred["tensor_flow"].append(
                    {
                        "block_id": block.id,
                        "block_name": block.name,
                        "shape": f"(batch, seq_len, hidden_dim={hidden_dim})",
                    }
                )

            if block.name == "Pooling":
                mode = str(params.get("mode", "mean")).lower()
                if mode not in {"mean", "max", "cls"}:
                    errors.append(_issue("error", "Pooling mode must be one of: mean, max, cls.", block.id))

                has_sequence_output = False
                is_pooled = True
                inferred["pooling_mode"] = mode
                inferred["tensor_flow"].append(
                    {
                        "block_id": block.id,
                        "block_name": block.name,
                        "shape": f"(batch, hidden_dim={hidden_dim})",
                    }
                )

        elif block.type == "regularization":
            rate = _as_float(params.get("rate", 0.1), 0.1)
            if not 0.0 <= rate < 1.0:
                errors.append(_issue("error", "Dropout rate must be in [0, 1).", block.id))
            elif rate > 0.7:
                warnings.append(
                    _issue(
                        "warning",
                        "Dropout rate > 0.7 is unusually high and may collapse training signal.",
                        block.id,
                    )
                )

            current_shape = (
                f"(batch, hidden_dim={hidden_dim})"
                if is_pooled
                else f"(batch, seq_len, hidden_dim={hidden_dim})"
            )
            inferred["tensor_flow"].append(
                {
                    "block_id": block.id,
                    "block_name": block.name,
                    "shape": current_shape,
                }
            )

        elif block.type == "output_head":
            if block.name == "FCN":
                task = str(params.get("task", "classification")).lower()
                if task not in {"classification", "regression"}:
                    errors.append(_issue("error", "FCN task must be classification or regression.", block.id))

                if not is_pooled:
                    errors.append(
                        _issue(
                            "error",
                            "FCN requires pooled input. Add a Pooling block before FCN.",
                            block.id,
                        )
                    )

                if task == "classification":
                    num_classes = _as_int(params.get("num_classes", 2), 2)
                    if num_classes <= 1:
                        errors.append(_issue("error", "num_classes must be > 1 for classification.", block.id))
                    inferred["output_dim"] = num_classes
                else:
                    num_outputs = _as_int(params.get("num_outputs", 1), 1)
                    if num_outputs <= 0:
                        errors.append(_issue("error", "num_outputs must be > 0 for regression.", block.id))
                    inferred["output_dim"] = num_outputs

                if architecture.task_type == "sequence_labeling":
                    errors.append(
                        _issue(
                            "error",
                            "Task type 'sequence_labeling' is only supported when CRF output head is used.",
                            block.id,
                        )
                    )

                if architecture.task_type == "classification" and task == "regression":
                    warnings.append(
                        _issue(
                            "warning",
                            "Architecture task_type is classification while FCN task is regression.",
                            block.id,
                        )
                    )

            if block.name == "CRF":
                has_crf_head = True
                num_tags = _as_int(params.get("num_tags", 2), 2)
                if num_tags <= 1:
                    errors.append(_issue("error", "num_tags must be > 1 for CRF.", block.id))

                if is_pooled:
                    errors.append(
                        _issue(
                            "error",
                            "Pooling before CRF is forbidden. CRF needs sequence-level emissions.",
                            block.id,
                        )
                    )

                if not has_sequence_output:
                    errors.append(
                        _issue(
                            "error",
                            "CRF requires sequence output tensor (batch, seq_len, hidden_dim).",
                            block.id,
                        )
                    )

                if architecture.task_type != "sequence_labeling":
                    warnings.append(
                        _issue(
                            "warning",
                            "CRF is typically used for sequence_labeling. Consider task_type='sequence_labeling'.",
                            block.id,
                        )
                    )

                inferred["output_dim"] = num_tags

    if architecture.task_type == "sequence_labeling" and not has_crf_head:
        errors.append(
            _issue(
                "error",
                "Task type 'sequence_labeling' requires CRF output head according to current product scope.",
            )
        )

    inferred["final_representation"] = "pooled_vector" if is_pooled else "sequence_tensor"
    formal_valid = len(errors) == 0
    sanity_checks = _build_sanity_checks(architecture, active_blocks, inferred, formal_valid=formal_valid)

    return ValidationResult(
        valid=formal_valid,
        errors=errors,
        warnings=warnings,
        inferred=inferred,
        sanity_checks=sanity_checks,
    )
