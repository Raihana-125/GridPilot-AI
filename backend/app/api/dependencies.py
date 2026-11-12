
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from sqlalchemy.orm import Session

import jwt

from app.database.connection import SessionLocal
from app.models.user import User
from app.core.security import decode_access_token


bearer_scheme = HTTPBearer(auto_error=False)


# Database session dependency
def get_db():

    db = SessionLocal()

    try:
        yield db

    finally:
        db.close()


# Identify currently authenticated user
def get_current_user(

    credentials: HTTPAuthorizationCredentials = Depends(
        bearer_scheme
    ),

    db: Session = Depends(get_db)

):

     # Check missing token
    if credentials is None:

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
            headers={"WWW-Authenticate": "Bearer"}
        )

    token = credentials.credentials

    try:

        payload = decode_access_token(token)

        user_id = payload.get("sub")

        if user_id is None:
            raise ValueError("Invalid token subject")

        user_id = int(user_id)

    except (jwt.InvalidTokenError, ValueError, TypeError):

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token",
            headers={"WWW-Authenticate": "Bearer"}
        )

    # Find user in database
    user = db.query(User).filter(
        User.id == user_id
    ).first()

    if user is None or not user.is_active:

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or account inactive"
        )

    return user