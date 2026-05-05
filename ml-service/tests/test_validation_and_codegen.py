import unittest
from fastapi import HTTPException
from pydantic import ValidationError

from app.schemas.architecture import Architecture
from app.services.codegen import generate_code_files
from app.services.validator import validate_architecture


def build_classification_architecture() -> Architecture:
    return Architecture(
        name="demo_classifier",
        task_type="classification",
        blocks=[
            {
                "id": "b1",
                "type": "transformer",
                "name": "roberta-base",
                "params": {"max_seq_length": 128, "fine_tune": True, "unfreeze_last_n_layers": 2},
            },
            {
                "id": "b2",
                "type": "attention_pooling",
                "name": "Pooling",
                "params": {"mode": "mean"},
            },
            {
                "id": "b3",
                "type": "output_head",
                "name": "FCN",
                "params": {"task": "classification", "num_classes": 3, "num_outputs": 1},
            },
        ],
    )


def build_sequence_labeling_architecture() -> Architecture:
    return Architecture(
        name="demo_ner",
        task_type="sequence_labeling",
        blocks=[
            {
                "id": "s1",
                "type": "transformer",
                "name": "bert-base-uncased",
                "params": {"max_seq_length": 128, "fine_tune": True, "unfreeze_last_n_layers": 1},
            },
            {
                "id": "s2",
                "type": "sequence_model",
                "name": "BiLSTM",
                "params": {"hidden_size": 256, "num_layers": 1, "bidirectional": True, "dropout": 0.1},
            },
            {
                "id": "s3",
                "type": "output_head",
                "name": "CRF",
                "params": {"num_tags": 9},
            },
        ],
    )


class ValidationAndCodegenTests(unittest.TestCase):
    def test_valid_architecture_passes(self) -> None:
        result = validate_architecture(build_classification_architecture())
        self.assertTrue(result.valid)
        self.assertEqual(result.errors, [])

    def test_duplicate_block_id_rejected(self) -> None:
        with self.assertRaises(ValidationError):
            Architecture(
                name="bad",
                task_type="classification",
                blocks=[
                    {
                        "id": "dup",
                        "type": "transformer",
                        "name": "bert-base-uncased",
                        "params": {},
                    },
                    {
                        "id": "dup",
                        "type": "output_head",
                        "name": "FCN",
                        "params": {"task": "classification", "num_classes": 2, "num_outputs": 1},
                    },
                ],
            )

    def test_unknown_parameters_report_warning(self) -> None:
        arch = build_classification_architecture()
        arch.blocks[0].params["unexpected_param"] = 123
        result = validate_architecture(arch)
        self.assertTrue(any("Unknown parameter(s)" in issue.message for issue in result.warnings))

    def test_invalid_architecture_codegen_fails(self) -> None:
        bad_arch = Architecture(
            name="bad_codegen",
            task_type="classification",
            blocks=[
                {
                    "id": "x1",
                    "type": "transformer",
                    "name": "roberta-base",
                    "params": {"max_seq_length": 128, "fine_tune": True, "unfreeze_last_n_layers": 0},
                },
                {
                    "id": "x2",
                    "type": "attention_pooling",
                    "name": "Pooling",
                    "params": {"mode": "mean"},
                },
                {
                    "id": "x3",
                    "type": "output_head",
                    "name": "CRF",
                    "params": {"num_tags": 9},
                },
            ],
        )

        with self.assertRaises(HTTPException):
            generate_code_files(bad_arch)

    def test_codegen_includes_extended_files(self) -> None:
        result = generate_code_files(build_sequence_labeling_architecture())
        self.assertIn("model.py", result.files)
        self.assertIn("train.py", result.files)
        self.assertIn("config.yaml", result.files)
        self.assertIn("requirements.txt", result.files)
        self.assertIn("README.md", result.files)
        self.assertIn("labels >= 0", result.files["model.py"])
        self.assertIn("torchcrf", result.files["requirements.txt"])


if __name__ == "__main__":
    unittest.main()
