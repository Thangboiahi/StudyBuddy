"""
Study Buddy Python SDK (v1)
Dependency-free Python 3.10+ SDK for Study Buddy Public REST API (/api/v1/*)
using only the Python standard library (urllib.request, hmac, hashlib, json, time).
"""

from __future__ import annotations

import hashlib
import hmac
import json
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from typing import Any, Callable, Dict, List, Optional, Sequence, Tuple


@dataclass(frozen=True)
class StudyBuddyApiError(Exception):
    status: int
    code: str
    message: str
    details: Optional[Dict[str, Any]] = None
    rate_limit_remaining: Optional[int] = None
    rate_limit_reset_at: Optional[str] = None
    retry_after_seconds: Optional[int] = None

    def __str__(self) -> str:
        return f"[{self.status} {self.code}] {self.message}"


class StudyBuddyClient:
    """Dependency-free Python client for Study Buddy Public REST API v1 (/api/v1/*)."""

    def __init__(
        self,
        base_url: str,
        access_token: Optional[str] = None,
        timeout_seconds: float = 15.0,
        transport: Optional[
            Callable[[str, str, Dict[str, str], Optional[bytes]], Tuple[int, Dict[str, str], bytes]]
        ] = None,
    ) -> None:
        cleaned = base_url.strip().rstrip("/")
        if not cleaned:
            raise ValueError("base_url cannot be empty.")
        self.base_url = cleaned
        self.access_token = access_token.strip() if access_token else None
        self.timeout_seconds = timeout_seconds
        self._transport = transport

    def set_access_token(self, token: Optional[str]) -> None:
        self.access_token = token.strip() if token else None

    def exchange_client_credentials(
        self,
        client_id: str,
        client_secret: str,
        app_id: Optional[str] = None,
        scopes: Optional[Sequence[str]] = None,
        ttl_seconds: Optional[int] = None,
    ) -> Dict[str, Any]:
        payload: Dict[str, Any] = {
            "grant_type": "client_credentials",
            "client_id": client_id,
            "client_secret": client_secret,
        }
        if app_id:
            payload["app_id"] = app_id
        if scopes:
            payload["scope"] = " ".join(scopes)
        if ttl_seconds is not None:
            payload["ttl_seconds"] = ttl_seconds

        response = self._request("POST", "/api/v1/oauth/token", body=payload, skip_auth=True)
        token = response.get("access_token")
        if isinstance(token, str) and token:
            self.access_token = token
        return response

    def exchange_authorization_code(
        self,
        client_id: str,
        code: str,
        redirect_uri: str,
        code_verifier: str,
        client_secret: Optional[str] = None,
        app_id: Optional[str] = None,
        ttl_seconds: Optional[int] = None,
    ) -> Dict[str, Any]:
        payload: Dict[str, Any] = {
            "grant_type": "authorization_code",
            "client_id": client_id,
            "code": code,
            "redirect_uri": redirect_uri,
            "code_verifier": code_verifier,
        }
        if client_secret:
            payload["client_secret"] = client_secret
        if app_id:
            payload["app_id"] = app_id
        if ttl_seconds is not None:
            payload["ttl_seconds"] = ttl_seconds

        response = self._request("POST", "/api/v1/oauth/token", body=payload, skip_auth=True)
        token = response.get("access_token")
        if isinstance(token, str) and token:
            self.access_token = token
        return response

    def list_syllabuses(
        self,
        syllabus_id: Optional[str] = None,
        visibility: Optional[str] = None,
    ) -> Dict[str, Any]:
        params: Dict[str, str] = {}
        if syllabus_id:
            params["id"] = syllabus_id
        if visibility:
            params["visibility"] = visibility
        return self._request("GET", "/api/v1/syllabuses", query=params)

    def list_study_plans(
        self,
        instance_id: Optional[str] = None,
        source_plan_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        params: Dict[str, str] = {}
        if instance_id:
            params["instanceId"] = instance_id
        if source_plan_id:
            params["sourcePlanId"] = source_plan_id
        return self._request("GET", "/api/v1/study-plans", query=params)

    def create_study_plan(
        self,
        payload: Dict[str, Any],
        idempotency_key: Optional[str] = None,
    ) -> Dict[str, Any]:
        return self._request(
            "POST",
            "/api/v1/study-plans",
            body=payload,
            idempotency_key=idempotency_key,
        )

    def list_tests(
        self,
        test_id: Optional[str] = None,
        snapshot_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        params: Dict[str, str] = {}
        if test_id:
            params["testId"] = test_id
        if snapshot_id:
            params["snapshotId"] = snapshot_id
        return self._request("GET", "/api/v1/tests", query=params)

    def create_test(
        self,
        payload: Dict[str, Any],
        idempotency_key: Optional[str] = None,
    ) -> Dict[str, Any]:
        return self._request(
            "POST",
            "/api/v1/tests",
            body=payload,
            idempotency_key=idempotency_key,
        )

    def start_attempt(
        self,
        published_snapshot_id: str,
        mode: str = "examination",
        auto_start_from_lobby: bool = True,
        idempotency_key: Optional[str] = None,
    ) -> Dict[str, Any]:
        return self._request(
            "POST",
            "/api/v1/test-attempts",
            body={
                "action": "start",
                "publishedSnapshotId": published_snapshot_id,
                "mode": mode,
                "autoStartFromLobby": auto_start_from_lobby,
            },
            idempotency_key=idempotency_key,
        )

    def submit_attempt(
        self,
        attempt_id: str,
        idempotency_key: Optional[str] = None,
    ) -> Dict[str, Any]:
        return self._request(
            "POST",
            "/api/v1/test-attempts",
            body={
                "action": "submit",
                "attemptId": attempt_id,
            },
            idempotency_key=idempotency_key,
        )

    def get_result(self, attempt_id: str) -> Dict[str, Any]:
        return self._request("GET", "/api/v1/results", query={"attemptId": attempt_id})

    def get_analytics(self) -> Dict[str, Any]:
        return self._request("GET", "/api/v1/analytics")

    def register_webhook(
        self,
        url: str,
        subscribed_events: Sequence[str],
        idempotency_key: Optional[str] = None,
    ) -> Dict[str, Any]:
        return self._request(
            "POST",
            "/api/v1/webhooks",
            body={
                "action": "register",
                "url": url,
                "subscribedEvents": list(subscribed_events),
            },
            idempotency_key=idempotency_key,
        )

    def _request(
        self,
        method: str,
        path: str,
        query: Optional[Dict[str, str]] = None,
        body: Optional[Dict[str, Any]] = None,
        idempotency_key: Optional[str] = None,
        skip_auth: bool = False,
    ) -> Dict[str, Any]:
        url = f"{self.base_url}{path}"
        if query:
            qs = urllib.parse.urlencode(query)
            url = f"{url}?{qs}"

        headers: Dict[str, str] = {"Accept": "application/json"}
        if not skip_auth:
            if not self.access_token:
                raise StudyBuddyApiError(
                    status=401,
                    code="UNAUTHORIZED",
                    message="StudyBuddyClient has no active Bearer access token.",
                )
            headers["Authorization"] = f"Bearer {self.access_token}"

        if idempotency_key:
            headers["Idempotency-Key"] = idempotency_key

        raw_body: Optional[bytes] = None
        if body is not None:
            headers["Content-Type"] = "application/json"
            raw_body = json.dumps(body).encode("utf-8")

        if self._transport is not None:
            status, res_headers, res_bytes = self._transport(method, url, headers, raw_body)
        else:
            req = urllib.request.Request(url, data=raw_body, headers=headers, method=method)
            try:
                with urllib.request.urlopen(req, timeout=self.timeout_seconds) as resp:
                    status = resp.status
                    res_headers = {k.lower(): v for k, v in resp.headers.items()}
                    res_bytes = resp.read()
            except urllib.error.HTTPError as err:
                status = err.code
                res_headers = {k.lower(): v for k, v in err.headers.items()} if err.headers else {}
                res_bytes = err.read()

        payload: Dict[str, Any] = {}
        if res_bytes:
            try:
                payload = json.loads(res_bytes.decode("utf-8"))
            except ValueError:
                payload = {}

        if status < 200 or status >= 300:
            err_obj = payload.get("error") if isinstance(payload, dict) else None
            code = err_obj.get("code", f"HTTP_{status}") if isinstance(err_obj, dict) else f"HTTP_{status}"
            msg = (
                err_obj.get("message", f"Request failed with status {status}")
                if isinstance(err_obj, dict)
                else f"Request failed with status {status}"
            )
            details = err_obj.get("details") if isinstance(err_obj, dict) else None
            rem_raw = res_headers.get("x-ratelimit-remaining")
            retry_raw = res_headers.get("retry-after")
            raise StudyBuddyApiError(
                status=status,
                code=code,
                message=msg,
                details=details,
                rate_limit_remaining=int(rem_raw) if rem_raw and rem_raw.isdigit() else None,
                rate_limit_reset_at=res_headers.get("x-ratelimit-reset"),
                retry_after_seconds=int(retry_raw) if retry_raw and retry_raw.isdigit() else None,
            )

        return payload


def verify_webhook_signature(
    signing_secret: str,
    payload_json: str,
    signature_header: str,
    tolerance_seconds: int = 300,
    now_unix_seconds: Optional[int] = None,
) -> Dict[str, Any]:
    """
    Verifies the X-StudyBuddy-Signature header (t=<unixSeconds>,v1=<hmacSha256Hex>)
    using hmac.compare_digest and a replay tolerance window (default 300s).
    """
    if not signing_secret or not signature_header:
        return {
            "valid": False,
            "reason": "MALFORMED_HEADER",
            "timestamp_seconds": None,
        }

    timestamp_str: Optional[str] = None
    signature_hex: Optional[str] = None
    for part in signature_header.split(","):
        cleaned = part.strip()
        if cleaned.startswith("t="):
            timestamp_str = cleaned[2:]
        elif cleaned.startswith("v1="):
            signature_hex = cleaned[3:]

    if (
        not timestamp_str
        or not signature_hex
        or not timestamp_str.isdigit()
        or len(signature_hex) != 64
    ):
        return {
            "valid": False,
            "reason": "MALFORMED_HEADER",
            "timestamp_seconds": None,
        }

    timestamp_seconds = int(timestamp_str)
    current_seconds = now_unix_seconds if now_unix_seconds is not None else int(time.time())
    if abs(current_seconds - timestamp_seconds) > tolerance_seconds:
        return {
            "valid": False,
            "reason": "TIMESTAMP_OUT_OF_TOLERANCE",
            "timestamp_seconds": timestamp_seconds,
        }

    signed_content = f"{timestamp_seconds}.{payload_json}".encode("utf-8")
    expected_hex = hmac.new(
        signing_secret.encode("utf-8"),
        signed_content,
        hashlib.sha256,
    ).hexdigest()

    if not hmac.compare_digest(expected_hex, signature_hex.lower()):
        return {
            "valid": False,
            "reason": "SIGNATURE_MISMATCH",
            "timestamp_seconds": timestamp_seconds,
        }

    return {
        "valid": True,
        "reason": "VALID",
        "timestamp_seconds": timestamp_seconds,
    }
