from datetime import datetime, timezone


def utcnow() -> datetime:
    """Naive UTC timestamp (MySQL DATETIME columns are stored timezone-less, always UTC)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)
