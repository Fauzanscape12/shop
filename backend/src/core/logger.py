"""
Logging Configuration
"""
import sys
from loguru import logger as loguru_logger

# Store setup state
_logging_setup = False


def setup_logging():
    """
    Setup application logging
    """
    global _logging_setup

    # Only setup once
    if _logging_setup:
        return

    # Remove default handler
    loguru_logger.remove()

    # Add console handler
    loguru_logger.add(
        sys.stdout,
        format="<green>{time:YYYY-MM-DD HH:mm:ss}</green> | <level>{level: <8}</level> | <level>{message}</level>",
        level="INFO",
        colorize=True,
    )

    # Add file handler
    try:
        loguru_logger.add(
            "logs/app.log",
            rotation="500 MB",
            retention="10 days",
            compression="zip",
            format="{time:YYYY-MM-DD HH:mm:ss} | {level: <8} | {message}",
            level="INFO",
            enqueue=True,
        )
    except:
        pass  # Ignore if logs directory doesn't exist yet

    _logging_setup = True


# Create logger wrapper for backward compatibility
class Logger:
    """Logger wrapper for backward compatibility"""
    def __getattr__(self, name):
        return getattr(loguru_logger, name)


logger = Logger()


def get_logger():
    """Get the actual loguru logger"""
    return loguru_logger
