"""Logins and gym signup (with business checks and duplicate-trial detection)."""
import hashlib
import math
import re
import secrets
import unicodedata
from datetime import timedelta

from django.contrib.auth.hashers import check_password, make_password
from django.db import IntegrityError, transaction

from ..http import ApiError
from ..models import AuthUser, Gym, PasswordReset, Profile, utcnow
from . import alerts, platform

DUMMY_HASH = make_password("unquyt-timing-equaliser")


MAX_FAILED_LOGINS = 5
LOCK_MINUTES = 15


def _locked_message(until) -> str:
    mins = max(1, math.ceil((until - utcnow()).total_seconds() / 60))
    return (f"Too many wrong passwords. For your safety this login is locked for {mins} more "
            f"minute{'s' if mins != 1 else ''}. Use \u201cForgot password?\u201d if you can't remember it.")


def authenticate(email: str, password: str, ip: str = "") -> AuthUser | None:
    """Checks the password. After 5 wrong tries in a row the login locks for 15 minutes."""
    user = AuthUser.objects.filter(email=(email or "").strip().lower()).first()
    if not user:
        check_password(password or "", DUMMY_HASH)  # same timing whether or not the email exists
        return None
    if user.locked_until and user.locked_until > utcnow():
        raise ApiError(429, _locked_message(user.locked_until), code="locked")

    def upgrade(raw):  # bcrypt (from Supabase) -> PBKDF2 on first good login
        AuthUser.objects.filter(id=user.id).update(password_hash=make_password(raw), updated_at=utcnow())

    if not check_password(password or "", user.password_hash, setter=upgrade):
        with transaction.atomic():
            u = AuthUser.objects.select_for_update().get(id=user.id)
            u.failed_logins += 1
            fields = ["failed_logins"]
            if u.failed_logins >= MAX_FAILED_LOGINS:
                u.failed_logins, u.locked_until = 0, utcnow() + timedelta(minutes=LOCK_MINUTES)
                fields.append("locked_until")
            u.save(update_fields=fields)
        if "locked_until" in fields:
            raise ApiError(429, _locked_message(u.locked_until), code="locked")
        return None
    AuthUser.objects.filter(id=user.id).update(last_login_at=utcnow(), last_login_ip=(ip or None), failed_logins=0, locked_until=None)
    return user


RESET_HOURS = 1


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def start_password_reset(email: str) -> tuple[AuthUser, str] | None:
    """A one-time reset token for this email, or None (unknown email, or too many requests)."""
    user = AuthUser.objects.filter(email=(email or "").strip().lower()).first()
    if not user:
        return None
    recent = PasswordReset.objects.filter(user_id=user.id, created_at__gte=utcnow() - timedelta(hours=1)).count()
    if recent >= 3:
        return None
    token = secrets.token_urlsafe(32)
    PasswordReset.objects.create(user_id=user.id, token_hash=_hash_token(token), expires_at=utcnow() + timedelta(hours=RESET_HOURS))
    return user, token


def finish_password_reset(token: str, password: str) -> AuthUser:
    validate_password(password)
    with transaction.atomic():
        r = PasswordReset.objects.select_for_update().filter(token_hash=_hash_token(token or "")).first()
        if not r or r.used_at or r.expires_at < utcnow():
            raise ApiError(400, "This reset link has expired or was already used. Ask for a new one.", code="bad_token")
        user = AuthUser.objects.get(id=r.user_id)
        set_password(user, password)  # also signs out every device
        AuthUser.objects.filter(id=user.id).update(failed_logins=0, locked_until=None)
        PasswordReset.objects.filter(user_id=user.id, used_at=None).update(used_at=utcnow())
    return user


def validate_password(pw: str) -> None:
    if len(pw or "") < 8:
        raise ApiError(400, "Password must be at least 8 characters.", {"password": ["At least 8 characters."]})


def create_login(email: str, password: str) -> AuthUser:
    validate_password(password)
    try:
        with transaction.atomic():
            return AuthUser.objects.create(email=email.strip().lower(), password_hash=make_password(password))
    except IntegrityError:
        raise ApiError(409, "This email already has an UnQuyt login (maybe at another gym). Use a different email.", code="email_taken")


def set_password(user: AuthUser, password: str, sign_out_everywhere: bool = True) -> AuthUser:
    validate_password(password)
    user.password_hash = make_password(password)
    if sign_out_everywhere:
        user.token_version += 1
    user.updated_at = utcnow()
    user.save(update_fields=["password_hash", "token_version", "updated_at"])
    return user


def temporary_password() -> str:
    letters = "abcdefghjkmnpqrstuvwxyz"
    return f"unquyt-{secrets.randbelow(9000) + 1000}-{secrets.choice(letters)}{secrets.choice(letters)}"


def slugify(s: str) -> str:
    s = unicodedata.normalize("NFKD", s.lower())
    s = re.sub(r"[^a-z0-9\s-]", "", s).strip()
    return re.sub(r"[\s-]+", "-", s)[:40].rstrip("-")


def unique_slug(name: str) -> str:
    base = slugify(name) or "gym"
    slug = base
    for _ in range(6):
        if not Gym.objects.filter(slug=slug).exists():
            return slug
        slug = f"{base}-{secrets.token_hex(2)}"
    return f"{base}-{secrets.token_hex(4)}"


def register_gym(data: dict, ip: str) -> tuple[AuthUser, Gym, str | None]:
    """Creates the gym, its owner login and profile, and starts the free trial.

    Only the basics are checked (names, email, password). Address, pincode,
    phone and GSTIN are optional and stored as entered.
    """
    f = {k: (str(data.get(k) or "").strip()) for k in ("gymName", "city", "address", "pincode", "fullName", "phone", "email", "password", "gstin", "ref")}
    errors = {}
    if len(f["gymName"]) < 2:
        errors["gymName"] = ["Gym name is too short."]
    if len(f["fullName"]) < 2:
        errors["fullName"] = ["Please enter your name."]
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", f["email"]):
        errors["email"] = ["Enter a valid email."]
    if len(f["password"]) < 8:
        errors["password"] = ["Password must be at least 8 characters."]
    if errors:
        raise ApiError(400, "Please fix the highlighted fields.", errors)

    email = f["email"].lower()
    if AuthUser.objects.filter(email=email).exists():
        raise ApiError(409, "An account with this email already exists. Please log in.", {"email": ["Already registered."]})

    cfg = platform.get("signup")
    referrer = Gym.objects.filter(slug=f["ref"], is_demo=False).first() if f["ref"] else None
    trial_days = int(cfg.get("referredTrialDays", 30) if referrer else cfg.get("trialDays", 14))
    now = utcnow()

    with transaction.atomic():
        user = create_login(email, f["password"])
        gym = Gym.objects.create(
            name=f["gymName"][:80], slug=unique_slug(f"{f['gymName']} {f['city']}".strip()), city=f["city"][:60] or None,
            address=f["address"][:200] or None, phone=f["phone"][:20] or None, pincode=f["pincode"][:10] or None,
            gstin=f["gstin"].upper()[:15] or None,
            trial_ends_at=now + timedelta(days=trial_days),
            referred_by_id=referrer.id if referrer else None,
        )
        Profile.objects.create(user_id=user.id, gym_id=gym.id, role="OWNER", full_name=f["fullName"][:80], email=email, phone=f["phone"][:20] or None)

    alerts.raise_alert(f"signup:{gym.id}", "signup", f"New gym signed up: {gym.name}",
                       f"{gym.city or ''}. Owner: {f['fullName']} ({email}{', ' + f['phone'] if f['phone'] else ''}).", "info", gym.id)
    return user, gym, None
