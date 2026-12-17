import logging
import time
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.api.deps import DbSession
from app.api.router import api_router
from app.authz import get_policy_engine
from app.core.config import settings
from app.core.handlers import error_response, register_exception_handlers
from app.core.logging import request_id_ctx, setup_logging

setup_logging(settings.log_level)
logger = logging.getLogger("app")


@asynccontextmanager
async def lifespan(app: FastAPI):
    get_policy_engine()  # fail fast if the policy file is invalid
    if settings.is_production and settings.jwt_secret_key == "change-me-in-production":
        logger.warning("JWT_SECRET_KEY is using the insecure default value!")
    logger.info("Started %s (%s)", settings.app_name, settings.environment)
    yield


def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.app_name,
        version="1.0.0",
        description="Lightweight project management API (projects, tasks, policy-based authorization).",
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=["X-Request-ID"],
    )

    @app.middleware("http")
    async def request_context(request: Request, call_next):
        rid = request.headers.get("X-Request-ID") or uuid.uuid4().hex[:12]
        token = request_id_ctx.set(rid)
        start = time.perf_counter()
        try:
            response = await call_next(request)
            response.headers["X-Request-ID"] = rid
            logger.info("%s %s -> %s (%.1f ms)", request.method, request.url.path, response.status_code,
                        (time.perf_counter() - start) * 1000)
            return response
        finally:
            request_id_ctx.reset(token)

    register_exception_handlers(app)
    app.include_router(api_router, prefix=settings.api_v1_prefix)

    @app.get("/health", tags=["Health"])
    def health(db: DbSession):
        try:
            db.execute(text("SELECT 1"))
        except Exception:
            logger.exception("Health check failed")
            return error_response(503, "unhealthy", "Database unavailable")
        return {"status": "ok"}

    return app


app = create_app()
