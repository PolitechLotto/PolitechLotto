"""Dev only: prints an HS256 access token shaped like the ones auth issues, for trying
the API through the gateway before auth's login endpoint is merged.

    python3 scripts/dev_token.py [player|admin] [user_id]
"""

import base64
import hashlib
import hmac
import json
import os
import sys
import time
import uuid

DEV_JWT_SECRET = "politechlotto-dev-secret-change-me-in-production"
DEMO_USERS = {
    "player": "b0000000-0000-0000-0000-000000000001",
    "admin": "a1000000-0000-0000-0000-000000000001",
}


def _b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def main() -> None:
    role = sys.argv[1] if len(sys.argv) > 1 else "player"
    user_id = sys.argv[2] if len(sys.argv) > 2 else DEMO_USERS[role]
    now = int(time.time())
    header = {"alg": "HS256", "typ": "JWT"}
    claims = {
        "iss": "politechlotto-auth",
        "sub": user_id,
        "username": f"demo_{role}",
        "role": role,
        "iat": now,
        "exp": now + 3600,
        "jti": str(uuid.uuid4()),
    }
    signing_input = ".".join(
        _b64(json.dumps(part, separators=(",", ":")).encode())
        for part in (header, claims)
    )
    secret = os.environ.get("JWT_SECRET") or DEV_JWT_SECRET
    signature = hmac.new(secret.encode(), signing_input.encode(), hashlib.sha256)
    print(f"{signing_input}.{_b64(signature.digest())}")


main()
