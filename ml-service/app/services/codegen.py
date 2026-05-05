from typing import Any, Dict, List, Optional
import re

import yaml
from fastapi import HTTPException

from app.schemas.architecture import Architecture, Block, CodeGenerationResult
from app.services.validator import validate_architecture


def _enabled_blocks(architecture: Architecture) -> List[Block]:
    return [block for block in architecture.blocks if block.enabled]


def _find_block(blocks: List[Block], block_type: str) -> Optional[Dict[str, Any]]:
    for block in blocks:
        if block.type == block_type:
            return {
                "id": block.id,
                "name": block.name,
                "params": dict(block.params or {}),
                "enabled": block.enabled,
            }
    return None


def _safe_project_name(value: str) -> str:
    return re.sub(r"[^a-zA-Z0-9_\-]", "_", value.strip().lower()) or "nlp_architecture_project"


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


def _build_model_py(architecture: Architecture) -> str:
    active_blocks = _enabled_blocks(architecture)
    transformer = _find_block(active_blocks, "transformer")
    sequence_model = _find_block(active_blocks, "sequence_model")
    attention_pooling = _find_block(active_blocks, "attention_pooling")
    regularization = _find_block(active_blocks, "regularization")
    output_head = _find_block(active_blocks, "output_head")

    if not transformer or not output_head:
        raise HTTPException(status_code=400, detail="Transformer and output head are required.")

    transformer_name = transformer["name"]
    t_params = transformer["params"]
    fine_tune = _as_bool(t_params.get("fine_tune", True), True)
    unfreeze_last_n = max(0, _as_int(t_params.get("unfreeze_last_n_layers", 0), 0))

    lines = [
        "from typing import Optional",
        "",
        "import torch",
        "import torch.nn as nn",
        "from transformers import AutoModel",
    ]

    if output_head["name"] == "CRF":
        lines.append("from torchcrf import CRF")

    lines.extend(
        [
            "",
            "",
            "def unfreeze_last_layers(transformer: nn.Module, n_layers: int) -> None:",
            "    \"\"\"Unfreeze the last N encoder layers when available.\"\"\"",
            "    if n_layers <= 0:",
            "        return",
            "",
            "    layers = None",
            "    if hasattr(transformer, 'encoder') and hasattr(transformer.encoder, 'layer'):",
            "        layers = transformer.encoder.layer",
            "    elif hasattr(transformer, 'transformer') and hasattr(transformer.transformer, 'layer'):",
            "        layers = transformer.transformer.layer",
            "",
            "    if layers is None:",
            "        return",
            "",
            "    for layer in list(layers)[-n_layers:] :",
            "        for param in layer.parameters():",
            "            param.requires_grad = True",
            "",
            "",
            "class NLPArchitectureModel(nn.Module):",
            "    def __init__(self, config: dict):",
            "        super().__init__()",
            "        self.config = config",
            f"        self.transformer = AutoModel.from_pretrained('{transformer_name}')",
            "        hidden_size = self.transformer.config.hidden_size",
            "",
            f"        fine_tune = {str(fine_tune)}",
            "        if not fine_tune:",
            "            for param in self.transformer.parameters():",
            "                param.requires_grad = False",
            "        else:",
            f"            unfreeze_last_layers(self.transformer, {unfreeze_last_n})",
            "",
        ]
    )

    if sequence_model:
        s_name = sequence_model["name"]
        s_params = sequence_model["params"]
        hidden_size = max(1, _as_int(s_params.get("hidden_size", 256), 256))
        num_layers = max(1, _as_int(s_params.get("num_layers", 1), 1))
        default_bidirectional = s_name == "BiLSTM"
        bidirectional = _as_bool(s_params.get("bidirectional", default_bidirectional), default_bidirectional) or (
            s_name == "BiLSTM"
        )
        dropout = _as_float(s_params.get("dropout", 0.1), 0.1) if num_layers > 1 else 0.0

        if s_name in {"LSTM", "BiLSTM"}:
            cell = "nn.LSTM"
        else:
            cell = "nn.GRU"

        lines.extend(
            [
                f"        self.sequence_model = {cell}(",
                "            input_size=hidden_size,",
                f"            hidden_size={hidden_size},",
                f"            num_layers={num_layers},",
                f"            dropout={dropout},",
                "            batch_first=True,",
                f"            bidirectional={str(bidirectional)}",
                "        )",
                f"        hidden_size = {hidden_size} * ({2 if bidirectional else 1})",
                "",
            ]
        )
    else:
        lines.extend(["        self.sequence_model = None", ""])

    if attention_pooling and attention_pooling["name"] == "Self-Attention":
        a_params = attention_pooling["params"]
        num_heads = max(1, _as_int(a_params.get("num_heads", 8), 8))
        lines.extend(
            [
                f"        self.self_attention = nn.MultiheadAttention(embed_dim=hidden_size, num_heads={num_heads}, batch_first=True)",
                "        self.pooling_mode = None",
                "",
            ]
        )
    elif attention_pooling and attention_pooling["name"] == "Pooling":
        p_mode = str(attention_pooling["params"].get("mode", "mean")).lower()
        if p_mode not in {"mean", "max", "cls"}:
            p_mode = "mean"
        lines.extend(
            [
                "        self.self_attention = None",
                f"        self.pooling_mode = '{p_mode}'",
                "",
            ]
        )
    else:
        lines.extend(
            [
                "        self.self_attention = None",
                "        self.pooling_mode = None",
                "",
            ]
        )

    dropout_rate = 0.1
    if regularization:
        dropout_rate = _as_float(regularization["params"].get("rate", 0.1), 0.1)
    dropout_rate = min(max(dropout_rate, 0.0), 0.95)

    lines.extend(
        [
            f"        self.dropout = nn.Dropout({dropout_rate})",
            "",
        ]
    )

    h_name = output_head["name"]
    h_params = output_head["params"]

    if h_name == "FCN":
        task = str(h_params.get("task", "classification")).lower()
        if task not in {"classification", "regression"}:
            task = "classification"

        output_dim = max(
            1,
            _as_int(h_params.get("num_classes", 2), 2)
            if task == "classification"
            else _as_int(h_params.get("num_outputs", 1), 1),
        )

        lines.extend(
            [
                "        self.head_type = 'fcn'",
                f"        self.problem_type = '{task}'",
                f"        self.classifier = nn.Linear(hidden_size, {output_dim})",
                "",
            ]
        )
    else:
        num_tags = max(2, _as_int(h_params.get("num_tags", 2), 2))
        lines.extend(
            [
                "        self.head_type = 'crf'",
                f"        self.num_tags = {num_tags}",
                "        self.emission_layer = nn.Linear(hidden_size, self.num_tags)",
                "        self.crf = CRF(self.num_tags, batch_first=True)",
                "",
            ]
        )

    lines.extend(
        [
            "    def forward(self, input_ids: torch.Tensor, attention_mask: torch.Tensor, labels: Optional[torch.Tensor] = None) -> dict:",
            "        outputs = self.transformer(input_ids=input_ids, attention_mask=attention_mask)",
            "        x = outputs.last_hidden_state",
            "",
            "        if self.sequence_model is not None:",
            "            x, _ = self.sequence_model(x)",
            "",
            "        if self.self_attention is not None:",
            "            key_padding_mask = ~attention_mask.bool()",
            "            x, _ = self.self_attention(x, x, x, key_padding_mask=key_padding_mask)",
            "",
            "        if self.pooling_mode is not None:",
            "            if self.pooling_mode == 'cls':",
            "                x = x[:, 0, :]",
            "            elif self.pooling_mode == 'mean':",
            "                mask = attention_mask.unsqueeze(-1).float()",
            "                x = (x * mask).sum(dim=1) / mask.sum(dim=1).clamp(min=1e-9)",
            "            elif self.pooling_mode == 'max':",
            "                mask = ~attention_mask.bool().unsqueeze(-1)",
            "                masked = x.masked_fill(mask, -1e9)",
            "                x = masked.max(dim=1).values",
            "                x = torch.where(torch.isfinite(x), x, torch.zeros_like(x))",
            "",
            "        x = self.dropout(x)",
            "",
            "        if self.head_type == 'fcn':",
            "            logits = self.classifier(x)",
            "            output = {'logits': logits}",
            "            if labels is not None:",
            "                if self.problem_type == 'classification':",
            "                    output['loss'] = nn.CrossEntropyLoss()(logits, labels)",
            "                else:",
            "                    output['loss'] = nn.MSELoss()(logits.squeeze(-1), labels.float())",
            "            return output",
            "",
            "        emissions = self.emission_layer(x)",
            "        if labels is not None:",
            "            crf_mask = attention_mask.bool() & (labels >= 0)",
            "            safe_labels = labels.masked_fill(~crf_mask, 0)",
            "            if crf_mask.any().item():",
            "                loss = -self.crf(emissions, safe_labels, mask=crf_mask, reduction='mean')",
            "            else:",
            "                loss = emissions.sum() * 0.0",
            "            return {'loss': loss, 'logits': emissions}",
            "",
            "        predictions = self.crf.decode(emissions, mask=attention_mask.bool())",
            "        return {'predictions': predictions, 'logits': emissions}",
            "",
        ]
    )

    return "\n".join(lines)


def _build_train_py(architecture: Architecture) -> str:
    active_blocks = _enabled_blocks(architecture)
    output_head = _find_block(active_blocks, "output_head")
    if not output_head:
        raise HTTPException(status_code=400, detail="Output head is required.")

    use_crf = output_head["name"] == "CRF"
    metric_fn = "compute_metrics_sequence" if use_crf else "compute_metrics_classification"
    preprocess_fn = "preprocess_sequence_labeling" if use_crf else "preprocess_classification"
    metric_key = "token_accuracy" if use_crf else "accuracy"

    lines = [
        "import argparse",
        "from typing import Dict, Any",
        "",
        "import numpy as np",
        "import torch",
        "import yaml",
        "from datasets import load_dataset",
        "from transformers import AutoTokenizer, Trainer, TrainingArguments",
        "",
        "from model import NLPArchitectureModel",
        "",
        "",
        "def load_config(path: str) -> Dict[str, Any]:",
        "    with open(path, 'r', encoding='utf-8') as stream:",
        "        return yaml.safe_load(stream)",
        "",
        "",
        "def preprocess_classification(example: Dict[str, Any], tokenizer, max_length: int) -> Dict[str, Any]:",
        "    tokenized = tokenizer(",
        "        example['text'],",
        "        truncation=True,",
        "        padding='max_length',",
        "        max_length=max_length",
        "    )",
        "    tokenized['labels'] = int(example['label'])",
        "    return tokenized",
        "",
        "",
        "def preprocess_sequence_labeling(example: Dict[str, Any], tokenizer, max_length: int) -> Dict[str, Any]:",
        "    tokenized = tokenizer(",
        "        example['tokens'],",
        "        is_split_into_words=True,",
        "        truncation=True,",
        "        padding='max_length',",
        "        max_length=max_length",
        "    )",
        "",
        "    word_ids = tokenized.word_ids(batch_index=0)",
        "    labels = []",
        "    previous_word_id = None",
        "    for word_id in word_ids:",
        "        if word_id is None:",
        "            labels.append(-100)",
        "        elif word_id != previous_word_id:",
        "            labels.append(int(example['labels'][word_id]))",
        "        else:",
        "            labels.append(-100)",
        "        previous_word_id = word_id",
        "",
        "    tokenized['labels'] = labels",
        "    return tokenized",
        "",
        "",
        "def compute_metrics_classification(eval_pred):",
        "    logits, labels = eval_pred",
        "    predictions = np.argmax(logits, axis=-1)",
        "    accuracy = (predictions == labels).astype(np.float32).mean().item()",
        "    return {'accuracy': accuracy}",
        "",
        "",
        "def compute_metrics_sequence(eval_pred):",
        "    logits, labels = eval_pred",
        "    predictions = np.argmax(logits, axis=-1)",
        "    valid_mask = labels >= 0",
        "    if valid_mask.sum() == 0:",
        "        return {'token_accuracy': 0.0}",
        "    token_accuracy = (predictions[valid_mask] == labels[valid_mask]).astype(np.float32).mean().item()",
        "    return {'token_accuracy': token_accuracy}",
        "",
        "",
        "def main(config_path: str) -> None:",
        "    config = load_config(config_path)",
        "",
        "    model_config = config['architecture']",
        "    training_config = config['training']",
        "    data_config = config['data']",
        "    output_config = config['output']",
        "",
        "    tokenizer = AutoTokenizer.from_pretrained(model_config['transformer']['name'])",
        "",
        "    dataset = load_dataset(",
        "        'json',",
        "        data_files={",
        "            'train': data_config['train_file'],",
        "            'validation': data_config['validation_file']",
        "        }",
        "    )",
        "",
        "    max_length = int(model_config['transformer']['params']['max_seq_length'])",
        "",
        f"    preprocess_fn = {preprocess_fn}",
        "    train_columns = dataset['train'].column_names",
        "",
        "    tokenized_dataset = dataset.map(",
        "        lambda row: preprocess_fn(row, tokenizer, max_length),",
        "        remove_columns=train_columns",
        "    )",
        "",
        "    tokenized_dataset.set_format(type='torch', columns=['input_ids', 'attention_mask', 'labels'])",
        "",
        "    model = NLPArchitectureModel(model_config)",
        "",
        "    training_args = TrainingArguments(",
        "        output_dir=output_config['model_dir'],",
        "        learning_rate=float(training_config['learning_rate']),",
        "        num_train_epochs=int(training_config['epochs']),",
        "        per_device_train_batch_size=int(training_config['per_device_train_batch_size']),",
        "        per_device_eval_batch_size=int(training_config['per_device_eval_batch_size']),",
        "        weight_decay=float(training_config['weight_decay']),",
        "        evaluation_strategy='epoch',",
        "        save_strategy='epoch',",
        "        load_best_model_at_end=True,",
        f"        metric_for_best_model='{metric_key}',",
        "        greater_is_better=True,",
        "        report_to='none'",
        "    )",
        "",
        "    trainer = Trainer(",
        "        model=model,",
        "        args=training_args,",
        "        train_dataset=tokenized_dataset['train'],",
        "        eval_dataset=tokenized_dataset['validation'],",
        f"        compute_metrics={metric_fn}",
        "    )",
        "",
        "    trainer.train()",
        "    trainer.save_model(output_config['model_dir'])",
        "    tokenizer.save_pretrained(output_config['model_dir'])",
        "",
        "",
        "if __name__ == '__main__':",
        "    parser = argparse.ArgumentParser(description='Train generated NLP architecture')",
        "    parser.add_argument('--config', type=str, default='config.yaml')",
        "    args = parser.parse_args()",
        "    main(args.config)",
        "",
    ]

    return "\n".join(lines)


def _build_config_yaml(architecture: Architecture) -> str:
    active_blocks = _enabled_blocks(architecture)
    transformer = _find_block(active_blocks, "transformer")
    sequence_model = _find_block(active_blocks, "sequence_model")
    attention_pooling = _find_block(active_blocks, "attention_pooling")
    regularization = _find_block(active_blocks, "regularization")
    output_head = _find_block(active_blocks, "output_head")

    if not transformer or not output_head:
        raise HTTPException(status_code=400, detail="Architecture requires transformer and output head.")

    project_name = _safe_project_name(architecture.name)

    config = {
        "project_name": project_name,
        "task_type": architecture.task_type,
        "architecture": {
            "transformer": transformer,
            "sequence_model": sequence_model,
            "attention_pooling": attention_pooling,
            "regularization": regularization,
            "output_head": output_head,
        },
        "disabled_blocks": [block.model_dump() for block in architecture.blocks if not block.enabled],
        "training": {
            "learning_rate": 2e-5,
            "epochs": 3,
            "per_device_train_batch_size": 8,
            "per_device_eval_batch_size": 8,
            "weight_decay": 0.01,
            "seed": 42,
        },
        "data": {
            "train_file": "data/train.jsonl",
            "validation_file": "data/validation.jsonl",
        },
        "output": {
            "model_dir": f"artifacts/{project_name}",
        },
    }

    return yaml.safe_dump(config, sort_keys=False)


def _build_requirements_txt(architecture: Architecture) -> str:
    active_blocks = _enabled_blocks(architecture)
    output_head = _find_block(active_blocks, "output_head")
    use_crf = bool(output_head and output_head["name"] == "CRF")

    lines = [
        "torch>=2.2.0",
        "transformers>=4.40.0",
        "datasets>=2.18.0",
        "pyyaml>=6.0.1",
        "accelerate>=0.28.0",
    ]
    if use_crf:
        lines.append("torchcrf>=1.1.0")
    return "\n".join(lines) + "\n"


def _build_export_readme(architecture: Architecture) -> str:
    block_summary = "\n".join(
        [f"- `{block.type}` / `{block.name}` / `enabled={str(block.enabled).lower()}`" for block in architecture.blocks]
    )

    return (
        "# Generated NLP Architecture Package\n\n"
        "This package was generated by **NLP Architecture Developer Platform**.\n\n"
        "## Included Files\n\n"
        "- `model.py`: PyTorch + Transformers model implementation.\n"
        "- `train.py`: HuggingFace Trainer pipeline.\n"
        "- `config.yaml`: architecture + training defaults.\n"
        "- `requirements.txt`: Python runtime dependencies.\n\n"
        "## Active Task Type\n\n"
        f"`{architecture.task_type}`\n\n"
        "## Block Layout\n\n"
        f"{block_summary}\n\n"
        "## Quick Start\n\n"
        "```bash\n"
        "python -m venv .venv\n"
        ". .venv/bin/activate  # Windows: .venv\\Scripts\\activate\n"
        "pip install -r requirements.txt\n"
        "python train.py --config config.yaml\n"
        "```\n"
    )


def generate_code_files(architecture: Architecture) -> CodeGenerationResult:
    validation = validate_architecture(architecture)
    if not validation.valid:
        raise HTTPException(
            status_code=400,
            detail={
                "message": "Architecture is invalid. Resolve validation errors before code generation.",
                "errors": [issue.model_dump() for issue in validation.errors],
                "warnings": [issue.model_dump() for issue in validation.warnings],
            },
        )

    model_py = _build_model_py(architecture)
    train_py = _build_train_py(architecture)
    config_yaml = _build_config_yaml(architecture)
    requirements_txt = _build_requirements_txt(architecture)
    readme_md = _build_export_readme(architecture)

    return CodeGenerationResult(
        files={
            "model.py": model_py,
            "train.py": train_py,
            "config.yaml": config_yaml,
            "requirements.txt": requirements_txt,
            "README.md": readme_md,
        }
    )
