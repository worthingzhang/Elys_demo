"""Unified SiliconFlow multimodal API client with strict security & budget controls.

Security & Reliability Guarantees:
- Reads API key ONLY from os.environ.get("SILICONFLOW_API_KEY").
- Never hardcodes, prints, logs, or writes any API key or Bearer token.
- HTTP 401 -> ZERO retries, immediate SiliconFlowAuthError with SSOT diagnostic message.
- HTTP 429 / 5xx -> exponential backoff with jitter (up to 5 retries) and adaptive
  concurrency window (2-4 workers).
- Thread-safe and process-safe atomic append to outputs/api_usage_ledger.jsonl.
- Enforces soft budget fuse (budget_limit_rmb = 25.0) and consecutive-error circuit
  breaker (max_consecutive_errors = 10).
"""

from __future__ import annotations

import base64
import fcntl
import json
import mimetypes
import os
import random
import re
import threading
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple, Union

import yaml

try:
    import openai
    from openai import OpenAI
except ImportError:  # pragma: no cover
    openai = None  # type: ignore[assignment]
    OpenAI = None  # type: ignore[assignment]


PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_CONFIG_PATH = PROJECT_ROOT / "configs" / "experiment_config.yaml"
DEFAULT_RESOLVED_PATH = PROJECT_ROOT / "configs" / "resolved_models.json"
DEFAULT_LEDGER_PATH = PROJECT_ROOT / "outputs" / "api_usage_ledger.jsonl"

AUTH_401_DIAGNOSTIC = (
    "检测到 HTTP 401 鉴权失败，请核对 SILICONFLOW_API_KEY"
    "（硅基流动标准密钥通常为 sk- 开头，请检查是否误填为 pk- 或密钥已失效）。"
)

MISSING_KEY_DIAGNOSTIC = (
    "未检测到环境变量 SILICONFLOW_API_KEY。请先在终端执行 "
    'export SILICONFLOW_API_KEY="sk-..."（切勿将密钥写入仓库文件）。'
)


class SiliconFlowError(RuntimeError):
    """Base exception for SiliconFlowClient."""


class SiliconFlowAuthError(SiliconFlowError):
    """Raised immediately (0 retries) on missing key or HTTP 401."""


class SiliconFlowBudgetExceededError(SiliconFlowError):
    """Raised when cumulative estimated API spend hits/exceeds budget_limit_rmb."""


class SiliconFlowCircuitBreakerError(SiliconFlowError):
    """Raised when consecutive failed requests reach max_consecutive_errors."""


class SiliconFlowAPIError(SiliconFlowError):
    """Raised on non-retryable API error or after exhausting transient retries."""

    def __init__(self, message: str, http_status: Optional[int] = None) -> None:
        super().__init__(message)
        self.http_status = http_status


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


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


def infer_model_family(model_id: str) -> str:
    """Infer coarse model family for cross-family separation checks."""
    low = (model_id or "").lower()
    if "deepseek" in low:
        return "deepseek"
    if "qwen" in low:
        return "qwen"
    if "glm" in low or "zai-org" in low or "zhipu" in low:
        return "glm"
    if "/" in low:
        return low.split("/", 1)[0]
    return "unknown"


def encode_image_to_data_url(image_path: Union[str, Path]) -> str:
    """Read a local image file and encode it as a base64 data URL."""
    p = Path(image_path)
    mime_type, _ = mimetypes.guess_type(str(p))
    if not mime_type:
        mime_type = "image/png"
    raw = p.read_bytes()
    b64 = base64.b64encode(raw).decode("ascii")
    return f"data:{mime_type};base64,{b64}"


def encode_png_bytes_to_data_url(png_bytes: bytes) -> str:
    """Encode raw PNG bytes as a base64 data URL."""
    b64 = base64.b64encode(png_bytes).decode("ascii")
    return f"data:image/png;base64,{b64}"


def build_multimodal_user_content(
    text: str,
    image_paths: Optional[Sequence[Union[str, Path]]] = None,
    image_data_urls: Optional[Sequence[str]] = None,
) -> List[Dict[str, Any]]:
    """Construct OpenAI-compatible multimodal user message content list."""
    parts: List[Dict[str, Any]] = []
    if image_paths:
        for img_path in image_paths:
            parts.append(
                {
                    "type": "image_url",
                    "image_url": {"url": encode_image_to_data_url(img_path)},
                }
            )
    if image_data_urls:
        for url in image_data_urls:
            parts.append(
                {
                    "type": "image_url",
                    "image_url": {"url": url},
                }
            )
    parts.append({"type": "text", "text": text})
    return parts


class _AdaptiveConcurrencyGate:
    """Adaptive concurrency controller bounded strictly in [min_workers, max_workers]."""

    def __init__(self, min_workers: int = 2, default_workers: int = 3, max_workers: int = 4) -> None:
        self.min_workers = max(1, int(min_workers))
        self.max_workers = max(self.min_workers, int(max_workers))
        self._limit = min(self.max_workers, max(self.min_workers, int(default_workers)))
        self._in_flight = 0
        self._success_streak = 0
        self._cond = threading.Condition()

    @property
    def current_limit(self) -> int:
        with self._cond:
            return self._limit

    def acquire(self) -> None:
        with self._cond:
            while self._in_flight >= self._limit:
                self._cond.wait(timeout=0.5)
            self._in_flight += 1

    def release(self) -> None:
        with self._cond:
            self._in_flight = max(0, self._in_flight - 1)
            self._cond.notify_all()

    def on_rate_limit(self) -> None:
        with self._cond:
            self._success_streak = 0
            if self._limit > self.min_workers:
                self._limit -= 1

    def on_success(self) -> None:
        with self._cond:
            self._success_streak += 1
            if self._success_streak >= 6 and self._limit < self.max_workers:
                self._limit += 1
                self._success_streak = 0
                self._cond.notify_all()


class SiliconFlowClient:
    """Unified SiliconFlow OpenAI-compatible multimodal client.

    All SiliconFlow API traffic across Phase 0 / 3 / 5 MUST go through this class.
    """

    def __init__(
        self,
        config_path: Optional[Union[str, Path]] = None,
        resolved_models_path: Optional[Union[str, Path]] = None,
        ledger_path: Optional[Union[str, Path]] = None,
        budget_limit_rmb: Optional[float] = None,
        max_consecutive_errors: Optional[int] = None,
        openai_client: Optional[Any] = None,
        sleep_fn: Optional[Any] = None,
    ) -> None:
        self._config = _load_yaml_config(config_path)
        api_cfg = self._config.get("api", {})
        paths_cfg = self._config.get("paths", {})

        self.base_url: str = api_cfg.get("base_url", "https://api.siliconflow.cn/v1")
        self.key_env_var: str = api_cfg.get("key_env_var", "SILICONFLOW_API_KEY")
        self.budget_limit_rmb: float = float(
            budget_limit_rmb if budget_limit_rmb is not None else api_cfg.get("budget_limit_rmb", 25.0)
        )
        self.max_consecutive_errors: int = int(
            max_consecutive_errors
            if max_consecutive_errors is not None
            else api_cfg.get("max_consecutive_errors", 10)
        )
        self.max_retries_transient: int = int(api_cfg.get("max_retries_transient", 5))
        self.backoff_base_s: float = float(api_cfg.get("backoff_base_s", 1.5))
        self.backoff_max_s: float = float(api_cfg.get("backoff_max_s", 30.0))
        self.request_timeout_s: float = float(api_cfg.get("request_timeout_s", 120.0))

        conc_cfg = api_cfg.get("concurrency", {})
        self._gate = _AdaptiveConcurrencyGate(
            min_workers=int(conc_cfg.get("min_workers", 2)),
            default_workers=int(conc_cfg.get("default_workers", 3)),
            max_workers=int(conc_cfg.get("max_workers", 4)),
        )
        self.audit_rate_cfg: Dict[str, Any] = api_cfg.get(
            "audit_judge_rate_limit",
            {"min_interval_s": 2.5, "backoff_429_min_s": 15.0, "backoff_429_max_s": 30.0},
        )
        self.pricing_table: Dict[str, Dict[str, float]] = api_cfg.get(
            "pricing_rmb_per_1m",
            {
                "deepseek-ai/DeepSeek-V4.1-Flash": {"input": 2.00, "output": 9.00},
                "deepseek-ai/DeepSeek-V4-Flash": {"input": 2.00, "output": 9.00},
                "Qwen/Qwen3.8-27B": {"input": 3.00, "output": 12.00},
                "Qwen/Qwen3-VL-32B-Instruct": {"input": 1.08, "output": 4.32},
                "Qwen/Qwen3.5-35B-A3B": {"input": 2.00, "output": 8.00},
                "zai-org/GLM-5.3-Flash": {"input": 1.08, "output": 3.60},
                "_default": {"input": 3.00, "output": 12.00},
            },
        )

        if ledger_path is not None:
            self.ledger_path = Path(ledger_path)
        else:
            rel_ledger = paths_cfg.get("usage_ledger", "outputs/api_usage_ledger.jsonl")
            p = Path(rel_ledger)
            self.ledger_path = p if p.is_absolute() else (PROJECT_ROOT / p)

        resolved = _load_resolved_models(resolved_models_path)
        self.supports_enable_thinking: Dict[str, bool] = dict(
            (resolved.get("api") or {}).get("supports_enable_thinking") or {}
        )

        self._sleep = sleep_fn or time.sleep
        self._state_lock = threading.Lock()
        self._audit_pace_lock = threading.Lock()
        self._last_audit_call_ts: float = 0.0
        self._consecutive_errors: int = 0
        self._cumulative_cost_rmb: float = self._hydrate_cumulative_cost()

        # SECURITY: Read key ONLY from environment variable; never store in files or logs.
        api_key = os.environ.get(self.key_env_var, "").strip()
        self._secret_key_for_redaction: Optional[str] = api_key or None

        if openai_client is not None:
            self._client = openai_client
        else:
            if not api_key:
                raise SiliconFlowAuthError(MISSING_KEY_DIAGNOSTIC)
            if OpenAI is None:
                raise ImportError("openai package is not installed in the active environment.")
            # CRITICAL: max_retries=0 so HTTP 401 is NEVER retried by SDK internals.
            self._client = OpenAI(
                api_key=api_key,
                base_url=self.base_url,
                timeout=self.request_timeout_s,
                max_retries=0,
            )

    @property
    def recommended_workers(self) -> int:
        return self._gate.current_limit

    @property
    def cumulative_cost_rmb(self) -> float:
        with self._state_lock:
            return round(self._cumulative_cost_rmb, 6)

    @property
    def consecutive_errors(self) -> int:
        with self._state_lock:
            return self._consecutive_errors

    def _hydrate_cumulative_cost(self) -> float:
        """Load prior cumulative cost from existing ledger to preserve budget across resumes."""
        if not self.ledger_path.exists():
            return 0.0
        total = 0.0
        try:
            with self.ledger_path.open("r", encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if not line:
                        continue
                    try:
                        rec = json.loads(line)
                        total += float(rec.get("estimated_cost_rmb", 0.0) or 0.0)
                    except json.JSONDecodeError:
                        continue
        except OSError:
            return 0.0
        return round(total, 6)

    def estimate_cost_rmb(self, model: str, prompt_tokens: int, completion_tokens: int) -> float:
        rates = self.pricing_table.get(model) or self.pricing_table.get(
            "_default", {"input": 3.00, "output": 12.00}
        )
        in_cost = (max(0, int(prompt_tokens)) / 1_000_000.0) * float(rates.get("input", 3.00))
        out_cost = (max(0, int(completion_tokens)) / 1_000_000.0) * float(rates.get("output", 12.00))
        return round(in_cost + out_cost, 6)

    def _sanitize_error(self, msg: Optional[str]) -> Optional[str]:
        if msg is None:
            return None
        clean = str(msg)
        if self._secret_key_for_redaction:
            clean = clean.replace(self._secret_key_for_redaction, "[REDACTED_KEY]")
        clean = re.sub(r"Bearer\s+\S+", "Bearer [REDACTED]", clean, flags=re.IGNORECASE)
        clean = re.sub(r"\b(sk|pk)-[A-Za-z0-9_\-]{8,}\b", "[REDACTED_KEY]", clean)
        return clean[:800]

    def _append_ledger(
        self,
        *,
        phase: str,
        call_key: str,
        model: str,
        status: str,
        http_status: Optional[int],
        prompt_tokens: int,
        completion_tokens: int,
        total_tokens: int,
        estimated_cost_rmb: float,
        latency_s: float,
        enable_thinking_sent: bool,
        error_message: Optional[str],
    ) -> float:
        """Atomically append one JSONL record (Schema 3.2) under thread + file lock."""
        self.ledger_path.parent.mkdir(parents=True, exist_ok=True)
        with self._state_lock:
            self._cumulative_cost_rmb = round(self._cumulative_cost_rmb + estimated_cost_rmb, 6)
            cum_cost = self._cumulative_cost_rmb
            record = {
                "timestamp_utc": _utc_now_iso(),
                "phase": phase,
                "call_key": call_key,
                "model": model,
                "status": status,
                "http_status": http_status,
                "prompt_tokens": int(prompt_tokens),
                "completion_tokens": int(completion_tokens),
                "total_tokens": int(total_tokens),
                "estimated_cost_rmb": round(float(estimated_cost_rmb), 6),
                "cumulative_cost_rmb": cum_cost,
                "latency_s": round(float(latency_s), 4),
                "enable_thinking_sent": bool(enable_thinking_sent),
                "error_message": self._sanitize_error(error_message),
            }
            payload = (json.dumps(record, ensure_ascii=False) + "\n").encode("utf-8")
            with self.ledger_path.open("ab") as f:
                fcntl.flock(f.fileno(), fcntl.LOCK_EX)
                try:
                    f.write(payload)
                    f.flush()
                    os.fsync(f.fileno())
                finally:
                    fcntl.flock(f.fileno(), fcntl.LOCK_UN)
            return cum_cost

    def _check_pre_call_fuses(self) -> None:
        with self._state_lock:
            if self._cumulative_cost_rmb >= self.budget_limit_rmb:
                raise SiliconFlowBudgetExceededError(
                    f"API 预算熔断触发：累计预估花费 ¥{self._cumulative_cost_rmb:.4f} "
                    f"已达到/超过软上限 ¥{self.budget_limit_rmb:.2f} RMB，已停止发起新请求。"
                )
            if self._consecutive_errors >= self.max_consecutive_errors:
                raise SiliconFlowCircuitBreakerError(
                    f"API 连续错误熔断触发：连续失败次数已达 {self._consecutive_errors} "
                    f"（上限 {self.max_consecutive_errors}），请排查网络或服务端状态。"
                )

    def _record_success_streak(self) -> None:
        with self._state_lock:
            self._consecutive_errors = 0
        self._gate.on_success()

    def _record_failure_streak(self) -> int:
        with self._state_lock:
            self._consecutive_errors += 1
            return self._consecutive_errors

    @staticmethod
    def _extract_http_status(exc: Exception) -> Optional[int]:
        status = getattr(exc, "status_code", None)
        if isinstance(status, int):
            return status
        resp = getattr(exc, "response", None)
        if resp is not None:
            sc = getattr(resp, "status_code", None)
            if isinstance(sc, int):
                return sc
        return None

    @staticmethod
    def _extract_retry_after(exc: Exception) -> Optional[float]:
        resp = getattr(exc, "response", None)
        headers = getattr(resp, "headers", None) if resp is not None else None
        if not headers:
            return None
        val = headers.get("retry-after") or headers.get("Retry-After")
        if val is None:
            return None
        try:
            return max(0.0, float(val))
        except (TypeError, ValueError):
            return None

    @staticmethod
    def _is_auth_401(exc: Exception, http_status: Optional[int]) -> bool:
        if http_status == 401:
            return True
        if openai is not None and isinstance(exc, getattr(openai, "AuthenticationError", ())):
            return True
        return False

    @staticmethod
    def _is_transient_error(exc: Exception, http_status: Optional[int]) -> bool:
        if http_status in (408, 429, 500, 502, 503, 504):
            return True
        if http_status is not None and 500 <= http_status < 600:
            return True
        if openai is not None:
            transient_types = tuple(
                t
                for t in (
                    getattr(openai, "RateLimitError", None),
                    getattr(openai, "APITimeoutError", None),
                    getattr(openai, "APIConnectionError", None),
                    getattr(openai, "InternalServerError", None),
                )
                if t is not None
            )
            if transient_types and isinstance(exc, transient_types):
                return True
        return False

    def _compute_backoff(self, attempt: int, http_status: Optional[int], phase: str, retry_after: Optional[float]) -> float:
        if phase == "eval_audit_judge" and http_status == 429:
            lo = float(self.audit_rate_cfg.get("backoff_429_min_s", 15.0))
            hi = float(self.audit_rate_cfg.get("backoff_429_max_s", 30.0))
            base = random.uniform(lo, hi)
        else:
            base = min(self.backoff_max_s, self.backoff_base_s * (2 ** attempt))
            base = base + random.uniform(0.0, max(0.5, base * 0.35))
        if retry_after is not None:
            return max(base, min(retry_after, 60.0))
        return base

    def list_models(self, phase: str = "preflight", call_key: str = "list_models") -> List[str]:
        """Call GET /v1/models with ZERO retries on HTTP 401."""
        self._check_pre_call_fuses()
        t0 = time.monotonic()
        self._gate.acquire()
        try:
            for attempt in range(self.max_retries_transient + 1):
                try:
                    resp = self._client.models.list()
                    latency_s = time.monotonic() - t0
                    data = getattr(resp, "data", resp) or []
                    model_ids = [
                        str(getattr(item, "id", item.get("id") if isinstance(item, dict) else item))
                        for item in data
                    ]
                    self._append_ledger(
                        phase=phase,
                        call_key=call_key,
                        model="_models_list",
                        status="ok",
                        http_status=200,
                        prompt_tokens=0,
                        completion_tokens=0,
                        total_tokens=0,
                        estimated_cost_rmb=0.0,
                        latency_s=latency_s,
                        enable_thinking_sent=False,
                        error_message=None,
                    )
                    self._record_success_streak()
                    return model_ids
                except Exception as exc:
                    http_status = self._extract_http_status(exc)
                    latency_s = time.monotonic() - t0
                    if self._is_auth_401(exc, http_status):
                        # STRICT: ZERO retries on HTTP 401
                        self._append_ledger(
                            phase=phase,
                            call_key=call_key,
                            model="_models_list",
                            status="error",
                            http_status=401,
                            prompt_tokens=0,
                            completion_tokens=0,
                            total_tokens=0,
                            estimated_cost_rmb=0.0,
                            latency_s=latency_s,
                            enable_thinking_sent=False,
                            error_message=AUTH_401_DIAGNOSTIC,
                        )
                        self._record_failure_streak()
                        raise SiliconFlowAuthError(AUTH_401_DIAGNOSTIC) from exc

                    if self._is_transient_error(exc, http_status) and attempt < self.max_retries_transient:
                        if http_status == 429:
                            self._gate.on_rate_limit()
                        delay = self._compute_backoff(attempt, http_status, phase, self._extract_retry_after(exc))
                        self._sleep(delay)
                        continue

                    self._append_ledger(
                        phase=phase,
                        call_key=call_key,
                        model="_models_list",
                        status="error",
                        http_status=http_status,
                        prompt_tokens=0,
                        completion_tokens=0,
                        total_tokens=0,
                        estimated_cost_rmb=0.0,
                        latency_s=latency_s,
                        enable_thinking_sent=False,
                        error_message=str(exc),
                    )
                    err_cnt = self._record_failure_streak()
                    if err_cnt >= self.max_consecutive_errors:
                        raise SiliconFlowCircuitBreakerError(
                            f"API 连续错误熔断触发（{err_cnt} 次）：{self._sanitize_error(str(exc))}"
                        ) from exc
                    raise SiliconFlowAPIError(
                        f"GET /v1/models failed (status={http_status}): {self._sanitize_error(str(exc))}",
                        http_status=http_status,
                    ) from exc
        finally:
            self._gate.release()
        raise SiliconFlowAPIError("Unexpected termination in list_models")

    def chat_completion(
        self,
        *,
        model: str,
        messages: List[Dict[str, Any]],
        phase: str,
        call_key: str,
        temperature: float = 0.2,
        top_p: Optional[float] = None,
        max_tokens: int = 2048,
        enable_thinking: Optional[bool] = False,
        force_enable_thinking_param: bool = False,
        response_format: Optional[Dict[str, Any]] = None,
        extra_body: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Execute a multimodal/text chat completion with full fuse & ledger accounting.

        Args:
            model: SiliconFlow model ID.
            messages: OpenAI-compatible message list (supports base64 image_url blocks).
            phase: Ledger phase tag (preflight | teacher_refine | gate2_judge | eval_main_judge | eval_audit_judge).
            call_key: Unique idempotency/trace identifier.
            temperature: Sampling temperature.
            top_p: Optional nucleus sampling parameter.
            max_tokens: Max completion tokens.
            enable_thinking: Desired enable_thinking flag. Sent only if model is known to
                support it (via configs/resolved_models.json) OR force_enable_thinking_param=True.
                Pass None to omit enable_thinking completely.
            force_enable_thinking_param: Used by Phase 0 preflight probe to explicitly test
                whether extra_body={"enable_thinking": False} is accepted by a candidate model.
            response_format: Optional OpenAI response_format dict.
            extra_body: Optional additional extra_body keys.
        """
        self._check_pre_call_fuses()

        # Gentle pacing for free-tier audit judge to avoid unnecessary 429s
        if phase == "eval_audit_judge":
            min_interval = float(self.audit_rate_cfg.get("min_interval_s", 2.5))
            with self._audit_pace_lock:
                elapsed = time.monotonic() - self._last_audit_call_ts
                if self._last_audit_call_ts > 0 and elapsed < min_interval:
                    self._sleep(min_interval - elapsed)
                self._last_audit_call_ts = time.monotonic()

        req_kwargs: Dict[str, Any] = {
            "model": model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
        }
        if top_p is not None:
            req_kwargs["top_p"] = top_p
        if response_format is not None:
            req_kwargs["response_format"] = response_format

        merged_extra_body: Dict[str, Any] = dict(extra_body or {})
        enable_thinking_sent = False
        if enable_thinking is not None:
            should_send = force_enable_thinking_param or bool(self.supports_enable_thinking.get(model, False))
            if should_send:
                merged_extra_body["enable_thinking"] = bool(enable_thinking)
                enable_thinking_sent = True
        if merged_extra_body:
            req_kwargs["extra_body"] = merged_extra_body

        t0 = time.monotonic()
        self._gate.acquire()
        try:
            for attempt in range(self.max_retries_transient + 1):
                try:
                    resp = self._client.chat.completions.create(**req_kwargs)
                    latency_s = time.monotonic() - t0

                    choices = getattr(resp, "choices", None) or []
                    msg_obj = getattr(choices[0], "message", None) if choices else None
                    finish_reason = getattr(choices[0], "finish_reason", None) if choices else None
                    content = (getattr(msg_obj, "content", None) or "") if msg_obj is not None else ""
                    reasoning_content = (
                        getattr(msg_obj, "reasoning_content", None) if msg_obj is not None else None
                    )

                    usage = getattr(resp, "usage", None)
                    prompt_tokens = int(getattr(usage, "prompt_tokens", 0) or 0) if usage is not None else 0
                    completion_tokens = (
                        int(getattr(usage, "completion_tokens", 0) or 0) if usage is not None else 0
                    )
                    total_tokens = (
                        int(getattr(usage, "total_tokens", 0) or (prompt_tokens + completion_tokens))
                        if usage is not None
                        else (prompt_tokens + completion_tokens)
                    )

                    est_cost = self.estimate_cost_rmb(model, prompt_tokens, completion_tokens)
                    cum_cost = self._append_ledger(
                        phase=phase,
                        call_key=call_key,
                        model=model,
                        status="ok",
                        http_status=200,
                        prompt_tokens=prompt_tokens,
                        completion_tokens=completion_tokens,
                        total_tokens=total_tokens,
                        estimated_cost_rmb=est_cost,
                        latency_s=latency_s,
                        enable_thinking_sent=enable_thinking_sent,
                        error_message=None,
                    )
                    self._record_success_streak()

                    result = {
                        "content": content,
                        "reasoning_content": reasoning_content,
                        "model": getattr(resp, "model", model) or model,
                        "finish_reason": finish_reason,
                        "prompt_tokens": prompt_tokens,
                        "completion_tokens": completion_tokens,
                        "total_tokens": total_tokens,
                        "estimated_cost_rmb": est_cost,
                        "cumulative_cost_rmb": cum_cost,
                        "latency_s": round(latency_s, 4),
                        "enable_thinking_sent": enable_thinking_sent,
                        "http_status": 200,
                    }

                    if cum_cost >= self.budget_limit_rmb:
                        raise SiliconFlowBudgetExceededError(
                            f"API 预算熔断触发：本次调用后累计预估花费 ¥{cum_cost:.4f} "
                            f"已达到/超过软上限 ¥{self.budget_limit_rmb:.2f} RMB。"
                        )
                    return result

                except SiliconFlowBudgetExceededError:
                    raise

                except Exception as exc:
                    http_status = self._extract_http_status(exc)
                    latency_s = time.monotonic() - t0

                    if self._is_auth_401(exc, http_status):
                        # STRICT: ZERO retries on HTTP 401
                        self._append_ledger(
                            phase=phase,
                            call_key=call_key,
                            model=model,
                            status="error",
                            http_status=401,
                            prompt_tokens=0,
                            completion_tokens=0,
                            total_tokens=0,
                            estimated_cost_rmb=0.0,
                            latency_s=latency_s,
                            enable_thinking_sent=enable_thinking_sent,
                            error_message=AUTH_401_DIAGNOSTIC,
                        )
                        self._record_failure_streak()
                        raise SiliconFlowAuthError(AUTH_401_DIAGNOSTIC) from exc

                    if self._is_transient_error(exc, http_status) and attempt < self.max_retries_transient:
                        if http_status == 429:
                            self._gate.on_rate_limit()
                        delay = self._compute_backoff(attempt, http_status, phase, self._extract_retry_after(exc))
                        self._sleep(delay)
                        continue

                    self._append_ledger(
                        phase=phase,
                        call_key=call_key,
                        model=model,
                        status="error",
                        http_status=http_status,
                        prompt_tokens=0,
                        completion_tokens=0,
                        total_tokens=0,
                        estimated_cost_rmb=0.0,
                        latency_s=latency_s,
                        enable_thinking_sent=enable_thinking_sent,
                        error_message=str(exc),
                    )
                    err_cnt = self._record_failure_streak()
                    if err_cnt >= self.max_consecutive_errors:
                        raise SiliconFlowCircuitBreakerError(
                            f"API 连续错误熔断触发（{err_cnt} 次）：{self._sanitize_error(str(exc))}"
                        ) from exc
                    raise SiliconFlowAPIError(
                        f"chat.completions.create failed for {model} (status={http_status}): "
                        f"{self._sanitize_error(str(exc))}",
                        http_status=http_status,
                    ) from exc
        finally:
            self._gate.release()

        raise SiliconFlowAPIError(f"Unexpected termination in chat_completion for {model}")


def _run_offline_self_test() -> None:
    """Offline unit self-test verifying 401 zero-retry, 429 backoff, budget & error fuses."""
    import tempfile
    from types import SimpleNamespace
    import unittest

    class _FakeHTTPError(Exception):
        def __init__(self, msg: str, status_code: int) -> None:
            super().__init__(msg)
            self.status_code = status_code

    def _make_ok_response(content: str, prompt_tokens: int, completion_tokens: int, model: str) -> Any:
        return SimpleNamespace(
            model=model,
            choices=[
                SimpleNamespace(
                    finish_reason="stop",
                    message=SimpleNamespace(content=content, reasoning_content=None),
                )
            ],
            usage=SimpleNamespace(
                prompt_tokens=prompt_tokens,
                completion_tokens=completion_tokens,
                total_tokens=prompt_tokens + completion_tokens,
            ),
        )

    class TestSiliconFlowClientOffline(unittest.TestCase):
        def test_missing_key_raises_auth_error(self) -> None:
            old = os.environ.pop("SILICONFLOW_API_KEY", None)
            try:
                with tempfile.TemporaryDirectory() as td:
                    with self.assertRaises(SiliconFlowAuthError):
                        SiliconFlowClient(ledger_path=Path(td) / "ledger.jsonl")
            finally:
                if old is not None:
                    os.environ["SILICONFLOW_API_KEY"] = old

        def test_401_zero_retries_and_no_key_leak(self) -> None:
            calls = {"count": 0}

            def fail_401(**kwargs: Any) -> Any:
                calls["count"] += 1
                raise _FakeHTTPError("401 Invalid token Bearer sk-FAKE_TEST_VALUE_12345678", 401)

            fake_sdk = SimpleNamespace(
                chat=SimpleNamespace(completions=SimpleNamespace(create=fail_401)),
                models=SimpleNamespace(list=lambda: (_ for _ in ()).throw(_FakeHTTPError("401", 401))),
            )
            with tempfile.TemporaryDirectory() as td:
                ledger = Path(td) / "ledger.jsonl"
                client = SiliconFlowClient(
                    ledger_path=ledger,
                    openai_client=fake_sdk,
                    sleep_fn=lambda _: None,
                )
                with self.assertRaises(SiliconFlowAuthError) as ctx:
                    client.chat_completion(
                        model="deepseek-ai/DeepSeek-V4.1-Flash",
                        messages=[{"role": "user", "content": "hi"}],
                        phase="preflight",
                        call_key="test_401",
                    )
                self.assertEqual(calls["count"], 1, "HTTP 401 MUST trigger ZERO retries")
                self.assertIn("401", str(ctx.exception))
                raw_ledger = ledger.read_text(encoding="utf-8")
                self.assertNotIn("FAKE_TEST_VALUE", raw_ledger)
                rec = json.loads(raw_ledger.strip())
                self.assertEqual(rec["http_status"], 401)
                self.assertEqual(rec["status"], "error")

        def test_429_backoff_retries_then_succeeds(self) -> None:
            calls = {"count": 0}
            sleeps: List[float] = []

            def flaky_create(**kwargs: Any) -> Any:
                calls["count"] += 1
                if calls["count"] <= 2:
                    raise _FakeHTTPError("Rate limit exceeded", 429)
                return _make_ok_response("Blue 7", 100, 20, kwargs["model"])

            fake_sdk = SimpleNamespace(
                chat=SimpleNamespace(completions=SimpleNamespace(create=flaky_create)),
                models=SimpleNamespace(list=lambda: SimpleNamespace(data=[])),
            )
            with tempfile.TemporaryDirectory() as td:
                ledger = Path(td) / "ledger.jsonl"
                client = SiliconFlowClient(
                    ledger_path=ledger,
                    openai_client=fake_sdk,
                    sleep_fn=lambda s: sleeps.append(s),
                )
                res = client.chat_completion(
                    model="Qwen/Qwen3-VL-32B-Instruct",
                    messages=[{"role": "user", "content": "describe"}],
                    phase="preflight",
                    call_key="test_429",
                )
                self.assertEqual(calls["count"], 3)
                self.assertEqual(len(sleeps), 2)
                self.assertEqual(res["content"], "Blue 7")
                self.assertEqual(client.recommended_workers, 2)

        def test_budget_fuse_and_hydration(self) -> None:
            def ok_create(**kwargs: Any) -> Any:
                # 1M output tokens on DeepSeek-V4.1-Flash = 9.0 RMB
                return _make_ok_response("ok", 500_000, 1_000_000, kwargs["model"])

            fake_sdk = SimpleNamespace(
                chat=SimpleNamespace(completions=SimpleNamespace(create=ok_create)),
                models=SimpleNamespace(list=lambda: SimpleNamespace(data=[])),
            )
            with tempfile.TemporaryDirectory() as td:
                ledger = Path(td) / "ledger.jsonl"
                client = SiliconFlowClient(
                    ledger_path=ledger,
                    budget_limit_rmb=15.0,
                    openai_client=fake_sdk,
                    sleep_fn=lambda _: None,
                )
                # First call: 0.5M * 2.0 + 1.0M * 9.0 = 10.0 RMB (< 15.0)
                r1 = client.chat_completion(
                    model="deepseek-ai/DeepSeek-V4.1-Flash",
                    messages=[{"role": "user", "content": "a"}],
                    phase="teacher_refine",
                    call_key="b1",
                )
                self.assertAlmostEqual(r1["cumulative_cost_rmb"], 10.0, places=4)
                # Second call pushes to 20.0 RMB >= 15.0 -> fuse triggers
                with self.assertRaises(SiliconFlowBudgetExceededError):
                    client.chat_completion(
                        model="deepseek-ai/DeepSeek-V4.1-Flash",
                        messages=[{"role": "user", "content": "b"}],
                        phase="teacher_refine",
                        call_key="b2",
                    )
                # Fresh client instance hydrates 20.0 RMB and immediately blocks before calling SDK
                client2 = SiliconFlowClient(
                    ledger_path=ledger,
                    budget_limit_rmb=15.0,
                    openai_client=fake_sdk,
                    sleep_fn=lambda _: None,
                )
                self.assertAlmostEqual(client2.cumulative_cost_rmb, 20.0, places=4)
                with self.assertRaises(SiliconFlowBudgetExceededError):
                    client2.chat_completion(
                        model="deepseek-ai/DeepSeek-V4.1-Flash",
                        messages=[{"role": "user", "content": "c"}],
                        phase="teacher_refine",
                        call_key="b3",
                    )

        def test_consecutive_errors_circuit_breaker(self) -> None:
            def fail_400(**kwargs: Any) -> Any:
                raise _FakeHTTPError("Bad request", 400)

            fake_sdk = SimpleNamespace(
                chat=SimpleNamespace(completions=SimpleNamespace(create=fail_400)),
                models=SimpleNamespace(list=lambda: SimpleNamespace(data=[])),
            )
            with tempfile.TemporaryDirectory() as td:
                ledger = Path(td) / "ledger.jsonl"
                client = SiliconFlowClient(
                    ledger_path=ledger,
                    max_consecutive_errors=3,
                    openai_client=fake_sdk,
                    sleep_fn=lambda _: None,
                )
                for i in range(2):
                    with self.assertRaises(SiliconFlowAPIError):
                        client.chat_completion(
                            model="Qwen/Qwen3-VL-32B-Instruct",
                            messages=[{"role": "user", "content": "x"}],
                            phase="gate2_judge",
                            call_key=f"e{i}",
                        )
                with self.assertRaises(SiliconFlowCircuitBreakerError):
                    client.chat_completion(
                        model="Qwen/Qwen3-VL-32B-Instruct",
                        messages=[{"role": "user", "content": "x"}],
                        phase="gate2_judge",
                        call_key="e2",
                    )

    suite = unittest.defaultTestLoader.loadTestsFromTestCase(TestSiliconFlowClientOffline)
    runner = unittest.TextTestRunner(verbosity=2)
    res = runner.run(suite)
    if not res.wasSuccessful():
        raise SystemExit(1)


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="SiliconFlowClient utilities & offline self-test")
    parser.add_argument("--self-test", action="store_true", help="Run offline mock unit tests")
    args = parser.parse_args()
    if args.self_test:
        _run_offline_self_test()
    else:
        parser.print_help()
