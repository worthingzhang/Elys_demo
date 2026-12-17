"""Local Qwen3-VL inference wrapper supporting Base model and optional LoRA adapters.

Key guarantees:
- Enforces Qwen3-VL 32x32 pixel budget: IMAGE_MAX_TOKEN_NUM=1024, max_pixels=1048576
  (1024 * 32 * 32) and min_pixels=262144 (256 * 32 * 32).
- Supports configurable quantization: quant_bits=16 (bfloat16) or quant_bits=4
  (4-bit NF4 via bitsandbytes).
- Supports dynamic loading/unloading of PEFT LoRA adapters on top of the base model.
- Directs HF_HOME / HF_HUB_CACHE / MODELSCOPE_CACHE to configurable cache dirs
  (default `~/.cache/...`) so downloads stay cleanly managed.
- Returns uniform dict: {text, prompt_tokens, completion_tokens, latency_s}.
"""

from __future__ import annotations

import gc
import json
import os
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple, Union

import yaml
from PIL import Image


PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_CONFIG_PATH = PROJECT_ROOT / "configs" / "experiment_config.yaml"
DEFAULT_RESOLVED_PATH = PROJECT_ROOT / "configs" / "resolved_models.json"

QWEN3_VL_PATCH_SIZE = 32
DEFAULT_IMAGE_MAX_TOKEN_NUM = 1024
DEFAULT_MAX_PIXELS = DEFAULT_IMAGE_MAX_TOKEN_NUM * QWEN3_VL_PATCH_SIZE * QWEN3_VL_PATCH_SIZE  # 1,048,576
DEFAULT_MIN_PIXELS = 256 * QWEN3_VL_PATCH_SIZE * QWEN3_VL_PATCH_SIZE  # 262,144


def configure_safe_cache_env(config: Optional[Dict[str, Any]] = None) -> Dict[str, str]:
    """Ensure model caches resolve cleanly (default ~/.cache/...; override via config/env)."""
    cache_cfg = (config or {}).get("cache", {})
    hf_home = os.path.expanduser(str(cache_cfg.get("hf_home", "~/.cache/huggingface")))
    hf_hub_cache = str(Path(hf_home) / "hub")
    ms_cache = os.path.expanduser(str(cache_cfg.get("modelscope_cache", "~/.cache/modelscope")))

    applied: Dict[str, str] = {}
    for var, target in (
        ("HF_HOME", hf_home),
        ("HF_HUB_CACHE", hf_hub_cache),
        ("MODELSCOPE_CACHE", ms_cache),
    ):
        cur = os.environ.get(var, "")
        if not cur:
            os.environ[var] = target
        applied[var] = os.environ[var]

    os.environ.setdefault("IMAGE_MAX_TOKEN_NUM", str(DEFAULT_IMAGE_MAX_TOKEN_NUM))
    os.environ.setdefault("PYTORCH_CUDA_ALLOC_CONF", "expandable_segments:True")
    applied["IMAGE_MAX_TOKEN_NUM"] = os.environ["IMAGE_MAX_TOKEN_NUM"]
    return applied


def _load_yaml_config(config_path: Optional[Union[str, Path]] = None) -> Dict[str, Any]:
    path = Path(config_path) if config_path else DEFAULT_CONFIG_PATH
    if not path.exists():
        return {}
    with path.open("r", encoding="utf-8") as f:
        return yaml.safe_load(f) or {}


def _load_resolved_models(resolved_path: Optional[Union[str, Path]] = None) -> Dict[str, Any]:
    path = Path(resolved_path) if resolved_path else DEFAULT_RESOLVED_PATH
    if not path.exists():
        return {}
    try:
        with path.open("r", encoding="utf-8") as f:
            return json.load(f) or {}
    except Exception:
        return {}


def _open_image(img: Union[str, Path, Image.Image]) -> Image.Image:
    if isinstance(img, Image.Image):
        return img.convert("RGB")
    p = Path(img)
    with Image.open(p) as im:
        return im.convert("RGB")


def _normalize_messages_and_images(
    messages: List[Dict[str, Any]],
    images: Optional[Sequence[Union[str, Path, Image.Image]]] = None,
    min_pixels: int = DEFAULT_MIN_PIXELS,
    max_pixels: int = DEFAULT_MAX_PIXELS,
) -> Tuple[List[Dict[str, Any]], List[Image.Image]]:
    """Normalize chat messages into Qwen3-VL processor format and collect PIL images.

    Accepts:
    - OpenAI-style multimodal blocks: {"type": "image_url", "image_url": {"url": "/path/or/file://..."}}
    - Qwen-style multimodal blocks: {"type": "image", "image": "/path/or/PIL.Image"}
    - String content with optional "<image>" placeholder + explicit `images` list.
    """
    pil_images: List[Image.Image] = []
    extra_images: List[Image.Image] = [_open_image(im) for im in (images or [])]
    extra_idx = 0
    normalized: List[Dict[str, Any]] = []

    for msg in messages:
        role = msg["role"]
        content = msg["content"]

        if isinstance(content, list):
            new_blocks: List[Dict[str, Any]] = []
            for block in content:
                btype = block.get("type")
                if btype == "image":
                    raw_img = block.get("image")
                    if raw_img is not None:
                        pil_im = _open_image(raw_img)
                        pil_images.append(pil_im)
                        new_blocks.append(
                            {
                                "type": "image",
                                "image": pil_im,
                                "min_pixels": min_pixels,
                                "max_pixels": max_pixels,
                            }
                        )
                elif btype == "image_url":
                    url = (block.get("image_url") or {}).get("url", "")
                    if url.startswith("file://"):
                        url = url[len("file://") :]
                    pil_im = _open_image(url)
                    pil_images.append(pil_im)
                    new_blocks.append(
                        {
                            "type": "image",
                            "image": pil_im,
                            "min_pixels": min_pixels,
                            "max_pixels": max_pixels,
                        }
                    )
                else:
                    new_blocks.append(dict(block))
            normalized.append({"role": role, "content": new_blocks})
        elif isinstance(content, str):
            if "<image>" in content and extra_idx < len(extra_images):
                segments = content.split("<image>")
                new_blocks = []
                for idx, seg in enumerate(segments):
                    if seg:
                        new_blocks.append({"type": "text", "text": seg})
                    if idx < len(segments) - 1 and extra_idx < len(extra_images):
                        pil_im = extra_images[extra_idx]
                        extra_idx += 1
                        pil_images.append(pil_im)
                        new_blocks.append(
                            {
                                "type": "image",
                                "image": pil_im,
                                "min_pixels": min_pixels,
                                "max_pixels": max_pixels,
                            }
                        )
                normalized.append({"role": role, "content": new_blocks})
            else:
                normalized.append({"role": role, "content": content})
        else:
            normalized.append({"role": role, "content": str(content)})

    # If extra images remain (caller passed `images=[...]` without `<image>` tag),
    # prepend them to the last user turn.
    if extra_idx < len(extra_images):
        remaining = extra_images[extra_idx:]
        target_msg = None
        for m in reversed(normalized):
            if m["role"] == "user":
                target_msg = m
                break
        if target_msg is None:
            target_msg = {"role": "user", "content": []}
            normalized.append(target_msg)

        img_blocks = []
        for pil_im in remaining:
            pil_images.append(pil_im)
            img_blocks.append(
                {
                    "type": "image",
                    "image": pil_im,
                    "min_pixels": min_pixels,
                    "max_pixels": max_pixels,
                }
            )
        if isinstance(target_msg["content"], str):
            target_msg["content"] = img_blocks + [{"type": "text", "text": target_msg["content"]}]
        else:
            target_msg["content"] = img_blocks + list(target_msg["content"])

    return normalized, pil_images


class LocalQwen3VL:
    """Local Qwen3-VL inference engine with optional PEFT LoRA adapter support."""

    def __init__(
        self,
        model_id: Optional[str] = None,
        quant_bits: Optional[int] = None,
        lora_path: Optional[Union[str, Path]] = None,
        device_index: Optional[int] = None,
        max_pixels: Optional[int] = None,
        min_pixels: Optional[int] = None,
        config_path: Optional[Union[str, Path]] = None,
        resolved_models_path: Optional[Union[str, Path]] = None,
        attn_implementation: Optional[str] = None,
        load_immediately: bool = True,
    ) -> None:
        self._config = _load_yaml_config(config_path)
        self._resolved = _load_resolved_models(resolved_models_path)
        self.cache_env = configure_safe_cache_env(self._config)

        hw = self._resolved.get("hardware", {}) or {}
        vlm_cfg = self._config.get("vlm_inference", {}) or {}

        self.model_id: str = str(
            model_id or hw.get("student_model") or "Qwen/Qwen3-VL-8B-Instruct"
        )
        self.quant_bits: int = int(
            quant_bits if quant_bits is not None else (hw.get("quant_bits") or 16)
        )
        if self.quant_bits not in (4, 16):
            raise ValueError(f"Unsupported quant_bits={self.quant_bits}; expected 4 or 16.")

        self.device_index: Optional[int] = (
            device_index if device_index is not None else hw.get("selected_gpu_index")
        )
        self.max_pixels: int = int(
            max_pixels if max_pixels is not None else vlm_cfg.get("max_pixels", DEFAULT_MAX_PIXELS)
        )
        self.min_pixels: int = int(
            min_pixels if min_pixels is not None else vlm_cfg.get("min_pixels", DEFAULT_MIN_PIXELS)
        )
        self.image_max_token_num: int = int(
            vlm_cfg.get("image_max_token_num", self.max_pixels // (QWEN3_VL_PATCH_SIZE ** 2))
        )
        os.environ["IMAGE_MAX_TOKEN_NUM"] = str(self.image_max_token_num)

        self.lora_path: Optional[str] = str(lora_path) if lora_path else None
        self.attn_implementation = attn_implementation

        self.processor: Any = None
        self.base_model: Any = None
        self.model: Any = None
        self._active_lora_path: Optional[str] = None

        if load_immediately:
            self.load()

    def _resolve_model_source(self) -> str:
        """Return local directory if model_id is a local path, else HuggingFace/ModelScope ID."""
        if Path(self.model_id).exists():
            return str(Path(self.model_id).resolve())
        return self.model_id

    def _get_device_map(self) -> Union[str, Dict[str, Any]]:
        import torch

        if not torch.cuda.is_available():
            return "cpu"
        # Respect CUDA_VISIBLE_DEVICES if already pinned to a single visible GPU
        visible = os.environ.get("CUDA_VISIBLE_DEVICES")
        if visible and "," not in visible.strip():
            return {"": "cuda:0"}
        if self.device_index is not None and self.device_index < torch.cuda.device_count():
            return {"": f"cuda:{self.device_index}"}
        return "auto"

    def load(self) -> None:
        """Load base Qwen3-VL processor + model (and optional LoRA adapter)."""
        import torch
        from transformers import AutoProcessor

        try:
            from transformers import Qwen3VLForConditionalGeneration as ModelCls
        except ImportError:
            from transformers import AutoModelForImageTextToText as ModelCls

        model_source = self._resolve_model_source()
        device_map = self._get_device_map()

        load_kwargs: Dict[str, Any] = {
            "device_map": device_map,
            "trust_remote_code": True,
        }
        if self.attn_implementation:
            load_kwargs["attn_implementation"] = self.attn_implementation

        if self.quant_bits == 4:
            from transformers import BitsAndBytesConfig

            load_kwargs["quantization_config"] = BitsAndBytesConfig(
                load_in_4bit=True,
                bnb_4bit_quant_type="nf4",
                bnb_4bit_compute_dtype=torch.bfloat16,
                bnb_4bit_use_double_quant=True,
            )
            load_kwargs["dtype"] = torch.bfloat16
        else:
            load_kwargs["dtype"] = torch.bfloat16 if torch.cuda.is_available() else torch.float32

        self.processor = AutoProcessor.from_pretrained(
            model_source,
            min_pixels=self.min_pixels,
            max_pixels=self.max_pixels,
            trust_remote_code=True,
        )

        # transformers v5 prefers `dtype`, v4 prefers `torch_dtype`; handle cleanly
        try:
            self.base_model = ModelCls.from_pretrained(model_source, **load_kwargs)
        except TypeError:
            dtype_val = load_kwargs.pop("dtype", torch.bfloat16)
            load_kwargs["torch_dtype"] = dtype_val
            self.base_model = ModelCls.from_pretrained(model_source, **load_kwargs)

        self.base_model.eval()
        self.model = self.base_model

        if self.lora_path:
            self.load_lora(self.lora_path)

    def load_lora(self, adapter_path: Union[str, Path]) -> None:
        """Attach a PEFT LoRA adapter on top of the loaded base model."""
        from peft import PeftModel

        adapter_str = str(Path(adapter_path).resolve())
        if self.base_model is None:
            self.lora_path = adapter_str
            self.load()
            return
        if self._active_lora_path == adapter_str:
            return
        if self._active_lora_path is not None:
            self.unload_lora()

        self.model = PeftModel.from_pretrained(self.base_model, adapter_str, is_trainable=False)
        self.model.eval()
        self._active_lora_path = adapter_str

    def unload_lora(self) -> None:
        """Detach active LoRA adapter and restore base model without reloading weights."""
        import torch

        if self._active_lora_path is not None and self.model is not None:
            if hasattr(self.model, "unload"):
                self.base_model = self.model.unload()
            self.model = self.base_model
            self._active_lora_path = None
            gc.collect()
            if torch.cuda.is_available():
                torch.cuda.empty_cache()

    def unload(self) -> None:
        """Completely unload model & processor and release GPU VRAM."""
        import torch

        self.model = None
        self.base_model = None
        self.processor = None
        self._active_lora_path = None
        gc.collect()
        if torch.cuda.is_available():
            torch.cuda.empty_cache()

    def generate(
        self,
        messages: List[Dict[str, Any]],
        *,
        images: Optional[Sequence[Union[str, Path, Image.Image]]] = None,
        temperature: float = 0.2,
        top_p: float = 0.9,
        max_new_tokens: int = 2048,
        do_sample: Optional[bool] = None,
    ) -> Dict[str, Any]:
        """Run single multimodal or text-only generation.

        Returns:
            {
                "text": str,
                "prompt_tokens": int,
                "completion_tokens": int,
                "latency_s": float,
            }
        """
        import torch

        if self.model is None or self.processor is None:
            self.load()

        norm_messages, pil_images = _normalize_messages_and_images(
            messages,
            images=images,
            min_pixels=self.min_pixels,
            max_pixels=self.max_pixels,
        )

        # Render chat template text (Instruct non-thinking mode)
        prompt_text = self.processor.apply_chat_template(
            norm_messages,
            tokenize=False,
            add_generation_prompt=True,
        )

        # Build model inputs using processor (supports both text-only and image+text)
        proc_kwargs: Dict[str, Any] = {
            "text": [prompt_text],
            "padding": True,
            "return_tensors": "pt",
        }
        if pil_images:
            proc_kwargs["images"] = pil_images

        inputs = self.processor(**proc_kwargs)
        model_device = next(self.model.parameters()).device
        inputs = {
            k: v.to(model_device) if hasattr(v, "to") else v
            for k, v in inputs.items()
        }

        prompt_tokens = int(inputs["input_ids"].shape[-1])
        use_sample = (temperature > 0.0) if do_sample is None else bool(do_sample)

        gen_kwargs: Dict[str, Any] = {
            "max_new_tokens": int(max_new_tokens),
            "do_sample": use_sample,
        }
        if use_sample:
            gen_kwargs["temperature"] = float(temperature)
            gen_kwargs["top_p"] = float(top_p)

        t0 = time.monotonic()
        with torch.inference_mode():
            output_ids = self.model.generate(**inputs, **gen_kwargs)
        latency_s = time.monotonic() - t0

        trimmed_ids = output_ids[0][prompt_tokens:]
        completion_tokens = int(trimmed_ids.shape[-1])
        decoded = self.processor.decode(trimmed_ids, skip_special_tokens=True)

        return {
            "text": decoded,
            "prompt_tokens": prompt_tokens,
            "completion_tokens": completion_tokens,
            "latency_s": round(latency_s, 4),
        }

    def generate_batch(
        self,
        requests: Sequence[Dict[str, Any]],
        *,
        temperature: float = 0.2,
        top_p: float = 0.9,
        max_new_tokens: int = 2048,
    ) -> List[Dict[str, Any]]:
        """Run a list of generation requests sequentially with clean VRAM discipline."""
        results: List[Dict[str, Any]] = []
        for req in requests:
            res = self.generate(
                messages=req["messages"],
                images=req.get("images"),
                temperature=req.get("temperature", temperature),
                top_p=req.get("top_p", top_p),
                max_new_tokens=req.get("max_new_tokens", max_new_tokens),
            )
            results.append(res)
        return results
